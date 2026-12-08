import { offers, products, rooms } from "./demo-data.js";

const roomById = new Map(rooms.map((room) => [room.id, room]));
const offerById = new Map(offers.map((offer) => [offer.id, offer]));
const productById = new Map(products.map((product) => [product.id, product]));

export const getOffer = (id) => offerById.get(id);
export const getProduct = (id) => productById.get(id);
export const getRoom = (offer) => roomById.get(offer.roomId);
export const isAvailable = (offer) => offer.status === "available" && getRoom(offer).status === "active";
export const giftEstimates = [
  { id: "lancome-pouch", name: "兰蔻随行化妆包", price: 39, basis: "同类收纳包参考价", updated: "2026-12-01" },
  { id: "pouch", name: "随行化妆包", price: 29, basis: "同类收纳包参考价", updated: "2026-12-01" },
  { id: "mask", name: "保湿面膜", price: 12, basis: "单片参考价", updated: "2026-12-01" },
];
export const giftEstimate = (gift) => giftEstimates.find((entry) => entry.id === gift.id)
  ?? (gift?.estimatedValue != null && gift?.name ? { name: gift.name, price: gift.estimatedValue, basis: "采集表估值", updated: "2026-12-07" } : undefined);

export function resultUrl(params, pageUrl) {
  const url = new URL("./results.html", pageUrl);
  url.search = new URLSearchParams(params).toString();
  return url.href;
}

