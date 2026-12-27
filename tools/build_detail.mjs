/* 详情页静态化构建（2026-12-18 轮）：
 * 1. 从 assets/js/data.js 读取 XXS_INDUSTRIES / XXS_CASES，生成 19 个静态详情页
 *    （industry-<id>.html × 6、case-<id>.html × 13），内容直接烘焙进 HTML，
 *    搜索引擎无需执行 JS 即可收录；页头/页脚用占位符，由 tools/inject_chrome.py 统一填充。
 * 2. 把 news.html 的内联 NEWS 数据抽到 assets/js/news-data.js（满足严格 CSP script-src 'self'）。
 *    沙箱内无法直接写 assets\，先落到 tools/_out/，由授权步骤拷贝到位。
 * 3. industry.html / case.html 的内联 <script>（加 .js 类）换成外置 assets/js/head.js。
 * 4. sitemap.xml 补充 19 个详情 URL 并刷新 lastmod。
 * 幂等：可重复运行。用法：node tools/build_detail.mjs（在项目根目录执行）
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import vm from "node:vm";

const V = "mm8"; // 缓存版本号

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function lis(arr) {
  return (arr || []).map(function (x) {
    return '              <li><span class="ck">✓</span><span>' + esc(x) + "</span></li>";
  }).join("\n");
}

/* ---------- 读取业务数据 ---------- */
const dataSrc = readFileSync("assets/js/data.js", "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(dataSrc, ctx);
const IND = ctx.window.XXS_INDUSTRIES;
const CASES = ctx.window.XXS_CASES;
if (!IND || Object.keys(IND).length !== 6) throw new Error("XXS_INDUSTRIES 数据异常（应为 6 个行业）");
if (!CASES || Object.keys(CASES).length !== 13) throw new Error("XXS_CASES 数据异常（应为 13 个案例）");
const indIds = Object.keys(IND);
const caseIds = Object.keys(CASES);

/* ---------- 页面模板 ---------- */
function head(title, desc, canonical, ogTitle) {
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    "<head>",
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    "  <title>" + esc(title) + "</title>",
    '  <meta name="description" content="' + esc(desc) + '" />',
    '  <link rel="canonical" href="' + canonical + '" />',
    '  <link rel="stylesheet" href="assets/css/style.css?v=' + V + '" />',
    '  <link rel="icon" href="assets/logo.svg" type="image/svg+xml" />',
    '  <meta property="og:type" content="website" />',
    '  <meta property="og:site_name" content="小学生科技" />',
    '  <meta property="og:title" content="' + esc(ogTitle || title) + '" />',
    '  <meta property="og:description" content="' + esc(desc) + '" />',
    '  <meta property="og:image" content="https://xxs-tech.com/assets/img/og-cover.jpg" />',
    '  <meta name="twitter:card" content="summary" />',
    '  <meta name="twitter:title" content="' + esc(ogTitle || title) + '" />',
    '  <meta name="twitter:description" content="' + esc(desc) + '" />',
    "</head>",
  ].join("\n");
}

