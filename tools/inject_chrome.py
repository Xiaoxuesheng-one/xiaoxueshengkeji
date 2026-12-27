# -*- coding: utf-8 -*-
"""批量页面注入（2026-12-18 轮，幂等可重跑）：
1. 静态页头/页脚（SEO + 无 JS 可用；main.js 只在容器为空时兜底注入）
2. skip-link 跳到主要内容 + 首个内容区 id="main"
3. JSON-LD 结构化数据（Organization/WebSite/Breadcrumb/NewsArticle/Service）
4. theme-color / apple-touch-icon / og:image 尺寸
5. 内联样式收编为工具类；contact 表单 autocomplete + 蜜罐字段
6. news.html 内联 NEWS 脚本外置（CSP script-src 'self'）；case/industry 内联 head 脚本外置
7. data.js 仅 industry/case 保留；内链改指静态详情页；缓存版本 mm7 → mm8
用法：python tools/inject_chrome.py（项目根目录执行；个别文件写入受限会汇总报告）
"""
import io
import json
import os
import re
import sys

sys.stdout.reconfigure(line_buffering=True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

V = "mm8"
SITE = "https://xxs-tech.com"

NAV = [("index.html", "首页"), ("about.html", "关于我们"), ("products.html", "产品服务"),
       ("news.html", "新闻动态"), ("cases.html", "客户案例"), ("contact.html", "联系我们")]

ORG = {
    "@type": "Organization",
    "name": "小学生科技有限公司",
    "alternateName": "Xiaoxuesheng Tech",
    "url": SITE + "/",
    "logo": SITE + "/assets/logo.svg",
    "email": "hello@xxs-tech.com",
    "telephone": "+86-400-123-4567",
    "address": {"@type": "PostalAddress", "addressCountry": "CN",
                "addressLocality": "深圳市", "streetAddress": "南山区科技园小学生科技大厦 8F"},
}

CRUMB = {
    "about.html": [("首页", "index.html"), ("关于我们", None)],
    "products.html": [("首页", "index.html"), ("产品服务", None)],
    "news.html": [("首页", "index.html"), ("新闻动态", None)],
    "cases.html": [("首页", "index.html"), ("客户案例", None)],
    "case.html": [("首页", "index.html"), ("客户案例", None)],
    "industry.html": [("首页", "index.html"), ("产品服务", "products.html"), ("行业方案", None)],
    "contact.html": [("首页", "index.html"), ("联系我们", None)],
    "privacy.html": [("首页", "index.html"), ("隐私政策", None)],
    "terms.html": [("首页", "index.html"), ("服务条款", None)],
}

# 每页的内联样式/杂项清理（精确字符串替换；幂等：已替换则自动 no-op）
CLEANUP = {
    "404.html": [
        ('<section class="hero" style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:120px 0;">',
         '<section class="hero notfound" id="main" tabindex="-1">'),
        ('<h1 style="font-size:72px;font-weight:800;letter-spacing:-1px;margin:18px 0 14px;">', "<h1>"),
        ('<p class="lead" style="margin:0 auto 34px;max-width:480px;">', '<p class="lead">'),
        ('<div class="hero-cta" style="justify-content:center;">', '<div class="hero-cta">'),
    ],
    "contact.html": [
        ('<button type="submit" class="btn btn-primary" style="width:100%; justify-content:center;">提交留言</button>',
         '<button type="submit" class="btn btn-primary btn-block">提交留言</button>'),
        ('<section class="section" style="padding-top:0;">', '<section class="section u-pt0">'),
        ('<form id="contact-form" novalidate>',
         '<form id="contact-form" novalidate>\n'
         '          <!-- 蜜罐字段：真实用户不可见不填写；被填即机器人，后端假成功但不落库 -->\n'
         '          <div class="hp-field" aria-hidden="true">\n'
         '            <label for="website">网站（请勿填写）</label>\n'
         '            <input type="text" id="website" name="website" tabindex="-1" autocomplete="off" />\n'
         '          </div>'),
        ('<input type="text" id="name" name="name" placeholder="您的姓名或公司" />',
         '<input type="text" id="name" name="name" autocomplete="name" placeholder="您的姓名或公司" />'),
        ('<input type="text" id="phone" name="phone" placeholder="便于回访（选填）" />',
         '<input type="text" id="phone" name="phone" autocomplete="tel" placeholder="便于回访（选填）" />'),
        ('<input type="email" id="email" name="email" placeholder="name@example.com" />',
         '<input type="email" id="email" name="email" autocomplete="email" placeholder="name@example.com" />'),
    ],
    "news.html": [
        ('<div class="news-empty" style="display:none;">', '<div class="news-empty">'),
        ('<div class="ne-ico" data-icon="folder" style="font-size:36px;color:var(--c-text-soft)"></div>',
         '<div class="ne-ico" data-icon="folder"></div>'),
        ('<section class="section" style="padding-top:0;">', '<section class="section u-pt0">'),
    ],
    "case.html": [
        ('<section class="section" style="padding-top:30px;">', '<section class="section u-pt30">'),
        ('<a class="btn btn-primary" href="contact.html" style="margin-top:14px;">预约方案演示 →</a>',
         '<a class="btn btn-primary u-mt14" href="contact.html">预约方案演示 →</a>'),
        ('<div class="ind-block" style="margin-top:8px;">', '<div class="ind-block u-mt8">'),
        ('<h3 style="font-size:16px;">其他案例</h3>', '<h3 class="h-16">其他案例</h3>'),
    ],
    "industry.html": [
        ('<section class="section soft" style="padding-top:30px;">', '<section class="section soft u-pt30">'),
        ('<a class="btn btn-primary" href="contact.html" style="margin-top:14px;">预约方案演示 →</a>',
         '<a class="btn btn-primary u-mt14" href="contact.html">预约方案演示 →</a>'),
        ('<div class="ind-block" style="margin-top:8px;">', '<div class="ind-block u-mt8">'),
        ('<h3 style="font-size:16px;">其他方案</h3>', '<h3 class="h-16">其他方案</h3>'),
    ],
}

LEGAL_CLEANUP = [
    ('<section class="section" style="padding-top:120px;">', '<section class="section u-pt120">'),
    ('<div class="container" style="max-width:860px;">', '<div class="container container-narrow">'),
    ('<div class="crumb" style="color:var(--c-text-soft);font-size:14px;margin-bottom:18px;">',
     '<div class="crumb legal-crumb">'),
    ('<a href="index.html" style="color:var(--c-primary-dark);">首页</a>',
     '<a href="index.html" class="link-ink">首页</a>'),
    ('<h1 style="font-size:38px;font-weight:800;letter-spacing:-.5px;margin:14px 0 10px;">',
     '<h1 class="legal-h1">'),
    ('<p style="color:var(--c-text-soft);font-size:14px;margin-bottom:26px;">最后更新：',
     '<p class="legal-updated">最后更新：'),
    ('<a href="mailto:hello@xxs-tech.com" style="color:var(--c-primary-dark);">hello@xxs-tech.com</a>',
     '<a href="mailto:hello@xxs-tech.com" class="link-ink">hello@xxs-tech.com</a>'),
]
CLEANUP["privacy.html"] = LEGAL_CLEANUP
CLEANUP["terms.html"] = LEGAL_CLEANUP

# data.js 只被 industry/case 两页使用，其余页面移除以省 24KB
DROP_DATA_JS = ["index.html", "about.html", "products.html", "news.html",
                "cases.html", "contact.html", "privacy.html", "terms.html"]

HEADER_RE = re.compile(r'<header id="siteHeader" class="site-header">\s*</header>')
FOOTER_RE = re.compile(r'<footer id="siteFooter" class="site-footer">\s*</footer>')
INLINE_SCRIPT_RE = re.compile(r"<script>\s*window\.NEWS\s*=\s*\{[\s\S]*?\};?\s*</script>")
HEAD_JS_RE = re.compile(r"<script>document\.documentElement\.classList\.add\('js'\);</script>")


def build_header(active):
    links = []
    for href, text in NAV:
        cls = ' class="active"' if href[:-5] == active else ""
        links.append('<a href="%s"%s>%s</a>' % (href, cls, text))
    return ('<header id="siteHeader" class="site-header">\n'
            '    <div class="container nav">\n'
            '      <a class="brand" href="index.html">\n'
            '        <img class="logo" src="assets/logo.svg" alt="小学生科技" />\n'
            '        <span>小学生科技<small>Xiaoxuesheng Tech</small></span>\n'
            '      </a>\n'
            '      <nav class="nav-links" id="nav-links">\n'
            '        ' + "".join(links) + '\n'
            '      </nav>\n'
            '      <div class="nav-actions">\n'
            '        <a class="btn btn-primary" href="contact.html">立即咨询</a>\n'
            '        <button class="nav-toggle" aria-label="菜单" aria-expanded="false"><span></span></button>\n'
            '      </div>\n'
            '    </div>\n'
            '  </header>')


FOOTER = ('<footer id="siteFooter" class="site-footer">\n'
          '    <div class="container">\n'
          '      <div class="footer-grid">\n'
          '        <div>\n'
          '          <a class="brand" href="index.html">\n'
          '            <img class="logo" src="assets/logo.svg" alt="小学生科技" />\n'
          '            <span>小学生科技<small>Xiaoxuesheng Tech</small></span>\n'
          '          </a>\n'
          '          <p class="footer-about">专注 Token 中转服务，为开发者与企业提供稳定、安全、低延迟的 AI 接口接入方案。</p>\n'
          '        </div>\n'
          '        <div class="footer-col"><h5>导航</h5>'
          '<a href="index.html">首页</a><a href="about.html">关于我们</a>'
          '<a href="products.html">产品服务</a><a href="news.html">新闻动态</a>'
          '<a href="cases.html">客户案例</a><a href="contact.html">联系我们</a></div>\n'
          '        <div class="footer-col"><h5>产品</h5>'
          '<a href="products.html">Token 中转</a><a href="products.html">多模型接入</a>'
          '<a href="products.html">用量计费</a><a href="products.html">企业 SLA</a></div>\n'
          '        <div class="footer-col"><h5>联系</h5>'
          '<a href="mailto:hello@xxs-tech.com">hello@xxs-tech.com</a>'
          '<a href="tel:4001234567">400-123-4567</a>'
          '<a href="contact.html">商务合作</a></div>\n'
          '      </div>\n'
          '      <div class="footer-bottom">\n'
          '        <span>© 2026 小学生科技有限公司 · 保留所有权利 · 粤ICP备20260001号</span>\n'
          '        <div class="links">\n'
          '          <a href="privacy.html">隐私政策</a>\n'
          '          <a href="terms.html">服务条款</a>\n'
          '          <a href="https://beian.miit.gov.cn" target="_blank" rel="noopener">ICP备案</a>\n'
          '        </div>\n'
          '      </div>\n'
          '    </div>\n'
          '  </footer>')


def breadcrumb(items):
    els = []
    for i, (name, url) in enumerate(items):
        el = {"@type": "ListItem", "position": i + 1, "name": name}
        if url:
            el["item"] = SITE + "/" + url
        els.append(el)
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": els}


def title_of(s):
    m = re.search(r"<title>([^<]+)</title>", s)
    if not m:
        return ""
    return m.group(1).split("·")[0].strip()


def ld_block(obj):
    return ('  <script type="application/ld+json">\n'
            + json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
            + "\n  </script>\n")


def build_ld(fname, s):
    if fname == "index.html":
        return ld_block({"@context": "https://schema.org", "@graph": [
            ORG,
            {"@type": "WebSite", "name": "小学生科技", "url": SITE + "/",
             "description": "专注 Token 中转，为开发者与企业提供稳定、安全、低延迟的 AI 接口接入方案。",
             "publisher": {"@type": "Organization", "name": "小学生科技有限公司"}},
        ]})
    if fname == "404.html":
        return ""
    if fname in CRUMB:
        blocks = [breadcrumb(CRUMB[fname])]
        if fname == "products.html":
            blocks.append({"@context": "https://schema.org", "@type": "ItemList", "name": "产品服务",
                           "itemListElement": [
                               {"@type": "ListItem", "position": i + 1,
                                "item": {"@type": "Service", "name": n,
                                         "provider": {"@type": "Organization", "name": "小学生科技有限公司"}}}
                               for i, n in enumerate(["Token 中转", "多模型接入", "用量计费", "企业 SLA"])]})
        if fname == "news.html":
            arts = re.findall(r'data-title="([^"]+)" data-meta="(\d{4}-\d{2}-\d{2})', s)
            if arts:
                blocks.append({"@context": "https://schema.org", "@type": "ItemList",
                               "itemListElement": [
                                   {"@type": "ListItem", "position": i + 1,
                                    "item": {"@type": "NewsArticle", "headline": t, "datePublished": d,
                                             "author": {"@type": "Organization", "name": "小学生科技有限公司"},
                                             "mainEntityOfPage": SITE + "/news.html"}}
                                   for i, (t, d) in enumerate(arts)]})
        return ld_block(blocks[0]) if len(blocks) == 1 else ld_block(
            {"@context": "https://schema.org", "@graph": blocks})
    # 静态详情页：industry-<id>.html / case-<id>.html
    m = re.match(r"(industry|case)-([a-z]+)\.html$", fname)
    if m:
        name = title_of(s)
        if m.group(1) == "industry":
            items = [("首页", "index.html"), ("产品服务", "products.html"),
                     ("行业方案", "industry.html"), (name, None)]
        else:
            items = [("首页", "index.html"), ("客户案例", "cases.html"), (name, None)]
        return ld_block(breadcrumb(items))
    return ""


def process(fname):
    with io.open(fname, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s

    m = re.search(r'<body[^>]*\bdata-nav="([^"]*)"', s)
    active = m.group(1) if m else ""

    # 1) 静态头尾（老页面替换空容器；新页面替换占位符）
    if HEADER_RE.search(s):
        s = HEADER_RE.sub(lambda _: build_header(active), s, count=1)
    elif "<!--SITE_HEADER-->" in s:
        s = s.replace("<!--SITE_HEADER-->", build_header(active), 1)
    if FOOTER_RE.search(s):
        s = FOOTER_RE.sub(lambda _: FOOTER, s, count=1)
    elif "<!--SITE_FOOTER-->" in s:
        s = s.replace("<!--SITE_FOOTER-->", FOOTER, 1)

    # 2) 内联脚本外置（CSP script-src 'self'）
    if fname == "news.html" and "news-data.js" not in s:
        s = INLINE_SCRIPT_RE.sub('  <script src="assets/js/news-data.js?v=' + V + '"></script>', s, count=1)
    if HEAD_JS_RE.search(s):
        s = HEAD_JS_RE.sub('<script src="assets/js/head.js?v=' + V + '"></script>', s, count=1)

    # 3) 每页清理（内联样式收编等）
    for old, new in CLEANUP.get(fname, []):
        s = s.replace(old, new)

    # 4) 内链改指静态详情页
    if fname == "cases.html":
        s = re.sub(r"case\.html\?id=([a-z]+)", r"case-\1.html", s)
    if fname == "products.html":
        s = re.sub(r"industry\.html\?id=([a-z]+)", r"industry-\1.html", s)

    # 5) showcase 图响应式 srcset
    if fname == "index.html" and "srcset" not in s:
        s = re.sub(r'<img src="assets/img/product-(api|billing|route)\.webp"',
                   # 主图为 1024×1024（与 index.html 现行 srcset 一致），勿写回过期宽度
                   r'<img src="assets/img/product-\1.webp" srcset="assets/img/product-\1-480.webp 480w, assets/img/product-\1.webp 1024w" sizes="(max-width: 960px) 100vw, 50vw"',
                   s)

    # 6) skip-link + 主内容锚点
    if "skip-link" not in s:
        s = re.sub(r"(<body[^>]*>)",
                   r'\1\n  <a class="skip-link" href="#main">跳到主要内容</a>', s, count=1)
    if 'id="main"' not in s:
        s = re.sub(r"<(section|main)\b(?![^>]*\bid=)", r'<\1 id="main" tabindex="-1"', s, count=1)

    # 7) 移动端 meta + og 图尺寸
    icon = '<link rel="icon" href="assets/logo.svg" type="image/svg+xml" />'
    if "apple-touch-icon" not in s and icon in s:
        s = s.replace(icon, icon + '\n  <link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png" />\n'
                      '  <meta name="theme-color" content="#ffffff" />', 1)
    ogimg = '<meta property="og:image" content="https://xxs-tech.com/assets/img/og-cover.jpg" />'
    if "og:image:width" not in s and ogimg in s:
        s = s.replace(ogimg, ogimg + '\n  <meta property="og:image:width" content="1200" />\n'
                      '  <meta property="og:image:height" content="630" />', 1)

    # 8) JSON-LD
    if "application/ld+json" not in s:
        block = build_ld(fname, s)
        if block:
            s = s.replace("</head>", block + "</head>", 1)

    # 9) data.js 按需加载
    if fname in DROP_DATA_JS:
        s = re.sub(r'[ \t]*<script src="assets/js/data\.js[^"]*"></script>\r?\n', "", s)

    # 10) 缓存版本号
    s = s.replace("?v=mm7", "?v=" + V)

    if s != orig:
        with io.open(fname, "w", encoding="utf-8", newline="") as f:
            f.write(s)
        return True
    return False


def main():
    files = sorted(f for f in os.listdir(".") if f.endswith(".html"))
    changed, failed = [], []
    for f in files:
        try:
            if process(f):
                changed.append(f)
        except Exception as e:
            failed.append((f, str(e)))
    print("已更新 %d 个页面：%s" % (len(changed), ", ".join(changed)))
    if failed:
        print("写入受限（待授权步骤重跑）%d 个：%s" % (len(failed), ", ".join(f for f, _ in failed)))
    else:
        print("全部写入成功")

    # 终检报告
    allsrc = ""
    leftovers = {"inline_style": 0, "inline_script": 0, "mm7": 0, "data_js": 0}
    for f in files:
        with io.open(f, "r", encoding="utf-8") as fh:
            t = fh.read()
        leftovers["inline_style"] += len(re.findall(r'\sstyle="', t))
        leftovers["inline_script"] += t.count("<script>")
        leftovers["mm7"] += t.count("?v=mm7")
        leftovers["data_js"] += t.count("assets/js/data.js")
    print("终检：残留内联 style=%d，残留内联脚本=%d，残留 mm7=%d，data.js 引用=%d（应为 industry/case 两页）"
          % (leftovers["inline_style"], leftovers["inline_script"], leftovers["mm7"], leftovers["data_js"]))


if __name__ == "__main__":
    main()
