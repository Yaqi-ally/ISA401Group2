export const products = [
  {
    id: "lamer-cream",
    name: "海蓝之谜奇迹面霜",
    aliases: ["海蓝之谜", "腊梅", "lamer", "奇迹面霜", "经典面霜"],
    image: "./assets/products/tb-t003.webp",
    category: "面霜",
    unit: "ml",
  },
  {
    id: "lancome-absolue",
    name: "兰蔻菁纯面霜",
    aliases: ["兰蔻", "菁纯", "精纯面霜", "菁纯面霜", "lancome"],
    image: "./assets/products/tb-t007.webp",
    category: "面霜",
    unit: "ml",
  },
  {
    id: "kerastase-oil",
    name: "卡诗黑钻护发精油",
    aliases: ["卡诗", "卡诗黑钻", "黑钻精油", "护发精油", "kerastase"],
    image: "./assets/cutouts-clear/tb-t031.webp",
    category: "护发精油",
    unit: "ml",
  },
  {
    id: "barrier-serum",
    name: "澄光屏障修护精华",
    aliases: ["澄光修护", "澄光精华", "橙光", "屏障精华", "屏障修护", "chengguang"],
    unit: "ml",
  },
  {
    id: "hydrating-serum",
    name: "澄光玻尿酸保湿精华",
    aliases: ["澄光保湿", "澄光精华", "橙光", "补水精华", "玻尿酸", "chengguang"],
    unit: "ml",
  },
];

export const rooms = [
  { id: "studio", name: "晚八美妆社", platform: "演示直播", heat: 8600, followers: 179000, status: "active" },
  { id: "lab", name: "桃汽试妆间", platform: "演示直播", heat: 12500, followers: 86000, status: "active" },
  { id: "shelf", name: "小夏的化妆台", platform: "演示直播", heat: 5300, followers: 124000, status: "active" },
  { id: "corner", name: "柚子美妆角", platform: "演示直播", heat: null, followers: 45000, status: "ended" },
];

export const offers = [
  {
    id: "lamer-starter", roomId: "studio", productId: "lamer-cream", name: "面霜尝鲜套装",
    itemSizes: [30], price: 1099, shipping: 0, status: "available",
    terms: "直播间领券后下单，赠品随主品发货。",
    gifts: [{ id: "lamer-mini-7", name: "同款面霜 7 ml", quantity: 1, sameItemSize: 7 }],
  },
  {
    id: "lamer-stock", roomId: "lab", productId: "lamer-cream", name: "面霜加量套装",
    itemSizes: [60], price: 1799, shipping: 0, status: "available",
    terms: "直播间直接下单，赠品随主品发货。",
    gifts: [{ id: "lamer-mini-7", name: "同款面霜 7 ml", quantity: 3, sameItemSize: 7 }],
  },
  {
    id: "lancome-starter", roomId: "lab", productId: "lancome-absolue", name: "菁纯面霜尝鲜套装",
    itemSizes: [30], price: 899, shipping: 0, status: "available",
    terms: "先领直播间券，再下单。",
    gifts: [{ id: "lancome-mini-5", name: "同款面霜 5 ml", quantity: 2, sameItemSize: 5 }],
  },
  {
    id: "lancome-travel", roomId: "shelf", productId: "lancome-absolue", name: "菁纯面霜随行套装",
    itemSizes: [60], price: 1499, shipping: 0, status: "available",
    terms: "套装直接下单，化妆包随机配色。",
    gifts: [
      { id: "lancome-mini-5", name: "同款面霜 5 ml", quantity: 3, sameItemSize: 5 },
      { id: "lancome-pouch", name: "随行化妆包", quantity: 1 },
    ],
  },
  {
    id: "kerastase-starter", roomId: "shelf", productId: "kerastase-oil", name: "精油入门套装",
    itemSizes: [75], price: 299, shipping: 0, status: "available",
    terms: "直播间直接下单。",
    gifts: [{ id: "kerastase-mini-15", name: "同款护发精油 15 ml", quantity: 1, sameItemSize: 15 }],
  },
  {
    id: "kerastase-refill", roomId: "studio", productId: "kerastase-oil", name: "精油双瓶套装",
    itemSizes: [75, 75], price: 539, shipping: 0, status: "available",
    terms: "拍下双瓶套装后使用直播间券。",
    gifts: [{ id: "kerastase-mini-15", name: "同款护发精油 15 ml", quantity: 2, sameItemSize: 15 }],
  },
  {
    id: "repair-starter", roomId: "studio", productId: "barrier-serum", name: "低门槛套装",
    itemSizes: [30], price: 259, shipping: 0, status: "available",
    terms: "直播间领券后下单，无会员或首单限制。",
    gifts: [{ id: "repair-mini-15", name: "同款修护精华 15 ml", quantity: 1, sameItemSize: 15 }],
  },
  {
    id: "repair-refill", roomId: "lab", productId: "barrier-serum", name: "囤货加量套装",
    itemSizes: [30], price: 289, shipping: 0, status: "available",
    terms: "直播间立减，赠品随主品一同发货。",
    gifts: [{ id: "repair-mini-7", name: "同款修护精华 7.5 ml", quantity: 3, sameItemSize: 7.5 }],
  },
  {
    id: "repair-travel", roomId: "lab", productId: "barrier-serum", name: "旅行随行套装",
    itemSizes: [30], price: 320, shipping: 0, status: "available",
    terms: "套装直接下单，化妆包随机配色。",
    gifts: [
      { id: "repair-mini-15", name: "同款修护精华 15 ml", quantity: 1, sameItemSize: 15 },
      { id: "pouch", name: "随行化妆包", quantity: 1 },
    ],
  },
  {
    id: "repair-mask", roomId: "shelf", productId: "barrier-serum", name: "面膜搭配套装",
    itemSizes: [30], price: 269, shipping: null, status: "available",
    terms: "部分地区需另付运费，费用以订单页为准。",
    gifts: [
      { id: "repair-mini-unknown", name: "同款修护精华小样（容量待核对）", quantity: 1, sameItemSize: null },
      { id: "mask", name: "保湿面膜", quantity: 2 },
    ],
  },
  {
    id: "repair-expired", roomId: "corner", productId: "barrier-serum", name: "上场直播专享套装",
    itemSizes: [30, 30], price: 299, shipping: 0, status: "ended",
    terms: "该场直播报价已结束。",
    gifts: [],
  },
  {
    id: "hydrating-trial", roomId: "studio", productId: "hydrating-serum", name: "保湿入门套装",
    itemSizes: [30], price: 199, shipping: 0, status: "available",
    terms: "直播间直接下单，无额外资格要求。",
    gifts: [{ id: "hydrating-mini-5", name: "同款保湿精华 5 ml", quantity: 2, sameItemSize: 5 }],
  },
];

export const snapshot = {
  label: "演示批次 01",
  date: "2026-11-30",
};
