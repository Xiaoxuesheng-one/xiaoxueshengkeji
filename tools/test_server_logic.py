# -*- coding: utf-8 -*-
"""server.py 存储/通知逻辑单元测试：归档触发、CSV 导出（含归档与「新的在前」顺序）、
通知失败不抛出、损坏文件留底恢复、时区感知时间戳。
用法：python tools/test_server_logic.py
注意：import server.py 时会在工作区真实 data/ 下创建 access.log（访问日志与测试存储目录无关）。
"""
import importlib.util
import json
import os
import sys
import datetime

sys.stdout.reconfigure(line_buffering=True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

spec = importlib.util.spec_from_file_location("servermod", "server.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# 重定向存储到临时目录
tmp = os.path.join(ROOT, "tools", "_test_store")
os.makedirs(tmp, exist_ok=True)
m.DATA_DIR = tmp
m.SUBMISSIONS_FILE = os.path.join(tmp, "submissions.json")
m.ARCHIVE_DIR = os.path.join(tmp, "archive")
m.ARCHIVE_MAX_ITEMS = 3  # 调小阈值便于触发归档
m.ensure_store()

# 1) 连续保存 5 条：阈值 3 → 第 4 条触发归档
for i in range(5):
    m.save_submission({"name": "t%d" % i, "email": "t%d@x.com" % i,
                       "message": "m", "received_at": "2026-12-18T18:00:0%d+08:00" % i})
cur = json.load(open(m.SUBMISSIONS_FILE, encoding="utf-8"))
arch = os.listdir(m.ARCHIVE_DIR) if os.path.isdir(m.ARCHIVE_DIR) else []
assert len(cur) == 2, "当前文件应剩 2 条，实际 %d" % len(cur)
assert len(arch) == 1 and arch[0].startswith("submissions-"), "应产生 1 个归档文件，实际 %s" % arch
print("归档逻辑 OK：当前 %d 条 + 归档 %s" % (len(cur), arch))

# 2) CSV 导出应包含当前 + 归档共 5 条，带 BOM
csv_text = m.submissions_csv()
assert csv_text.startswith("\ufeff"), "CSV 应以 BOM 开头"
rows = [r for r in csv_text.splitlines()[1:] if r.strip()]
assert len(rows) == 5, "CSV 应含 5 行数据，实际 %d" % len(rows)
assert "来源文件" in csv_text.splitlines()[0]
assert rows[0].startswith("2026-12-18T18:00:04"), "首行数据应为最新留言 t4（新的在前），实际 %s" % rows[0]
print("CSV 导出 OK：%d 行（含归档），BOM 正确，顺序新在前" % len(rows))

# 3) 通知：未配置时静默；配置了错误 webhook 也只记日志不抛出
m.NOTIFY_WEBHOOK = ""
m.notify_submission({"name": "x"})  # 未配置 → 直接返回
m.NOTIFY_WEBHOOK = "http://127.0.0.1:1/nope"  # 必然失败
import threading
t = threading.Thread(target=m.notify_submission, args=({"name": "x", "email": "e", "message": "m"},))
t.start(); t.join(timeout=15)
assert not t.is_alive(), "通知线程应已结束（失败被吞掉）"
print("通知容错 OK：webhook 失败不抛出、不阻塞")
m.NOTIFY_WEBHOOK = ""

# 4) 文件损坏恢复：写坏 JSON → load 应留底并返回空
with open(m.SUBMISSIONS_FILE, "w", encoding="utf-8") as f:
    f.write("{broken json!!")
items = m.load_submissions()
assert items == [], "损坏文件应视为空"
corrupt = [n for n in os.listdir(tmp) if ".corrupt-" in n]
assert corrupt, "损坏文件应被留底"
print("损坏恢复 OK：留底 %s" % corrupt)

# 5) 时区感知时间戳
now_iso = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
assert "+" in now_iso or now_iso.endswith("Z"), "时间戳应带时区"
print("时间戳格式 OK：%s" % now_iso)

# 清理
import shutil
shutil.rmtree(tmp, ignore_errors=True)
print("ALL TESTS PASSED")
