// AI 接口配置（DeepSeek）
// ---------------------------------------------------------------
// GitHub Pages 等纯静态托管没有后端，比价小票里的"AI 购买建议"
// 会由浏览器直连 DeepSeek。请把你的 DeepSeek API Key 粘贴到下面
// apiKey 的引号里（形如 sk-xxxxxxxx），提交部署即可生效。
// 注意：静态网站无法隐藏 Key，请只使用可随时作废重置的演示 Key。
// 同时请确认账户有 deepseek-chat 的调用额度。
window.AI_CONFIG = {
  apiKey: "sk-c34a0edae6074b2a8c366abb44e02966",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
};
