/* =====================================================================
   RS Industrial Solutions - Interactive Animations & Side Effects
   Pure vanilla JS (zero external dependency - works 100% offline)
   ===================================================================== */
(function () {
  "use strict";

  function initRS() {
    // 1. Scroll Progress Bar
    if (!document.getElementById("rs-scroll-progress")) {
      var bar = document.createElement("div");
      bar.id = "rs-scroll-progress";
      document.body.appendChild(bar);
    }
    var progressBar = document.getElementById("rs-scroll-progress");

    // 2. Floating Side Quick-Contact Dock
    if (!document.getElementById("rs-float-dock")) {
      var dock = document.createElement("div");
      dock.id = "rs-float-dock";
      dock.className = "rs-float-dock";
      dock.innerHTML =
        '<a href="tel:+919582878796" class="rs-dock-btn rs-dock-call" data-tooltip="Call: 9582878796" aria-label="Call RS Industrial Solutions"><i class="fa fa-phone"></i></a>' +
        '<a href="https://wa.me/919582878796?text=Hello%20RS%20Industrial%20Solutions%2C%20I%20am%20interested%20in%20your%20packaging%20machines." target="_blank" rel="noopener" class="rs-dock-btn rs-dock-wa" data-tooltip="WhatsApp Us" aria-label="WhatsApp"><i class="fa fa-whatsapp"></i></a>' +
        '<a href="mailto:rsindustrialsolutions@gmail.com" class="rs-dock-btn rs-dock-mail" data-tooltip="Email Us" aria-label="Email"><i class="fa fa-envelope"></i></a>' +
        '<a href="brochure.pdf" target="_blank" rel="noopener" class="rs-dock-btn rs-dock-pdf" data-tooltip="Download Brochure" aria-label="Download Brochure"><i class="fa fa-file-pdf-o"></i></a>' +
        '<a href="#top" id="rs-back-top" class="rs-dock-btn rs-dock-top" data-tooltip="Back to Top" aria-label="Back to Top"><i class="fa fa-arrow-up"></i></a>';
      document.body.appendChild(dock);
    }

    var backTopBtn = document.getElementById("rs-back-top");
    if (backTopBtn) {
      backTopBtn.addEventListener("click", function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // 3. Scroll listener: progress bar + sticky header + back-to-top
    var header = document.querySelector("header.navct");
    function onScroll() {
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
      var docHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      var pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      if (progressBar) {
        progressBar.style.width = pct + "%";
      }
      if (header) {
        if (scrollTop > 40) {
          header.classList.add("rs-scrolled");
        } else {
          header.classList.remove("rs-scrolled");
        }
      }
      if (backTopBtn) {
        if (scrollTop > 260) {
          backTopBtn.classList.add("rs-show");
        } else {
          backTopBtn.classList.remove("rs-show");
        }
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // 4. Auto-attach Scroll Reveal classes to key blocks
    var revealSelectors = [
      ".agl",
      ".our-prod-imgb",
      ".pro-cat",
      ".ins-det",
      ".rs-stat-box",
      ".rs-brochure-cta",
      ".rs-contact-card",
      ".rs-action-card"
    ];
    var targets = document.querySelectorAll(revealSelectors.join(","));
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      if (!el.classList.contains("rs-reveal")) {
        el.classList.add("rs-reveal");
        // Subtle stagger for grid cards
        var delay = (i % 4) * 80;
        el.style.transitionDelay = delay + "ms";
      }
    }

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("rs-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
      var allReveals = document.querySelectorAll(".rs-reveal");
      for (var r = 0; r < allReveals.length; r++) {
        observer.observe(allReveals[r]);
      }
    } else {
      var fallback = document.querySelectorAll(".rs-reveal");
      for (var f = 0; f < fallback.length; f++) {
        fallback[f].classList.add("rs-visible");
      }
    }

    // 5. Animated Counters for .rs-stat-num[data-count]
    var counters = document.querySelectorAll(".rs-stat-num[data-count]");
    function animateCounter(el) {
      var target = parseInt(el.getAttribute("data-count"), 10);
      var suffix = el.getAttribute("data-suffix") || "";
      if (isNaN(target)) return;
      var duration = 1400;
      var startTime = null;
      function step(ts) {
        if (!startTime) startTime = ts;
        var prog = Math.min((ts - startTime) / duration, 1);
        var eased = 1 - Math.pow(1 - prog, 3);
        el.textContent = Math.floor(eased * target) + suffix;
        if (prog < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = target + suffix;
        }
      }
      requestAnimationFrame(step);
    }

    if (counters.length > 0) {
      if ("IntersectionObserver" in window) {
        var cObs = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                animateCounter(entry.target);
                cObs.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.35 }
        );
        for (var c = 0; c < counters.length; c++) {
          cObs.observe(counters[c]);
        }
      } else {
        for (var c2 = 0; c2 < counters.length; c2++) {
          animateCounter(counters[c2]);
        }
      }
    }

    // 6. Subtle 3D Tilt effect on product cards (desktop only)
    if (window.innerWidth > 991) {
      var tiltCards = document.querySelectorAll(".our-prod-imgb, .rs-stat-box");
      for (var t = 0; t < tiltCards.length; t++) {
        (function (card) {
          card.addEventListener("mousemove", function (e) {
            var rect = card.getBoundingClientRect();
            var x = (e.clientX - rect.left) / rect.width - 0.5;
            var y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform =
              "perspective(700px) rotateY(" +
              (x * 7).toFixed(2) +
              "deg) rotateX(" +
              (-y * 7).toFixed(2) +
              "deg) translateY(-6px)";
          });
          card.addEventListener("mouseleave", function () {
            card.style.transform = "";
          });
        })(tiltCards[t]);
      }
    }

    // 7. Ripple click effect on CTA buttons
    document.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".rm_btn, .rs-btn-primary, .rs-btn-dark, .pro-rd") : null;
      if (!btn) return;
      var rect = btn.getBoundingClientRect();
      var ripple = document.createElement("span");
      ripple.className = "rs-ripple";
      var size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = e.clientX - rect.left - size / 2 + "px";
      ripple.style.top = e.clientY - rect.top - size / 2 + "px";
      btn.appendChild(ripple);
      setTimeout(function () {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      }, 650);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRS);
  } else {
    initRS();
  }
})();
