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
})();
