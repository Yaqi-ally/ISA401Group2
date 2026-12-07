import { products, rooms, offers, snapshot } from "./demo-data.js";
import {
  buildReceipt, getOffer, getProduct, getRoom, isAvailable, measureOffer, heatRate, giftEstimate, giftEstimates,
  offersForProduct, resultUrl, searchProducts,
} from "./comparison.js";

const MIN_SELECTION = 2;
const MAX_SELECTION = 3;
const pageUrl = new URL(window.location.href);

// 从采集数据里汇总异款赠品的真实估值（来自收集表“估值”列）
function collectedEstimates() {
  const seen = new Map();
  for (const offer of offers) {
    for (const gift of offer.gifts) {
      if (gift.sameItemSize || gift.estimatedValue == null || seen.has(gift.name)) continue;
      seen.set(gift.name, { name: gift.name, price: gift.estimatedValue, basis: "采集表估值", updated: snapshot.date });
    }
  }
  return [...seen.values()];
}
const selected = new Map();
const roomMoves = new WeakMap();
const pendingFlights = new Map();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let activeProduct;
let sourceOffer;
let conversionMethod = "equivalent";
let selectedScene = "日常自用";
let aiHistory = [];
let aiController;

const searchInput = document.getElementById("offerSearch");
const feedback = document.getElementById("searchFeedback");
const status = document.getElementById("workflowStatus");
const sectionTitle = document.getElementById("mechanism-title");
const sort = document.getElementById("roomSortControl");
const dock = document.getElementById("compareSelection");
const basketItems = document.getElementById("basketItems");
const roomList = document.getElementById("roomList");
const selection = document.getElementById("selectionItems");
const hint = document.getElementById("selectionHint");
const generate = document.getElementById("generateReceipt");
const dialog = document.getElementById("compareDialog");
const receiptBody = document.getElementById("compareDialogBody");
const officialOnly = document.getElementById("officialOnly");
const platformFilter = document.getElementById("platformFilter");
for (const platform of [...new Set(rooms.map((room) => room.platform))]) platformFilter.add(new Option(platform, platform));

const decimal = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const money = (value) => `¥${decimal.format(value)}`;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function giftList(gifts, product) {
  if (!gifts.length) return "<p>无赠品</p>";
  return `<ul class="demo-gifts">${gifts.map((gift) => {
    const count = gift.quantity > 1 ? ` ×${gift.quantity}` : "";
    const size = gift.sameItemSize
      ? ` <small>计入 ${decimal.format(gift.sameItemSize * gift.quantity)} ${escapeHtml(product.unit)}</small>`
      : "";
    return `<li>${escapeHtml(gift.name)}${count}${size}</li>`;
  }).join("")}</ul>`;
}

function productThumbnail(product) {
  return product.image
    ? `<span class="offer-photo"><img src="${escapeHtml(product.image)}" alt="" /></span>`
    : '<span class="offer-photo offer-photo--illustrated" aria-hidden="true"><span class="offer-vial"></span></span>';
}

function offerCard(offer) {
  const quote = measureOffer(offer, conversionMethod);
  const unit = escapeHtml(activeProduct.unit);
  const id = escapeHtml(offer.id);
  return `<article class="demo-offer${sourceOffer?.id === offer.id ? " demo-offer--source" : ""}" data-offer="${id}"${sourceOffer?.id === offer.id ? ' tabindex="-1"' : ""}>
    ${productThumbnail(activeProduct)}
    <div class="demo-offer-content">
      <div class="demo-offer-heading">
        <div>
          ${sourceOffer?.id === offer.id ? '<p class="demo-source-tag">链接对应机制</p>' : ""}
          <h4>${escapeHtml(offer.name)}</h4>
        </div>
        <div class="demo-price">
          <strong>${money(quote.outlay ?? offer.price)}</strong>
          <span>${quote.outlay === null ? "券后价 · 运费待核对" : "含运费到手价"}</span>
        </div>
      </div>
      <p>${offer.itemSizes.map((size) => `正装 ${decimal.format(size)} ${unit}`).join(" + ")}
        · ${offer.gifts.length ? escapeHtml(offer.gifts.map((gift) => `${gift.name}${gift.quantity > 1 ? ` ×${gift.quantity}` : ""}`).join("、")) : "无赠品"}</p>
      <p class="offer-source-line"><span class="platform-badge">◉ ${escapeHtml(getRoom(offer).platform)}</span> · ${getRoom(offer).official ? "✓ 官方渠道" : "非官方渠道"} · 购买人数 ${Number.isFinite(offer.buyers) ? decimal.format(offer.buyers) : "待采集"}</p>
      <details>
        <summary>查看下单条件</summary>
        <p>${escapeHtml(offer.terms)}</p>
        <p>运费：${offer.shipping === null ? "待核对" : offer.shipping === 0 ? "包邮" : money(offer.shipping)}</p>
      </details>
      <div class="demo-offer-actions">
        <a href="${escapeHtml(resultUrl({ offer: offer.id }, pageUrl))}" target="_blank" rel="noopener">商品链接 <span aria-hidden="true">↗</span><span class="demo-a11y">（新标签页）</span></a>
        <label class="offer-pick">
          <input class="demo-a11y" type="checkbox" data-toggle-offer="${id}" aria-label="选择${escapeHtml(offer.name)}" />
          <span class="offer-pick-box" aria-hidden="true">✓</span>
          <span data-pick-label>加入比价篮</span>
        </label>
      </div>
      <p class="demo-offer-feedback" data-offer-feedback hidden></p>
    </div>
  </article>`;
}

