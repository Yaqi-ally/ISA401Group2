import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4173);
const apiKey = process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
const baseUrl = (process.env.AI_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "");
const model = process.env.AI_MODEL || "deepseek-chat";
const windows = new Map();
const resultCache = new Map();
const CACHE_MS = 5 * 60_000;
const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".webp":"image/webp", ".woff2":"font/woff2", ".ttf":"font/ttf", ".svg":"image/svg+xml" };

function send(res, status, value) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" });
  res.end(JSON.stringify(value));
}
function event(res, name, value) { res.write(`event: ${name}\ndata: ${JSON.stringify(value)}\n\n`); }
function startEvents(res) {
  res.writeHead(200, { "Content-Type":"text/event-stream; charset=utf-8", "Cache-Control":"no-cache, no-transform", Connection:"keep-alive", "X-Accel-Buffering":"no" });
}
function validAnalysis(value) {
  return value && typeof value.recommendation === "string" && typeof value.conclusion === "string"
    && Array.isArray(value.pros) && value.pros.every((item) => item && typeof item.offer === "string" && Array.isArray(item.advantages) && Array.isArray(item.disadvantages))
    && Array.isArray(value.risks) && value.risks.every((item) => typeof item === "string");
}

async function body(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 24_000) throw new Error("请求内容过大");
  }
  return JSON.parse(raw || "{}");
}

async function analyze(req, res) {
  const ip = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (windows.get(ip) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 8) return send(res, 429, { error: "请求过于频繁，请稍后再试。" });
  recent.push(now); windows.set(ip, recent);
  let input;
  try { input = await body(req); } catch { startEvents(res); event(res,"error",{error:"请求格式无效。"}); return res.end(); }
  if (!Array.isArray(input.offers) || input.offers.length < 2 || input.offers.length > 3) { startEvents(res); event(res,"error",{error:"需要提供 2 到 3 条同款报价。"}); return res.end(); }
  const history = Array.isArray(input.history) ? input.history.slice(-8) : [];
  const cacheKey = JSON.stringify({ model, scene: input.scene, question: input.question, history, product: input.product, giftMethod: input.giftMethod, offers: input.offers });
  const cached = resultCache.get(cacheKey);
  startEvents(res);
  if (cached && Date.now() - cached.time < CACHE_MS) { event(res,"status",{message:"使用 5 分钟内的缓存结果"}); event(res,"done",cached.value); return res.end(); }
  if (!apiKey) { event(res,"error",{error:"尚未设置 DEEPSEEK_API_KEY。请按 README 配置后重启服务。"}); return res.end(); }

  const instructions = "你是谨慎、客观的直播购物比价助手。只依据给定 JSON；绝不可改写/推算/编造关键数字，数字由程序计算。分析性价比、赠品实用性、渠道可靠性（只按 official 字段表述，不推断真假）、用户场景、容量与保质期。缺失信息必须点明，不要营销话术。根据场景自用/送礼/囤货/试用给出建议。严格输出 JSON：recommendation 字符串，conclusion 字符串，pros 数组（对象含 offer 字符串、advantages 字符串数组、disadvantages 字符串数组），risks 字符串数组。risks 最后一项必须提示会员价、平台券未计入。";
  const prompt = JSON.stringify({ scene: String(input.scene || "日常自用").slice(0, 30), question: String(input.question || "").slice(0, 500), history, product: input.product, giftMethod: input.giftMethod, offers: input.offers });
  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST", headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type":"application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch { event(res,"error",{error:"连接模型服务失败，请稍后重试。"}); return res.end(); }
  if (!upstream.ok) {
    const detail = await upstream.text();
    console.error("DeepSeek API error:", upstream.status, detail.slice(0, 1000));
    event(res,"error",{error:"模型服务返回错误，请检查 API Key、账户额度和模型配置。"}); return res.end();
  }
  let buffer = "", output = "";
  const decoder = new TextDecoder();
  try {
    for await (const chunk of upstream.body) {
      buffer += decoder.decode(chunk, { stream:true });
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) >= 0) {
        const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
        const dataLine = frame.split("\n").find((line) => line.startsWith("data: "));
        if (!dataLine || dataLine === "data: [DONE]") continue;
        let payload; try { payload = JSON.parse(dataLine.slice(6)); } catch { continue; }
        const text = payload.choices?.[0]?.delta?.content || "";
        if (text) { output += text; event(res,"delta",{text}); }
      }
    }
    buffer += decoder.decode();
    const parsed = JSON.parse(output);
    if (!validAnalysis(parsed)) throw new Error("模型输出不符合约定格式");
    if (!parsed.risks.at(-1)?.includes("会员价") || !parsed.risks.at(-1)?.includes("平台券")) parsed.risks.push("会员价、平台券未计入，请以结算页为准。");
    resultCache.set(cacheKey,{time:Date.now(),value:parsed});
    for (const [key,value] of resultCache) if (Date.now()-value.time > CACHE_MS) resultCache.delete(key);
    event(res,"done",parsed); return res.end();
  } catch { event(res,"error",{error:"模型输出格式异常或生成中断，请重试。"}); return res.end(); }
}

