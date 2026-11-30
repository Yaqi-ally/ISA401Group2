import { offers, products, rooms } from "./demo-data.js";

const roomById = new Map(rooms.map((room) => [room.id, room]));
const offerById = new Map(offers.map((offer) => [offer.id, offer]));
const productById = new Map(products.map((product) => [product.id, product]));

export const getOffer = (id) => offerById.get(id);
export const getProduct = (id) => productById.get(id);
export const getRoom = (offer) => roomById.get(offer.roomId);
export const isAvailable = (offer) => offer.status === "available" && getRoom(offer).status === "active";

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
    for (const sharedUrl of sharedUrls) {
      let url;
      try {
        url = new URL(sharedUrl.replace(/[)\]）】,.;!?]+$/, ""));
      } catch {
        continue;
      }
      if (url.origin !== pageUrl.origin || !linkPaths.includes(url.pathname)) continue;
      const offer = getOffer(url.searchParams.get("offer"));
      if (offer && isAvailable(offer)) return { products: [getProduct(offer.productId)], offer };
    }
    return { products: [], unrecognizedLink: true };
  }

  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  const fullQuery = normalize(query);
  const exact = products.filter((product) => normalize(product.name) === fullQuery);
  if (exact.length) return { products: exact };
  return {
    products: words.length ? products.filter((product) => {
      const terms = [product.name, ...product.aliases].map(normalize);
      return words.every((word) => terms.some((term) => term.includes(word)));
    }) : [],
  };
}

export function offersForProduct(productId, sort = "heat") {
  return offers
    .filter((offer) => offer.productId === productId && isAvailable(offer))
    .sort((first, second) => {
      if (sort === "followers") return getRoom(second).followers - getRoom(first).followers;
      return (getRoom(second).heat ?? -1) - (getRoom(first).heat ?? -1);
    });
}

export function measureOffer(offer) {
  const purchasedSize = offer.itemSizes.reduce((total, size) => total + size, 0);
  const size = offer.gifts.reduce(
    (total, gift) => total + (gift.sameItemSize ?? 0) * gift.quantity,
    purchasedSize,
  );
  const outlay = offer.shipping === null ? null : offer.price + offer.shipping;
  const unverifiedSize = offer.gifts.some((gift) => gift.sameItemSize === null);
  const unitCost = outlay === null || unverifiedSize || size <= 0 ? null : outlay / size;
  return { size, purchasedSize, outlay, unitCost, unverifiedSize };
}

export function buildReceipt(selected) {
  const lines = selected.map((offer) => ({ offer, ...measureOffer(offer) }));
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
      distinctGifts: line.offer.gifts.filter((gift) => gift.sameItemSize === undefined && otherGiftCount(gift) === 1),
      difference: cheapest && line.outlay !== null && line.outlay > cheapest.outlay
        ? {
            offer: cheapest.offer,
            price: line.outlay - cheapest.outlay,
            size: line.unverifiedSize || cheapest.unverifiedSize ? null : line.size - cheapest.size,
          }
        : null,
      partialUnitRanking,
      partialOutlayRanking,
    }));
}