function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function searchProducts(query, pageUrl) {
  const sitePath = new URL("./", pageUrl).pathname;
  const linkPaths = [sitePath, sitePath + "index.html", sitePath + "results.html"];
  const sharedUrls = query.match(/https?:\/\/[^\s<>"'，。；！？]+/gi) || [];
  if (sharedUrls.length) {
    const linkKey = (u) => u.origin + u.pathname.replace(/\/+$/, "");
    for (const sharedUrl of sharedUrls) {
      let url;
      try {
        url = new URL(sharedUrl.replace(/[)\]）】,.;!?]+$/, ""));
      } catch {
        continue;
      }
      if (url.origin !== pageUrl.origin || !linkPaths.includes(url.pathname)) continue;
      const offerId = url.searchParams.get("offer") || url.searchParams.get("id") || url.searchParams.get("itemId");
      const offer = getOffer(offerId) || offers.find((item) => item.platformProductId && item.platformProductId === offerId);
      if (offer && isAvailable(offer)) return { products: [getProduct(offer.productId)], offer };
    }
    // 平台商品链接（淘宝/抖音短链等）：按“协议+域名+路径”匹配商品档案，追踪参数不参与比较
    for (const sharedUrl of sharedUrls) {
      let url;
      try {
        url = new URL(sharedUrl.replace(/[)\]）】,.;!?]+$/, ""));
      } catch {
        continue;
      }
      const hit = products.find((product) => (product.platformLinks || []).some((link) => {
        try {
          return linkKey(new URL(link)) === linkKey(url);
        } catch {
          return false;
        }
      }));
      if (hit) return { products: [hit] };
    }
  }

  const titleText = query.replace(/https?:\/\/[^\s<>“”"'，。；！？]+/gi, " ")
    .replace(/\b(?:淘口令|复制这条消息|打开淘宝|打开链接|长按复制)\b/g, " ")
    .replace(/\$[^$]{2,80}\$/g, " ").replace(/口令[:：]?\s*[A-Za-z0-9_-]{6,}/g, " ");
  const words = titleText.trim().split(/\s+/).map(normalize).filter((word) => word.length > 1);
  const fullQuery = normalize(titleText);
  const exact = products.filter((product) => normalize(product.name) === fullQuery);
  if (exact.length) return { products: exact };
  const ranked = words.length ? products.map((product) => {
      const terms = [product.name, ...product.aliases].map(normalize);
      const matched = words.filter((word) => terms.some((term) => term.includes(word)));
      return { product, score: matched.length / words.length };
    }).filter((result) => result.score >= 0.34).sort((a, b) => b.score - a.score) : [];
  return { products: ranked.map((result) => result.product), unrecognizedLink: sharedUrls.length > 0 };
}

export function offersForProduct(productId, sort = "heat", method = "equivalent") {
  return offers
    .filter((offer) => offer.productId === productId && isAvailable(offer))
    .sort((first, second) => {
      const a = measureOffer(first, method);
      const b = measureOffer(second, method);
      if (sort === "unit") return (a.unitCost ?? Infinity) - (b.unitCost ?? Infinity);
      if (sort === "price") return (a.outlay ?? Infinity) - (b.outlay ?? Infinity);
      if (sort === "heat") return (heatRate(second) ?? -1) - (heatRate(first) ?? -1);
      return (getRoom(second).followers ?? 0) - (getRoom(first).followers ?? 0);
    });
}

export function heatRate(offer) {
  const room = getRoom(offer);
  return Number.isFinite(offer.buyers) && Number.isFinite(room.online) && room.online > 0
    ? offer.buyers / room.online * 100 : null;
}

export function measureOffer(offer, method = "equivalent") {
  const purchasedSize = offer.itemSizes.reduce((total, size) => total + size, 0);
  const otherGifts = offer.gifts.filter((gift) => !gift.sameItemSize);
  const otherGiftValue = otherGifts.reduce((total, gift) => total + (giftEstimate(gift)?.price ?? gift.estimatedValue ?? 0) * gift.quantity, 0);
  const otherGiftSize = otherGifts.reduce((total, gift) => total + (gift.equivalentSize ?? 0) * gift.quantity, 0);
  const size = offer.gifts.reduce(
    (total, gift) => total + (gift.sameItemSize ?? (method === "equivalent" ? gift.equivalentSize ?? 0 : 0)) * gift.quantity,
    purchasedSize,
  );
  const outlay = offer.shipping === null ? null : offer.price + offer.shipping;
  // 与导入器口径一致：仅“完全无法核实”的赠品（无同款容量也无估值）阻塞单价
  const unverifiedSize = offer.gifts.some((gift) => gift.sameItemSize === null && gift.estimatedValue == null);
  const effectiveOutlay = outlay === null ? null : Math.max(0, outlay - (method === "deduct" ? otherGiftValue : 0));
  const unitCost = effectiveOutlay === null || unverifiedSize || size <= 0 ? null : effectiveOutlay / size;
  return { size, purchasedSize, otherGiftSize, otherGiftValue, effectiveOutlay, outlay, unitCost, unverifiedSize };
}

export function buildReceipt(selected, method = "equivalent") {
  const lines = selected.map((offer) => ({ offer, ...measureOffer(offer, method) }));
  const verifiedUnitCosts = lines.filter((line) => line.unitCost !== null);
  const verifiedOutlays = lines.filter((line) => line.outlay !== null);
  const bestUnit = Math.min(...verifiedUnitCosts.map((line) => line.unitCost));
  const lowestOutlay = Math.min(...verifiedOutlays.map((line) => line.outlay));
  const cheapest = verifiedOutlays.find((line) => line.outlay === lowestOutlay);
  const verifiedSizes = lines.filter((line) => !line.unverifiedSize).map((line) => line.size);
  const highestSize = Math.max(...verifiedSizes);
  const sizeVaries = verifiedSizes.some((size) => size < highestSize);
  const partialUnitRanking = verifiedUnitCosts.length < lines.length;
  const partialOutlayRanking = verifiedOutlays.length < lines.length;
  const otherGiftCount = (gift) => lines.filter((line) => line.offer.gifts.some((item) => item.id === gift.id)).length;

  return lines
    .sort((first, second) => (first.unitCost ?? Infinity) - (second.unitCost ?? Infinity) || first.offer.price - second.offer.price)
    .map((line) => ({
      ...line,
      bestUnit: verifiedUnitCosts.length >= 2 && line.unitCost === bestUnit,
      lowestOutlay: verifiedOutlays.length >= 2 && line.outlay === lowestOutlay,
      highestSize: sizeVaries && !line.unverifiedSize && line.size === highestSize,
      distinctGifts: line.offer.gifts.filter((gift) => !gift.sameItemSize && otherGiftCount(gift) === 1),
      difference: cheapest && line.outlay !== null && line.outlay > cheapest.outlay
        ? {
            offer: cheapest.offer,
            price: line.outlay - cheapest.outlay,
            size: line.unverifiedSize || cheapest.unverifiedSize ? null : line.size - cheapest.size,
            basePrice: line.offer.price - cheapest.offer.price,
            sameSampleSize: line.offer.gifts.reduce((sum, gift) => sum + (gift.sameItemSize ?? 0) * gift.quantity, 0)
              - cheapest.offer.gifts.reduce((sum, gift) => sum + (gift.sameItemSize ?? 0) * gift.quantity, 0),
            otherGiftValue: line.otherGiftValue - cheapest.otherGiftValue,
            otherGiftSize: line.otherGiftSize - cheapest.otherGiftSize,
          }
        : null,
      partialUnitRanking,
      partialOutlayRanking,
    }));
}
