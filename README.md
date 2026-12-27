# 小学生科技 · 企业官网

「小学生科技有限公司」企业官网静态站点，附带一个仅用 Python 标准库实现的本地服务：
静态文件托管 + 联系表单后端（`POST /api/contact`），无需任何第三方依赖。

站点定位为 Token 中转服务的营销站：首页 / 关于我们 / 产品服务 / 新闻动态 / 客户案例 / 联系我们，
以及 13 个客户案例详情页与 6 个行业方案详情页。

## 本地启动与访问

```bash
python server.py          # 默认监听 http://127.0.0.1:8200
python server.py 9000     # 自定义端口
```

启动后浏览器访问 **http://127.0.0.1:8200** 即可浏览整站。

可选环境变量（详见 `server.py` 顶部文档字符串）：

| 变量 | 作用 |
| --- | --- |
| `XXS_ADMIN_TOKEN` | 查看留言接口 `/api/submissions*` 的口令；缺省每次启动随机生成 |
| `XXS_HOST` | 监听地址，默认仅本机回环 `127.0.0.1` |
| `XXS_TRUST_PROXY=1` | 反向代理后信任 `X-Forwarded-For` 取真实 IP（限频用） |
| `XXS_ARCHIVE_ITEMS` | 留言条数归档阈值（默认 500，最低钳制 50） |
| `XXS_NOTIFY_WEBHOOK` / `XXS_NOTIFY_SMTP_*` | 新留言通知（群机器人 / 邮件，可选） |

生产部署建议置于 Nginx 反向代理之后并启用 HTTPS，参考配置见 `deploy/nginx.conf.example`。

## 目录结构

```
├── index.html            首页（Hero、产品能力、数据带、页脚）
├── about.html            关于我们
├── products.html         产品服务（含模型能力矩阵）
├── news.html             新闻动态列表（详情数据在 assets/js/news-data.js）
├── cases.html            客户案例列表
├── case-*.html           13 个客户案例详情页（内容烘焙自 assets/js/data.js）
├── industry-*.html       6 个行业方案详情页
├── case.html / industry.html   动态兜底容器页（?id= 渲染，已加 noindex）
├── contact.html          联系我们（表单 + 来访路线）
├── privacy.html / terms.html / 404.html
├── robots.txt / sitemap.xml
├── server.py             本地服务：静态托管 + 联系表单后端
├── assets/
│   ├── css/style.css     全站样式
│   ├── js/main.js        交互脚本（导航、表单提交、渲染与动效）
│   ├── js/head.js        尽早注入 js 类（满足严格 CSP 的外置脚本）
│   ├── js/data.js        案例 / 行业页数据源
│   ├── js/news-data.js   新闻详情数据源
│   ├── img/              图片资源（webp / svg / png / jpg）
│   └── logo.svg
├── tools/
│   ├── check_pages.py        校验各页 JSON-LD 与内容烘焙完整性（失败 exit 1）
│   ├── test_server_logic.py  server.py 存储 / 通知逻辑单元测试
│   ├── inject_chrome.py      头尾注入与页面清理脚本（历史构建用）
│   └── make_images.py        图片资源生成脚本
├── deploy/nginx.conf.example Nginx 反向代理参考配置
└── data/               本地运行时数据（留言、日志、归档）——不入库
```

## 不入库的本地内容

以下目录 / 文件为本地运行时产物或历史中间产物，已在 `.gitignore` 中排除，不会进入版本库：

- `data/`：联系表单留言、访问日志与归档（含个人信息）
- `.workbuddy/`、`shots/`、`_edge_profile/`：工作辅助、截图与浏览器配置产物
- `_audit-baseline/`：旧版基线副本（审计用历史快照）
- `__pycache__/`、`.server-*.log`、`*.tmp` 等缓存与日志

## 校验与测试

```bash
python tools/check_pages.py        # 页面 JSON-LD 与内容完整性校验
python tools/test_server_logic.py  # 服务存储 / 通知逻辑单元测试
```

## 说明

- 页面中的公司名、地址、电话、邮箱与 ICP 备案号均为**占位示例**，正式上线前需替换为真实信息并经法务审核（隐私政策页内亦有占位声明）。
- 联系表单为演示后端：留言仅落盘到本地 `data/submissions.json`，未接入真实业务系统。
