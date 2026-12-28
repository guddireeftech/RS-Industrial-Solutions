/* =====================================================================
   RS Industrial Solutions — rs-site.js
   Vanilla JS (no jQuery / Bootstrap dependency, works fully offline).
   1) WORKING header dropdown + megamenu (desktop hover/click/keyboard,
      mobile accordion) — fixes the data-bs-toggle vs Bootstrap 3 clash.
   2) Mobile nav toggle.  3) Sticky-header shrink + scroll progress.
   4) Floating contact dock.  5) Scroll-reveal + animated counters.
   6) Homepage: product filter + enquiry form (WhatsApp / Email).
      Legacy enquiry page (dead CGI) is intercepted to WhatsApp too.
   ===================================================================== */
(function () {
  "use strict";
  document.documentElement.classList.add("rs-js");

  var MOBILE_Q = "(max-width: 991px)";
  function isMobile() {
    return window.matchMedia(MOBILE_Q).matches;
  }

  /* ---------------- 1) Header dropdowns / megamenu ---------------- */
  function initNav() {
    var header = document.querySelector("header.navct");
    if (!header) return;

    /* Highlight the current section (legacy pages hardcode "Home" as active
       on every page). Product detail pages fall back to "Products". */
    try {
      var page = (
        window.location.pathname.split("/").pop() || "index.html"
      ).toLowerCase();
      var matched = null;
      Array.prototype.forEach.call(
        header.querySelectorAll(".navbar-nav > li > a"),
        function (a) {
          var href = (a.getAttribute("href") || "")
            .split("#")[0]
            .split("/")
            .pop()
            .toLowerCase();
          if (href === page && !matched) matched = a.parentNode;
        },
      );
      if (!matched) {
        var prodLink = header.querySelector(
          '.navbar-nav > li > a[href*="products.html"]',
        );
        if (prodLink) matched = prodLink.parentNode;
      }
      Array.prototype.forEach.call(
        header.querySelectorAll(".navbar-nav > li.active"),
        function (li) {
          li.classList.remove("active");
        },
      );
      if (matched) matched.classList.add("active");
    } catch (err) {
      /* non-fatal */
    }

    /* Mobile hamburger (custom, works even where Bootstrap's JS is dead) */
    var toggleBtn = header.querySelector(".navbar-toggle");
    var collapseEl = header.querySelector(".collapse.navbar-collapse");
    if (toggleBtn && collapseEl) {
      toggleBtn.setAttribute("aria-label", "Toggle navigation");
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.setAttribute("aria-controls", collapseEl.id || "main_nav");
      if (!collapseEl.id) collapseEl.id = "main_nav";
      toggleBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var open = collapseEl.classList.toggle("rs-open");
        toggleBtn.setAttribute("aria-expanded", String(open));
        var icon = toggleBtn.querySelector("i");
        if (icon) icon.className = open ? "fa fa-times" : "fa fa-bars";
        if (!open) closeAllDropdowns(header);
      });
    }

    var dropdowns = header.querySelectorAll(".navbar-nav .dropdown");
    Array.prototype.forEach.call(dropdowns, function (li) {
      var link = li.querySelector(".dropdown-toggle");
      if (!link) return;
      if (li.querySelector(".dropdown-menu1")) {
        li.classList.add("rs-drop-small");
      }
      /* Neutralise legacy Bootstrap attributes so old (or newly loaded)
         Bootstrap JS can never double-toggle against this handler. */
      link.removeAttribute("data-bs-toggle");
      link.removeAttribute("data-toggle");
      link.setAttribute("aria-haspopup", "true");
      link.setAttribute("aria-expanded", "false");

      var hoverTimer = null;
      var lastPointer = "";
      var lastTouchAt = 0;
      function openThis() {
        clearTimeout(hoverTimer);
        closeAllDropdowns(header, li);
        li.classList.add("rs-open");
        link.setAttribute("aria-expanded", "true");
      }
      function scheduleClose() {
        hoverTimer = setTimeout(function () {
          if (Date.now() - lastTouchAt < 900)
            return; /* just opened by a touch tap — keep it open */
          li.classList.remove("rs-open");
          link.setAttribute("aria-expanded", "false");
        }, 240);
      }

      /* Click / tap behaviour:
         - closed menu  -> open it (never navigate blind)
         - open menu    -> follow the link (desktop mouse, keyboard Enter,
                           or 2nd tap on touch/mobile). Hover/focus has
                           already opened it, so the click goes to the page
                           (e.g. Products -> products.html).
         - "#" links    -> just toggle. */
      link.addEventListener("pointerdown", function (e) {
        lastPointer = e.pointerType || "";
        if (e.pointerType === "touch") lastTouchAt = Date.now();
      });
      link.addEventListener("click", function (e) {
        var href = link.getAttribute("href");
        var wasOpen = li.classList.contains("rs-open");
        lastPointer = "";
        if (!wasOpen) {
          e.preventDefault();
          e.stopPropagation();
          openThis();
          return;
        }
        if (!href || href === "#") {
          e.preventDefault();
          e.stopPropagation();
          li.classList.remove("rs-open");
          link.setAttribute("aria-expanded", "false");
        }
        /* else: menu already open — let the click follow the link */
      });
      /* Keyboard: open on focus into the dropdown, close on focus-out end */
      li.addEventListener("focusin", function () {
        if (!isMobile()) openThis();
      });
      li.addEventListener("focusout", function (e) {
        if (!li.contains(e.relatedTarget)) {
          li.classList.remove("rs-open");
          link.setAttribute("aria-expanded", "false");
        }
      });
      /* Desktop hover intent */
      li.addEventListener("mouseenter", function () {
        if (!isMobile() && Date.now() - lastTouchAt > 600) openThis();
      });
      li.addEventListener("mouseleave", function () {
        if (!isMobile()) scheduleClose();
      });
      /* Close dropdown cleanly after selecting a submenu item (incl. hash links) */
      Array.prototype.forEach.call(
        li.querySelectorAll(".dropdown-menu a"),
        function (subLink) {
          subLink.addEventListener("click", function () {
            closeAllDropdowns(header);
            if (isMobile() && collapseEl) {
              collapseEl.classList.remove("rs-open");
              if (toggleBtn) {
                toggleBtn.setAttribute("aria-expanded", "false");
                var ic = toggleBtn.querySelector("i");
                if (ic) ic.className = "fa fa-bars";
              }
            }
          });
        },
      );
    });

    function closeAllDropdowns(scope, except) {
      Array.prototype.forEach.call(
        scope.querySelectorAll(".dropdown.rs-open"),
        function (li) {
          if (li === except) return;
          li.classList.remove("rs-open");
          var l = li.querySelector(".dropdown-toggle");
          if (l) l.setAttribute("aria-expanded", "false");
        },
      );
    }

    document.addEventListener("click", function (e) {
      if (!header.contains(e.target)) closeAllDropdowns(header);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeAllDropdowns(header);
        if (collapseEl) collapseEl.classList.remove("rs-open");
        if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
      }
    });
    /* Leaving mobile breakpoint: reset nav state */
    window.matchMedia(MOBILE_Q).addEventListener
      ? window.matchMedia(MOBILE_Q).addEventListener("change", function () {
          closeAllDropdowns(header);
          if (collapseEl) collapseEl.classList.remove("rs-open");
        })
      : window.addEventListener("resize", function () {
          if (!isMobile()) closeAllDropdowns(header);
        });
  }

  /* ---------------- 2) Scroll progress + sticky header ---------------- */
  function initScrollChrome() {
    var bar = document.getElementById("rs-scroll-progress");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "rs-scroll-progress";
      document.body.appendChild(bar);
    }
    var header = document.querySelector("header.navct");
    var backTop = document.getElementById("rs-back-top");
    var ticking = false;
    function onScroll() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var max = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      bar.style.width = Math.min(100, Math.max(0, (y / max) * 100)) + "%";
      if (header) header.classList.toggle("rs-scrolled", y > 40);
      if (backTop) backTop.classList.toggle("rs-show", y > 280);
      ticking = false;
    }
    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(onScroll);
        }
      },
      { passive: true },
    );
    onScroll();
    return { backTop: backTop };
  }

  /* ---------------- 3) Floating dock ---------------- */
  function initDock() {
    if (document.getElementById("rs-float-dock")) return;
    var dock = document.createElement("div");
    dock.className = "rs-float-dock";
    dock.id = "rs-float-dock";
    dock.innerHTML =
      '<a href="tel:+919582878796" class="rs-dock-btn rs-dock-call" data-tooltip="Call: 9582878796" aria-label="Call RS Industrial Solutions"><i class="fa fa-phone"></i></a>' +
      '<a href="https://wa.me/919582878796?text=' +
      encodeURIComponent(
        "Hello RS Industrial Solutions, I am interested in your packaging machines.",
      ) +
      '" target="_blank" rel="noopener" class="rs-dock-btn rs-dock-wa" data-tooltip="WhatsApp Us" aria-label="WhatsApp RS Industrial Solutions"><i class="fa fa-whatsapp"></i></a>' +
      '<a href="brochure.pdf" target="_blank" rel="noopener" class="rs-dock-btn rs-dock-pdf" data-tooltip="Download Brochure" aria-label="Download brochure PDF"><i class="fa fa-file-pdf-o"></i></a>' +
      '<a href="mailto:rsindustrialsolutions@gmail.com" class="rs-dock-btn rs-dock-mail" data-tooltip="Email Us" aria-label="Email RS Industrial Solutions"><i class="fa fa-envelope"></i></a>' +
      '<a href="#top" id="rs-back-top" class="rs-dock-btn rs-dock-top" data-tooltip="Back to Top" aria-label="Back to top"><i class="fa fa-arrow-up"></i></a>';
    document.body.appendChild(dock);
    var btn = document.getElementById("rs-back-top");
    if (btn)
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
  }

  /* ---------------- 4) Scroll reveal ---------------- */
  function initReveal() {
    var selectors =
      ".agl,.our-prod-imgb,.pro-cat,.ins-det,.rs-card,.rs-prod,.rs-ind,.rs-action,.rs-step,.rs-brochure,.rs-stat,.rs-enquiry-grid,.rs-half";
    var els = document.querySelectorAll(selectors);
    Array.prototype.forEach.call(els, function (el, i) {
      if (!el.classList.contains("rs-reveal")) {
        el.classList.add("rs-reveal");
        el.style.transitionDelay = (i % 4) * 70 + "ms";
      }
    });
    var all = document.querySelectorAll(".rs-reveal");
    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(all, function (el) {
        el.classList.add("rs-visible");
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("rs-visible");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
    );
    Array.prototype.forEach.call(all, function (el) {
      io.observe(el);
    });
  }

  /* ---------------- 5) Animated counters ---------------- */
  function animateCounter(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (isNaN(target)) return;
    var suffix = el.getAttribute("data-suffix") || "";
    var dur = 1400,
      start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(eased * target) + suffix;
      if (p < 1) window.requestAnimationFrame(step);
      else el.textContent = target + suffix;
    }
    window.requestAnimationFrame(step);
  }
  function initCounters() {
    var counters = document.querySelectorAll("[data-count]");
    if (!counters.length) return;
    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(counters, animateCounter);
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            animateCounter(en.target);
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.35 },
    );
    Array.prototype.forEach.call(counters, function (el) {
      io.observe(el);
    });
  }

  /* ---------------- 6) Button ripple ---------------- */
  function initRipple() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest
        ? e.target.closest(".rs-btn,.rm_btn,.rs-pd-details,.rs-pd-enq")
        : null;
      if (!btn) return;
      var rect = btn.getBoundingClientRect();
      var rip = document.createElement("span");
      rip.className = "rs-ripple";
      var size = Math.max(rect.width, rect.height);
      rip.style.width = rip.style.height = size + "px";
      rip.style.left = e.clientX - rect.left - size / 2 + "px";
      rip.style.top = e.clientY - rect.top - size / 2 + "px";
      btn.appendChild(rip);
      setTimeout(function () {
        if (rip.parentNode) rip.parentNode.removeChild(rip);
      }, 650);
    });
  }

  /* ---------------- 7) Homepage product filter ---------------- */
  function initFilter() {
    var wrap = document.querySelector(".rs-filter");
    var grid = document.querySelector(".rs-grid");
    if (!wrap || !grid) return;
    var countEl = document.querySelector(".rs-prod-count");
    var buttons = wrap.querySelectorAll("button[data-filter]");
    var cards = grid.querySelectorAll(".rs-prod");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        var f = btn.getAttribute("data-filter");
        var shown = 0;
        cards.forEach(function (card) {
          var show = f === "all" || card.getAttribute("data-cat") === f;
          card.classList.toggle("hide", !show);
          if (show) shown++;
        });
        if (countEl)
          countEl.textContent =
            "Showing " + shown + " of " + cards.length + " product categories";
      });
    });
  }

  /* ---------------- 8) Enquiry form -> WhatsApp / Email ---------------- */
  function initEnquiry() {
    var form = document.getElementById("rs-enquiry-form");
    if (!form) return;
    function field(id) {
      return document.getElementById(id);
    }
    function setValid(input, ok) {
      var wrap = input.closest(".rs-field");
      if (wrap) wrap.classList.toggle("invalid", !ok);
      return ok;
    }
    function collect() {
      var name = field("rs-name"),
        mobile = field("rs-mobile"),
        email = field("rs-email"),
        product = field("rs-product"),
        qty = field("rs-qty"),
        msg = field("rs-message");
      var ok = true;
      ok = setValid(name, name.value.trim().length >= 3) && ok;
      ok =
        setValid(mobile, /^[+]?[0-9\s-]{10,15}$/.test(mobile.value.trim())) &&
        ok;
      ok =
        setValid(
          email,
          email.value.trim() === "" ||
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()),
        ) && ok;
      ok = setValid(product, product.value !== "") && ok;
      [name, mobile, email, product].forEach(function (inp) {
        if (inp)
          inp.addEventListener("input", function () {
            var w = inp.closest(".rs-field");
            if (w) w.classList.remove("invalid");
          });
      });
      return {
        ok: ok,
        name: name.value.trim(),
        mobile: mobile.value.trim(),
        email: email.value.trim(),
        product: product.options[product.selectedIndex].text,
        qty: qty.value.trim(),
        msg: msg.value.trim(),
      };
    }
    function textLines(d) {
      return (
        "Hello RS Industrial Solutions,%0A%0A" +
        "Name: " +
        encodeURIComponent(d.name) +
        "%0A" +
        "Mobile: " +
        encodeURIComponent(d.mobile) +
        "%0A" +
        (d.email ? "Email: " + encodeURIComponent(d.email) + "%0A" : "") +
        "Product: " +
        encodeURIComponent(d.product) +
        "%0A" +
        (d.qty ? "Quantity: " + encodeURIComponent(d.qty) + "%0A" : "") +
        (d.msg ? "Requirement: " + encodeURIComponent(d.msg) + "%0A" : "") +
        "%0APlease share price and details."
      );
    }
    var waBtn = document.getElementById("rs-enq-whatsapp");
    var mailBtn = document.getElementById("rs-enq-email");
    if (waBtn)
      waBtn.addEventListener("click", function (e) {
        e.preventDefault();
        var d = collect();
        if (!d.ok) {
          var f = form.querySelector(
            ".rs-field.invalid input, .rs-field.invalid select",
          );
          if (f) f.focus();
          return;
        }
        window.open(
          "https://wa.me/919582878796?text=" + textLines(d),
          "_blank",
          "noopener",
        );
      });
    if (mailBtn)
      mailBtn.addEventListener("click", function (e) {
        e.preventDefault();
        var d = collect();
        if (!d.ok) {
          var f2 = form.querySelector(
            ".rs-field.invalid input, .rs-field.invalid select",
          );
          if (f2) f2.focus();
          return;
        }
        var subject = encodeURIComponent(
          "Enquiry: " + d.product + " — " + d.name,
        );
        var body = decodeURIComponent(textLines(d)).replace(/%0A/g, "\n");
        window.location.href =
          "mailto:rsindustrialsolutions@gmail.com?subject=" +
          subject +
          "&body=" +
          encodeURIComponent(body);
      });
  }

  /* ---------------- 9) Legacy enquiry page form -> WhatsApp ----------------
     enquiry.html's old form posts to a dead CGI script
     (cgi/autostatic_sms_pal_thnk.php). Intercept its submit, validate the
     same fields, and open WhatsApp with the enquiry pre-filled — exactly
     like the homepage form. The page design itself is untouched. */
  function initLegacyEnquiry() {
    var form = document.querySelector('form[name="dataform"]');
    if (!form || !form.parentNode) return;
    var note = document.createElement("p");
    note.className = "rs-legacy-enq-note";
    note.innerHTML =
      'This enquiry form opens <strong>WhatsApp</strong> with your details pre-filled to RS Industrial Solutions (9582878796). Prefer talking? <a href="tel:+919582878796">Call us</a> or <a href="brochure.pdf" target="_blank" rel="noopener">download the brochure</a>.';
    form.parentNode.insertBefore(note, form.nextSibling);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      function field(sel) {
        return form.querySelector(sel);
      }
      function val(sel) {
        var f = field(sel);
        return f ? f.value.trim() : "";
      }
      var desc = val('[name="Description"]');
      var mob = val('[name="S_mobile"]').replace(/[^0-9]/g, "");
      var name = val('[name="fullname"]');
      var prod = val('[name="Product Required"]');
      var bad = null;
      if (desc.length < 10) bad = field('[name="Description"]');
      else if (mob.length < 10) bad = field('[name="S_mobile"]');
      if (bad) {
        bad.style.outline = "2px solid #d3172a";
        bad.focus();
        return;
      }
      var lines = ["Hello RS Industrial Solutions,", ""];
      if (name) lines.push("Name: " + name);
      lines.push("Mobile: " + mob);
      if (prod) lines.push("Product: " + prod);
      lines.push(
        "",
        "Requirement: " + desc,
        "",
        "Please share price and details.",
      );
      window.open(
        "https://wa.me/919582878796?text=" +
          encodeURIComponent(lines.join("\n")),
        "_blank",
        "noopener",
      );
    });
  }

  /* ---------------- 10) Footer year ---------------- */
  function initYear() {
    var el = document.getElementById("rs-year");
    if (el) el.textContent = new Date().getFullYear();
  }

  function init() {
    initNav();
    initDock();
    initScrollChrome();
    initReveal();
    initCounters();
    initRipple();
    initFilter();
    initEnquiry();
    initLegacyEnquiry();
    initYear();
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
