const cache = globalThis.__liveOffsetAiCache ??= new Map();
const limits = globalThis.__liveOffsetAiLimits ??= new Map();
const apiKey = process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
const baseUrl = (process.env.AI_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "");
const model = process.env.AI_MODEL || "deepseek-chat";
const ttl = 5 * 60_000;

function emit(res, name, value) { res.write(`event: ${name}\ndata: ${JSON.stringify(value)}\n\n`); }
function valid(value) {
  return value && typeof value.recommendation === "string" && typeof value.conclusion === "string"
    && Array.isArray(value.pros) && value.pros.every((item) => typeof item.offer === "string" && Array.isArray(item.advantages) && Array.isArray(item.disadvantages))
    && Array.isArray(value.risks) && value.risks.every((item) => typeof item === "string");
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (limits.get(ip) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 8) { res.status(429).json({ error: "请求过于频繁，请稍后再试。" }); return; }
  recent.push(now); limits.set(ip, recent);
  const input = req.body && typeof req.body === "object" ? req.body : {};
  if (!Array.isArray(input.offers) || input.offers.length < 2 || input.offers.length > 3) { res.status(400).json({ error: "需要提供 2 到 3 条同款报价。" }); return; }
  const history = Array.isArray(input.history) ? input.history.slice(-8) : [];
  const key = JSON.stringify({ model, scene: input.scene, question: input.question, history, product: input.product, giftMethod: input.giftMethod, offers: input.offers });
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (cache.has(key) && now - cache.get(key).time < ttl) {
    emit(res, "status", { message: "使用 5 分钟内的缓存结果" }); emit(res, "done", cache.get(key).value); res.end(); return;
  }
  if (!apiKey) { emit(res, "error", { error: "云函数未配置 DEEPSEEK_API_KEY。" }); res.end(); return; }

  const instructions = "你是谨慎、客观的直播购物比价助手。只依据给定 JSON；绝不可改写/推算/编造关键数字，数字由程序计算。分析性价比、赠品实用性、渠道可靠性（只按 official 字段表述，不推断真假）、用户场景、容量与保质期。缺失信息必须点明，不要营销话术。根据场景自用/送礼/囤货/试用给出建议。严格输出 JSON：recommendation 字符串，conclusion 字符串，pros 数组（对象含 offer 字符串、advantages 字符串数组、disadvantages 字符串数组），risks 字符串数组。risks 最后一项必须提示会员价、平台券未计入。";
  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify({ scene: input.scene, question: input.question, history, product: input.product, giftMethod: input.giftMethod, offers: input.offers }) },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!upstream.ok) { emit(res, "error", { error: "模型服务失败，请检查 Key、额度和模型配置。" }); res.end(); return; }
    const decoder = new TextDecoder(); let buffer = "", output = "";
    for await (const chunk of upstream.body) {
      buffer += decoder.decode(chunk, { stream: true }); let boundary;
      while ((boundary = buffer.indexOf("\n\n")) >= 0) {
        const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
        const line = frame.split("\n").find((entry) => entry.startsWith("data: "));
        if (!line || line === "data: [DONE]") continue;
        let payload; try { payload = JSON.parse(line.slice(6)); } catch { continue; }
        const text = payload.choices?.[0]?.delta?.content || "";
        if (text) { output += text; emit(res, "delta", { text }); }
      }
    }
    const result = JSON.parse(output);
    if (!valid(result)) throw new Error("invalid schema");
    if (!result.risks.at(-1)?.includes("会员价") || !result.risks.at(-1)?.includes("平台券")) result.risks.push("会员价、平台券未计入，请以结算页为准。");
    cache.set(key, { time: Date.now(), value: result });
    for (const [cacheKey, value] of cache) if (now - value.time > ttl) cache.delete(cacheKey);
    emit(res, "done", result); res.end();
  } catch { emit(res, "error", { error: "模型响应中断或格式无效，请重试。" }); res.end(); }
}
