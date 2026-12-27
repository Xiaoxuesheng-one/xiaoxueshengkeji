#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
小学生科技有限公司 · 企业官网本地服务（静态文件 + 联系表单后端）

仅使用 Python 标准库，无需任何第三方依赖。

功能：
  - 托管当前目录下的静态网站（index.html / about.html / ...）
  - 提供 POST /api/contact  接收并校验留言，存储到 data/submissions.json
  - 提供 GET  /api/submissions  查看已收集留言（Bearer Token 保护）
  - 提供 GET  /api/submissions.csv  导出全部留言为 CSV（含归档，Bearer Token 保护）
  - 提供 GET  /api/health  健康检查（公开，无敏感信息）

运行：
  python server.py            # 默认 http://127.0.0.1:8200
  python server.py 9000      # 自定义端口

环境变量（均可选）：
  XXS_ADMIN_TOKEN       查看留言口令；未设置时每次启动自动生成随机令牌。
  XXS_HOST              监听地址，默认 127.0.0.1（仅本机回环）。
  XXS_TRUST_PROXY=1     信任 X-Forwarded-For 取真实 IP（Nginx 反代后限频需要）。
  XXS_ARCHIVE_ITEMS     留言条数达到该值自动归档到 data/archive/（默认 500，
                        最低钳制 50，非法值回退默认）。
  XXS_NOTIFY_WEBHOOK    新留言通知群机器人 Webhook，自动适配飞书/钉钉/企微格式。
  XXS_NOTIFY_SMTP_HOST  新留言通知邮件 SMTP 主机，配合
                        XXS_NOTIFY_SMTP_PORT/_USER/_PASS/_FROM/_TO 使用。

生产部署提示：
  - 本服务为演示/开发用途，建议置于 Nginx 反向代理之后，并启用 HTTPS
    （参考配置见 deploy/nginx.conf.example）。
  - 数据落盘为本地 JSON 文件，留言量大了可替换为数据库。
