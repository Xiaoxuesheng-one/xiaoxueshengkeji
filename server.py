#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
小学生科技有限公司 · 企业官网本地服务（静态文件 + 联系表单后端）

仅使用 Python 标准库，无需任何第三方依赖。

功能：
  - 托管当前目录下的静态网站（index.html / about.html / ...）
  - 提供 POST /api/contact  接收并校验留言，存储到 data/submissions.json
  - 提供 GET  /api/submissions  查看已收集留言（Bearer Token 保护）

运行：
  python server.py            # 默认 http://127.0.0.1:8200
  python server.py 9000      # 自定义端口

生产部署提示：
  - 本服务为演示/开发用途，建议置于 Nginx 反向代理之后，并启用 HTTPS。
  - 数据落盘为本地 JSON 文件，生产环境请替换为数据库（如 PostgreSQL）。
  - 查看留言口令：通过环境变量 XXS_ADMIN_TOKEN 设置；未设置时每次启动自动生成随机令牌。
"""

import json
import os
import sys
import threading
import tempfile
import datetime
import hashlib
import secrets
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from functools import partial

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
SUBMISSIONS_FILE = os.path.join(DATA_DIR, "submissions.json")

# 查看留言口令：优先读取环境变量；未设置时生成一个随机令牌（避免固定弱默认值）
# 随机令牌每次启动都会变化，仅用于本地临时查看，生产务必通过环境变量固定。
ADMIN_TOKEN = os.environ.get("XXS_ADMIN_TOKEN") or secrets.token_hex(16)
_ADMIN_TOKEN_FROM_ENV = bool(os.environ.get("XXS_ADMIN_TOKEN"))

# 监听地址：默认仅本地回环（安全），公网访问请置于 Nginx 反向代理之后并改为 0.0.0.0
HOST = os.environ.get("XXS_HOST", "127.0.0.1")

# 允许的静态文件后缀
ALLOWED_EXT = {
    ".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".jpeg",
    ".ico", ".webp", ".woff", ".woff2", ".ttf", ".map", ".txt",
}

# 联系接口频率限制：单 IP 60 秒内最多 20 次提交（滑动窗口）
RATE_LIMIT = 20
RATE_WINDOW = 60
_RATE = {}

# 请求体上限（字节）：联系表单为小体量 JSON，超过即拒绝，避免超大 body 打爆内存
MAX_BODY = 64 * 1024


def ensure_store():
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(SUBMISSIONS_FILE):
        with open(SUBMISSIONS_FILE, "w", encoding="utf-8") as f:
            json.dump([], f, ensure_ascii=False, indent=2)


def load_submissions():
    try:
        with open(SUBMISSIONS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


_write_lock = threading.Lock()


def save_submission(record):
    # 读-改-写整体加锁，避免并发请求互相覆盖导致丢数据
    with _write_lock:
        items = load_submissions()
        items.append(record)
        # 先写临时文件再原子替换，避免并发写入损坏 JSON
        tmp = SUBMISSIONS_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
        os.replace(tmp, SUBMISSIONS_FILE)


def is_valid_email(email):
    return isinstance(email, str) and "@" in email and "." in email and len(email) < 200


def rate_allowed(ip):
    now = time.time()
    # 字典过大时清理长期无请求的 IP，避免 _RATE 随访问 IP 无限膨胀
    if len(_RATE) > 1000:
        for k in [k for k, v in _RATE.items() if not v or now - v[-1] > RATE_WINDOW]:
            _RATE.pop(k, None)
    window = _RATE.get(ip)
    if window is None:
        window = []
    window = [t for t in window if now - t < RATE_WINDOW]
    if len(window) >= RATE_LIMIT:
        return False
    window.append(now)
    _RATE[ip] = window
    return True


class Handler(BaseHTTPRequestHandler):
    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        # 仅对公开的联系接口开放跨域；含留言内容的接口保持同源，避免 PII 被任意站点读取
        if urlparse(self.path).path == "/api/contact":
            self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, filepath):
        ext = os.path.splitext(filepath)[1].lower()
        ctype = {
            ".html": "text/html; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".js": "application/javascript; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".ico": "image/x-icon",
            ".webp": "image/webp",
            ".woff": "font/woff",
            ".woff2": "font/woff2",
            ".ttf": "font/ttf",
            ".map": "application/json; charset=utf-8",
            ".txt": "text/plain; charset=utf-8",
        }.get(ext, "application/octet-stream")
        try:
            with open(filepath, "rb") as f:
                data = f.read()
        except Exception:
            self._not_found()
            return

        etag = '"' + hashlib.md5(data).hexdigest() + '"'
        # HTML/JSON 不缓存，避免改版后用户长时间停留在旧版本；图片/CSS/JS 等静态资源可长缓存
        cache_control = "no-cache" if ext in (".html", ".json") else "public, max-age=86400"
        if_none = self.headers.get("If-None-Match")
        if if_none and if_none == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache_control)
            self.end_headers()
            return

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache_control)
        self.send_header("ETag", etag)
        self.end_headers()
        self.wfile.write(data)

    def _not_found(self):
        # 优先返回带样式的 404 页面，缺失时回退纯文本
        not_found_page = os.path.join(BASE_DIR, "404.html")
        if os.path.exists(not_found_page):
            try:
                with open(not_found_page, "rb") as f:
                    data = f.read()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            except Exception:
                pass
        self.send_response(404)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"404 Not Found")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        # 查看留言（Bearer Token 保护，避免 token 出现在 URL/日志中）
        if path == "/api/submissions":
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                token = auth[7:].strip()
            else:
                token = auth.strip()
            if token != ADMIN_TOKEN:
                self._send_json(401, {"ok": False, "error": "未授权的访问"})
                return
            self._send_json(200, {"ok": True, "count": len(load_submissions()), "items": load_submissions()})
            return

        # 静态文件
        if path == "/":
            path = "/index.html"
        filepath = os.path.normpath(os.path.join(BASE_DIR, path.lstrip("/")))
        # 用 commonpath 判断是否越出站点根目录（startswith 会被 /app-evil 这类前缀绕过）
        try:
            inside = os.path.commonpath([BASE_DIR, filepath]) == BASE_DIR
        except ValueError:
            inside = False
        if not inside:
            self._not_found()
            return
        if os.path.isdir(filepath):
            filepath = os.path.join(filepath, "index.html")
        ext = os.path.splitext(filepath)[1].lower()
        if ext not in ALLOWED_EXT:
            self._not_found()
            return
        if not os.path.exists(filepath):
            self._not_found()
            return
        self._send_file(filepath)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/contact":
            self._not_found()
            return

        # 频率限制：单 IP 滑动窗口
        ip = self.client_address[0]
        if not rate_allowed(ip):
            self._send_json(429, {"ok": False, "error": "提交过于频繁，请稍后再试"})
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
        except (TypeError, ValueError):
            self._send_json(400, {"ok": False, "error": "请求体格式错误"})
            return
        if length > MAX_BODY:
            self._send_json(413, {"ok": False, "error": "请求体过大"})
            return
        try:
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"ok": False, "error": "请求体格式错误"})
            return

        name = (data.get("name") or "").strip()
        email = (data.get("email") or "").strip()
        message = (data.get("message") or "").strip()

        if not name:
            self._send_json(400, {"ok": False, "error": "请填写称呼"})
            return
        if not is_valid_email(email):
            self._send_json(400, {"ok": False, "error": "邮箱格式不正确"})
            return
        if not message:
            self._send_json(400, {"ok": False, "error": "请填写需求描述"})
            return

        record = {
            "name": name,
            "phone": (data.get("phone") or "").strip(),
            "email": email,
            "topic": (data.get("topic") or "").strip(),
            "message": message,
            "received_at": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        try:
            save_submission(record)
        except Exception as e:
            self._send_json(500, {"ok": False, "error": "存储失败：" + str(e)})
            return

        self._send_json(200, {"ok": True, "message": "提交成功"})

    def log_message(self, fmt, *args):
        sys.stderr.write("[server] " + (fmt % args) + "\n")


def main():
    port = 8200
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    if not _ADMIN_TOKEN_FROM_ENV:
        print("ℹ️  未设置 XXS_ADMIN_TOKEN，已自动生成随机查看口令（重启后会变化）。")
        print("    生产环境请通过环境变量固定该口令。")
    ensure_store()
    handler = partial(Handler)
    httpd = ThreadingHTTPServer((HOST, port), handler)
    print("企业官网本地服务已启动： http://%s:%d" % (HOST, port))
    print("留言数据文件： %s" % SUBMISSIONS_FILE)
    if not _ADMIN_TOKEN_FROM_ENV:
        print("查看留言口令（随机）： %s" % ADMIN_TOKEN)
        print("查看留言：     curl -H \"Authorization: Bearer %s\" http://%s:%d/api/submissions" % (ADMIN_TOKEN, HOST, port))
    else:
        print("查看留言：     curl -H \"Authorization: Bearer $XXS_ADMIN_TOKEN\" http://%s:%d/api/submissions" % (HOST, port))
    print("按 Ctrl+C 停止。")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
        httpd.server_close()


if __name__ == "__main__":
    main()
