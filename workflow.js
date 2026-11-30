import { products, snapshot } from "./demo-data.js";
import {
  buildReceipt, getOffer, getProduct, getRoom, isAvailable, measureOffer,
  offersForProduct, resultUrl, searchProducts,
} from "./comparison.js";

const MIN_SELECTION = 2;
const MAX_SELECTION = 3;
const pageUrl = new URL(window.location.href);
const selected = new Map();
const roomMoves = new WeakMap();
const pendingFlights = new Map();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let activeProduct;
let sourceOffer;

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
  const quote = measureOffer(offer);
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
      <details>
        <summary>查看下单条件</summary>
        <p>${escapeHtml(offer.terms)}</p>
        <p>运费：${offer.shipping === null ? "待核对" : offer.shipping === 0 ? "包邮" : money(offer.shipping)}</p>
      </details>
      <div class="demo-offer-actions">
        <a href="${escapeHtml(resultUrl({ offer: offer.id }, pageUrl))}" target="_blank" rel="noopener">演示商品链接 <span aria-hidden="true">↗</span><span class="demo-a11y">（新标签页）</span></a>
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
  return offersForProduct(activeProduct.id, sort.querySelector(":checked").value);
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
  summary.textContent = `${groups.size} 个模拟直播间 · ${matches.length} 条可选机制`;
  roomList.innerHTML = [...groups.values()].map((group) => {
    const room = getRoom(group[0]);
    return `<section class="demo-room" data-room-id="${escapeHtml(room.id)}" aria-labelledby="room-${escapeHtml(room.id)}">
      <header class="demo-room-heading">
        <div>
          <h3 id="room-${escapeHtml(room.id)}">${escapeHtml(room.name)}</h3>
          <p>模拟直播中</p>
        </div>
        <p>${room.heat === null ? "" : `热度 ${decimal.format(room.heat)} · `}粉丝 ${decimal.format(room.followers)}</p>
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
  document.title = `${product.name}｜LIVE OFFSET 同款比价`;
  document.getElementById("roomSortControl").hidden = false;
  roomList.hidden = false;
  dock.hidden = false;
  renderRooms();
}

function showCandidates(matches, message, query = "") {
  feedback.hidden = false;
  feedback.innerHTML = `<p>${escapeHtml(message)}</p>
    <ul class="demo-candidates">${matches.map((product) =>
      `<li><a class="demo-button" href="${escapeHtml(resultUrl({ product: product.id, ...(query && { q: query }) }, pageUrl))}">${escapeHtml(product.name)} <span aria-hidden="true">↗</span></a></li>`,
    ).join("")}</ul>`;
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
    notes.push(`比「${escapeHtml(offer.name)}」多付 ${money(price)}${volume}。`);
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
    const lines = buildReceipt([...selected.keys()].map(getOffer));
    const unit = escapeHtml(activeProduct.unit);
    receiptBody.innerHTML = `<article class="mechanism-paper workflow-paper">
      <header class="mechanism-paper-head">
        <div>
          <span>LIVE OFFSET / SAME ITEM</span>
          <h2 id="compareDialogTitle">同款比价小票</h2>
          <p class="paper-product">${escapeHtml(activeProduct.name)}</p>
          <p>${escapeHtml(snapshot.label)} · <time datetime="${snapshot.date}">${snapshot.date}</time> · 模拟报价</p>
        </div>
        <span class="mechanism-stamp">已比较 ${lines.length} 条机制</span>
      </header>
      ${receiptSummary(lines, unit)}
      ${receiptTable(lines, unit)}
      <footer class="mechanism-paper-foot">
        <span>单位成本 =（券后价 + 运费）÷（正装 + 已确认同款赠品量）</span>
        <button class="paper-back" type="button" data-return-to-search>← 返回调整选择</button>
      </footer>
    </article>`;
  }
  dialog.showModal();
  dialog.scrollTop = 0;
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
  if (event.target.closest("[data-close-dialog]") || event.target === dialog) dialog.close();
  if (event.target.closest("[data-return-to-search]")) {
    dialog.close();
    (activeProduct ? sectionTitle : searchInput).focus();
  }
});

sort.addEventListener("change", () => {
  reorderRooms();
  const label = sort.querySelector(":checked").closest("label").textContent.trim();
  status.textContent = `已${label}从高到低排序。当前已选 ${selected.size} 条机制。`;
});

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
  showCandidates(suggestions, "这个演示链接当前没有可选报价，可以试试以下商品。");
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
      ? "这个链接暂无演示报价，可以按商品名称搜索。"
      : "没有找到可比较的商品，可以缩短关键词，或试试以下商品。");
  }
} else {
  showCandidates(suggestions, "搜索商品，或点下方商品开始比价。");
}
