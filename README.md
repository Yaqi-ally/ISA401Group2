# LIVE OFFSET 本地运行

商品、直播间、报价与赠品仍来自 `demo-data.js` 演示数据；AI 分析会真实请求 OpenAI Responses API。服务端通过 `/api/analyze` 转发请求，浏览器不会接触 API Key。

## 启动

需要 Node.js 20 或更新版本。在项目目录打开 PowerShell：

```powershell
$env:OPENAI_API_KEY = "你的 OpenAI API Key"
$env:OPENAI_MODEL = "gpt-6.1-terra" # 可选；按账号可用模型修改
npm start
```

浏览器打开 `http://localhost:4173`。没有配置 Key 时，AI 分析区会显示明确错误，原有本地规则建议仍可查看。API 调用会产生模型费用，受 OpenAI API 账户额度及模型价格影响。当前目录下 `api/analyze.mjs` 是 Vercel Node Serverless Function 版本；部署到 Vercel 后，在项目 Settings → Environment Variables 设置 `OPENAI_API_KEY` 和可选 `OPENAI_MODEL`，再重新部署。不要将 Key 写入网页或提交至 Git。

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