function sortedOffers() {
  return offersForProduct(activeProduct.id, sort.querySelector(":checked").value, conversionMethod)
    .filter((offer) => !officialOnly.checked || getRoom(offer).official)
    .filter((offer) => platformFilter.value === "全部" || getRoom(offer).platform === platformFilter.value);
}

function renderRooms() {
  const matches = sortedOffers();
  const groups = new Map();
  for (const offer of matches) {
    if (!groups.has(offer.roomId)) groups.set(offer.roomId, []);
    groups.get(offer.roomId).push(offer);
  }
  const summary = document.getElementById("matchSummary");
  summary.hidden = false;
  summary.textContent = `${groups.size} 个直播间 · ${matches.length} 条可选机制`;
  roomList.innerHTML = [...groups.values()].map((group) => {
    const room = getRoom(group[0]);
    return `<section class="demo-room" data-room-id="${escapeHtml(room.id)}" aria-labelledby="room-${escapeHtml(room.id)}">
      <header class="demo-room-heading">
        <div>
          <h3 id="room-${escapeHtml(room.id)}">${escapeHtml(room.name)}</h3>
          <p>${room.official ? "官方直播间" : "非官方直播间"} · ${escapeHtml(room.platform)}</p>
        </div>
        <p>热度 ${group.map((offer) => heatRate(offer)).find((rate) => rate !== null)?.toFixed(1) ?? "待采集"}% · 在线 ${room.online ? decimal.format(room.online) : "待采集"} · 粉丝 ${decimal.format(room.followers)}</p>
      </header>
      <div class="demo-room-offers">${group.map(offerCard).join("")}</div>
    </section>`;
  }).join("");
  renderSelection();
}

function reorderRooms() {
  const existing = new Map([...roomList.children].map((room) => [room.dataset.roomId, room]));
  const order = [...new Set(sortedOffers().map((offer) => offer.roomId))].map((id) => existing.get(id));
  const shouldAnimate = !reduceMotion.matches;
  const before = shouldAnimate ? order.map((room) => room.getBoundingClientRect().top) : [];
  order.forEach((room, index) => {
    roomMoves.get(room)?.cancel();
    if (roomList.children[index] !== room) roomList.insertBefore(room, roomList.children[index]);
  });
  if (!shouldAnimate) return;
  const offsets = order.map((room, index) => before[index] - room.getBoundingClientRect().top);
  order.forEach((room, index) => {
    if (Math.abs(offsets[index]) < 2) return;
    roomMoves.set(room, room.animate([
      { transform: `translateY(${offsets[index]}px)` },
      { transform: "translateY(0)" },
    ], { duration: 230, easing: "cubic-bezier(.2,.75,.28,1)" }));
  });
}

function renderSelection() {
  const ids = [...selected.keys()];
  const count = ids.length;
  selection.hidden = count === 0;
  selection.innerHTML = ids.map((id) => {
    const offer = getOffer(id);
    return `<li>
      <span title="${escapeHtml(getRoom(offer).name)}">${escapeHtml(offer.name)}</span>
      <button class="dock-remove" type="button" data-remove-offer="${escapeHtml(id)}" aria-label="移除${escapeHtml(offer.name)}">×</button>
    </li>`;
  }).join("");
  basketItems.innerHTML = ids.map((id) =>
    `<span class="dock-basket-item${pendingFlights.has(id) ? " is-incoming" : ""}" data-basket-offer="${escapeHtml(id)}" data-slot="${selected.get(id)}">${productThumbnail(activeProduct)}</span>`,
  ).join("");
  document.getElementById("selectionCount").textContent = `${count} / ${MAX_SELECTION}`;
  for (const badge of document.querySelectorAll("[data-compare-count]")) {
    badge.textContent = count;
    badge.setAttribute("aria-label", `已选 ${count} 条机制`);
  }
  for (const checkbox of roomList.querySelectorAll("[data-toggle-offer]")) {
    checkbox.checked = selected.has(checkbox.dataset.toggleOffer);
    checkbox.closest("label").querySelector("[data-pick-label]").textContent = checkbox.checked ? "已加入" : "加入比价篮";
  }
  const unavailable = offersForProduct(activeProduct.id).length < MIN_SELECTION;
  hint.textContent = unavailable ? "当前可选机制不足两条。"
    : count < MIN_SELECTION ? `再选 ${MIN_SELECTION - count} 条即可比价`
    : count === MAX_SELECTION ? "已选满，可移除后更换" : "可以生成小票";
  generate.disabled = count < MIN_SELECTION;
}

