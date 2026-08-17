/* 小学生科技有限公司 · 企业官网交互脚本（深色主题 / 含真实表单提交） */
(function () {
  "use strict";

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

  /* ---------- 导航高亮 ---------- */
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (href === path || (path === "" && href === "index.html")) {
      a.classList.add("active");
    }
  });

  /* ---------- 新闻：分类筛选 ---------- */
  var filterBar = document.querySelector(".filters");
  if (filterBar) {
    var items = document.querySelectorAll(".news-item");
    filterBar.querySelectorAll(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        filterBar.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        var cat = chip.getAttribute("data-cat");
        items.forEach(function (it) {
          var match = cat === "all" || it.getAttribute("data-cat") === cat;
          it.style.display = match ? "" : "none";
        });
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

    function openModal(data) {
      catEl.textContent = data.cat;
      titleEl.textContent = data.title;
      metaEl.textContent = data.meta;
      bodyEl.innerHTML = data.body;
      overlay.classList.add("open");
      document.body.style.overflow = "hidden";
    }
    function closeModal() {
      overlay.classList.remove("open");
      document.body.style.overflow = "";
    }

    var NEWS = window.NEWS || {};
    document.querySelectorAll(".news-item").forEach(function (it) {
      it.addEventListener("click", function () {
        var id = it.getAttribute("data-id");
        var d = NEWS[id] || {
          cat: it.getAttribute("data-cat-label") || "动态",
          title: it.getAttribute("data-title") || "",
          meta: it.getAttribute("data-meta") || "",
          body: "<p>详情即将上线。</p>"
        };
        openModal(d);
      });
    });

    closeBtn.addEventListener("click", closeModal);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });
  }

  /* ---------- 联系表单：真实提交到后端 ---------- */
  var form = document.getElementById("contact-form");
  if (form) {
    var okBox = document.getElementById("form-ok");
    var errBox = document.getElementById("form-err");
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function setError(field, msg) {
      var wrap = field.closest(".field");
      wrap.classList.add("invalid");
      var err = wrap.querySelector(".err");
      if (err && msg) err.textContent = msg;
    }
    function clearError(field) {
      field.closest(".field").classList.remove("invalid");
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
      var original = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "提交中…";

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.value.trim(),
          phone: form.querySelector("#phone").value.trim(),
          email: email.value.trim(),
          topic: form.querySelector("#topic").value,
          message: msg.value.trim(),
          ts: new Date().toISOString()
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
          if (errBox) {
            errBox.textContent = "提交失败：" + err.message + "（请稍后重试，或直接邮件联系 hello@xxs-tech.com）";
            errBox.style.display = "block";
          }
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = original;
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
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

    revealEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top >= vh - 1) { el.classList.add("reveal"); io.observe(el); }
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
  var indRoot = document.querySelector(".ind-detail");
  if (indRoot) {
    var INDUSTRIES = {
      kefu: { icon: "💬", name: "智能客服", lead: "7×24 多轮应答与工单分流，让有限的人工坐席服务更多客户。",
        points: ["多轮对话与意图识别，自动应答高频咨询", "工单自动分流与转人工，无缝衔接人工坐席", "知识库 RAG 检索，回答基于企业自有资料", "会话质检与情绪识别，持续提升服务体验"],
        scenes: ["售前咨询与产品答疑", "订单/物流/售后自助", "工单预处理与摘要"], benefit: "显著降低人工坐席压力，平均响应时间从分钟级降到秒级。",
        caseQuote: "接入中转站后，高峰时段再也不用临时扩招坐席，一个入口就接好了所有模型，工单分流准确率也上来了。", caseAuthor: "— 某头部电商 客服负责人" },
      marketing: { icon: "✍️", name: "内容营销", lead: "文案、脚本、种草图文批量生成，统一计量与限流，让创意规模化。",
        points: ["多平台文案一键改写与风格统一", "脚本、标题、种草短文批量产出", "结合品牌语调做内容合规校验", "A/B 文案生成与效果对比建议"],
        scenes: ["社媒图文与小红书种草", "短视频脚本与分镜", "电商详情页与卖点提炼"], benefit: "内容产能成倍提升，单篇成本显著下降。",
        caseQuote: "同样的团队，一个月的种草内容从几十篇变成上千篇，而且能一键切不同平台风格，运营同学终于不用熬夜改稿了。", caseAuthor: "— 某新消费品牌 内容运营总监" },
      edu: { icon: "🎓", name: "智能教育", lead: "个性化讲解与作业辅导，让每个学习者都拥有专属 AI 老师。",
        points: ["分步骤讲解与错题归因", "根据学情定制练习与讲解节奏", "多模态答疑，支持公式与图示", "内容安全过滤，适合未成年人场景"],
        scenes: ["K12 作业辅导", "语言学习与口语陪练", "职业培训与考证"], benefit: "让优质讲解可被规模化交付，呼应「小学生也能用大模型」的初心。",
        caseQuote: "内置的内容安全过滤让我们敢把它用在未成年人场景，分步骤讲解也比直接给答案更能帮助孩子理解。", caseAuthor: "— 某在线教育平台 产品负责人" },
      data: { icon: "📊", name: "数据分析", lead: "自然语言查数、自动生成图表与洞察，让业务人员直接用数据说话。",
        points: ["对话式取数，无需写 SQL", "自动生成图表与可视化报告", "异常检测与归因分析建议", "对接数仓与 BI，权限隔离可控"],
        scenes: ["经营看板与周报", "用户行为分析", "财务与运营核对"], benefit: "降低用数门槛，决策从「等报表」变为「问一句」。",
        caseQuote: "业务同学现在自己就能问出本周的转化漏斗，不用再排队等数据团队出报表，周会效率明显高了。", caseAuthor: "— 某 SaaS 企业 数据负责人" },
      retail: { icon: "🛒", name: "电商导购", lead: "商品问答、推荐话术与售后助手，贯穿「逛—买—复购」全链路。",
        points: ["商品问答与参数对比", "个性化推荐与导购话术", "评价/舆情摘要与卖点提炼", "售后助手自动处理退换与催付"],
        scenes: ["详情页智能导购", "私域社群运营", "大促客服高峰承接"], benefit: "提升转化与复购，大促期间弹性承接流量高峰。",
        caseQuote: "大促当天的咨询量是平时的十几倍，中转站自动扩容稳稳压住，导购话术统一了之后转化也更好看。", caseAuthor: "— 某品牌旗舰店 电商运营" },
      rnd: { icon: "💻", name: "研发提效", lead: "代码补全、评审与文档生成，嵌入现有研发工作流不打断心流。",
        points: ["IDE 内代码补全与单测生成", "MR/PR 自动评审与风险点提示", "接口文档与变更说明自动生成", "私有化部署，代码不出内网"],
        scenes: ["日常编码与重构", "代码评审与规范检查", "技术文档维护"], benefit: "研发交付节奏更快，重复劳动交给模型。",
        caseQuote: "私有化部署让我们敢把代码放进去，MR 自动评审帮我们拦下了不少低级问题， reviewer 的精力省下来看架构。", caseAuthor: "— 某金融科技公司 研发负责人" }
    };
    var order = ["kefu", "marketing", "edu", "data", "retail", "rnd"];
    var id = (location.search.match(/[?&]id=([^&]+)/) || [])[1] || "kefu";
    var d = INDUSTRIES[id] || INDUSTRIES.kefu;

    indRoot.querySelector(".ind-ico").textContent = d.icon;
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
      a.href = "industry.html?id=" + k;
      a.textContent = INDUSTRIES[k].name;
      rel.appendChild(a);
    });
  }

  /* ---------- 客户案例详情页（case.html） ---------- */
  var caseRoot = document.querySelector(".case-detail");
  if (caseRoot) {
    var CASES = {
      kefu: {
        badge: "精选案例 · 智能客服",
        name: "某头部电商客服平台：把首响从 1.2s 降到 0.4s",
        lead: "日均处理超千万次对话请求，原先自建的多模型接入层在晚高峰频繁超时。接入中转站后，稳定性与延迟同时改善。",
        metrics: [{ v: "0.4s", l: "平均首响" }, { v: "99.97%", l: "可用性" }, { v: "-60%", l: "运维投入" }],
        challenge: [
          "晚高峰多模型并发，自建接入层频繁超时与雪崩",
          "各厂商协议不一，每次接入新模型都要单独适配",
          "运维团队长期被超时告警与容量规划消耗"
        ],
        solution: [
          "统一接入层替换为中转站，一次对接覆盖全部模型",
          "智能路由按健康度与延迟自动选节点，全球加速兜底",
          "用量看板与告警下沉到中转站，运维不再轮班盯超时"
        ],
        results: [
          "平均首响从 1.2s 降到 0.4s",
          "高峰期可用性提升至 99.97%",
          "模型接入运维投入下降约 60%"
        ],
        quote: "我们把复杂的模型接入交给中转站后，团队终于能专注于对话体验本身，而非半夜处理超时告警。",
        author: "— 该平台 CTO",
        codeLang: "Python",
        code: `from openai import OpenAI

client = OpenAI(
    base_url="https://gateway.xxs-tech.com/v1",
    api_key="sk-xxx",  # 中转站统一管理的一把密钥
)

# 智能路由自动选就近节点，晚高峰自动兜底
resp = client.chat.completions.create(
    model="auto",          # 中转站按延迟/健康度自动选模型
    messages=[{"role": "user", "content": "我的订单到哪了？"}],
    stream=True,
)
for chunk in resp:
    print(chunk.choices[0].delta.content, end="")`,
        codeCap: "客服场景用 stream 流式输出，首响稳定在 0.4s 附近。"
      },
      kb: {
        badge: "SaaS · 智能助手",
        name: "知识库问答产品：接入周期从 2 周缩短至 1 天",
        lead: "面向企业的知识库问答，结合向量检索与多模型编排。借助中转站统一计量与路由，新模型上线不再阻塞产品节奏。",
        metrics: [{ v: "1 天", l: "接入周期" }, { v: "10+", l: "可选模型" }, { v: "统一", l: "计量账单" }],
        challenge: [
          "每接一个模型就要改一遍后端与计费逻辑",
          "向量与对话模型来自不同厂商，编排复杂",
          "多团队共用一套额度，成本难以分摊"
        ],
        solution: [
          "中转站统一 API，新增模型无需改动业务代码",
          "Embedding 与对话模型经中转站统一编排与重试",
          "子账号与项目级额度，费用按团队自动归集"
        ],
        results: [
          "新模型接入周期从 2 周缩短至 1 天",
          "可同时对比 10+ 模型选最优效果",
          "各团队用量与成本清晰可追溯"
        ],
        quote: "多模型对比和计费原来要我们自己写一整套，现在基本交给中转站，产品同学能把精力放回问答质量上。",
        author: "— 该产品 技术负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# Embedding 与对话统一走中转站，新增模型零改动
docs = client.embeddings.create(model="text-embedding", input=chunks).data

resp = client.chat.completions.create(
    model="auto",
    messages=[
        {"role": "system", "content": f"基于知识库：{retrieved}"},
        {"role": "user", "content": question},
    ],
)`,
        codeCap: "Embedding 与对话模型同一套 API，切换模型不改业务代码。"
      },
      content: {
        badge: "内容 · 营销生成",
        name: "某新媒体内容平台：月度内容成本下降 35%",
        lead: "面向多平台的营销内容生产，原先按模型单独采购额度、成本高且难核算。接入中转站后统一额度分配与按量计费，成本透明可控。",
        metrics: [{ v: "35%", l: "月度成本↓" }, { v: "10+", l: "并行项目" }, { v: "统一", l: "额度计量" }],
        challenge: ["多平台文案与脚本分散调用，成本难核算", "峰值创作期额度耗尽，影响交付", "模型效果对比靠人工，效率低"],
        solution: ["中转站统一额度池，按项目细粒度分配", "用量看板实时预警，避免超额中断", "同一 Prompt 多模型 A/B，自动选优"],
        results: ["月度内容生产成本下降约 35%", "并行项目额度冲突归零", "文案产出效率显著提升"],
        quote: "额度统一之后，财务终于能看清每一篇内容的模型成本了。",
        author: "— 该平台 运营负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 同一 Prompt 多模型 A/B，按项目额度计费
for m in ["gpt-4o", "qwen-max", "deepseek-v3"]:
    r = client.chat.completions.create(
        model=m,
        messages=[{"role": "user", "content": prompt}],
    )
    print(m, "->", r.choices[0].message.content)`,
        codeCap: "并行项目额度隔离，成本按项目归集。"
      },
      ecommerce: {
        badge: "出海 · 多语言",
        name: "某跨境电商出海应用：海外区域延迟 -45%",
        lead: "面向欧美与东南亚市场，原先直连模型延迟高、体验差。依托中转站全球加速节点，多语言翻译与客服做到就近接入、稳定低延迟。",
        metrics: [{ v: "-45%", l: "区域延迟" }, { v: "12", l: "加速节点" }, { v: "30+", l: "语言覆盖" }],
        challenge: ["海外用户直连延迟高，跳出明显", "多语言模型分散，切换复杂", "大促期间海外流量激增易拥塞"],
        solution: ["全球加速节点就近接入，路由自动选优", "翻译/客服模型统一 API 切换", "限流与重试兜底，高峰稳定"],
        results: ["海外重点区域延迟下降约 45%", "多语言支持覆盖 30+ 语种", "大促高峰抖动明显减少"],
        quote: "全球加速把海外体验拉到了国内水平，客服好评率明显回升。",
        author: "— 该出海团队 技术负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 全球加速：按 region 就近接入
resp = client.chat.completions.create(
    model="auto",
    extra_body={"region": "us-east"},  # 中转站就近节点
    messages=[{"role": "user", "content": "Translate to EN: 这件外套怎么洗？"}],
)`,
        codeCap: "海外区域延迟下降约 45%。"
      },
      finance: {
        badge: "金融 · 企业内嵌",
        name: "某银行智能风控助手：通过等保合规评审",
        lead: "对数据安全与合规要求极高，模型调用必须内网隔离、调用全程审计。中转站私有化部署满足等保与审计追溯要求。",
        metrics: [{ v: "等保", l: "合规评审" }, { v: "内网", l: "隔离部署" }, { v: "全链路", l: "审计追溯" }],
        challenge: ["公有云模型直连存在数据出境风险", "缺乏调用审计，合规难证明", "多模型能力需统一管控"],
        solution: ["私有化部署，模型调用不出内网", "中转站记录全链路调用与审计日志", "统一网关管控模型权限与配额"],
        results: ["顺利通过等保合规评审", "敏感数据零出境", "调用行为全程可追溯"],
        quote: "私有化加审计追溯，是银行最看重的两条，中转站都满足了。",
        author: "— 该行 风控科技部",
        codeLang: "Python",
        code: `from openai import OpenAI
# 私有化部署：调用不出内网
client = OpenAI(base_url="http://inner-gateway.xxs-tech/v1", api_key="sk-xxx")

resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "判断该笔交易是否异常"}],
    extra_body={"audit": True},  # 全链路审计日志
)`,
        codeCap: "内网隔离 + 全链路审计，满足等保要求。"
      },
      edu: {
        badge: "教育 · 个性化",
        name: "在线教育辅导工具：模型成本优化 28%",
        lead: "为不同学科动态选择最合适模型，按学生用量精细计费，让 AI 辅导既个性化又可控本。",
        metrics: [{ v: "28%", l: "模型成本↓" }, { v: "学科级", l: "模型路由" }, { v: "按量", l: "精细计费" }],
        challenge: ["单一模型难兼顾所有学科效果", "学生用量波动大，包月浪费", "未成年人内容需安全过滤"],
        solution: ["按学科动态路由最优模型", "按学生实际用量精细计费", "内容安全分级，适配未成年人场景"],
        results: ["模型综合成本优化约 28%", "学科辅导效果提升", "合规与安全达标"],
        quote: "按学科选模型、按用量计费，成本和学习效果同时改善了。",
        author: "— 该教育产品 负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 按学科动态路由模型，按用量精细计费
model = route_by_subject("math")  # 数学 -> 推理强模型
resp = client.chat.completions.create(
    model=model,
    messages=[{"role": "user", "content": "讲讲勾股定理"}],
    extra_body={"safety": "minor"},  # 未成年人内容安全分级
)`,
        codeCap: "学科级路由 + 未成年人安全分级。"
      },
      dev: {
        badge: "开发者 · 工具",
        name: "独立开发者工具：5 分钟完成首次模型调用",
        lead: "个人开发者验证创意最怕后端繁杂。统一 API 一行接入，无需维护多套密钥与适配，几分钟跑通首个请求。",
        metrics: [{ v: "5 分钟", l: "首次调用" }, { v: "1 套", l: "API 接入" }, { v: "0", l: "后端维护" }],
        challenge: ["多厂商密钥与协议繁琐", "额度与计费各自为政", "验证阶段不愿投入运维"],
        solution: ["OpenAI 兼容统一 API", "一个密钥覆盖全部模型", "控制台一键查看用量与账单"],
        results: ["首次模型调用 5 分钟跑通", "创意验证周期大幅缩短", "零后端维护负担"],
        quote: "我只要写好产品逻辑，模型接入这种脏活交给中转站就行。",
        author: "— 独立开发者",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 一行接入，5 分钟跑通首个请求
print(client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "Hello!"}],
).choices[0].message.content)`,
        codeCap: "一把密钥覆盖全部模型，零后端维护。"
      },
      data: {
        badge: "数据 · 经营分析",
        name: "经营分析 BI 平台：报表交付周期 -70%",
        lead: "业务同学用自然语言问数替代人工取数，结果统一回流权限体系，报表从等排期变成随问随出。",
        metrics: [{ v: "-70%", l: "报表周期" }, { v: "对话式", l: "取数方式" }, { v: "统一", l: "权限回流" }],
        challenge: ["报表依赖数据团队排期，滞后", "业务人员不会写 SQL", "取数权限分散，易越权"],
        solution: ["对话式取数，无需写 SQL", "模型理解语义自动生成查询", "结果回流统一权限与审计"],
        results: ["报表交付周期缩短约 70%", "业务自助用数普及", "权限与合规可控"],
        quote: "现在业务自己问一句就出图，数据团队终于能去做分析而不是取数。",
        author: "— 该平台 数据负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 对话式取数：模型生成 SQL，结果回流权限体系
sql = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "上月各区域 GMV 是多少？"}],
).choices[0].message.content`,
        codeCap: "业务人员用自然语言问数，无需写 SQL。"
      },
      rnd: {
        badge: "研发 · 提效",
        name: "代码评审助手：评审耗时 -40%",
        lead: "嵌入现有研发工作流，自动生成 MR 评审意见与单测，私有化部署保证代码不出内网。",
        metrics: [{ v: "-40%", l: "评审耗时" }, { v: "MR 级", l: "自动评审" }, { v: "内网", l: "代码隔离" }],
        challenge: ["评审靠人工，瓶颈明显", "单测编写占用大量时间", "代码不能出内网"],
        solution: ["MR 自动生成评审意见与风险点", "自动补全单元测试", "私有化部署，代码不出内网"],
        results: ["评审平均耗时下降约 40%", "单测覆盖率提升", "研发交付节奏加快"],
        quote: "评审意见和单测自动出来，我们只要做判断，不再重复劳动。",
        author: "— 该团队 研发负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="http://inner-gateway.xxs-tech/v1", api_key="sk-xxx")

# MR 自动评审：代码不出内网
review = client.chat.completions.create(
    model="auto",
    messages=[
        {"role": "system", "content": "你是代码评审助手，给出风险点"},
        {"role": "user", "content": diff},
    ],
)`,
        codeCap: "私有化部署，代码不出内网。"
      },
      game: {
        badge: "游戏 · 互动",
        name: "游戏 NPC 智能对话：人均对话轮次 +3×",
        lead: "为开放世界角色接入多轮对话，按场景动态切换模型控制成本，玩家与 NPC 互动黏性显著提升。",
        metrics: [{ v: "+3×", l: "对话轮次" }, { v: "多轮", l: "角色对话" }, { v: "动态", l: "成本路由" }],
        challenge: ["脚本化对话呆板，玩家无感", "全量大模型成本高", "多语言本地化难"],
        solution: ["多轮对话让 NPC 记住上下文", "按场景路由高/低价模型控成本", "统一 API 支持多语言"],
        results: ["人均对话轮次提升约 3 倍", "玩家停留与黏性提升", "对话成本可控"],
        quote: "NPC 会接话了之后，玩家明显更愿意聊，在线时长也上去了。",
        author: "— 该游戏 策划负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 多轮对话让 NPC 记住上下文
resp = client.chat.completions.create(
    model="auto",
    messages=history + [{"role": "user", "content": player_said}],
)
# 按场景路由高/低价模型控制成本`,
        codeCap: "多轮上下文 + 动态成本路由。"
      },
      health: {
        badge: "健康 · 问答",
        name: "健康咨询助手：高风险命中拦截率 99.9%",
        lead: "内容安全分级过滤，自动识别并转接高危诉求，全程明确提示“不替代专业诊断”，合规与安全并重。",
        metrics: [{ v: "99.9%", l: "高危拦截" }, { v: "分级", l: "内容安全" }, { v: "不替代", l: "专业诊断提示" }],
        challenge: ["医疗表述风险高，易误导", "高危诉求需及时转人工/专业", "合规要求明确免责"],
        solution: ["内容安全分级过滤敏感表述", "高危意图自动识别并转接", "交互全程标注不替代专业诊断"],
        results: ["高风险命中拦截率约 99.9%", "合规与免责清晰", "用户信任度提升"],
        quote: "安全分级把最危险的请求拦住了，这比答对问题更重要。",
        author: "— 该健康产品 负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": user_question}],
    extra_body={"safety": "medical"},  # 内容安全分级，高危转接
)
# 交互全程标注：不替代专业诊断`,
        codeCap: "内容安全分级，高风险自动转接人工。"
      },
      call: {
        badge: "语音 · 外呼",
        name: "智能外呼机器人：人工坐席投入 -50%",
        lead: "语音识别与大模型理解联动，自动完成通知、回访与意向初筛，按需平滑转人工。",
        metrics: [{ v: "-50%", l: "坐席投入" }, { v: "ASR+LLM", l: "联动理解" }, { v: "按需", l: "转人工" }],
        challenge: ["通知回访重复人工，成本高", "意图识别不准，转接乱", "高峰并发压力大"],
        solution: ["ASR 与 LLM 联动理解来电意图", "自动完成通知与意向初筛", "复杂场景平滑转人工坐席"],
        results: ["人工坐席投入下降约 50%", "外呼并发弹性承接", "意向识别准确率提升"],
        quote: "大部分通知和回访机器人就处理了，坐席只接真正复杂的。",
        author: "— 该呼叫中心 运营负责人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# ASR 转写后交给 LLM 理解意图
intent = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": asr_text}],
).choices[0].message.content
# 复杂场景平滑转人工`,
        codeCap: "ASR+LLM 联动，按需转人工。"
      },
      legal: {
        badge: "法律 · 合同",
        name: "合同审阅助手：初筛效率 +2×",
        lead: "长上下文比对多版合同与模板，自动标注风险条款，输出审阅摘要供律师复核，人与模型分工清晰。",
        metrics: [{ v: "+2×", l: "初筛效率" }, { v: "长上下文", l: "多版比对" }, { v: "风险", l: "条款标注" }],
        challenge: ["合同版本多，人工比对慢", "风险条款易遗漏", "律师精力应放在判断而非通读"],
        solution: ["长上下文比对多版合同与模板", "自动标注风险与异常条款", "输出审阅摘要供律师复核"],
        results: ["合同初筛效率提升约 2 倍", "风险遗漏显著减少", "律师专注终审判断"],
        quote: "模型先把雷点标出来，我们做最终判断，分工很舒服。",
        author: "— 该律所 合伙人",
        codeLang: "Python",
        code: `from openai import OpenAI
client = OpenAI(base_url="https://gateway.xxs-tech.com/v1", api_key="sk-xxx")

# 长上下文比对多版合同，标注风险条款
review = client.chat.completions.create(
    model="auto",  # 自动选长上下文模型
    messages=[
        {"role": "user", "content": f"对比以下合同与模板，标注风险：{contract}"},
    ],
)`,
        codeCap: "长上下文模型自动比对，输出风险摘要。"
      }
    };
    var caseOrder = ["kefu", "kb", "content", "ecommerce", "finance", "edu", "dev", "data", "rnd", "game", "health", "call", "legal"];
    var cid = (location.search.match(/[?&]id=([^&]+)/) || [])[1] || "kefu";
    var cd = CASES[cid] || CASES.kefu;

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
        a.href = "case.html?id=" + k;
        a.textContent = CASES[k].name.split("：")[0];
        crel.appendChild(a);
      });
    }
  }

  /* ---------- 回到顶部 + 导航滚动态 ---------- */
  var backTop = document.createElement("button");
  backTop.className = "back-top";
  backTop.setAttribute("aria-label", "回到顶部");
  backTop.innerHTML = "&#8593;";
  backTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.body.appendChild(backTop);

  var headerEl = document.querySelector(".site-header");
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (y > 400) backTop.classList.add("show"); else backTop.classList.remove("show");
    if (headerEl) {
      if (y > 10) headerEl.classList.add("scrolled"); else headerEl.classList.remove("scrolled");
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