function industryPage(id, d) {
  const related = indIds.filter(function (k) { return k !== id; }).map(function (k) {
    return '              <a href="industry-' + k + '.html">' + esc(IND[k].name) + "</a>";
  }).join("\n");
  const title = d.name + " · 小学生科技有限公司";
  const body = [
    '<body data-nav="products">',
    "  <!--SITE_HEADER-->",
    '  <main id="main" tabindex="-1">',
    '    <section class="ind-hero ready">',
    '      <div class="container">',
    '        <div class="crumb"><a href="index.html">首页</a> / <a href="products.html">产品服务</a> / <a href="industry.html">行业方案</a> / <span class="ind-name">' + esc(d.name) + "</span></div>",
    '        <div class="ind-ico" data-icon="' + esc(d.icon) + '"></div>',
    "        <h1>" + esc(d.name) + "</h1>",
    '        <p class="lead">' + esc(d.lead) + "</p>",
    "      </div>",
    "    </section>",
    '    <section class="section soft u-pt30">',
    '      <div class="container ind-body">',
    "        <div>",
    '          <div class="ind-block">',
    "            <h3>核心能力</h3>",
    '            <ul class="ind-list ind-points">',
    lis(d.points),
    "            </ul>",
    "          </div>",
    '          <div class="ind-block">',
    "            <h3>典型场景</h3>",
    '            <ul class="ind-list ind-scenes">',
    lis(d.scenes),
    "            </ul>",
    "          </div>",
    '          <div class="ind-block ind-case">',
    "            <h3>客户怎么说</h3>",
    '            <blockquote class="case-quote">',
    '              <span class="case-mark" aria-hidden="true">“</span>',
    '              <p class="case-text">' + esc(d.caseQuote) + "</p>",
    '              <p class="case-author">' + esc(d.caseAuthor) + "</p>",
    "            </blockquote>",
    "          </div>",
    "        </div>",
    '        <aside class="ind-aside">',
    '          <div class="card ind-benefit">',
    "            <h4>客户收益</h4>",
    "            <p>" + esc(d.benefit) + "</p>",
    "          </div>",
    '          <div class="card">',
    "            <h4>需要落地到你的业务？</h4>",
    "            <p>告诉我们场景与规模，我们用中转站为你量身搭建。</p>",
    '            <a class="btn btn-primary u-mt14" href="contact.html">预约方案演示 →</a>',
    "          </div>",
    '          <div class="ind-block u-mt8">',
    '            <h3 class="h-16">其他方案</h3>',
    '            <div class="ind-related">',
    related,
    "            </div>",
    "          </div>",
    "        </aside>",
    "      </div>",
    "    </section>",
    '    <section class="section">',
    '      <div class="container">',
    '        <div class="cta-box">',
    "          <h2>看看其他行业怎么用？</h2>",
    "          <p>从对话到决策，把模型能力落到真实业务里。</p>",
    '          <a class="btn btn-light" href="products.html#solutions">浏览全部行业方案 →</a>',
    "        </div>",
    "      </div>",
    "    </section>",
    "  </main>",
    "  <!--SITE_FOOTER-->",
    '  <script src="assets/js/main.js?v=' + V + '"></script>',
    "</body>",
    "</html>",
    ""
  ].join("\n");
  return head(title, d.lead, "https://xxs-tech.com/industry-" + id + ".html") + "\n" + body;
}

function casePage(id, c) {
  const related = caseIds.filter(function (k) { return k !== id; }).map(function (k) {
    const label = String(CASES[k].name || "").split("：")[0];
    return '              <a href="case-' + k + '.html">' + esc(label) + "</a>";
  }).join("\n");
  const metrics = (c.metrics || []).map(function (m) {
    return '          <div class="m"><div class="v">' + esc(m.v) + '</div><div class="l">' + esc(m.l) + "</div></div>";
  }).join("\n");
  const title = c.name + " · 小学生科技有限公司";
  let codeBlock = "";
  if (c.code) {
    codeBlock = [
    '          <div class="ind-block">',
    "            <h3>开发者接入片段</h3>",
    '            <div class="code-card case-code">',
    '              <div class="code-bar">',
    '                <i class="r"></i><i class="y"></i><i class="g"></i>',
    '                <span class="code-lang">' + esc(c.codeLang || "Python") + "</span>",
    "              </div>",
    "              <pre><code>" + esc(c.code) + "</code></pre>",
    "            </div>",
    '            <p class="case-code-cap">' + esc(c.codeCap || "") + "</p>",
    "          </div>",
    ""].join("\n");
  }
  const body = [
    '<body data-nav="cases">',
    "  <!--SITE_HEADER-->",
    '  <main id="main" tabindex="-1" class="case-static">',
    '    <section class="ind-hero ready">',
    '      <div class="container">',
    '        <div class="crumb"><a href="index.html">首页</a> / <a href="cases.html">客户案例</a> / <span class="case-name">' + esc(c.name) + "</span></div>",
    '        <span class="tag case-badge">' + esc(c.badge || "案例") + "</span>",
    "        <h1>" + esc(c.name) + "</h1>",
    '        <p class="lead">' + esc(c.lead) + "</p>",
    '        <div class="case-metrics">',
    metrics,
    "        </div>",
    "      </div>",
    "    </section>",
    '    <section class="section u-pt30">',
    '      <div class="container ind-body">',
    "        <div>",
    '          <div class="ind-block">',
    "            <h3>背景与挑战</h3>",
    '            <ul class="ind-list case-challenge">',
    lis(c.challenge),
    "            </ul>",
    "          </div>",
    '          <div class="ind-block">',
    "            <h3>解决方案</h3>",
    '            <ul class="ind-list case-solution">',
    lis(c.solution),
    "            </ul>",
    "          </div>",
    codeBlock,
    '          <div class="ind-block">',
    "            <h3>客户收益</h3>",
    '            <ul class="ind-list case-results">',
    lis(c.results),
    "            </ul>",
    "          </div>",
    "        </div>",
    '        <aside class="ind-aside">',
    '          <div class="card case-quote-card">',
    "            <h4>客户怎么说</h4>",
    '            <div class="case-panel">',
    '              <div class="q">' + esc(c.quote) + "</div>",
    '              <div class="who">' + esc(c.author) + "</div>",
    "            </div>",
    "          </div>",
    '          <div class="card">',
    "            <h4>想复制这套方案？</h4>",
    "            <p>告诉我们你的场景与规模，我们用中转站为你量身搭建。</p>",
    '            <a class="btn btn-primary u-mt14" href="contact.html">预约方案演示 →</a>',
    "          </div>",
    '          <div class="ind-block u-mt8">',
    '            <h3 class="h-16">其他案例</h3>',
    '            <div class="ind-related case-related">',
    related,
    "            </div>",
    "          </div>",
    "        </aside>",
    "      </div>",
    "    </section>",
    '    <section class="section">',
    '      <div class="container">',
    '        <div class="cta-box">',
    "          <h2>看看更多客户怎么用？</h2>",
    "          <p>从对话到决策，把模型能力落到真实业务里。</p>",
    '          <a class="btn btn-light" href="cases.html">浏览全部客户案例 →</a>',
    "        </div>",
    "      </div>",
    "    </section>",
    "  </main>",
    "  <!--SITE_FOOTER-->",
    '  <script src="assets/js/main.js?v=' + V + '"></script>',
    "</body>",
    "</html>",
    ""
  ].join("\n");
  return head(title, c.lead, "https://xxs-tech.com/case-" + id + ".html") + "\n" + body;
}