function basketFlightFrames(dx, dy, endScale, endAngle) {
  const lift = 23 + Math.min(45, Math.hypot(dx, dy) * 0.082);
  const approach = 24 + Math.abs(dy) * 0.27;
  const segments = 24;
  return Array.from({ length: segments + 1 }, (_, index) => {
    const progress = index / segments;
    const remaining = 1 - progress;
    const first = 3 * remaining ** 2 * progress;
    const second = 3 * remaining * progress ** 2;
    const end = progress ** 3;
    // One cubic curve keeps the lift and approach tangent to the same path.
    const x = first * dx * 0.14 + second * dx * 0.84 + end * dx;
    const y = first * -lift + second * (dy - approach) + end * dy;
    const scale = 1 + 0.025 * Math.sin(Math.PI * progress) + (endScale - 1) * progress ** 1.6;
    const angle = endAngle * progress - 7 * Math.sin(Math.PI * progress);
    return { transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})` };
  });
}

function flyIntoBasket(id, source) {
  const targetSelector = `[data-basket-offer="${CSS.escape(id)}"]`;
  const target = basketItems.querySelector(targetSelector);
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width || from.bottom <= 0 || from.top >= window.innerHeight) {
    pendingFlights.delete(id);
    target.classList.remove("is-incoming");
    return;
  }
  const flyer = source.cloneNode(true);
  flyer.classList.add("basket-flight");
  flyer.setAttribute("aria-hidden", "true");
  Object.assign(flyer.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
  });
  document.body.append(flyer);

  const dx = to.left + to.width / 2 - from.left - from.width / 2;
  const dy = to.top + to.height / 2 - from.top - from.height / 2;
  const scale = Math.min(target.offsetWidth / from.width, target.offsetHeight / from.height);
  const angle = parseFloat(getComputedStyle(target).rotate) || 0;
  const duration = 620 + Math.min(175, Math.hypot(dx, dy) * 0.22);
  const animation = flyer.animate(basketFlightFrames(dx, dy, scale, angle), {
    duration,
    easing: "cubic-bezier(.38,.06,.22,1)",
    fill: "both",
  });
  pendingFlights.set(id, animation);

  const cleanup = () => {
    flyer.remove();
    if (pendingFlights.get(id) !== animation) return;
    pendingFlights.delete(id);
    const landed = basketItems.querySelector(targetSelector);
    landed?.classList.remove("is-incoming");
    if (animation.playState === "finished" && !reduceMotion.matches) {
      landed?.querySelector(".offer-photo").animate([
        { transform: "scale(1)" },
        { transform: "scale(.965)", offset: 0.42 },
        { transform: "scale(1)" },
      ], { duration: 185, easing: "ease-out" });
    }
  };
  animation.finished.then(cleanup, cleanup);
}

function revealProduct(product, linkedOffer) {
  activeProduct = product;
  sourceOffer = linkedOffer;
  sectionTitle.textContent = product.name;
  const detail = document.getElementById("productDetail");
  const productOffers = offersForProduct(product.id);
  const knownSizes = [...new Set(productOffers.flatMap((offer) => offer.itemSizes))];
  detail.hidden = false;
  detail.innerHTML = `<strong>${escapeHtml(product.brand || product.aliases[0])} · ${escapeHtml(product.name)}</strong><p>${escapeHtml(product.category)} · ${knownSizes.map((size) => `${decimal.format(size)} ${escapeHtml(product.unit)} 正装`).join(" / ") || "规格待采集"} · ${productOffers.length} 条同款直播报价</p><p>详情仅展示标准商品 ID ${escapeHtml(product.id)} 对应的同款记录。</p>`;
  document.title = `${product.name}｜LIVE OFFSET 同款比价`;
  document.getElementById("roomSortControl").hidden = false;
  document.getElementById("offerFilters").hidden = false;
  roomList.hidden = false;
  dock.hidden = false;
  renderRooms();
  feedback.hidden = false;
  feedback.innerHTML = `<p>识别结果：<strong>${escapeHtml(product.name)}</strong></p><button type="button" class="demo-button" data-correct-product>不是这个商品？重新选择</button>`;
}

function showCandidates(matches, message, query = "") {
  feedback.hidden = false;
  feedback.innerHTML = `<p>${escapeHtml(message)}</p>
    <ul class="demo-candidates">${matches.map((product) =>
      `<li><a class="demo-button" href="${escapeHtml(resultUrl({ product: product.id, ...(query && { q: query }) }, pageUrl))}">${escapeHtml(product.name)} <span aria-hidden="true">↗</span></a></li>`,
    ).join("")}</ul>`;
}

async function suggestProductFromAI(text) {
  const available = products.filter((item) => offersForProduct(item.id).length);
  if (!available.length) return;
  feedback.hidden = false;
  feedback.innerHTML = `<p>未收录。正在尝试 AI 提取商品线索，结果需要你确认。</p>`;
  try {
    const response = await fetch("/api/extract-product", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, candidates: available.map(({ id, name, aliases, category }) => ({ id, name, aliases, category })) }),
    });
    const result = await response.json();
    const match = available.find((item) => item.id === result.id);
    if (!response.ok || !match) throw new Error(result.error || "无法确定商品");
    feedback.innerHTML = `<p>AI 识别建议：<strong>${escapeHtml(match.name)}</strong>（${Math.round((result.confidence || 0) * 100)}%）。${escapeHtml(result.reason || "请核对商品名")}</p>
      <p>此建议尚未自动入库，请确认后再查看同款报价。</p>
      <a class="demo-button" href="${escapeHtml(resultUrl({ product: match.id, q: text }, pageUrl))}">确认并查看报价</a>
      <button class="demo-button" type="button" data-correct-product>不是这个，重新选择</button>`;
  } catch (error) {
    feedback.innerHTML = `<p>未收录：${escapeHtml(error.message)}。可尝试输入商品名或别名。</p>`;
  }
}

async function resolveShareLinks(text) {
  const urls = text.match(/https?:\/\/[^\s<>“”"'，。；！？]+/gi) || [];
  let resolvedText = text;
  for (const raw of urls) {
    try {
      const response = await fetch("/api/resolve-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: raw.replace(/[)）】,.;!?]+$/, "") }) });
      const result = await response.json();
      if (response.ok && result.url) resolvedText = resolvedText.replace(raw, result.url);
    } catch { /* If link expansion is unavailable, continue title/alias matching. */ }
  }
  const result = searchProducts(resolvedText, pageUrl);
  const matches = result.products.filter((item) => offersForProduct(item.id).length);
  if (matches.length === 1) {
    window.location.assign(resultUrl({ product: matches[0].id, q: resolvedText }, pageUrl));
    return true;
  }
  if (matches.length > 1) {
    showCandidates(matches, `识别结果有 ${matches.length} 个候选，请确认商品。`, resolvedText);
    return true;
  }
  suggestProductFromAI(resolvedText);
  return true;
}

function toggleOffer(id, source) {
  const offer = getOffer(id);
  if (!offer || offer.productId !== activeProduct?.id || !isAvailable(offer)) return;
  for (const feedback of roomList.querySelectorAll("[data-offer-feedback]")) feedback.hidden = true;
  if (selected.has(id)) {
    selected.delete(id);
    pendingFlights.get(id)?.cancel();
    pendingFlights.delete(id);
    status.textContent = `已移除${offer.name}。当前已选 ${selected.size} 条机制。`;
  } else if (selected.size < MAX_SELECTION) {
    const occupied = new Set(selected.values());
    const slot = Array.from({ length: MAX_SELECTION }, (_, index) => index + 1)
      .find((position) => !occupied.has(position));
    selected.set(id, slot);
    if (source && !reduceMotion.matches) pendingFlights.set(id, null);
    status.textContent = `已选入${offer.name}。当前已选 ${selected.size} 条机制。`;
  } else {
    const message = "最多选三条。先从比价清单移除一条，再选择这条机制。";
    renderSelection();
    const notice = roomList.querySelector(`[data-offer="${CSS.escape(id)}"] [data-offer-feedback]`);
    notice.textContent = message;
    notice.hidden = false;
    status.textContent = message;
    return;
  }
  renderSelection();
  if (pendingFlights.get(id) === null) flyIntoBasket(id, source);
}

function recommendation(line, unit) {
  const notes = [];
  if (line.bestUnit) notes.push("适合想把单位成本压低的人。");
  if (line.lowestOutlay) notes.push("适合想少付一些、先试用的人。");
  if (line.highestSize && !line.bestUnit) notes.push("适合想一次备足同款用量的人。");
  if (line.distinctGifts.length) {
    notes.push(`想顺便入手${line.distinctGifts.map((gift) => escapeHtml(gift.name)).join("、")}，可考虑这套。`);
  }
  if (!notes.length && line.unitCost !== null) notes.push("可结合比价结果和这套的赠品、下单条件一起考虑。");

  if (line.difference) {
    const { offer, price, size } = line.difference;
    const volume = size === null ? ""
      : size === 0 ? "，同款总量相同"
      : `，同款${size > 0 ? "多" : "少"} ${decimal.format(Math.abs(size))} ${unit}`;
    notes.push(`与「${escapeHtml(offer.name)}」到手价差 ${money(price)}，商品标价差 ${money(line.difference.basePrice)}；同款小样容量差 ${decimal.format(line.difference.sameSampleSize)} ${unit}，异款赠品估价差 ${money(line.difference.otherGiftValue)}${conversionMethod === "equivalent" ? `、等效容量差 ${decimal.format(line.difference.otherGiftSize)} ${unit}` : ""}${volume}。`);
  }
  return notes.map((note) => `<p>${note}</p>`).join("");
}

function receiptTable(lines, unit) {
  const columns = lines.map((line) => `<th scope="col">
    <span>${escapeHtml(getRoom(line.offer).name)}</span>
    <strong>${escapeHtml(line.offer.name)}</strong>
  </th>`).join("");

  const rows = [
    ["同款单位成本", "含同款赠品", (line) => line.unitCost === null ? "待核对"
      : `<strong>¥${line.unitCost.toFixed(2)}</strong><span> / ${unit}</span>`, "bestUnit"],
    ["含运费到手价", "", (line) => line.outlay === null
      ? `${money(line.offer.price)} + 待核运费` : `<b>${money(line.outlay)}</b>`, "lowestOutlay"],
    ["同款总量", "正装 + 同款赠品", (line) => `<b>${decimal.format(line.size)} ${unit}</b>${line.unverifiedSize ? "<small>已确认部分</small>" : ""}`],
    ["异款赠品估值", "采集表估值", (line) => line.offer.gifts.filter((gift) => !gift.sameItemSize).map((gift) => `<p>${escapeHtml(gift.name)} ×${gift.quantity}：${giftEstimate(gift) ? money(giftEstimate(gift).price * gift.quantity) : "待估价"}</p>`).join("") || "无"],
    ["热度", "购买人数 ÷ 在线人数", (line) => { const rate = heatRate(line.offer); return rate === null ? "待采集" : `<b>${rate.toFixed(1)}%</b>`; }],
    ["直播间入口", "点击打开直播间或商品页", (line) => `<a href="${escapeHtml(line.offer.liveUrl || resultUrl({ offer: line.offer.id }, pageUrl))}" target="_blank" rel="noopener">${escapeHtml(getRoom(line.offer).name)} ↗</a>`],
    ["赠品明细", "", (line) => giftList(line.offer.gifts, activeProduct)],
    ["下单条件", "", (line) => {
      const { offer } = line;
      const pending = [
        line.outlay === null ? "运费待核对" : "",
        line.unverifiedSize ? "同款赠品容量待核对" : "",
      ].filter(Boolean);
      const shipping = offer.shipping === 0 ? "包邮。" : offer.shipping === null ? "" : `运费 ${money(offer.shipping)}。`;
      return `<p>${escapeHtml(offer.terms)}${shipping}</p>
        ${pending.length ? `<p class="paper-pending">${pending.join("、")}，暂不参与单位成本排序。</p>` : ""}`;
    }],
    ["适合谁", "", (line) => recommendation(line, unit) || "<p>核对缺失信息后再比较。</p>"],
  ];

  return `<p class="paper-scroll-hint">左右滑动查看所有机制 ↔</p>
    <div class="mechanism-table-wrap paper-table-wrap" tabindex="0" role="region" aria-label="所选机制逐项对比">
      <table class="mechanism-table paper-table" data-count="${lines.length}">
        <thead><tr><th scope="col">比较维度</th>${columns}</tr></thead>
        <tbody>${rows.map(([name, caption, cell, preferred]) => `<tr>
          <th scope="row">${name}${caption ? `<small>${caption}</small>` : ""}</th>
          ${lines.map((line) => `<td${line[preferred] ? ' class="is-best-cell"' : ""}>${cell(line)}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
    </div>`;
}

function receiptSummary(lines, unit) {
  const best = lines.filter((line) => line.bestUnit);
  const lowest = lines.filter((line) => line.lowestOutlay);
  const names = (items) => items.map((line) => escapeHtml(line.offer.name)).join("、");
  const notes = [];
  if (best.length) {
    const scope = best[0].partialUnitRanking ? "可核对报价中，" : "";
    notes.push(`${scope}<strong>${names(best)}</strong>的单位成本最低，为 <strong>¥${best[0].unitCost.toFixed(2)} / ${unit}</strong>。`);
  } else {
    notes.push("可核对的单位成本不足两条，暂时无法给出性价比排名。");
  }
  if (lowest.length && best.some((line) => !line.lowestOutlay)) {
    notes.push(`想少付一些，可以看<strong>${names(lowest)}</strong>，到手价为 <strong>${money(lowest[0].outlay)}</strong>。`);
  }
  return `<div class="paper-summary"><span>比价结论</span><p>${notes.join("")}</p></div>`;
}

function openReceipt() {
  if (selected.size < MIN_SELECTION) {
    receiptBody.innerHTML = `<div class="mechanism-paper paper-empty">
      <h2 id="compareDialogTitle">比价小票</h2>
      <p>${selected.size === 0 ? "先找到一件商品，再从它的报价里选择两到三条机制。" : "再选一条同款机制，就能生成小票。"}</p>
      <button class="demo-button demo-button--red" type="button" data-return-to-search>${activeProduct ? "返回选择机制" : "去搜索商品"}</button>
    </div>`;
  } else {
    const lines = buildReceipt([...selected.keys()].map(getOffer), conversionMethod);
    const unit = escapeHtml(activeProduct.unit);
    const scene = selectedScene;
    const first = lines[0];
    const groundedAdvice = first?.unitCost === null
      ? "当前所选机制有运费或赠品容量待核对，暂不能可靠排名。"
      : `${first?.offer.name}的折算单价最低（¥${first?.unitCost.toFixed(2)}/${unit}）。${scene === "试用" ? "试用场景可优先比较最低到手价和小规格。" : scene === "送礼" ? "送礼场景请额外核对包装与赠品适用性，当前数据未包含保质期信息。" : scene === "囤货" ? "囤货前建议核对保质期、库存和优惠资格。" : "按当前已录入数据，优先考虑单位成本较低的方案。"}`;
    const analysis = `
      <section class="paper-summary" aria-label="AI 分析"><label for="giftMethod">异款赠品口径</label>
        <select id="giftMethod"><option value="equivalent" ${conversionMethod === "equivalent" ? "selected" : ""}>折成等效容量</option><option value="deduct" ${conversionMethod === "deduct" ? "selected" : ""}>从到手价扣除赠品估值</option></select>
        <p id="giftMethodNote">${conversionMethod === "equivalent" ? "单价 = 到手价 ÷（正装 + 同款小样 + 异款赠品等效容量）" : "单价 =（到手价 − 异款赠品估值）÷（正装 + 同款小样）"}</p>
        <details><summary>赠品估价表（采集值）</summary><ul>${collectedEstimates().map((gift) => `<li>${escapeHtml(gift.name)}：${money(gift.price)}；${escapeHtml(gift.basis)}；更新 ${gift.updated}</li>`).join("")}</ul></details>
        <label for="purchaseScene">购买场景</label>
        <select id="purchaseScene">${["日常自用", "试用", "送礼", "囤货"].map((value) => `<option ${value === selectedScene ? "selected" : ""}>${value}</option>`).join("")}</select>
        <h3>AI 购买建议</h3><p id="ruleAdvice">${escapeHtml(groundedAdvice)}</p>
        <div id="aiStructured"></div>
        <div id="aiStreamText" class="ai-stream-text" aria-live="polite" hidden></div>
        <form id="aiFollowupForm"><label for="aiQuestion">继续追问</label><div class="demo-search-row"><input id="aiQuestion" maxlength="500" autocomplete="off" placeholder="例如：我只用来试用，怎么选？"><button type="submit" class="search-submit">发送</button></div></form>
        <p id="aiStatus" role="status">正在连接真实 AI 接口…</p></section>`;
    receiptBody.innerHTML = `<article class="mechanism-paper workflow-paper">
      <header class="mechanism-paper-head">
        <div>
          <span>LIVE OFFSET / SAME ITEM</span>
          <h2 id="compareDialogTitle">同款比价小票</h2>
          <p class="paper-product">${escapeHtml(activeProduct.name)}</p>
          <p>${escapeHtml(snapshot.label)} · <time datetime="${snapshot.date}">${snapshot.date}</time> · 人工采集价</p>
        </div>
        <span class="mechanism-stamp">已比较 ${lines.length} 条机制</span>
      </header>
      ${receiptSummary(lines, unit)}${analysis}
      ${receiptTable(lines, unit)}
      <footer class="mechanism-paper-foot">
        <span>异款赠品折算规则见上方口径选择。会员价、平台券未计入。</span>
        <span>数据版本：${escapeHtml(snapshot.label)}；采集时间：${snapshot.date}。直播报价为人工采集快照，非实时价格。</span>
        <button class="paper-back" type="button" data-return-to-search>← 返回调整选择</button>
      </footer>
    </article>`;
  }
  dialog.showModal();
  dialog.scrollTop = 0;
  if (selected.size >= MIN_SELECTION) requestAiAnalysis();
}

function analysisInstructions() {
  return "你是谨慎、客观的直播购物比价助手。只依据给定 JSON；绝不可改写/推算/编造关键数字，数字由程序计算。分析性价比、赠品实用性、渠道可靠性（只按 official 字段表述，不推断真假）、用户场景、容量与保质期。缺失信息必须点明，不要营销话术。根据场景自用/送礼/囤货/试用给出建议。严格输出 JSON：recommendation 字符串，conclusion 字符串，pros 数组（对象含 offer 字符串、advantages 字符串数组、disadvantages 字符串数组），risks 字符串数组。risks 最后一项必须提示会员价、平台券未计入。";
}

function isValidAnalysis(value) {
  return value && typeof value.recommendation === "string" && typeof value.conclusion === "string"
    && Array.isArray(value.pros) && value.pros.every((item) => item && typeof item.offer === "string" && Array.isArray(item.advantages) && Array.isArray(item.disadvantages))
    && Array.isArray(value.risks) && value.risks.every((item) => typeof item === "string");
}

function finishAnalysis(result) {
  if (!result.risks.at(-1)?.includes("会员价") || !result.risks.at(-1)?.includes("平台券")) result.risks.push("会员价、平台券未计入，请以结算页为准。");
  return result;
}

function showDraft(draft, streamNode) {
  const partial = draft.match(/"recommendation"\s*:\s*"((?:\\.|[^"\\])*)/);
  streamNode.textContent = partial
    ? `AI 正在生成建议：${partial[1].replaceAll("\\n", " ").replaceAll("\\\"", "\"")}`
    : "AI 正在分析所选报价…";
}

async function requestServerAnalysis(payload, statusNode, streamNode) {
  const response = await fetch("/api/analyze", {
    method: "POST", headers: { "Content-Type": "application/json" },
    signal: aiController.signal,
    body: JSON.stringify(payload),
  });
  if (!response.ok || !response.body) throw new Error("AI 接口暂不可用");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "", draft = "", result;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) >= 0) {
      const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
      const eventType = frame.match(/^event: (.+)$/m)?.[1];
      const dataLine = frame.match(/^data: (.+)$/m)?.[1];
      if (!eventType || !dataLine) continue;
      const event = JSON.parse(dataLine);
      if (eventType === "status") statusNode.textContent = event.message;
      if (eventType === "delta") showDraft(draft += event.text, streamNode);
      if (eventType === "done") result = event;
      if (eventType === "error") throw new Error(event.error);
    }
  }
  if (!result) throw new Error("AI 未返回完整结果");
  return result;
}

async function requestDeepSeekAnalysis(payload, statusNode, streamNode) {
  const config = window.AI_CONFIG || {};
  if (!config.apiKey) throw new Error("静态托管未配置 AI 后端，且 ai-config.js 中还没有 DeepSeek API Key。");
  const baseUrl = String(config.baseUrl || "https://api.deepseek.com").replace(/\/+$/, "");
  statusNode.textContent = `正在请求 ${config.model || "deepseek-chat"} 分析…`;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    signal: aiController.signal,
    body: JSON.stringify({
      model: config.model || "deepseek-chat",
      stream: true,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: analysisInstructions()
          + (config.extraPrompt ? ` 附加要求：${String(config.extraPrompt).slice(0, 500)}` : "") },
        { role: "user", content: JSON.stringify(payload) },
      ],
    }),
  });
  if (!response.ok || !response.body) throw new Error("DeepSeek 接口返回错误，请检查 Key、额度与模型配置。");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "", output = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) >= 0) {
      const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
      const dataLine = frame.split("\n").find((line) => line.startsWith("data: "));
      if (!dataLine || dataLine === "data: [DONE]") continue;
      let chunk; try { chunk = JSON.parse(dataLine.slice(6)); } catch { continue; }
      if (chunk.error) throw new Error(chunk.error.message || "DeepSeek 返回错误。");
      const text = chunk.choices?.[0]?.delta?.content || "";
      if (text) showDraft(output += text, streamNode);
    }
  }
  let result;
  try { result = JSON.parse(output); } catch { throw new Error("AI 未返回完整结果"); }
  if (!isValidAnalysis(result)) throw new Error("AI 输出格式异常，请重试。");
  return finishAnalysis(result);
}

async function requestDeepSeekFollowup(payload, statusNode, streamNode) {
  const config = window.AI_CONFIG || {};
  if (!config.apiKey) throw new Error("静态托管未配置 AI 后端，且 ai-config.js 中还没有 DeepSeek API Key。");
  const baseUrl = String(config.baseUrl || "https://api.deepseek.com").replace(/\/+$/, "");
  statusNode.textContent = "AI 正在回答追问…";
  streamNode.dataset.mode = "answer";
  streamNode.textContent = "";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    signal: aiController.signal,
    body: JSON.stringify({
      model: config.model || "deepseek-chat",
      stream: true,
      messages: [
        { role: "system", content: "你是谨慎、客观的直播购物比价助手，用户正在就同一份比价小票追问。回答要求：只依据给定 JSON 数据作答；数字必须原样引用，不得改写、换算、推算或四舍五入；数据里没有的信息（保质期、库存、真伪、历史价、其他平台等）直接回答“数据里没有”，不猜测、不引入外部常识；用中文自然回答，简洁，通常 1–4 句，不加标题和列表，除非用户要求；不用营销话术。"
          + (config.extraPrompt ? ` 附加要求：${String(config.extraPrompt).slice(0, 500)}` : "") },
        { role: "user", content: JSON.stringify(payload) },
      ],
    }),
  });
  if (!response.ok || !response.body) throw new Error("DeepSeek 接口返回错误，请检查 Key、额度与模型配置。");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) >= 0) {
      const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
      const dataLine = frame.split("\n").find((line) => line.startsWith("data: "));
      if (!dataLine || dataLine === "data: [DONE]") continue;
      let chunk; try { chunk = JSON.parse(dataLine.slice(6)); } catch { continue; }
      if (chunk.error) throw new Error(chunk.error.message || "DeepSeek 返回错误。");
      const text = chunk.choices?.[0]?.delta?.content || "";
      if (text) streamNode.textContent += text;
    }
  }
  if (!streamNode.textContent.trim()) throw new Error("AI 没有返回内容，请重试。");
  streamNode.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "nearest" });
  return streamNode.textContent;
}

async function requestAiAnalysis(question = "") {
  const statusNode = document.getElementById("aiStatus");
  const adviceNode = document.getElementById("ruleAdvice");
  if (!statusNode || !adviceNode) return;
  statusNode.textContent = "正在请求 AI 分析…";
  aiController?.abort();
  aiController = new AbortController();
  const streamNode = document.getElementById("aiStreamText");
  const structuredNode = document.getElementById("aiStructured");
  const isFollowup = Boolean(question);
  streamNode.hidden = false;
  delete streamNode.dataset.mode;
  streamNode.textContent = "正在连接模型…";
  if (!isFollowup) structuredNode.replaceChildren();
  const lines = buildReceipt([...selected.keys()].map(getOffer), conversionMethod);
  // 发给 AI 的数字统一保留两位小数，避免回答里出现 21.096774193548388 这类长小数
  const aiNumber = (value) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) / 100 : value ?? null);
  const payload = {
    scene: selectedScene,
    question,
    history: aiHistory.slice(-8),
    product: { name: activeProduct.name, unit: activeProduct.unit },
    giftMethod: conversionMethod,
    offers: lines.map((line) => ({ room: getRoom(line.offer).name, platform: getRoom(line.offer).platform, official: getRoom(line.offer).official, online: getRoom(line.offer).online, buyers: line.offer.buyers, heatPercent: aiNumber(heatRate(line.offer)), name: line.offer.name, paidPrice: aiNumber(line.outlay), effectivePrice: aiNumber(line.effectiveOutlay), size: aiNumber(line.size), unitPrice: aiNumber(line.unitCost), expiry: line.offer.expiry ?? null, terms: line.offer.terms, gifts: line.offer.gifts.map((gift) => ({ name: gift.name, estimate: aiNumber(giftEstimate(gift)?.price) })) })),
  };
  try {
    if (isFollowup) {
      const answer = await requestDeepSeekFollowup(payload, statusNode, streamNode);
      aiHistory.push({ question, answer });
      statusNode.textContent = "AI 已回答追问（仅引用小票数据，未重新计算数字）。";
      return;
    }
    let result;
    try {
      result = await requestServerAnalysis(payload, statusNode, streamNode);
    } catch (serverError) {
      if (serverError.name === "AbortError") return;
      result = await requestDeepSeekAnalysis(payload, statusNode, streamNode);
    }
    renderStructuredAnalysis(result, structuredNode);
    streamNode.hidden = true;
    adviceNode.textContent = result.recommendation;
    statusNode.textContent = "AI 分析完成。表格中的数字由程序计算；建议仅解释这些数据。";
  } catch (error) {
    if (error.name === "AbortError") return;
    if (isFollowup) {
      streamNode.hidden = true;
      statusNode.textContent = `${error.message}`;
      return;
    }
    streamNode.hidden = true;
    renderRuleFallback(lines, activeProduct.unit, structuredNode, sceneValue());
    statusNode.textContent = `${error.message} 已切换为本地规则建议。`;
  }
}

function renderStructuredAnalysis(data, container) {
  container.replaceChildren();
  const heading = document.createElement("h4"); heading.textContent = "结论";
  const conclusionText = document.createElement("p"); conclusionText.textContent = data.conclusion;
  container.append(heading, conclusionText);
  const prosHeading = document.createElement("h4"); prosHeading.textContent = "各选项优缺点"; container.append(prosHeading);
  for (const item of data.pros || []) {
    const section = document.createElement("section");
    const title = document.createElement("strong"); title.textContent = item.offer;
    const advantages = document.createElement("p"); advantages.textContent = `优点：${(item.advantages || []).join("；") || "暂无"}`;
    const disadvantages = document.createElement("p"); disadvantages.textContent = `缺点：${(item.disadvantages || []).join("；") || "暂无"}`;
    section.append(title, advantages, disadvantages); container.append(section);
  }
  const riskHeading = document.createElement("h4"); riskHeading.textContent = "风险与待核实"; container.append(riskHeading);
  const risks = document.createElement("ul");
  for (const risk of data.risks || []) { const li = document.createElement("li"); li.textContent = risk; risks.append(li); }
  container.append(risks);
}

function renderRuleFallback(lines, unit, container, scene) {
  const best = lines.find((line) => line.bestUnit);
  const risks = [];
  if (lines.some((line) => line.offer.shipping === null)) risks.push("有报价运费待核对。");
  if (lines.some((line) => line.unverifiedSize)) risks.push("有赠品容量未核实，相关报价未参与单位成本排名。");
  if (lines.some((line) => !getRoom(line.offer).official)) risks.push("部分渠道标记为非官方直播间；页面数据不能验证商品真伪。");
  risks.push("页面没有保质期数据，送礼或囤货前应向商家核实。", "未计入会员价和平台券。", "报价为人工采集快照，非实时价格。");
  const data = {
    recommendation: best ? `${best.offer.name}当前折算单价最低，适合优先考虑单位成本的${scene}场景。` : "当前报价信息不足，先核对缺失数据。",
    conclusion: best ? `按代码计算的折算单价，${best.offer.name}最低：¥${best.unitCost.toFixed(2)}/${unit}。` : "可核对报价不足，暂时不能排序。",
    pros: lines.map((line) => ({ offer: line.offer.name, advantages: [line.unitCost === null ? "折算单价待核对" : `折算单价 ¥${line.unitCost.toFixed(2)}/${unit}`, `${getRoom(line.offer).official ? "官方标识" : "非官方标识"}`, line.offer.gifts.length ? `赠品：${line.offer.gifts.map((gift) => gift.name).join("、")}` : "没有赠品折算项"], disadvantages: [line.outlay === null ? "运费待核实" : "会员价与平台券未纳入", line.unverifiedSize ? "有赠品容量待核实" : "保质期信息缺失"] })),
    risks,
  };
  renderStructuredAnalysis(data, container);
}

roomList.addEventListener("focusin", (event) => {
  if (!event.target.matches(":focus-visible")) return;
  const component = event.target.closest("label") ?? event.target;
  if (component.getBoundingClientRect().bottom > dock.getBoundingClientRect().top - 8) {
    component.scrollIntoView({ behavior: "instant", block: "center" });
  }
});

roomList.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-toggle-offer]");
  if (checkbox) toggleOffer(checkbox.dataset.toggleOffer, checkbox.closest("[data-offer]").querySelector(".offer-photo"));
});

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-view-basket]")) {
    (activeProduct ? document.getElementById("selectionTitle") : searchInput).focus();
  }

  const remove = event.target.closest("[data-remove-offer]");
  if (remove) {
    toggleOffer(remove.dataset.removeOffer);
    (selection.querySelector("[data-remove-offer]") ?? document.getElementById("selectionTitle")).focus({ preventScroll: true });
  }

  if (event.target.closest("[data-open-compare]")) openReceipt();
  if (event.target.closest("[data-correct-product]")) {
    activeProduct = undefined; sourceOffer = undefined; selected.clear(); aiHistory = [];
    roomList.hidden = true; dock.hidden = true;
    showCandidates(products.filter((item) => offersForProduct(item.id).length), "请选择正确的商品；也可以修改搜索关键词。", searchInput.value);
    searchInput.focus();
  }
  if (event.target.closest("[data-close-dialog]") || event.target === dialog) dialog.close();
  if (event.target.closest("[data-return-to-search]")) {
    dialog.close();
    (activeProduct ? sectionTitle : searchInput).focus();
  }
});

receiptBody.addEventListener("change", (event) => {
  if (event.target.id === "giftMethod") {
    conversionMethod = event.target.value;
    dialog.close();
    renderRooms();
    openReceipt();
    return;
  }
  if (event.target.id !== "purchaseScene") return;
  selectedScene = event.target.value;
  requestAiAnalysis();
});
receiptBody.addEventListener("submit", (event) => {
  if (event.target.id !== "aiFollowupForm") return;
  event.preventDefault();
  const questionInput = document.getElementById("aiQuestion");
  const question = questionInput.value.trim();
  if (!question) { questionInput.focus(); return; }
  questionInput.value = "";
  requestAiAnalysis(question);
});

sort.addEventListener("change", () => {
  renderRooms();
  const label = sort.querySelector(":checked").closest("label").textContent.trim();
  status.textContent = `已${label}从高到低排序。当前已选 ${selected.size} 条机制。`;
});
officialOnly.addEventListener("change", renderRooms);
platformFilter.addEventListener("change", renderRooms);

const params = pageUrl.searchParams;
const query = params.get("q")?.trim() ?? "";
const linkedOffer = getOffer(params.get("offer"));
const product = getProduct(params.get("product"));
const suggestions = products.filter((item) => item.image && offersForProduct(item.id).length);
searchInput.value = query || product?.name || (linkedOffer && getProduct(linkedOffer.productId).name) || "";

if (linkedOffer && isAvailable(linkedOffer)) {
  revealProduct(getProduct(linkedOffer.productId), linkedOffer);
} else if (params.has("offer")) {
  searchInput.value = "";
  showCandidates(suggestions, "这个链接当前没有可选报价，可以试试以下商品。");
} else if (product && offersForProduct(product.id).length) {
  revealProduct(product);
} else if (query) {
  const result = searchProducts(query, pageUrl);
  const availableProducts = result.products.filter((item) => offersForProduct(item.id).length);
  if (availableProducts.length === 1) {
    revealProduct(availableProducts[0], result.offer);
  } else if (availableProducts.length > 1) {
    showCandidates(availableProducts, `找到 ${availableProducts.length} 件匹配商品，请选一件查看直播间报价。`, query);
  } else {
    showCandidates(suggestions, result.unrecognizedLink
      ? "未收录：正在解析直播间链接，并尝试读取分享标题。"
      : "未收录：没有精确匹配，正在尝试 AI 提取商品线索。");
    resolveShareLinks(query);
  }
} else {
  showCandidates(suggestions, "搜索商品，或点下方商品开始比价。");
}
