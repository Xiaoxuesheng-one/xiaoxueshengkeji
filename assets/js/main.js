/* 小学生科技有限公司 · 企业官网交互脚本（深色主题 / 含真实表单提交） */
(function () {
  "use strict";

  // 标记 JS 可用：CSS 里的 .js 渐进增强规则（如 .js .ind-hero 渐显）依赖此祖先类
  document.documentElement.classList.add("js");

  // 页面加载时间（脚本执行即视为加载完成）：联系表单的 ts 字段必须发送该值，
  // 服务端据此校验停留时长；若发送提交时刻的时间戳会被误判为机器人而静默丢弃
  var PAGE_TS = new Date().toISOString();

  /* ---------- 公共头尾（静态 HTML 为准，JS 仅做空页兜底注入） ----------
     2026-12-18 起头尾已静态写入各页面（SEO / 无 JS 可用），
     这里只在目标容器为空时注入，保证新页面忘写头尾也能正常工作。 */
  function setupChrome() {
    var NAV = [
      ["index.html", "首页"], ["about.html", "关于我们"], ["products.html", "产品服务"],
      ["news.html", "新闻动态"], ["cases.html", "客户案例"], ["contact.html", "联系我们"]
    ];
    // data-nav 用短名（index / about / products …）标识当前栏目，这里去掉 .html 后缀再比较
    var active = document.body.getAttribute("data-nav") || "";
    var navHtml = NAV.map(function (n) {
      var key = n[0].replace(/\.html$/, "");
      return '<a href="' + n[0] + '"' + (key === active ? ' class="active"' : "") + ">" + n[1] + "</a>";
    }).join("");

    var header = document.getElementById("siteHeader");
    if (header && !header.innerHTML.trim()) {
      header.innerHTML =
        '<div class="container nav">' +
          '<a class="brand" href="index.html">' +
            '<img class="logo" src="assets/logo.svg" alt="小学生科技" />' +
            '<span>小学生科技<small>Xiaoxuesheng Tech</small></span>' +
          '</a>' +
          '<nav class="nav-links" id="nav-links">' + navHtml + '</nav>' +
          '<div class="nav-actions">' +
            '<a class="btn btn-primary" href="contact.html">立即咨询</a>' +
            '<button class="nav-toggle" aria-label="菜单" aria-expanded="false"><span></span></button>' +
          '</div>' +
        '</div>';
    }

    var footer = document.getElementById("siteFooter");
    if (footer && !footer.innerHTML.trim()) {
      footer.innerHTML =
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div>' +
              '<a class="brand" href="index.html">' +
                '<img class="logo" src="assets/logo.svg" alt="小学生科技" />' +
                '<span>小学生科技<small>Xiaoxuesheng Tech</small></span>' +
              '</a>' +
              '<p class="footer-about">专注 Token 中转服务，为开发者与企业提供稳定、安全、低延迟的 AI 接口接入方案。</p>' +
            '</div>' +
            '<div class="footer-col"><h5>导航</h5>' +
              '<a href="index.html">首页</a><a href="about.html">关于我们</a>' +
              '<a href="products.html">产品服务</a><a href="news.html">新闻动态</a>' +
              '<a href="cases.html">客户案例</a><a href="contact.html">联系我们</a>' +
            '</div>' +
            '<div class="footer-col"><h5>产品</h5>' +
              '<a href="products.html">Token 中转</a><a href="products.html">多模型接入</a>' +
              '<a href="products.html">用量计费</a><a href="products.html">企业 SLA</a>' +
            '</div>' +
            '<div class="footer-col"><h5>联系</h5>' +
              '<a href="mailto:hello@xxs-tech.com">hello@xxs-tech.com</a>' +
              '<a href="tel:4001234567">400-123-4567</a>' +
              '<a href="contact.html">商务合作</a>' +
            '</div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<span>© 2026 小学生科技有限公司 · 保留所有权利 · 粤ICP备20260001号</span>' +
            '<div class="links">' +
              '<a href="privacy.html">隐私政策</a>' +
              '<a href="terms.html">服务条款</a>' +
              '<a href="https://beian.miit.gov.cn" target="_blank" rel="noopener">ICP备案</a>' +
            '</div>' +
          '</div>' +
        '</div>';
    }
  }
  setupChrome();

  /* ---------- SVG 线框图标系统（替代 emoji，统一 stroke 风格） ---------- */
  var ICONS = {
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    zap: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
    puzzle: '<path d="M19.4 7.5a2.5 2.5 0 0 0-2.4-2.5H15V3H9v2H6.9A2.5 2.5 0 0 0 4.6 7.5V10H2v6h2.6v2.5A2.5 2.5 0 0 0 7.1 21H9v-2h6v2h2a2.5 2.5 0 0 0 2.4-2.5V16H22v-6h-2.6V7.5z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    sunrise: '<path d="M12 2v4"/><path d="m4.93 4.93 2.83 2.83"/><path d="M2 12h4"/><path d="M16 4h6v6"/><path d="m20.07 4.93-2.83 2.83"/><path d="M22 12h-4"/><path d="M5 16H3"/><path d="M19 16h2"/><circle cx="12" cy="14" r="5"/><path d="M12 19v3"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    open: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    signal: '<path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8"/><path d="M17 20V8"/><path d="M22 20V4"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m6.08 9.5-3.5 1.6a1 1 0 0 0 0 1.81l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9a1 1 0 0 0 0-1.83l-3.5-1.59"/><path d="m6.08 14.5-3.5 1.6a1 1 0 0 0 0 1.81l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9a1 1 0 0 0 0-1.83l-3.5-1.59"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    headset: '<path d="M3 11h3a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M18 11h3v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z"/><path d="M3 11a9 9 0 0 1 18 0"/><path d="M12 19h3"/>',
    pen: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    grad: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v2M15 1v2M9 21v2M15 21v2M1 9h2M1 15h2M21 9h2M21 15h2"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01"/>',
    bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><path d="M8 16h.01M16 16h.01"/>',
    game: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.6L2 18a3 3 0 0 0 5.5 1.9L8.5 18h7l.98 1.9A3 3 0 0 0 22 18l-.7-9.4a4 4 0 0 0-3.98-3.6z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2M15 8V2"/><path d="M18 8v5a6 6 0 0 1-12 0V8z"/>',
    flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
    sparkle: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    infinity: '<path d="M6 16c-2.21 0-4-1.79-4-4s1.79-4 4-4c4 0 8 8 12 8 2.21 0 4-1.79 4-4s-1.79-4-4-4c-4 0-8 8-12 8"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>'
  };

  function iconSvg(name) {
    var paths = ICONS[name] || ICONS.zap;
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths + "</svg>";
  }

  /* emoji → icon 映射（兼容旧 HTML / data.js 内容） */
  var EMOJI_ICON = {
    "🔗": "link", "📈": "chart", "🛡️": "shield", "🛡": "shield", "⚡": "zap",
    "🧩": "puzzle", "🤝": "users", "🎯": "target", "🌅": "sunrise", "💡": "bulb",
    "🌟": "star", "✨": "sparkle", "🔍": "search", "🔎": "search", "🧭": "compass",
    "📊": "activity", "🔐": "lock", "🔒": "lock", "📡": "signal", "🛠️": "wrench",
    "🛠": "wrench", "✉️": "mail", "📞": "phone", "💬": "message", "📍": "pin",
    "🌐": "globe", "🌏": "globe", "✍️": "pen", "🎓": "grad", "🛒": "cart",
    "💻": "code", "📦": "box", "📰": "book", "📚": "book", "📜": "file",
    "🏢": "building", "🤖": "bot", "🎮": "game", "🏥": "heart", "🗂️": "folder",
    "🔌": "plug", "🧪": "flask", "∞": "infinity", "🗑️": "folder"
  };

  function applyIcons(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-icon]").forEach(function (el) {
      var name = el.getAttribute("data-icon");
      if (!name || el.querySelector("svg")) return;
      el.innerHTML = iconSvg(name);
      el.setAttribute("aria-hidden", "true");
    });
    scope.querySelectorAll(".ic, .ico, .ind-ico").forEach(function (el) {
      if (el.querySelector("svg")) return;
      var txt = (el.textContent || "").trim();
      if (!txt) return;
      var key = EMOJI_ICON[txt] || (ICONS[txt] ? txt : null);
      if (!key) return;
      el.innerHTML = iconSvg(key);
      el.setAttribute("aria-hidden", "true");
    });
  }
  window.XXS_ICONS = { svg: iconSvg, apply: applyIcons };
  applyIcons();

  /* ---------- 首页 Hero 终端流式演示 ---------- */
  (function setupHeroTerminal() {
    var el = document.getElementById("termLines");
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var frames = [
      [
        { t: "c-com", s: "# 一行代码，接入全部模型" },
        { t: "c-key", s: "POST" }, { t: "", s: " https://api.xxs-tech.com/v1/chat" },
        { t: "", s: "  " }, { t: "c-key", s: '"model"' }, { t: "", s: ": " }, { t: "c-str", s: '"gpt-6.3-astra"' }, { t: "", s: "," },
        { t: "", s: "  " }, { t: "c-key", s: '"token"' }, { t: "", s: ": " }, { t: "c-str", s: '"sk-xxxx"' },
        { t: "", s: "\n\n" },
        { t: "c-ok", s: "→ 200 OK · 已路由至 Astra / us-east" },
        { t: "c-ok", s: "→ 耗时 58ms · 余额 ¥128.50" }
      ],
      [
        { t: "c-com", s: "# 切换模型，业务侧零改动" },
        { t: "c-key", s: "POST" }, { t: "", s: " https://api.xxs-tech.com/v1/chat" },
        { t: "", s: "  " }, { t: "c-key", s: '"model"' }, { t: "", s: ": " }, { t: "c-str", s: '"deepseek-v4.1-flash"' }, { t: "", s: "," },
        { t: "", s: "  " }, { t: "c-key", s: '"stream"' }, { t: "", s: ": " }, { t: "c-str", s: "true" },
        { t: "", s: "\n\n" },
        { t: "c-ok", s: "→ 200 OK · 已路由至 DS-V4.1 / cn-north" },
        { t: "c-ok", s: "→ 首包 41ms · Token ¥0.005/1K" }
      ],
      [
        { t: "c-com", s: "# 智能路由按延迟 / 成本 / 健康度选路" },
        { t: "c-key", s: "GET" }, { t: "", s: " https://api.xxs-tech.com/v1/usage" },
        { t: "", s: "\n" },
        { t: "c-ok", s: "→ 今日 1.24M tokens · 3 家模型" },
        { t: "c-ok", s: "→ p50 58ms · 成功率 99.98%" }
      ]
    ];

    var frame = 0;

    // 省电：标签页在后台或终端滚出视口时暂停打字，回到视口自动续播
    var tabHidden = document.hidden;
    var inView = true;
    function paused() { return tabHidden || !inView; }
    document.addEventListener("visibilitychange", function () { tabHidden = document.hidden; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(el);
    }

    function render(parts) {
      el.innerHTML = parts.map(function (p) {
        if (p.t) return '<span class="' + p.t + '">' + p.s + "</span>";
        return p.s;
      }).join("") + '<span class="caret"></span>';
    }

    function typeParts(parts, done) {
      var pi = 0, ci = 0;
      var buffer = [];
      function step() {
        if (paused()) { setTimeout(step, 400); return; }
        if (pi >= parts.length) { done(); return; }
        var part = parts[pi];
        var text = part.s;
        // 一次吐 1–3 字符，更接近流式
        var take = Math.min(text.length - ci, 1 + Math.floor(Math.random() * 3));
        ci += take;
        var chunk = text.slice(0, ci);
        buffer[pi] = { t: part.t, s: chunk };
        var view = buffer.slice(0, pi + 1);
        render(view);
        if (ci >= text.length) { pi += 1; ci = 0; }
        setTimeout(step, 18 + Math.random() * 28);
      }
      step();
    }

    function loop() {
      if (paused()) { setTimeout(loop, 800); return; }
      typeParts(frames[frame % frames.length], function () {
        frame += 1;
        setTimeout(loop, 2600);
      });
    }

    // 首屏进入后再启动，避免干扰首屏绘制
    setTimeout(loop, 600);
  })();

  /* ---------- 移动端导航 ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    links.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        links.classList.remove("open");
        toggle.classList.remove("open");
      });
    });
  }

  /* ---------- 新闻：分类筛选 ---------- */
  var filterBar = document.querySelector(".filters");
  if (filterBar) {
    var items = document.querySelectorAll(".news-item");
    var emptyEl = document.querySelector(".news-empty");
    function applyFilter(cat) {
      var shown = 0;
      items.forEach(function (it) {
        var match = cat === "all" || it.getAttribute("data-cat") === cat;
        it.style.display = match ? "" : "none";
        if (match) shown++;
      });
      if (emptyEl) emptyEl.style.display = shown ? "none" : "flex";
    }
    filterBar.querySelectorAll(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        filterBar.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        applyFilter(chip.getAttribute("data-cat"));
      });
    });
  }

  /* ---------- 新闻：模态详情 ---------- */
  var overlay = document.getElementById("news-modal");
  if (overlay) {
    var titleEl = overlay.querySelector("#m-title");
    var catEl = overlay.querySelector("#m-cat");
    var metaEl = overlay.querySelector("#m-meta");
    var bodyEl = overlay.querySelector("#m-body");
    var closeBtn = overlay.querySelector(".close");

    var lastFocused = null;
    function openModal(data) {
      catEl.textContent = data.cat;
      titleEl.textContent = data.title;
      metaEl.textContent = data.meta;
      bodyEl.innerHTML = data.body;
      overlay.classList.add("open");
      document.body.style.overflow = "hidden";
      lastFocused = document.activeElement;
      closeBtn.focus();
    }
    function closeModal() {
      overlay.classList.remove("open");
      document.body.style.overflow = "";
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }
    function trapFocus(e) {
      if (e.key !== "Tab" || !overlay.classList.contains("open")) return;
      var f = overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    var NEWS = window.NEWS || {};
    document.querySelectorAll(".news-item").forEach(function (it) {
      // 键盘可达：可 Tab 聚焦，Enter / Space 打开详情
      it.setAttribute("tabindex", "0");
      it.setAttribute("role", "button");
      it.setAttribute("aria-haspopup", "dialog");
      function activate() {
        var id = it.getAttribute("data-id");
        var d = NEWS[id] || {
          cat: it.getAttribute("data-cat-label") || "动态",
          title: it.getAttribute("data-title") || "",
          meta: it.getAttribute("data-meta") || "",
          body: "<p>详情即将上线。</p>"
        };
        openModal(d);
      }
      it.addEventListener("click", activate);
      it.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          activate();
        }
      });
    });

    closeBtn.addEventListener("click", closeModal);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
      else trapFocus(e);
    });
  }

  /* ---------- 联系表单：真实提交到后端 ---------- */
  var form = document.getElementById("contact-form");
  if (form) {
    var okBox = document.getElementById("form-ok");
    var errBox = document.getElementById("form-err");
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    // 成功 / 失败提示对屏幕阅读器可感知
    if (okBox) okBox.setAttribute("role", "status");
    if (errBox) errBox.setAttribute("role", "alert");

    function setError(field, msg) {
      var wrap = field.closest(".field");
      wrap.classList.add("invalid");
      var err = wrap.querySelector(".err");
      if (err) {
        if (msg) err.textContent = msg;
        // 错误信息与输入框建立可访问关联，屏幕阅读器可感知
        if (!err.id) err.id = "err-" + (field.id || "f");
        field.setAttribute("aria-describedby", err.id);
      }
      field.setAttribute("aria-invalid", "true");
    }
    function clearError(field) {
      field.closest(".field").classList.remove("invalid");
      field.removeAttribute("aria-invalid");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var valid = true;
      var name = form.querySelector("#name");
      var email = form.querySelector("#email");
      var msg = form.querySelector("#message");

      [name, email, msg].forEach(clearError);
      if (okBox) okBox.style.display = "none";
      if (errBox) errBox.style.display = "none";

      if (!name.value.trim()) { setError(name, "请填写您的称呼"); valid = false; }
      if (!email.value.trim()) {
        setError(email, "请填写邮箱"); valid = false;
      } else if (!emailRe.test(email.value.trim())) {
        setError(email, "邮箱格式不正确"); valid = false;
      }
      if (!msg.value.trim()) { setError(msg, "请填写您的需求"); valid = false; }

      if (!valid) return;

      var submitBtn = form.querySelector('button[type="submit"]');
      var original = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.classList.add("loading");
      submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> 提交中…';

      // 15s 超时兜底：服务端无响应时恢复按钮并提示，避免永远停在"提交中"
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          name: name.value.trim(),
          // 蜜罐字段：正常应为空；服务端收到非空值即判定机器人（假成功但不落库）
          website: (form.querySelector("#website") || { value: "" }).value.trim(),
          phone: form.querySelector("#phone").value.trim(),
          email: email.value.trim(),
          topic: form.querySelector("#topic").value,
          message: msg.value.trim(),
          // 发送页面加载时间而非提交时刻：服务端以「加载→提交」的停留时长识别脚本直灌
          ts: PAGE_TS
        })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (res.ok && res.d && res.d.ok) {
            if (okBox) {
              okBox.textContent = "提交成功，感谢您的留言！我们的团队会尽快与您联系。";
              okBox.style.display = "block";
            }
            form.reset();
          } else {
            throw new Error((res.d && res.d.error) || "提交失败");
          }
        })
        .catch(function (err) {
          var hint = (err && err.name === "AbortError") ? "请求超时" : ((err && err.message) || "提交失败");
          if (errBox) {
            errBox.textContent = "提交失败：" + hint + "（请稍后重试，或直接邮件联系 hello@xxs-tech.com）";
            errBox.style.display = "block";
          }
        })
        .finally(function () {
          if (timer) clearTimeout(timer);
          submitBtn.disabled = false;
          submitBtn.classList.remove("loading");
          submitBtn.innerHTML = original;
        });
    });

    form.querySelectorAll("input, textarea").forEach(function (el) {
      el.addEventListener("input", function () { clearError(el); });
    });
  }

  /* ---------- 滚动渐显 ---------- */
  // 仅对首屏以下的元素添加渐显，避免首屏内容出现闪烁
  var revealSel = ".card, .plan, .case-card, .value-list .v, .timeline .item, " +
    ".stat-band > div, .case-metrics .m, .contact-info .ci, .about-grid > div, " +
    ".case-feature, .form-card, .hero-copy, .hero-visual, .cta-box";
  var revealEls = document.querySelectorAll(revealSel);
  var vh = window.innerHeight || document.documentElement.clientHeight;

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add("in");
        io.unobserve(el);
        // 淡入结束后清掉错峰延迟，避免影响后续 hover 过渡手感
        setTimeout(function () { el.style.transitionDelay = ""; }, 1000);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

    revealEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top >= vh - 1) {
        el.classList.add("reveal");
        // 同组元素错峰淡入（每项 +60ms，最多 5 档），避免整块一起跳出
        var peers = Array.prototype.filter.call(el.parentNode.children, function (c) {
          return c.classList.contains("reveal");
        });
        var idx = peers.indexOf(el);
        if (idx > 0) el.style.transitionDelay = Math.min(idx, 5) * 60 + "ms";
        io.observe(el);
      }
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add("reveal", "in"); });
  }

  /* ---------- 模型广场：分类筛选 tab ---------- */
  var modelTabs = document.querySelector(".model-tabs");
  if (modelTabs) {
    var cards = document.querySelectorAll(".model-grid .model-card");
    // 由卡片内 .model-type 的 class 推断类别，无需在 HTML 上重复标注
    function typeOf(card) {
      var t = card.querySelector(".model-type");
      if (!t) return "closed";
      var c = t.className;
      if (c.indexOf("open") > -1) return "open";   // 开源
      if (c.indexOf("self") > -1) return "domestic"; // 国产
      return "closed";                               // 闭源
    }
    modelTabs.querySelectorAll(".mtab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        modelTabs.querySelectorAll(".mtab").forEach(function (t) { t.classList.remove("active"); });
        tab.classList.add("active");
        var type = tab.getAttribute("data-type");
        cards.forEach(function (card) {
          var show = type === "all" || typeOf(card) === type;
          card.style.display = show ? "" : "none";
        });
      });
    });
  }

  /* ---------- 客户案例分类筛选（cases.html） ---------- */
  var caseTabs = document.getElementById("case-tabs");
  if (caseTabs) {
    var caseCards = document.querySelectorAll(".grid-3 .case-card");
    caseTabs.querySelectorAll(".mtab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        caseTabs.querySelectorAll(".mtab").forEach(function (t) { t.classList.remove("active"); });
        tab.classList.add("active");
        var cat = tab.getAttribute("data-cat");
        caseCards.forEach(function (card) {
          var show = cat === "all" || card.getAttribute("data-cat") === cat;
          card.style.display = show ? "" : "none";
        });
      });
    });
  }

  /* ---------- 行业方案详情页（industry.html） ---------- */
  // 注意排除 .case-detail：case.html 的 <main> 同时带两个类，行业块若在案例页运行
  // 会在缺失的 .ind-points 上抛错，导致案例详情块（其后的代码）永远不执行
  var indRoot = document.querySelector(".ind-detail:not(.case-detail)");
  if (indRoot) {
    var INDUSTRIES = window.XXS_INDUSTRIES || {};

    var order = ["kefu", "marketing", "edu", "data", "retail", "rnd"];
    var id = (location.search.match(/[?&]id=([^&]+)/) || [])[1] || "kefu";
    var d = Object.prototype.hasOwnProperty.call(INDUSTRIES, id) ? INDUSTRIES[id] : INDUSTRIES.kefu;

    var indIco = indRoot.querySelector(".ind-ico");
    if (indIco) {
      var icoName = d.icon;
      if (EMOJI_ICON[icoName]) icoName = EMOJI_ICON[icoName];
      indIco.innerHTML = iconSvg(icoName);
      indIco.setAttribute("aria-hidden", "true");
    }
    indRoot.querySelector("h1").textContent = d.name;
    var nameEl = indRoot.querySelector(".ind-name");
    if (nameEl) nameEl.textContent = d.name;
    indRoot.querySelector("p.lead").textContent = d.lead;
    document.title = d.name + " · 小学生科技有限公司";

    var ul = indRoot.querySelector(".ind-points");
    d.points.forEach(function (p) {
      var li = document.createElement("li");
      li.innerHTML = '<span class="ck">✓</span><span>' + p + "</span>";
      ul.appendChild(li);
    });
    var sc = indRoot.querySelector(".ind-scenes");
    d.scenes.forEach(function (s) {
      var li = document.createElement("li");
      li.innerHTML = '<span class="ck">✓</span><span>' + s + "</span>";
      sc.appendChild(li);
    });
    indRoot.querySelector(".ind-benefit p").textContent = d.benefit;

    var caseText = indRoot.querySelector(".case-text");
    var caseAuthor = indRoot.querySelector(".case-author");
    if (caseText && d.caseQuote) caseText.textContent = d.caseQuote;
    if (caseAuthor && d.caseAuthor) caseAuthor.textContent = d.caseAuthor;

    var rel = indRoot.querySelector(".ind-related");
    order.forEach(function (k) {
      if (k === id) return;
      var a = document.createElement("a");
      // 全站已统一为静态详情页形态，相关方案链接指向 industry-{id}.html
      a.href = "industry-" + k + ".html";
      a.textContent = INDUSTRIES[k].name;
      rel.appendChild(a);
    });
    var ih = indRoot.querySelector(".ind-hero");
    if (ih) ih.classList.add("ready");
  }

  /* ---------- 客户案例详情页（case.html） ---------- */
  var caseRoot = document.querySelector(".case-detail");
  if (caseRoot) {
    var CASES = window.XXS_CASES || {};

    var caseOrder = ["kefu", "kb", "content", "ecommerce", "finance", "edu", "dev", "data", "rnd", "game", "health", "call", "legal"];
    var cid = (location.search.match(/[?&]id=([^&]+)/) || [])[1] || "kefu";
    // 同 industry：只接受数据自身的键，防原型链取值打崩页面
    var cd = Object.prototype.hasOwnProperty.call(CASES, cid) ? CASES[cid] : CASES.kefu;

    var badgeEl = caseRoot.querySelector(".case-badge");
    if (badgeEl) badgeEl.textContent = cd.badge;
    caseRoot.querySelector("h1").textContent = cd.name;
    var cnameEl = caseRoot.querySelector(".case-name");
    if (cnameEl) cnameEl.textContent = cd.name;
    caseRoot.querySelector("p.lead").textContent = cd.lead;
    document.title = cd.name + " · 小学生科技有限公司";

    var metricsEl = document.getElementById("caseMetrics");
    if (metricsEl) {
      (cd.metrics || []).forEach(function (m) {
        var d = document.createElement("div");
        d.className = "m";
        d.innerHTML = '<div class="v">' + m.v + '</div><div class="l">' + m.l + "</div>";
        metricsEl.appendChild(d);
      });
    }
    function fillList(sel, arr) {
      var ul = caseRoot.querySelector(sel);
      if (!ul) return;
      (arr || []).forEach(function (it) {
        var li = document.createElement("li");
        li.innerHTML = '<span class="ck">✓</span><span>' + it + "</span>";
        ul.appendChild(li);
      });
    }
    fillList(".case-challenge", cd.challenge);
    fillList(".case-solution", cd.solution);
    fillList(".case-results", cd.results);

    var codeEl = document.getElementById("caseCode");
    var codeLangEl = document.getElementById("caseCodeLang");
    var codeCapEl = document.getElementById("caseCodeCap");
    if (codeEl) {
      codeEl.textContent = cd.code || "";
      if (codeLangEl) codeLangEl.textContent = cd.codeLang || "Python";
      if (codeCapEl) codeCapEl.textContent = cd.codeCap || "";
    }

    var q = document.getElementById("caseQuote");
    var au = document.getElementById("caseAuthor");
    if (q) q.textContent = cd.quote;
    if (au) au.textContent = cd.author;

    var crel = caseRoot.querySelector(".case-related");
    if (crel) {
      caseOrder.forEach(function (k) {
        if (k === cid) return;
        var a = document.createElement("a");
        // 全站已统一为静态详情页形态，相关案例链接指向 case-{id}.html
        a.href = "case-" + k + ".html";
        a.textContent = CASES[k].name.split("：")[0];
        crel.appendChild(a);
      });
    }
    var ih = caseRoot.querySelector(".ind-hero");
    if (ih) ih.classList.add("ready");
  }

  /* ---------- 代码块一键复制 ---------- */
  function setupCopyButtons() {
    document.querySelectorAll(".code-card").forEach(function (el) {
      if (el.querySelector(".copy-btn")) return;
      var code = el.querySelector("pre code");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.setAttribute("aria-label", "复制代码");
      btn.textContent = "复制";
      function fallbackCopy() {
        try {
          var ta = document.createElement("textarea");
          ta.value = code ? code.textContent : el.textContent;
          ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          document.execCommand("copy"); document.body.removeChild(ta);
          done();
        } catch (e) { btn.textContent = "复制失败"; }
      }
      function done() {
        btn.textContent = "已复制"; btn.classList.add("copied");
        setTimeout(function () { btn.textContent = "复制"; btn.classList.remove("copied"); }, 1600);
      }
      btn.addEventListener("click", function () {
        var val = code ? code.textContent : el.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(done, fallbackCopy);
        } else { fallbackCopy(); }
      });
      el.appendChild(btn);
    });
  }

  /* ---------- 数字滚动动画 ---------- */
  function animateCountUp() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var nums = document.querySelectorAll(".hero-stats .num, .stat-band .num");
    if (!nums.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; io.unobserve(el);
        var txt = el.getAttribute("data-origin") || el.textContent;
        var m = txt.match(/^(\D*)([\d,]*\.?\d+)(\D*)$/);
        if (!m) return;
        var prefix = m[1], suffix = m[3];
        var target = parseFloat(m[2].replace(/,/g, ""));
        var decimals = (m[2].split(".")[1] || "").length;
        var dur = 1500, start = null;
        function fmt(v) { return decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString("en-US"); }
        // easeOutExpo：起手快、收尾稳，比三次缓出更有"精算落定"感
        function ease(p) { return p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); }
        function step(ts) {
          if (!start) start = ts;
          var p = Math.min((ts - start) / dur, 1);
          el.textContent = prefix + fmt(target * ease(p)) + suffix;
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = prefix + fmt(target) + suffix;
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (el) { el.setAttribute("data-origin", el.textContent); io.observe(el); });
  }

  /* ---------- Hero 鼠标跟随光晕 ---------- */
  // 指针在 hero 内移动时，把坐标写进 CSS 变量 --mx/--my，驱动一层柔和光斑；
  // 仅精确指针设备启用，rAF 节流，离开即淡出。
  function setupHeroGlow() {
    var banner = document.querySelector(".hero-banner");
    if (!banner) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var glow = document.createElement("div");
    glow.className = "hero-glow";
    glow.setAttribute("aria-hidden", "true");
    banner.insertBefore(glow, banner.firstChild);

    var raf = 0, mx = 0, my = 0;
    function paint() {
      raf = 0;
      glow.style.setProperty("--mx", mx + "px");
      glow.style.setProperty("--my", my + "px");
    }
    banner.addEventListener("pointermove", function (e) {
      var r = banner.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      glow.classList.add("on");
      if (!raf) raf = requestAnimationFrame(paint);
    });
    banner.addEventListener("pointerleave", function () { glow.classList.remove("on"); });
  }

  /* ---------- Showcase 视差 ---------- */
  // 依据每张展示图在视口中的位置，给内部 img 一个 ±14px 的纵向位移，
  // 外层固定尺寸 + img 放大 6% 保证不露边。
  function setupShowcaseParallax() {
    var els = Array.prototype.slice.call(document.querySelectorAll(".showcase-visual"));
    if (!els.length) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var raf = 0;
    function paint() {
      raf = 0;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -120 || r.top > vh + 120) return;
        var t = (r.top + r.height / 2 - vh / 2) / vh;       // 视口中心为 0
        var y = Math.max(-14, Math.min(14, -t * 30));
        el.style.setProperty("--py", y.toFixed(2) + "px");
      });
    }
    function onScroll() { if (!raf) raf = requestAnimationFrame(paint); }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    paint();
  }

  /* ---------- 回到顶部 + 滚动进度 + 导航滚动态 ---------- */
  var backTop = document.createElement("button");
  backTop.className = "back-top";
  backTop.setAttribute("aria-label", "回到顶部");
  backTop.innerHTML = "&#8593;";
  backTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.body.appendChild(backTop);

  var progressBar = document.createElement("div");
  progressBar.className = "scroll-progress";
  progressBar.setAttribute("aria-hidden", "true");
  document.body.appendChild(progressBar);

  var headerEl = document.querySelector(".site-header");
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (y > 400) backTop.classList.add("show"); else backTop.classList.remove("show");
    if (headerEl) {
      if (y > 10) headerEl.classList.add("scrolled"); else headerEl.classList.remove("scrolled");
    }
    // 滚动进度：每次重算 max，兼容筛选/懒加载导致的高度变化
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  setupCopyButtons();
  animateCountUp();
  setupHeroGlow();
  setupShowcaseParallax();

  /* ---------- 无障碍：装饰性 emoji 图标对屏幕阅读器隐藏 ---------- */
  [".card .ic", ".float-chip .ic", ".case-card .ico", ".dev-item .ic",
   ".contact-info .ic", ".ind-ico", ".model-card .ic"].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) { el.setAttribute("aria-hidden", "true"); });
  });
})();