let made = 0;
indIds.forEach(function (id) {
  writeFileSync("industry-" + id + ".html", industryPage(id, IND[id]), "utf8");
  made++;
});
caseIds.forEach(function (id) {
  writeFileSync("case-" + id + ".html", casePage(id, CASES[id]), "utf8");
  made++;
});
console.log("静态详情页生成：" + made + " 个（industry ×" + indIds.length + "，case ×" + caseIds.length + "）");

/* ---------- news.html 内联 NEWS 抽取 ----------
 * 数据文件写到 tools/_out/（沙箱可写）；news.html 本身的替换交给 inject_chrome.py，
 * 避免个别文件写入受限时整个构建中断。 */
let news = readFileSync("news.html", "utf8");
const m = news.match(/<script>\s*(window\.NEWS\s*=\s*\{[\s\S]*?\});?\s*<\/script>/);
if (m) {
  mkdirSync("tools/_out", { recursive: true });
  writeFileSync("tools/_out/news-data.js",
    "/* 新闻详情数据（原 news.html 内联脚本外置，满足严格 CSP script-src 'self'） */\n" + m[1] + ";\n",
    "utf8");
  console.log("news.html 内联 NEWS 已抽取 → tools/_out/news-data.js（页面替换由 inject_chrome.py 完成）");
} else if (existsSync("tools/_out/news-data.js")) {
  console.log("news.html 内联脚本已抽取过，跳过");
} else {
  throw new Error("news.html 中未找到内联 NEWS 脚本");
}

/* ---------- industry/case 内联 head 脚本 → head.js ----------
 * case.html 可能因沙箱写入受限失败：只警告不中断，inject_chrome.py 会兜底重做 */
for (const f of ["industry.html", "case.html"]) {
  try {
    let s = readFileSync(f, "utf8");
    const before = s;
    s = s.replace(
      "<script>document.documentElement.classList.add('js');</script>",
      '<script src="assets/js/head.js?v=' + V + '"></script>'
    );
    if (s !== before) writeFileSync(f, s, "utf8");
  } catch (e) {
    console.log("警告：" + f + " 未能写入（" + e.message + "），交由 inject_chrome.py 处理");
  }
}
console.log("industry.html / case.html 内联脚本替换完成（失败项由 inject 兜底）");

/* ---------- sitemap 更新 ---------- */
let sm = readFileSync("sitemap.xml", "utf8");
// 幂等：先移除旧的详情条目再重建
sm = sm.replace(/\s*<url><loc>https:\/\/xxs-tech\.com\/(?:industry|case)-[a-z]+\.html<\/loc>[\s\S]*?<\/url>/g, "");
sm = sm.replace(/<lastmod>[^<]+<\/lastmod>/g, "<lastmod>2026-12-18</lastmod>");
const add = indIds.map(function (id) {
  return '  <url><loc>https://xxs-tech.com/industry-' + id + '.html</loc><lastmod>2026-12-18</lastmod><priority>0.6</priority></url>';
}).concat(caseIds.map(function (id) {
  return '  <url><loc>https://xxs-tech.com/case-' + id + '.html</loc><lastmod>2026-12-18</lastmod><priority>0.6</priority></url>';
})).join("\n");
sm = sm.replace("</urlset>", add + "\n</urlset>");
writeFileSync("sitemap.xml", sm, "utf8");
console.log("sitemap.xml 已补充 " + add.split("\n").length + " 个详情 URL");
console.log("done");