"""

import csv
import gzip
import io
import json
import os
import re
import ssl
import smtplib
import sys
import threading
import datetime
import hashlib
import logging
import logging.handlers
import secrets
import time
import urllib.request
from email.message import EmailMessage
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
    ".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg",
    ".ico", ".webp", ".woff", ".woff2", ".ttf", ".map", ".txt", ".xml",
}

# 静态目录黑名单：留言数据目录一律不对外提供（即使后缀在白名单内），防 PII 被匿名下载；
# _audit-baseline（旧版基线副本，含已废弃的内联脚本）与 .workbuddy（截图/浏览器配置）
# 亦非站点内容，同样不对外提供。
# 注意：该检查必须作用在 normpath 解析后的真实路径上，否则 /assets/../data/ 可绕过。
BLOCKED_NAMES = frozenset({"data", "_audit-baseline", ".workbuddy"})

# 统一下发的安全响应头（end_headers 内注入，覆盖所有响应）
SECURITY_HEADERS = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=()"),
    # CSP：脚本仅允许本地文件（全站页面已无内联脚本，旧基线与截图目录已列入黑名单不对外服务）；
    # 样式无内联 attribute/<style>；
    # ld+json 属数据块（application/ld+json 非 JS MIME），不受 script-src 拦截。
    ("Content-Security-Policy",
     "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
     "font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; "
     "form-action 'self'; frame-ancestors 'none'"),
)

# 联系接口频率限制：单 IP 60 秒内最多 20 次提交（滑动窗口）
RATE_LIMIT = 20
RATE_WINDOW = 60
_RATE = {}
_RATE_LOCK = threading.Lock()

# 请求体上限（字节）：联系表单为小体量 JSON，超过即拒绝，避免超大 body 打爆内存
MAX_BODY = 64 * 1024

# 留言归档：当前留言条数达到阈值即把整个文件移入 data/archive/，避免单文件无限增长
ARCHIVE_DIR = os.path.join(DATA_DIR, "archive")
try:
    # 下限钳制 50：避免阈值配置过小导致归档文件频繁生成
    ARCHIVE_MAX_ITEMS = max(50, int(os.environ.get("XXS_ARCHIVE_ITEMS", "500")))
except ValueError:
    ARCHIVE_MAX_ITEMS = 500  # 非法值回退默认，避免启动即崩溃

# 新留言通知（可选，两者都未配置时静默跳过）：群机器人 Webhook 或 SMTP 邮件
NOTIFY_WEBHOOK = os.environ.get("XXS_NOTIFY_WEBHOOK", "").strip()
SMTP_HOST = os.environ.get("XXS_NOTIFY_SMTP_HOST", "").strip()
SMTP_PORT = int(os.environ.get("XXS_NOTIFY_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("XXS_NOTIFY_SMTP_USER", "").strip()
SMTP_PASS = os.environ.get("XXS_NOTIFY_SMTP_PASS", "")
SMTP_FROM = os.environ.get("XXS_NOTIFY_SMTP_FROM", SMTP_USER).strip()
SMTP_TO = [x.strip() for x in os.environ.get("XXS_NOTIFY_SMTP_TO", "").split(",") if x.strip()]

# 反代后的真实 IP：仅在显式信任代理时解析 X-Forwarded-For，防止客户端伪造
TRUST_PROXY = os.environ.get("XXS_TRUST_PROXY", "") == "1"

APP_VERSION = "1.1.0"
START_TIME = time.time()

# 可做 gzip 压缩的文本类后缀与最小压缩阈值
GZIP_EXT = frozenset({".html", ".css", ".js", ".json", ".svg", ".txt", ".xml", ".map"})
GZIP_MIN = 1024
_gz_cache = {}
_gz_cache_lock = threading.Lock()
# 静态文件内容 + ETag 缓存（键含 mtime/size，文件变更自动失效）
_file_cache = {}
_file_cache_lock = threading.Lock()


def _setup_access_log():
    """访问日志：优先滚动文件 data/access.log（5MB×3），不可写时退回 stderr。"""
    logger = logging.getLogger("xxs.access")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        handler = logging.handlers.RotatingFileHandler(
            os.path.join(DATA_DIR, "access.log"),
            maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8")
    except OSError:
        handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(logging.Formatter("%(asctime)s  %(message)s"))
    logger.addHandler(handler)
    return logger


ACCESS_LOG = _setup_access_log()


def ensure_store():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(ARCHIVE_DIR, exist_ok=True)
    if not os.path.exists(SUBMISSIONS_FILE):
        with open(SUBMISSIONS_FILE, "w", encoding="utf-8") as f:
            json.dump([], f, ensure_ascii=False, indent=2)


def load_submissions():
    try:
        with open(SUBMISSIONS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, list):
            return data
    except Exception:
        pass
    # 文件损坏 / 结构非法：先留底再视为空，避免下一次提交把历史留言覆盖掉
    try:
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        os.replace(SUBMISSIONS_FILE, SUBMISSIONS_FILE + ".corrupt-" + stamp)
    except OSError:
        pass
    return []


_write_lock = threading.Lock()


def save_submission(record):
    # 读-改-写整体加锁，避免并发请求互相覆盖导致丢数据
    with _write_lock:
        items = load_submissions()
        # 条数达到阈值：整文件归档到 data/archive/，当前文件从零继续，避免无限增长
        if len(items) >= ARCHIVE_MAX_ITEMS:
            os.makedirs(ARCHIVE_DIR, exist_ok=True)
            stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
            os.replace(SUBMISSIONS_FILE,
                       os.path.join(ARCHIVE_DIR, "submissions-%s.json" % stamp))
            items = []
        items.append(record)
        # 先写临时文件再原子替换，避免并发写入损坏 JSON
        tmp = SUBMISSIONS_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
        os.replace(tmp, SUBMISSIONS_FILE)


def _notify_text(record):
    return ("官网新留言\n"
            "称呼：%s\n电话：%s\n邮箱：%s\n类型：%s\n时间：%s\n描述：%s" % (
                record.get("name", ""), record.get("phone") or "-",
                record.get("email", ""), record.get("topic") or "-",
                record.get("received_at", ""), record.get("message", "")))


def _notify_webhook(text):
    # 按 Webhook 域名自动适配常见群机器人格式，其余按通用 JSON 发送
    if "feishu" in NOTIFY_WEBHOOK:
        payload = {"msg_type": "text", "content": {"text": text}}
    else:
        # 钉钉 / 企业微信均为 {"msgtype":"text","text":{"content":...}} 结构
        payload = {"msgtype": "text", "text": {"content": text}}
    req = urllib.request.Request(
        NOTIFY_WEBHOOK,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        resp.read()


def _notify_smtp(text, record):
    msg = EmailMessage()
    msg["Subject"] = "[官网留言] %s · %s" % (record.get("topic") or "咨询", record.get("name", ""))
    msg["From"] = SMTP_FROM
    msg["To"] = ", ".join(SMTP_TO)
    msg.set_content(text)
    ctx = ssl.create_default_context()
    if SMTP_PORT == 465:
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15, context=ctx) as srv:
            if SMTP_USER:
                srv.login(SMTP_USER, SMTP_PASS)
            srv.send_message(msg)
    else:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as srv:
            srv.starttls(context=ctx)
            if SMTP_USER:
                srv.login(SMTP_USER, SMTP_PASS)
            srv.send_message(msg)


def notify_submission(record):
    """异步推送新留言通知；任何失败只记日志，绝不影响请求本身。"""
    if not NOTIFY_WEBHOOK and not (SMTP_HOST and SMTP_TO):
        return
    text = _notify_text(record)

    def worker():
        if NOTIFY_WEBHOOK:
            try:
                _notify_webhook(text)
            except Exception as e:
                ACCESS_LOG.warning("notify webhook failed: %s", e)
        if SMTP_HOST and SMTP_TO:
            try:
                _notify_smtp(text, record)
            except Exception as e:
                ACCESS_LOG.warning("notify smtp failed: %s", e)

    threading.Thread(target=worker, daemon=True).start()


def _iter_all_submissions():
    """当前 + 全部归档留言（新的在前），并标注来源文件。

    当前文件保存最新留言，恒排最前；归档按文件名时间戳降序（新归档在前）；
    单个文件内记录按写入顺序（旧→新）反转，使整体严格"新的在前"。
    """
    files = [SUBMISSIONS_FILE]
    if os.path.isdir(ARCHIVE_DIR):
        files += sorted((os.path.join(ARCHIVE_DIR, n)
                         for n in os.listdir(ARCHIVE_DIR) if n.endswith(".json")),
                        reverse=True)
    out = []
    for path in files:
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, list):
                for rec in reversed(data):
                    if isinstance(rec, dict):
                        out.append((os.path.basename(path), rec))
        except Exception:
            continue
    return out


def submissions_csv():
    """导出全部留言（含归档）为 CSV，带 BOM 方便 Excel 直接打开。"""
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["接收时间", "来源文件", "称呼", "电话", "邮箱", "咨询类型", "需求描述"])
    for source, rec in _iter_all_submissions():
        w.writerow([rec.get("received_at", ""), source, rec.get("name", ""),
                    rec.get("phone", ""), rec.get("email", ""),
                    rec.get("topic", ""), rec.get("message", "")])
    return "\ufeff" + buf.getvalue()


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def is_valid_email(email):
    return isinstance(email, str) and len(email) < 200 and _EMAIL_RE.match(email) is not None


def text_field(value):
    """仅接受字符串字段（其余类型一律视为空），统一去首尾空白。"""
    if isinstance(value, str):
        return value.strip()
    return ""


def rate_allowed(ip):
    now = time.time()
    # ThreadingHTTPServer 下多线程共享 _RATE，读-改-写需整体加锁
    with _RATE_LOCK:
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
    # HTTP/1.1：开启 keep-alive 复用连接；每个响应都带 Content-Length，可安全启用
    protocol_version = "HTTP/1.1"
    # 单连接空闲/读超时（秒）：慢速客户端不会长期占用线程
    timeout = 30

    def end_headers(self):
        # 统一注入安全响应头（所有响应路径都会经过这里）
        for name, value in SECURITY_HEADERS:
            self.send_header(name, value)
        BaseHTTPRequestHandler.end_headers(self)

    def _write_body(self, data):
        # HEAD 请求复用 GET 逻辑：响应头照常下发，仅省略响应体
        if not getattr(self, "_head_only", False):
            self.wfile.write(data)

    def _drain_body(self, length=None):
        # keep-alive 下必须丢弃未读的请求体，否则残留字节会污染下一个请求
        if length is None:
            try:
                length = int(self.headers.get("Content-Length", 0))
            except (TypeError, ValueError):
                self.close_connection = True
                return
        if length <= 0:
            return
        if length > 256 * 1024:
            # 超大未读体直接断开连接，避免无意义地读取
            self.close_connection = True
            return
        remaining = length
        while remaining > 0:
            chunk = self.rfile.read(min(65536, remaining))
            if not chunk:
                break
            remaining -= len(chunk)

    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self._write_body(body)

    def client_ip(self):
        # 反代后 client_address 是代理 IP；仅在显式信任代理时解析 XFF 首段
        if TRUST_PROXY:
            first = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            if first:
                return first
        return self.client_address[0]

    def _admin_authorized(self):
        auth = self.headers.get("Authorization", "")
        token = auth[7:].strip() if auth.startswith("Bearer ") else auth.strip()
        # 恒定时间比较，避免逐字节比对的时序侧信道
        return secrets.compare_digest(token.encode("utf-8"), ADMIN_TOKEN.encode("utf-8"))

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
            ".xml": "application/xml; charset=utf-8",
        }.get(ext, "application/octet-stream")
        # 静态文件内容/ETag 联合缓存：避免每次请求都重复读盘 + MD5。
        # 以 (路径, mtime_ns, size) 为键，文件内容变更后自动失效；容量有界防内存膨胀。
        try:
            st = os.stat(filepath)
        except OSError:
            self._not_found()
            return
        key = (filepath, st.st_mtime_ns, st.st_size)
        with _file_cache_lock:
            entry = _file_cache.get(key)
            if entry is None:
                try:
                    with open(filepath, "rb") as f:
                        data = f.read()
                except Exception:
                    self._not_found()
                    return
                etag = '"' + hashlib.md5(data).hexdigest() + '"'
                entry = (data, etag)
                if len(_file_cache) > 128:
                    _file_cache.clear()
                _file_cache[key] = entry
            data, etag = entry

        # HTML/JSON 不缓存，避免改版后用户长时间停留在旧版本；图片/CSS/JS 等静态资源可长缓存
        cache_control = "no-cache" if ext in (".html", ".json") else "public, max-age=604800"
        if_none = self.headers.get("If-None-Match")
        if if_none and if_none == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache_control)
            self.send_header("Vary", "Accept-Encoding")
            self.end_headers()
            return

        # 文本类资源按客户端能力 gzip（压缩结果随文件缓存，容量有界）
        accept = self.headers.get("Accept-Encoding") or ""
        use_gz = ext in GZIP_EXT and "gzip" in accept and len(data) > GZIP_MIN
        body = data
        if use_gz:
            with _gz_cache_lock:
                gz = _gz_cache.get(key)
                if gz is None:
                    if len(_gz_cache) > 128:
                        _gz_cache.clear()
                    gz = gzip.compress(data, 6)
                    _gz_cache[key] = gz
            body = gz

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache_control)
        self.send_header("ETag", etag)
        if use_gz:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        self._write_body(body)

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
        body = b"404 Not Found"
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self._write_body(body)

    def do_HEAD(self):
        self._head_only = True
        try:
            self.do_GET()
        finally:
            self._head_only = False

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        # 健康检查（公开、无敏感信息）：供探活 / 负载均衡使用
        if path == "/api/health":
            self._send_json(200, {
                "ok": True,
                "version": APP_VERSION,
                "uptime_sec": round(time.time() - START_TIME, 1),
                "time": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
            })
            return

        # 查看留言（Bearer Token 保护，避免 token 出现在 URL/日志中）
        if path == "/api/submissions":
            if not self._admin_authorized():
                self._send_json(401, {"ok": False, "error": "未授权的访问"})
                return
            items = load_submissions()
            self._send_json(200, {"ok": True, "count": len(items), "items": items})
            return

        # 留言 CSV 导出（同 Bearer Token 保护），含归档历史，便于导入 CRM / Excel
        if path == "/api/submissions.csv":
            if not self._admin_authorized():
                self._send_json(401, {"ok": False, "error": "未授权的访问"})
                return
            body = submissions_csv().encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="submissions.csv"')
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self._write_body(body)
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
        # 黑名单必须作用在解析后的真实路径上：此前对未规范化路径检查，
        # /assets/../data/xxx 这类单级穿越可绕过（实测可读出 data 内白名单后缀文件）
        rel_parts = os.path.relpath(filepath, BASE_DIR).split(os.sep)
        if any(part in BLOCKED_NAMES for part in rel_parts):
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
            self._drain_body()
            self._not_found()
            return

        # 频率限制：单 IP 滑动窗口
        ip = self.client_ip()
        if not rate_allowed(ip):
            self._drain_body()
            self._send_json(429, {"ok": False, "error": "提交过于频繁，请稍后再试"})
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
        except (TypeError, ValueError):
            self._send_json(400, {"ok": False, "error": "请求体格式错误"})
            return
        if length > MAX_BODY:
            self._drain_body(length)
            self._send_json(413, {"ok": False, "error": "请求体过大"})
            return
        try:
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"ok": False, "error": "请求体格式错误"})
            return
        if not isinstance(data, dict):
            self._send_json(400, {"ok": False, "error": "请求体格式错误"})
            return

        # 蜜罐字段：人对它不可见，一旦有值即为机器人。
        # 返回与成功一致的响应但不落库，避免暴露反垃圾规则。
        if str(data.get("website") or "").strip():
            ACCESS_LOG.warning("spam(honeypot) from %s", ip)
            self._send_json(200, {"ok": True, "message": "提交成功"})
            return

        # 停留时长校验：前端携带页面加载时间 ts，提交间隔过短即为脚本直灌
        ts = None
        ts_raw = data.get("ts")
        if isinstance(ts_raw, str):
            try:
                ts = datetime.datetime.fromisoformat(ts_raw.replace("Z", "+00:00"))
            except ValueError:
                ts = None
        if ts is not None and ts.tzinfo is None:
            ts = ts.astimezone()  # 无时区信息按本地时间处理
        now = datetime.datetime.now().astimezone()
        # 先判"时钟快超 5 分钟"（真实用户刷新页面即可恢复），
        # 再判"停留不足 3 秒/无法解析"（机器人特征，假成功不落库）——
        # 顺序不能反：否则未来时间戳会落进 dwell 分支，400 永远不可达
        if ts is not None and (ts - now).total_seconds() > 300:
            self._send_json(400, {"ok": False, "error": "请求时间无效，请刷新页面后重试"})
            return
        if ts is None or (now - ts).total_seconds() < 3:
            ACCESS_LOG.warning("spam(dwell) from %s ts=%r", ip, ts_raw)
            self._send_json(200, {"ok": True, "message": "提交成功"})
            return

        # 仅接受字符串字段（数字/布尔/嵌套对象一律视为空），统一去首尾空白
        name = text_field(data.get("name"))
        phone = text_field(data.get("phone"))
        email = text_field(data.get("email"))
        topic = text_field(data.get("topic"))
        message = text_field(data.get("message"))

        # 字段长度上限：防止单条超长垃圾记录撑爆留言文件
        for label, value, limit in (
            ("称呼", name, 50), ("电话", phone, 30),
            ("咨询类型", topic, 30), ("需求描述", message, 2000),
        ):
            if len(value) > limit:
                self._send_json(400, {"ok": False, "error": "%s过长（不超过 %d 字）" % (label, limit)})
                return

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
            # 必须使用上方 text_field() 校验后的字符串变量：
            # 直接取原始字段遇非字符串（数字/列表等）会抛 AttributeError 且无兜底
            "phone": phone,
            "email": email,
            "topic": topic,
            "message": message,
            # 带时区的 ISO 时间，跨时区部署与归档排查不含糊
            "received_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        }
        try:
            save_submission(record)
        except Exception as e:
            # 对外不暴露内部错误细节（可能含本地路径等），只记日志
            ACCESS_LOG.warning("save_submission failed: %s", e)
            self._send_json(500, {"ok": False, "error": "存储失败，请稍后重试"})
            return

        # 新留言异步通知（未配置时静默跳过，失败不影响响应）
        notify_submission(record)
        self._send_json(200, {"ok": True, "message": "提交成功"})

    def log_message(self, fmt, *args):
        # 写入滚动文件（不可写时退回 stderr）；只记请求行，绝不记 Authorization 头
        try:
            line = fmt % args
        except Exception:
            line = str(fmt)
        ACCESS_LOG.info("%s - %s", self.client_ip(), line)


def main():
    # 输出被重定向/管道时按行缓冲，确保启动信息（含查看口令）立即可见
    try:
        sys.stdout.reconfigure(line_buffering=True)
    except (AttributeError, ValueError):
        pass
    port = 8200
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    if not _ADMIN_TOKEN_FROM_ENV:
        print("[提示] 未设置 XXS_ADMIN_TOKEN，已自动生成随机查看口令（重启后会变化）。")
        print("    生产环境请通过环境变量固定该口令。")
    ensure_store()
    handler = partial(Handler)
    httpd = ThreadingHTTPServer((HOST, port), handler)
    print("企业官网本地服务已启动： http://%s:%d" % (HOST, port))
    print("版本： %s" % APP_VERSION)
    print("留言数据文件： %s" % SUBMISSIONS_FILE)
    print("留言通知： %s" % (
        "Webhook + 邮件" if (NOTIFY_WEBHOOK and SMTP_HOST and SMTP_TO)
        else "Webhook" if NOTIFY_WEBHOOK
        else "邮件" if (SMTP_HOST and SMTP_TO)
        else "未配置（XXS_NOTIFY_WEBHOOK / XXS_NOTIFY_SMTP_*，可选）"))
    print("访问日志： %s" % (os.path.join(DATA_DIR, "access.log")
                              if isinstance(ACCESS_LOG.handlers[0], logging.handlers.RotatingFileHandler)
                              else "stderr（data 目录不可写）"))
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
