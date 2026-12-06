# LIVE OFFSET 本地运行

商品、直播间、报价与赠品仍来自 `demo-data.js` 演示数据；AI 分析默认使用 DeepSeek（`deepseek-chat`）。有两种接入方式：

1. **GitHub Pages 静态托管（浏览器直连）**：把 DeepSeek API Key 填进 `ai-config.js` 的 `apiKey`，部署后比价小票里的"AI 购买建议"会由浏览器直连 `https://api.deepseek.com/chat/completions`。静态网站无法隐藏 Key，请只使用可随时作废重置的演示 Key。
2. **本地开发 / Vercel 后端转发**：服务端通过 `/api/analyze` 转发请求，浏览器不接触 Key，更安全。

## 启动（本地后端）

需要 Node.js 20 或更新版本。在项目目录打开 PowerShell：

```powershell
$env:DEEPSEEK_API_KEY = "你的 DeepSeek API Key"
$env:AI_MODEL = "deepseek-chat" # 可选；默认 deepseek-chat
npm start
```

浏览器打开 `http://localhost:4173`。本地后端可用时优先走 `/api/analyze`；接口不可用（如部署在 GitHub Pages）会自动降级为浏览器直连 DeepSeek（需 `ai-config.js` 里配置 Key），两者都没有时显示明确错误并退回本地规则建议。API 调用会产生模型费用，受 DeepSeek 账户额度及模型价格影响。

部署到 Vercel 时，`api/analyze.mjs` 会作为 Serverless Function 运行：在项目 Settings → Environment Variables 设置 `DEEPSEEK_API_KEY` 和可选 `AI_MODEL`，再重新部署。无论哪种方式，都不要把后端专用的 Key 提交进 Git；`ai-config.js` 中的 Key 本身就是公开的，请注意额度控制。

## API

`POST /api/analyze`

```json
{
  "scene": "试用",
  "question": "我只想先试用，怎么选？",
  "product": { "name": "示例商品", "unit": "ml" },
  "offers": [
    { "room": "演示直播间 A", "platform": "演示直播", "official": false, "name": "入门装", "price": 100, "size": 30, "unitPrice": 3.33, "gifts": [] },
    { "room": "演示直播间 B", "platform": "演示直播", "official": true, "name": "组合装", "price": 180, "size": 70, "unitPrice": 2.57, "gifts": ["同款小样"] }
  ]
}
```

返回字段为 `recommendation`、`conclusion`、`pros`（每条报价的优点/缺点）、`risks`。接口流式返回过程文本，完成后发送经过结构校验的 JSON。成功结果按输入内容做 5 分钟内存缓存；接口限制每 IP 请求频率。Vercel 各实例的内存缓存和限流不是共享持久存储，高并发正式上线应换 Redis/托管缓存及共享限流，并考虑身份验证和日志策略。

`POST /api/extract-product` 仅从传入的商品候选中提供一个 AI 识别建议，前端要求用户确认后才查看报价，不会自动增加到商品库。`POST /api/resolve-link` 仅尝试解析代码中列出的电商/内容平台短链域名；能否展开取决于平台是否允许服务器请求。演示商品只有内部记录 ID，没有真实平台商品 ID，因此外部链接仍可能只能通过标题/别名或 AI 候选识别。真实平台直播间跳转、库存/价格抓取需要各平台授权接口及云端配置。

商品目录的推荐排序、筛选和赠品估价使用 `demo-data.js` 与 `comparison.js` 内的模拟记录。赠品的参考估价、等效容量、购买人数均为演示值，须替换为人工核验的数据后才能用于真实决策。
