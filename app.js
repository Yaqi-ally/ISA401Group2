import { offers, products } from "./demo-data.js";
import { getRoom, heatRate, isAvailable, measureOffer, offersForProduct, resultUrl } from "./comparison.js";

const pageUrl = new URL(window.location.href);
const legacyOffer = pageUrl.searchParams.get("offer");
if (legacyOffer) window.location.replace(resultUrl({ offer: legacyOffer }, pageUrl));

const currentOffers = offers.filter(isAvailable);
document.getElementById("demoOfferCount").textContent = currentOffers.length;
document.getElementById("demoRoomCount").textContent = new Set(currentOffers.map((offer) => offer.roomId)).size;
document.getElementById("demoGiftCount").textContent = currentOffers.filter((offer) => offer.gifts.length).length;

const shelf = document.getElementById("shelfProducts");
const catalogProducts = products.filter((item) => currentOffers.some((offer) => offer.productId === item.id));
const category = document.getElementById("catalogCategory");
const brand = document.getElementById("catalogBrand");
const platform = document.getElementById("catalogPlatform");
const priceRange = document.getElementById("catalogPrice");
const order = document.getElementById("catalogSort");
const categories = [...new Set(catalogProducts.map((p) => p.category))];
const brands = [...new Set(catalogProducts.map((p) => p.brand || p.aliases[0]))];
const platforms = [...new Set(currentOffers.map((offer) => getRoom(offer).platform))];
for (const value of categories) category.add(new Option(value, value));
for (const value of brands) brand.add(new Option(value, value));
for (const value of platforms) platform.add(new Option(value, value));

function productStats(product) {
  const listings = offersForProduct(product.id);
  const measured = listings.map((offer) => ({ offer, ...measureOffer(offer) }));
  const priced = measured.filter((entry) => entry.unitCost !== null);
  return {
    listings: measured,
    minUnit: priced.length ? Math.min(...priced.map((entry) => entry.unitCost)) : null,
    spread: measured.length ? Math.max(...measured.map((entry) => entry.offer.price)) - Math.min(...measured.map((entry) => entry.offer.price)) : 0,
    heat: Math.max(0, ...listings.map((offer) => heatRate(offer) ?? 0)),
  };
}

function makeProductCard(product, list) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  const stats = productStats(product);
  const sizes = [...new Set(stats.listings.flatMap(({ offer }) => offer.itemSizes))];
  link.href = resultUrl({ product: product.id }, pageUrl);

  const image = document.createElement("img");
  image.src = product.image || "./assets/products/tb-t003.webp";
  image.alt = "";
  image.loading = "lazy";

  const description = document.createElement("div");
  const category = document.createElement("small");
  category.textContent = `${product.brand || product.aliases[0]} · ${product.category}`;
  const name = document.createElement("strong"); name.textContent = product.name;
  const meta = document.createElement("small");
  meta.textContent = `规格 ${sizes.join("/")}${product.unit} · 最低折算单价 ${stats.minUnit === null ? "待核对" : `¥${stats.minUnit.toFixed(2)}/${product.unit}`} · ${stats.listings.length} 个直播间 · ◉ 演示直播`;
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";
  description.append(category, name, meta, arrow);
  link.append(image, description);
  item.append(link);
  list.append(item);
}

function renderCatalog() {
  const [minPrice, maxPrice] = priceRange.value === "全部" ? [0, Infinity] : priceRange.value.split("-").map(Number);
  const filtered = catalogProducts.filter((product) => {
    const stats = productStats(product);
    return (category.value === "全部" || product.category === category.value)
      && (brand.value === "全部" || (product.brand || product.aliases[0]) === brand.value)
      && (platform.value === "全部" || stats.listings.some(({ offer }) => getRoom(offer).platform === platform.value))
      && stats.listings.some(({ offer }) => offer.price >= minPrice && offer.price <= maxPrice);
  });
  filtered.sort((a, b) => {
    const aa = productStats(a), bb = productStats(b);
    if (order.value === "unit") return (aa.minUnit ?? Infinity) - (bb.minUnit ?? Infinity);
    if (order.value === "spread") return bb.spread - aa.spread;
    return bb.heat - aa.heat;
  });
  shelf.replaceChildren(); filtered.forEach((product) => makeProductCard(product, shelf));
}
for (const control of [category, brand, platform, priceRange, order]) control.addEventListener("change", renderCatalog);
renderCatalog();
for (const value of categories) {
  const link = document.createElement("a"); link.href = "#offers"; link.textContent = value;
  link.addEventListener("click", () => { category.value = value; renderCatalog(); });
  document.getElementById("categoryEntrances").append(link);
}
const best = [...catalogProducts].sort((a, b) => (productStats(a).minUnit ?? Infinity) - (productStats(b).minUnit ?? Infinity))[0];
const popular = [...catalogProducts].sort((a, b) => productStats(b).heat - productStats(a).heat)[0];
if (best) makeProductCard(best, document.getElementById("bestValueProducts"));
if (popular) makeProductCard(popular, document.getElementById("popularProducts"));

