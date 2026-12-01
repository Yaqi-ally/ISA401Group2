export const products = [
  {
    id: "lamer-cream",
    name: "海蓝之谜奇迹面霜",
    aliases: ["海蓝之谜", "腊梅", "lamer", "奇迹面霜", "经典面霜"],
    image: "./assets/products/tb-t003.webp",
    category: "面霜",
    brand: "海蓝之谜",
    unit: "ml",
  },
  {
    id: "lancome-absolue",
    name: "兰蔻菁纯面霜",
    aliases: ["兰蔻", "菁纯", "精纯面霜", "菁纯面霜", "lancome"],
    image: "./assets/products/tb-t007.webp",
    category: "面霜",
    brand: "兰蔻",
    unit: "ml",
  },
  {
    id: "kerastase-oil",
    name: "卡诗黑钻护发精油",
    aliases: ["卡诗", "卡诗黑钻", "黑钻精油", "护发精油", "kerastase"],
    image: "./assets/cutouts-clear/tb-t031.webp",
    category: "护发精油",
    brand: "卡诗",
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
  { id: "ysl-lip", name: "YSL 莹亮纯魅唇膏", aliases: ["圣罗兰口红", "YSL唇膏", "莹亮唇膏", "ysl lipstick"], image: "./assets/products/tb-t008.webp", category: "唇妆", brand: "YSL", unit: "g" },
  { id: "nars-foundation", name: "NARS 超方瓶粉底液", aliases: ["NARS粉底", "超方瓶", "纳斯粉底液"], image: "./assets/products/tb-t021.webp", category: "底妆", brand: "NARS", unit: "ml" },
  { id: "estee-foundation", name: "雅诗兰黛持妆粉底液", aliases: ["DW粉底液", "雅诗兰黛粉底", "持妆粉底"], image: "./assets/products/tb-t104.webp", category: "底妆", brand: "雅诗兰黛", unit: "ml" },
  { id: "ysl-cushion", name: "YSL 恒久气垫", aliases: ["圣罗兰气垫", "YSL气垫", "恒久气垫"], image: "./assets/products/tb-t132.webp", category: "底妆", brand: "YSL", unit: "g" },
  { id: "nars-blush", name: "NARS 腮红", aliases: ["纳斯腮红", "NARS单色腮红"], image: "./assets/products/tb-t136.webp", category: "彩妆", brand: "NARS", unit: "g" },
  { id: "bobbi-lip", name: "Bobbi Brown 晶亮润色唇膏", aliases: ["芭比波朗唇膏", "Bobbi Brown口红", "晶亮唇膏"], image: "./assets/products/tb-t008.webp", category: "唇妆", brand: "Bobbi Brown", unit: "g" },
  { id: "byredo-perfume", name: "Byredo Super Cedar 淡香精", aliases: ["Byredo超级雪松", "超级雪松", "Super Cedar"], image: "./assets/products/tb-t031.webp", category: "香水", brand: "Byredo", unit: "ml" },
  { id: "adp-cologne", name: "Acqua di Parma 克罗尼亚古龙水", aliases: ["帕尔玛之水", "克罗尼亚", "Acqua di Parma"], image: "./assets/products/tb-t104.webp", category: "香水", brand: "Acqua di Parma", unit: "ml" },
  { id: "nars-concealer", name: "NARS 遮瑕蜜", aliases: ["纳斯遮瑕", "NARS遮瑕液", "遮瑕蜜"], image: "./assets/products/tb-t021.webp", category: "底妆", brand: "NARS", unit: "ml" },
  { id: "la-mer-eye", name: "海蓝之谜浓缩修护眼霜", aliases: ["海蓝之谜眼霜", "腊梅眼霜", "浓缩眼霜"], image: "./assets/products/tb-t007.webp", category: "眼部护理", brand: "海蓝之谜", unit: "ml" },
  { id: "kerastase-shampoo", name: "卡诗黑钻凝时洗发水", aliases: ["卡诗洗发水", "黑钻洗发水", "卡诗洗发露"], image: "./assets/products/tb-t031.webp", category: "洗护", brand: "卡诗", unit: "ml" },
  { id: "lancome-serum", name: "兰蔻小黑瓶精华肌底液", aliases: ["兰蔻小黑瓶", "小黑瓶精华", "Advanced Genifique"], image: "./assets/products/tb-t007.webp", category: "精华", brand: "兰蔻", unit: "ml" },
  { id: "nars-powder", name: "NARS 裸光蜜粉饼", aliases: ["纳斯蜜粉饼", "NARS定妆粉", "裸光蜜粉"], image: "./assets/products/tb-t136.webp", category: "彩妆", brand: "NARS", unit: "g" },
];

export const rooms = [
  { id: "studio", name: "晚八美妆社", platform: "淘宝直播", online: 12000, heat: 8600, followers: 179000, status: "active", official: false },
  { id: "lab", name: "桃汽品牌专场", platform: "抖音直播", online: 20000, heat: 12500, followers: 86000, status: "active", official: true },
  { id: "shelf", name: "小夏的化妆台", platform: "小红书直播", online: 6300, heat: 5300, followers: 124000, status: "active", official: false },
  { id: "corner", name: "柚子美妆角", platform: "快手直播", online: 4100, heat: null, followers: 45000, status: "ended", official: false },
  { id: "flagship", name: "品牌旗舰直播间", platform: "淘宝直播", online: 18500, followers: 560000, status: "active", official: true },
  { id: "beauty", name: "周末美妆研究所", platform: "抖音直播", online: 9800, followers: 213000, status: "active", official: false },
  { id: "select", name: "精选好物直播间", platform: "小红书直播", online: 7600, followers: 142000, status: "active", official: false },
  { id: "mall", name: "品牌自营直播间", platform: "京东直播", online: 5300, followers: 98000, status: "active", official: true },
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
      { id: "lancome-pouch", name: "随行化妆包", quantity: 1, equivalentSize: 0.5 },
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
      { id: "pouch", name: "随行化妆包", quantity: 1, equivalentSize: 0.4 },
    ],
  },
  {
    id: "repair-mask", roomId: "shelf", productId: "barrier-serum", name: "面膜搭配套装",
    itemSizes: [30], price: 269, shipping: null, status: "available",
    terms: "部分地区需另付运费，费用以订单页为准。",
    gifts: [
      { id: "repair-mini-unknown", name: "同款修护精华小样（容量待核对）", quantity: 1, sameItemSize: null },
      { id: "mask", name: "保湿面膜", quantity: 2, equivalentSize: 3 },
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

// 扩展的合成报价集：每件新增商品分配三个不同平台/渠道的报价，方便演示筛选与横向比较。
const generatedSeeds = [
  ["ysl-lip", 3.2, 399], ["nars-foundation", 30, 520], ["estee-foundation", 30, 480],
  ["ysl-cushion", 14, 610], ["nars-blush", 4.8, 330], ["bobbi-lip", 3.5, 360],
  ["byredo-perfume", 50, 1280], ["adp-cologne", 75, 1050], ["nars-concealer", 6, 290],
  ["la-mer-eye", 15, 1850], ["kerastase-shampoo", 250, 390], ["lancome-serum", 30, 890],
  ["nars-powder", 10, 380],
];
const generatedRooms = ["beauty", "flagship", "select"];
for (const [productId, size, listPrice] of generatedSeeds) {
  const product = products.find((item) => item.id === productId);
  for (let index = 0; index < generatedRooms.length; index += 1) {
    const roomId = generatedRooms[index];
    const ratio = [0.78, 0.91, 0.84][index];
    const quantity = index === 1 ? 2 : 1;
    const unitSize = index === 1 ? size : size * (index === 2 ? 1.25 : 1);
    const miniSize = Number((size * 0.1).toFixed(2));
    offers.push({
      id: `${productId}-${["deal", "bundle", "gift"][index]}`,
      platformProductId: `demo-${productId}`,
      roomId,
      productId,
      name: ["直播尝鲜装", "品牌加量组合", "人气赠礼套装"][index],
      itemSizes: Array.from({ length: quantity }, () => unitSize),
      price: Math.round(listPrice * ratio),
      shipping: index === 2 ? 8 : 0,
      status: "available",
      terms: ["演示券后价，无会员资格限制。", "演示组合装，赠品随主品发货。", "演示活动报价，具体优惠以结算页为准。"][index],
      gifts: [{ id: `${productId}-mini-${index}`, name: `同款${product.name} ${miniSize}${product.unit} 小样`, quantity: index + 1, sameItemSize: miniSize }],
    });
  }
}

export const snapshot = {
  label: "演示批次 01",
  date: "2026-11-30",
};

// 合成观看/购买计数仅用于界面演示，不代表真实直播数据。
offers.forEach((offer, index) => { offer.buyers = 240 + index * 83; });
