#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
小学生科技有限公司 · 企业官网本地服务（静态文件 + 联系表单后端）

仅使用 Python 标准库，无需任何第三方依赖。

功能：
  - 托管当前目录下的静态网站（index.html / about.html / ...）
  - 提供 POST /api/contact  接收并校验留言，存储到 data/submissions.json
  - 提供 GET  /api/submissions  查看已收集留言（简单口令保护，便于本地查看）

运行：
  python server.py            # 默认 http://127.0.0.1:8200
  python server.py 9000      # 自定义端口

生产部署提示：
  - 本服务为演示/开发用途，建议置于 Nginx 反向代理之后，并启用 HTTPS。
  - 数据落盘为本地 JSON 文件，生产环境请替换为数据库（如 PostgreSQL）。
  - /api/submissions 的查看口令请在部署前修改 ADMIN_TOKEN。
"""

import json
import os
import sys
import threading
import tempfile
import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from functools import partial

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
SUBMISSIONS_FILE = os.path.join(DATA_DIR, "submissions.json")
# 查看留言口令：优先读取环境变量，避免明文写入代码仓库
ADMIN_TOKEN = os.environ.get("XXS_ADMIN_TOKEN", "changeme-admin-token")  # 部署前请通过环境变量修改
# 监听地址：默认仅本地回环（安全），公网访问请置于 Nginx 反向代理之后并改为 0.0.0.0
HOST = os.environ.get("XXS_HOST", "127.0.0.1")

# 允许的静态文件后缀
ALLOWED_EXT = {
    ".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".jpeg",
    ".ico", ".webp", ".woff", ".woff2", ".ttf", ".map", ".txt",
}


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
    items = load_submissions()
    items.append(record)
    with _write_lock:
        # 先写临时文件再原子替换，避免并发写入损坏 JSON
        tmp = SUBMISSIONS_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
        os.replace(tmp, SUBMISSIONS_FILE)


def is_valid_email(email):
    return isinstance(email, str) and "@" in email and "." in email and len(email) < 200


class Handler(BaseHTTPRequestHandler):
    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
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
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _not_found(self):
        self.send_response(404)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"404 Not Found")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        # 查看留言（受口令保护）
        if path == "/api/submissions":
            token = parsed.query.split("token=")[-1] if "token=" in parsed.query else ""
            if token != ADMIN_TOKEN:
                self._send_json(401, {"ok": False, "error": "未授权的访问"})
                return
            self._send_json(200, {"ok": True, "count": len(load_submissions()), "items": load_submissions()})
            return

        # 静态文件
        if path == "/":
            path = "/index.html"
        filepath = os.path.normpath(os.path.join(BASE_DIR, path.lstrip("/")))
        if not filepath.startswith(BASE_DIR):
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

        try:
            length = int(self.headers.get("Content-Length", 0))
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
    if ADMIN_TOKEN == "changeme-admin-token":
        print("⚠️  安全提醒：ADMIN_TOKEN 仍为默认值，任何人都能查看留言。")
        print("    部署到公网前请设置环境变量 XXS_ADMIN_TOKEN。")
    ensure_store()
    handler = partial(Handler)
    httpd = ThreadingHTTPServer((HOST, port), handler)
    print("企业官网本地服务已启动： http://%s:%d" % (HOST, port))
    print("留言数据文件： %s" % SUBMISSIONS_FILE)
    print("查看留言：     http://%s:%d/api/submissions?token=%s" % (HOST, port, ADMIN_TOKEN))
    print("按 Ctrl+C 停止。")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
        httpd.server_close()


if __name__ == "__main__":
    main()