async function extractProduct(req, res) {
  if (!apiKey) return send(res, 503, { error: "尚未配置模型 API。" });
  let input;
  try { input = await body(req); } catch { return send(res, 400, { error: "请求格式无效。" }); }
  const candidates = Array.isArray(input.candidates) ? input.candidates.slice(0, 40) : [];
  if (!String(input.text || "").trim() || !candidates.length) return send(res, 400, { error: "缺少待识别文本或候选商品。" });
  const instructions = "从分享文案或淘口令中识别最可能的商品，只能从候选列表选择。不要猜测。无法确定时返回空 id。输出 JSON：id、confidence、reason。此建议必须由用户确认后才采用。";
  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST", headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type":"application/json" },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify({ text: String(input.text).slice(0, 2000), candidates }) },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch { return send(res, 502, { error: "连接模型服务失败。" }); }
  if (!upstream.ok) return send(res, 502, { error: "模型识别失败，请检查 API 配置。" });
  try {
    const result = await upstream.json();
    const output = result.choices?.[0]?.message?.content;
    const parsed = JSON.parse(output);
    if (parsed.id && !candidates.some((candidate) => candidate.id === parsed.id)) throw new Error("invalid candidate");
    return send(res, 200, parsed);
  } catch { return send(res, 502, { error: "模型返回了无效识别结果。" }); }
}

const linkHosts = ["taobao.com", "tmall.com", "tb.cn", "douyin.com", "iesdouyin.com", "xiaohongshu.com", "xhslink.com", "kuaishou.com", "bilibili.com", "b23.tv"];
function allowedHost(host) { return linkHosts.some((domain) => host === domain || host.endsWith(`.${domain}`)); }
function publicAddress(address) {
  if (address === "::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80:")) return false;
  if (address.includes(".")) {
    const octets = address.split(".").map(Number);
    return !(octets[0] === 10 || octets[0] === 127 || octets[0] === 0 || octets[0] >= 224
      || (octets[0] === 169 && octets[1] === 254) || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
      || (octets[0] === 192 && octets[1] === 168));
  }
  return true;
}
async function resolveLink(req, res) {
  let input;
  try { input = await body(req); } catch { return send(res, 400, { error: "请求格式无效。" }); }
  let current;
  try { current = new URL(input.url); } catch { return send(res, 400, { error: "链接格式无效。" }); }
  for (let hop = 0; hop < 6; hop += 1) {
    if (!(["http:", "https:"].includes(current.protocol) && allowedHost(current.hostname))) return send(res, 400, { error: "该平台暂不支持链接解析。" });
    try {
      const addresses = await lookup(current.hostname, { all: true });
      if (!addresses.length || addresses.some(({ address }) => !publicAddress(address)) || addresses.some(({ address }) => isIP(address) === 0)) return send(res, 400, { error: "无法安全解析此链接。" });
      const response = await fetch(current, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(7000) });
      if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
        current = new URL(response.headers.get("location"), current);
        continue;
      }
      return send(res, 200, { url: current.href });
    } catch { return send(res, 502, { error: "短链接解析失败；可以改用分享文案或商品名称搜索。" }); }
  }
  return send(res, 400, { error: "链接跳转次数过多。" });
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "POST" && url.pathname === "/api/analyze") return analyze(req, res);
  if (req.method === "POST" && url.pathname === "/api/extract-product") return extractProduct(req, res);
  if (req.method === "POST" && url.pathname === "/api/resolve-link") return resolveLink(req, res);
  if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "接口不存在。" });
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  const target = normalize(join(root, pathname === "/" ? "index.html" : pathname));
  if (!target.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    if (!(await stat(target)).isFile()) throw new Error("not file");
    res.writeHead(200, { "Content-Type": mime[extname(target)] || "application/octet-stream" });
    createReadStream(target).pipe(res);
  } catch { res.writeHead(404, { "Content-Type":"text/plain; charset=utf-8" }).end("Not found"); }
}).listen(port, () => console.log(`LIVE OFFSET running at http://localhost:${port}`));
