/* 尽早标记 JS 可用：CSS 的 .js 渐进增强规则（如 .js .ind-hero 渐显）依赖此祖先类。
   外置为独立文件是为了满足严格 CSP（script-src 'self'，页面不允许内联脚本）。 */
document.documentElement.classList.add("js");