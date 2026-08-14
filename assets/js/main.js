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
        author: "— 该平台 CTO"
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
        author: "— 该产品 技术负责人"
      }
    };
    var caseOrder = ["kefu", "kb"];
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