const form = document.getElementById("offerSearchForm");
const input = form.elements.q;
form.querySelector(".demo-examples").addEventListener("click", (event) => {
  const button = event.target.closest("[data-search-example]");
  if (!button) return;
  input.value = button.dataset.searchExample === "link"
    ? `【演示商品】澄光屏障修护精华 ${resultUrl({ offer: "repair-refill" }, pageUrl)}`
    : button.dataset.searchExample;
  form.requestSubmit();
});

function stickerOutline(image) {
  const canvas = document.createElement("canvas");
  canvas.height = 128;
  canvas.width = Math.round(canvas.height * image.naturalWidth / image.naturalHeight);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const outline = [];
  for (let y = 0; y < height; y += 1) {
    // The first and last opaque runs capture the limits without counting stray pixels.
    let left = width;
    let right = -1;
    for (let x = 1; x < width - 1; x += 1) {
      const alpha = (y * width + x) * 4 + 3;
      if (data[alpha - 4] < 100 || data[alpha] < 100 || data[alpha + 4] < 100) continue;
      left = Math.min(left, x);
      right = x;
    }
    if (right >= 0) {
      const row = (y + 0.5) / height - 0.5;
      outline.push([(left - 0.5 - width / 2) / height, row], [(right + 1.5 - width / 2) / height, row]);
    }
  }
  return outline;
}

