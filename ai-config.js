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

  // 自定义 AI 回答要求：写在下面的引号里，会追加到系统提示词末尾，立即生效。
  // 例如：语气更口语化 / 每条建议不超过 30 字 / 多点明赠品差异 / 不要出现"建议"这个词。
  // 不想改动时保持空字符串即可。
  extraPrompt: "",
};
