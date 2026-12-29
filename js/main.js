// Sentinel Keep Cybersecurity — site behavior
// Lightweight, first-party behavior and telemetry. Responsibilities:
//   1) mobile nav toggle          4) scroll-reveal animations (IntersectionObserver)
//   2) sticky header state        5) mouse-tracking spotlight on cards
//   3) scroll progress bar        6) native request form + private first-party analytics

(function () {
  "use strict";

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- Mobile nav toggle ----
  var toggle = document.getElementById("navToggle");
  var nav = document.getElementById("primaryNav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // ---- Sticky header state + scroll progress bar ----
  var header = document.getElementById("siteHeader");
  var progressBar = document.getElementById("scrollProgressBar");

  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;

    if (header) {
      header.classList.toggle("is-scrolled", y > 24);
    }

    if (progressBar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? (y / max) * 100 : 0;
      progressBar.style.width = pct + "%";
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---- Scroll-reveal animations ----
  var revealEls = document.querySelectorAll(".reveal");

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    // Stagger siblings inside any `.stagger` container by index.
    document.querySelectorAll(".stagger").forEach(function (group) {
      var children = group.querySelectorAll(".reveal");
      children.forEach(function (el, i) {
        el.style.setProperty("--reveal-delay", (i * 0.08) + "s");
      });
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

    revealEls.forEach(function (el) { observer.observe(el); });
  }

  // ---- Mouse-tracking spotlight on cards ----
  if (!prefersReducedMotion) {
    document.querySelectorAll(".spotlight-card").forEach(function (card) {
      card.addEventListener("mousemove", function (e) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - rect.left) + "px");
        card.style.setProperty("--my", (e.clientY - rect.top) + "px");
      });
    });
  }

  // ---- Founder photo fallback ----
  // If assets/founder.jpg is missing, show the styled "JR" monogram instead.
  var founderPhoto = document.getElementById("founderPhoto");
  if (founderPhoto) {
    founderPhoto.addEventListener("error", function () {
      var frame = founderPhoto.closest(".about-photo-frame");
      if (frame) frame.classList.add("img-missing");
    });
    // Handle the case where the error fired before this listener attached.
    if (founderPhoto.complete && founderPhoto.naturalWidth === 0) {
      var frame = founderPhoto.closest(".about-photo-frame");
      if (frame) frame.classList.add("img-missing");
    }
  }

  // ---- Footer year ----
  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // ---- Privacy-conscious first-party analytics ----
  var isHosted = window.location.protocol === "https:" || window.location.hostname === "localhost";
  var doNotTrack = navigator.doNotTrack === "1" || window.doNotTrack === "1";
  var analyticsUrl = "/api/analytics";

  function createAnalyticsId() {
    try {
      var secureCrypto = window.crypto;
      if (!secureCrypto) return "";
      if (typeof secureCrypto.randomUUID === "function") return secureCrypto.randomUUID();
      if (typeof secureCrypto.getRandomValues !== "function") return "";
      var bytes = new Uint8Array(16);
      secureCrypto.getRandomValues(bytes);
      return "sk-" + Array.prototype.map.call(bytes, function (value) {
        return value.toString(16).padStart(2, "0");
      }).join("");
    } catch {
      return "";
    }
  }

  function getOrCreateId(storageName, key) {
    var storage;
    try {
      storage = window[storageName];
      var existing = storage.getItem(key);
      if (existing) return existing;
    } catch { /* Storage can be disabled by browser privacy settings. */ }
    var created = createAnalyticsId();
    try {
      if (storage && created) storage.setItem(key, created);
    } catch { /* Use the in-memory identifier when persistence is unavailable. */ }
    return created;
  }

  var sessionId = getOrCreateId("sessionStorage", "sentinelKeepSessionId");
  var visitorId = doNotTrack ? "" : getOrCreateId("localStorage", "sentinelKeepVisitorId");
  var query = new URLSearchParams(window.location.search);
  var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

  function analyticsPayload(eventType, detail) {
    return Object.assign({
      eventType: eventType,
      path: window.location.pathname,
      sessionId: sessionId,
      visitorId: visitorId || null,
      referrer: document.referrer || null,
      utmSource: query.get("utm_source"),
      utmMedium: query.get("utm_medium"),
      utmCampaign: query.get("utm_campaign"),
      utmContent: query.get("utm_content"),
      utmTerm: query.get("utm_term"),
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      language: navigator.language,
      clientTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      colorScheme: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
      connectionType: connection && connection.effectiveType ? connection.effectiveType : null,
      deviceMemory: navigator.deviceMemory || null,
      hardwareConcurrency: navigator.hardwareConcurrency || null,
      touchCapable: navigator.maxTouchPoints > 0,
      doNotTrack: doNotTrack
    }, detail || {});
  }

  function track(eventType, detail) {
    if (!isHosted || !sessionId) return;
    var body = JSON.stringify(analyticsPayload(eventType, detail));
    if (navigator.sendBeacon) {
      navigator.sendBeacon(analyticsUrl, new Blob([body], { type: "application/json" }));
      return;
    }
    fetch(analyticsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body,
      keepalive: true
    }).catch(function () {});
  }

  track("page_view");

  if ("IntersectionObserver" in window) {
    var viewedSections = new Set();
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var sectionId = entry.target.id || entry.target.getAttribute("aria-labelledby") || "unnamed";
        if (viewedSections.has(sectionId)) return;
        viewedSections.add(sectionId);
        track("section_view", { section: sectionId });
        sectionObserver.unobserve(entry.target);
      });
    }, { threshold: 0.35 });
    document.querySelectorAll("main section").forEach(function (section) {
      sectionObserver.observe(section);
    });
  }

  document.querySelectorAll("a.btn, .nav-cta, a[href^='mailto:']").forEach(function (link) {
    link.addEventListener("click", function () {
      var isEmail = link.getAttribute("href").indexOf("mailto:") === 0;
      track(isEmail ? "email_click" : "cta_click", {
        label: (link.textContent || link.getAttribute("aria-label") || "link").trim().slice(0, 180)
      });
    });
  });

  // ---- Native readiness request form ----
  var requestForm = document.getElementById("requestForm");
  var formStatus = document.getElementById("formStatus");
  var formStartedAt = Date.now();
  var formStartedTracked = false;

  function setFormStatus(message, state) {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.className = "form-status" + (state ? " is-" + state : "");
  }

  if (requestForm) {
    requestForm.addEventListener("input", function () {
      if (!formStartedTracked) {
        formStartedTracked = true;
        track("form_start", { section: "contact" });
      }
    }, { once: true });

    requestForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!requestForm.checkValidity()) {
        requestForm.reportValidity();
        setFormStatus("Please complete the required fields.", "error");
        return;
      }
      if (!isHosted) {
        setFormStatus("The secure form works on the hosted site. For this local copy, email Jonathan directly.", "error");
        return;
      }

      var submitButton = requestForm.querySelector("button[type='submit']");
      if (submitButton) submitButton.disabled = true;
      setFormStatus("Encrypting and sending your request…", "working");
      track("form_submit", { section: "contact" });

      var formData = new FormData(requestForm);
      var payload = {
        name: formData.get("name"),
        email: formData.get("email"),
        company: formData.get("company"),
        website: formData.get("website"),
        helpType: formData.get("helpType"),
        trigger: formData.get("trigger"),
        deadline: formData.get("deadline"),
        websiteConfirm: formData.get("websiteConfirm"),
        consent: formData.get("consent") === "on",
        startedAt: formStartedAt,
        sourcePath: window.location.pathname,
        sessionId: sessionId,
        visitorId: visitorId || null,
        referrer: document.referrer || null,
        utmSource: query.get("utm_source"),
        utmMedium: query.get("utm_medium"),
        utmCampaign: query.get("utm_campaign")
      };

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok) throw new Error(data.error || "Unable to send your request.");
            return data;
          });
        })
        .then(function () {
          requestForm.reset();
          formStartedAt = Date.now();
          setFormStatus("Request received. Jonathan will follow up by email.", "success");
          track("form_success", { section: "contact" });
        })
        .catch(function (error) {
          setFormStatus(error.message || "Unable to send. Please email Jonathan directly.", "error");
          track("form_error", { section: "contact", label: "submission_failed" });
        })
        .finally(function () {
          if (submitButton) submitButton.disabled = false;
        });
    });
  }

})();