function bindHeroDrag() {
  const tray = document.querySelector("[data-tray-interior]");
  const items = [...tray.querySelectorAll("[data-drag-item]")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const outlines = new Map();
  const drops = new WeakMap();
  const wiggles = new WeakMap();
  const steps = new Map([
    ["ArrowLeft", [-1, 0]], ["ArrowRight", [1, 0]],
    ["ArrowUp", [0, -1]], ["ArrowDown", [0, 1]],
  ]);
  const angles = new Map(items.map((item) => [
    item, parseFloat(getComputedStyle(item).getPropertyValue("--tray-angle")),
  ]));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const radians = (degrees) => degrees * Math.PI / 180;
  let radius = 0;
  let topLayer = items.length;
  let drag;

  function fit(item, x, y, turn = 0, scale = 1) {
    const { clientWidth: width, clientHeight: height } = tray;
    const itemHeight = item.offsetHeight;
    const halfRatio = item.offsetWidth / (2 * itemHeight);
    const outline = outlines.get(item) ?? [
      [-halfRatio, -0.5], [halfRatio, -0.5],
      [halfRatio, 0.5], [-halfRatio, 0.5],
    ];
    const angle = radians(angles.get(item) + turn);
    const cos = Math.cos(angle) * itemHeight * scale;
    const sin = Math.sin(angle) * itemHeight * scale;
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    const points = outline.map(([u, v]) => {
      const px = u * cos - v * sin;
      const py = u * sin + v * cos;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
      return [px, py];
    });
    const gap = 2;
    const minX = gap - left;
    const maxX = width - gap - right;
    const minY = gap - top;
    const maxY = height - gap - bottom;
    let cx = clamp(x, minX, maxX);
    let cy = clamp(y, minY, maxY);

    // At a curved corner, slide the visible edge inward along the rim's normal.
    if (radius > gap && (cx + left < radius || cx + right > width - radius)
      && (cy + top < radius || cy + bottom > height - radius)) {
      let correctionX = 0;
      let correctionY = 0;
      let largest = 0;
      for (const [px, py] of points) {
        const localX = cx + px;
        const localY = cy + py;
        const dx = localX - clamp(localX, radius, width - radius);
        const dy = localY - clamp(localY, radius, height - radius);
        const distance = Math.hypot(dx, dy);
        const outside = distance - (radius - gap);
        if (outside <= largest) continue;
        largest = outside;
        correctionX = dx * outside / distance;
        correctionY = dy * outside / distance;
      }
      cx = clamp(cx - correctionX, minX, maxX);
      cy = clamp(cy - correctionY, minY, maxY);
    }
    return { x: cx, y: cy, turn, scale, wallX: x - cx, wallY: y - cy };
  }

  function paint(item, pose) {
    const { clientWidth, clientHeight } = tray;
    item.style.setProperty("--tray-x", `${pose.x / clientWidth * 100}%`);
    item.style.setProperty("--tray-y", `${pose.y / clientHeight * 100}%`);
    item.style.setProperty("--tray-turn", `${pose.turn}deg`);
    item.style.setProperty("--tray-scale", pose.scale);
  }

  function keepItemsInside() {
    if (!tray.clientWidth || !tray.clientHeight) return;
    radius = parseFloat(getComputedStyle(tray).borderTopLeftRadius);
    for (const item of items) {
      if (item === drag?.item || drops.has(item)) continue;
      paint(item, fit(item, item.offsetLeft, item.offsetTop));
    }
  }

  function cancelDrop(item) {
    const frame = drops.get(item);
    if (frame === undefined) return;
    cancelAnimationFrame(frame);
    drops.delete(item);
  }

  function liftToFront(item) {
    item.style.setProperty("--tray-layer", ++topLayer);
  }

  function nearbyItem(item) {
    const bounds = item.getBoundingClientRect();
    let neighbor;
    let strongestOverlap = 0.12;
    for (const candidate of items) {
      if (candidate === item) continue;
      const other = candidate.getBoundingClientRect();
      const sharedWidth = Math.max(0, Math.min(bounds.right, other.right) - Math.max(bounds.left, other.left));
      const sharedHeight = Math.max(0, Math.min(bounds.bottom, other.bottom) - Math.max(bounds.top, other.top));
      const overlap = sharedWidth * sharedHeight / Math.min(bounds.width * bounds.height, other.width * other.height);
      if (overlap > strongestOverlap) {
        strongestOverlap = overlap;
        neighbor = candidate;
      }
    }
    return neighbor;
  }

  function showContact(pose, force) {
    if (force <= 0) {
      tray.classList.remove("is-rim-pressed");
      return;
    }
    const horizontal = Math.abs(pose.wallX) >= Math.abs(pose.wallY);
    tray.dataset.rimSide = horizontal ? (pose.wallX < 0 ? "left" : "right") : (pose.wallY < 0 ? "top" : "bottom");
    const along = horizontal ? pose.y / tray.clientHeight : pose.x / tray.clientWidth;
    tray.style.setProperty("--rim-contact-position", `${along * 100}%`);
    tray.style.setProperty("--rim-contact-strength", 0.25 + force * 0.65);
    tray.classList.add("is-rim-pressed");
  }

  tray.addEventListener("pointerdown", (event) => {
    const item = event.target.closest("[data-drag-item]");
    if (!item || drag || event.button !== 0) return;
    event.preventDefault();
    const bounds = tray.getBoundingClientRect();
    const x = item.offsetLeft;
    const y = item.offsetTop;
    cancelDrop(item);
    wiggles.get(item)?.cancel();
    const pose = fit(item, x, y, 0, reduceMotion.matches ? 1 : 1.025);
    drag = {
      item, pointerId: event.pointerId, pose,
      grabX: event.clientX - bounds.left - pose.x,
      grabY: event.clientY - bounds.top - pose.y,
      lastX: event.clientX,
      moved: false,
    };
    paint(item, pose);
    liftToFront(item);
    item.classList.add("is-dragging");
    item.setPointerCapture(event.pointerId);
  });

  tray.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    const { item, grabX, grabY, lastX } = drag;
    const bounds = tray.getBoundingClientRect();
    const x = event.clientX - bounds.left - grabX;
    const y = event.clientY - bounds.top - grabY;
    drag.moved ||= Math.abs(x - drag.pose.x) + Math.abs(y - drag.pose.y) > 2;
    const still = reduceMotion.matches;
    const freeTurn = still ? 0 : clamp((event.clientX - lastX) * 0.38, -5, 5);
    const freeScale = still ? 1 : 1.025;
    const first = fit(item, x, y, freeTurn, freeScale);
    const force = clamp(Math.hypot(first.wallX, first.wallY) / 34, 0, 1);
    const direction = Math.sign(Math.abs(first.wallX) >= Math.abs(first.wallY) ? first.wallX : -first.wallY);
    const turn = still ? 0 : freeTurn * (1 - force) + direction * force * 9;
    drag.pose = fit(item, x, y, turn, still ? 1 : freeScale - force * 0.035);
    paint(item, drag.pose);
    showContact(first, force);
    drag.lastX = event.clientX;
  });

  function settle(event) {
    if (event.pointerId !== drag?.pointerId) return;
    const { item, moved, pose } = drag;
    drag = undefined;
    item.classList.remove("is-dragging");
    showContact(pose, 0);
    const wallDistance = Math.hypot(pose.wallX, pose.wallY);
    const kick = reduceMotion.matches ? 0 : Math.min(wallDistance, 7);
    const rim = fit(item, pose.x + pose.wallX, pose.y + pose.wallY);
    const finish = wallDistance > 0 ? fit(item,
      rim.x - pose.wallX / wallDistance * kick,
      rim.y - pose.wallY / wallDistance * kick,
    ) : rim;
    if (reduceMotion.matches) {
      paint(item, finish);
      return;
    }

    const started = performance.now();
    function rebound(now) {
      const time = clamp((now - started) / 280, 0, 1);
      const spring = Math.exp(-5.5 * time) * Math.cos(time * 8.7);
      paint(item, time === 1 ? fit(item, finish.x, finish.y) : fit(item,
        finish.x + (pose.x - finish.x) * spring,
        finish.y + (pose.y - finish.y) * spring,
        pose.turn * spring,
        1 + (pose.scale - 1) * spring - Math.sin(Math.PI * time) * 0.014,
      ));
      if (time < 1) drops.set(item, requestAnimationFrame(rebound));
      else drops.delete(item);
    }
    drops.set(item, requestAnimationFrame(rebound));

    const neighbor = moved && nearbyItem(item);
    if (neighbor && !drops.has(neighbor)) {
      wiggles.get(neighbor)?.cancel();
      wiggles.set(neighbor, neighbor.querySelector("img").animate([
        { transform: "none" },
        { transform: "rotate(1.3deg) scale(.97)", offset: 0.32 },
        { transform: "rotate(-.5deg) scale(.989)", offset: 0.68 },
        { transform: "none" },
      ], { duration: 240, easing: "ease-out" }));
    }
  }

  tray.addEventListener("pointerup", settle);
  tray.addEventListener("pointercancel", settle);
  tray.addEventListener("lostpointercapture", settle);
  tray.addEventListener("keydown", (event) => {
    const item = event.target.closest("[data-drag-item]");
    const step = steps.get(event.key);
    if (!item || !step || drag) return;
    event.preventDefault();
    cancelDrop(item);
    liftToFront(item);
    paint(item, fit(item, item.offsetLeft + step[0] * 12, item.offsetTop + step[1] * 12));
  });

  for (const item of items) {
    const image = item.querySelector("img");
    image.decode().then(() => {
      const outline = stickerOutline(image);
      if (outline.length) outlines.set(item, outline);
      keepItemsInside();
    }).catch(() => {
      // Keep the item's rectangular bounds if its artwork cannot be measured.
    });
  }
  keepItemsInside();
  new ResizeObserver(keepItemsInside).observe(tray);
}

function bindReveal() {
  const revealItems = document.querySelectorAll(".reveal");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 },
  );
  revealItems.forEach((item) => observer.observe(item));
}

bindHeroDrag();
bindReveal();
