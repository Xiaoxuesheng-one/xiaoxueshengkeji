# 更新日志

本文件记录本项目所有值得关注的变更。版本号与提交备注约定见 [README.md](README.md) 的「版本与提交规范」一节；
变更条目按版本倒序排列，最新版本在前。

## v1.2 - 2026-12-27

合并页面语义结构、样式修复与缓存/版本管理三类改动；无任何业务逻辑变更。

### 变更

- **页面语义结构**（404 / about / cases / contact / index / news / privacy / products / terms.html）：
  主内容包裹 `<main id="main" tabindex="-1">`，原挂在内层 `<section>` 上的 `id` 与 `tabindex` 移至 `<main>`；
  子页 hero 主标题（about / cases / contact / news / products）由 `<h2>` 提升为 `<h1>`
- **assets/css/style.css**：
  文件末尾追加的「视觉增强」覆盖块合并回基础规则（btn-primary 渐变、hero-banner 渐变、glass-card 3D 倾斜、
  card / news-item hover 抬升等），选择器统一为 `.news-item`；
  字号刻度上调一档（`--fs-2xs` 11→12px … `--fs-2xl` 20→21px），body 行高 1.65→1.7；
  修复品牌条错位：`.section-head` / `.page-hero .section-head` 移除 `max-width`，宽度限制下放到文本子元素
  （`.tag / h1 / h2 / p` + `margin-inline: auto`，置于 margin 简写规则之后方能生效），
  `hero-strip` 不再被父级限宽挤成 4+2 折行；`hero-strip` 增加 `row-gap: 16px`，
  并在 `@media (max-width: 1080px)` 下去除竖分隔线，避免折行行首挂"断头线"
- **缓存破决与版本字符串**（30 个根目录 HTML）：资源查询串 `?v=mm8` 一步升至 `?v=1.2`
  （css / js 同槽位），页面内版本字符串即反映发布版本，并破除浏览器 24 小时静态资源缓存；
  server.py 代码内版本字符串 `APP_VERSION` 由 1.1.0 升至 **1.2.0**
- **README.md**：版本行更新为 v1.2

### 说明

- 版本号 1.2 的落点：页面内资源版本串 `?v=1.2`、server.py 的 `APP_VERSION`、本更新日志、README 版本行
- products 页品牌条现为单行六项居中；cases / contact / news 等同样使用 hero-strip 的页面已回归检查正常

## v1.1 - 2026-12-27

全站模型版本刷新为各厂商最新世代（以厂商官网 / 官方文档与主流模型平台公开信息核对，检索截至 2026-12-27）。

### 变更

- OpenAI：GPT-6 → **GPT-6.3 Astra**（旗舰位、模型广场卡片与终端演示、代码示例的模型 ID 同步更新）
- Anthropic：Opus 5 → **Opus 5.6**
- Google：Gemini 3.x → **Gemini 4**（含 Neon 变体）
- DeepSeek：V4 → **V4.1**（V4.1-Flash / V4-Pro）
- 通义千问：Qwen3.8 → **Qwen4**（旗舰 Qwen4-Max；开源权重 Qwen4-35B-A3B）
- 智谱：GLM-4.6 → **GLM-5.4 / GLM-5.3-Flash**
- Kimi：K3 → **K3.2 Flash**（K3 在其官方文档中已标为上一代旗舰）
- 能力矩阵代表版本 chips、模型广场 hero 条与 `index.html` / `main.js` / `data.js` 中的模型 ID 一并同步

### 说明

- Grok、文心 ERNIE、豆包 / Seed：本轮检索到的版本信息相互矛盾或缺失，为避免写入无依据的版本号，维持原样
- 版本号仅影响展示与示例代码字符串，不涉及任何业务逻辑改动

## v1.0 - 2026-12-27

基线版本（Git 标签 `v1.0`，只打标签、暂不发布 GitHub Release）。
该标签所在提交的业务代码与基线提交 `dd71b83` 完全一致，差异仅为本次补充的版本管理与开源文档。

### 新增

- 全站静态页面：首页、关于我们、产品服务、新闻动态、客户案例列表、联系我们、隐私政策、服务条款、404，
  以及 13 个客户案例详情页与 6 个行业方案详情页
- 本地服务 `server.py`：仅用 Python 标准库的静态托管 + 联系表单后端
  （`POST /api/contact`、留言查看/CSV 导出、健康检查、限频、蜜罐与停留校验、归档与可选通知）
- `tools/` 校验与构建脚本：页面完整性校验、服务逻辑单元测试、头尾注入、图片生成
- `deploy/nginx.conf.example`：生产环境反向代理参考配置
- `robots.txt`、`sitemap.xml`
- 仓库文档与版本管理：`README.md`、`.gitignore`、本更新日志、`LICENSE`（MIT）

### 变更 / 修复（基线提交 `dd71b83` 所纳入）

- ICP 备案号省份前缀与注册地统一（鲁ICP → 粤ICP，全站 30 个文件）
- 联系表单 `ts` 字段改为发送页面加载时间，修复服务端停留校验误杀全部真实提交的问题
- 表单提交补发蜜罐字段 `website`；服务端留言记录改用校验后的字段，修复非字符串字段导致的无响应崩溃
- 新闻列表、弹窗数据源与结构化数据三处标题对齐；案例/行业相关链接统一为静态页形态；
  动态兜底页加 `noindex` 并从 sitemap 移除
- 隐私政策补充访问日志与通知渠道披露，加密表述与实际部署方式对齐
- 移除不存在的「在线客服」入口等与页面实际不符的表述
