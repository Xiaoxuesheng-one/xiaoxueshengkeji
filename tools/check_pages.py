# -*- coding: utf-8 -*-
"""校验所有页面 JSON-LD 可解析 + 静态详情页内容烘焙完整。"""
import io
import json
import os
import re
import sys

sys.stdout.reconfigure(line_buffering=True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

LD_RE = re.compile(r'<script type="application/ld\+json">([\s\S]*?)</script>')
pages = sorted(f for f in os.listdir(".") if f.endswith(".html"))
bad = 0
no_ld = []
misses = []
for f in pages:
    s = io.open(f, encoding="utf-8").read()
    blocks = LD_RE.findall(s)
    if not blocks:
        no_ld.append(f)
        continue
    for b in blocks:
        try:
            json.loads(b)
        except Exception as e:
            bad += 1
            print("LD 解析失败 %s: %s" % (f, e))
print("JSON-LD：%d 个页面有数据，%d 个无（404 属正常），解析失败 %d" % (
    len(pages) - len(no_ld), len(no_ld), bad))
print("无 JSON-LD 页面：%s" % ", ".join(no_ld))

# 静态详情页内容抽查
def check(fname, needles):
    s = io.open(fname, encoding="utf-8").read()
    miss = [n for n in needles if n not in s]
    print("%s: %s" % (fname, "OK" if not miss else "缺失 %s" % miss))
    misses.extend(miss)

check("case-kefu.html", ["智能路由", "0.4s", "客户怎么说",
                         'href="case-kb.html"', "case-metrics", "from openai import",
                         'id="siteHeader"', "skip-link", "application/ld+json"])
check("industry-marketing.html", ["内容营销", "典型场景", "核心能力",
                                   'href="industry-kefu.html"', 'class="ind-hero ready"'])
check("index.html", ["skip-link", "theme-color", "apple-touch-icon", "og:image:width",
                     "srcset", 'class="active"', "application/ld+json",
                     '<header id="siteHeader" class="site-header">\n    <div class="container nav">'])
check("contact.html", ['name="website"', "autocomplete=\"name\"", "autocomplete=\"email\"",
                       "autocomplete=\"tel\"", "btn-block", "hp-field"])
check("news.html", ["news-data.js", "news-empty"])
check("privacy.html", ["legal-crumb", "legal-h1", "link-ink", "container-narrow", "u-pt120"])
check("404.html", ["notfound", 'id="main"'])

# 任何解析失败或内容缺失都应让调用方（CI / 手工）感知：非零退出
if bad or misses:
    sys.exit(1)
print("ALL CHECKS PASSED")
