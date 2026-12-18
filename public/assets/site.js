/* Medical Office Force: AI Revenue Velocity site. One script for every page. No libraries. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = function (n) {
    var neg = n < 0; n = Math.abs(Math.round(n));
    return (neg ? "−$" : "$") + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };
  var PLANS = {
    standard: { name: "Standard AI", pct: 4.5, ar: 45 },
    velocity: { name: "Velocity AI", pct: 5.0, ar: 30 },
    enterprise: { name: "Complete Enterprise AI", pct: 7.5, ar: 30 }
  };
  var CONTACT_EMAIL = "contact@medicalofficeforce.com";
  var CONTACT_PHONE = "+1-877-581-8810";

  /* ---------------- Navigation ---------------- */
  function initNav() {
    var toggle = $(".menu-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = document.body.classList.toggle("nav-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
    }
    $$(".nav-dd > button").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var dd = btn.parentElement, isOpen = dd.classList.contains("open");
        $$(".nav-dd.open").forEach(function (o) { o.classList.remove("open"); $("button", o).setAttribute("aria-expanded", "false"); });
        if (!isOpen) { dd.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
      });
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".nav-dd")) $$(".nav-dd.open").forEach(function (o) { o.classList.remove("open"); $("button", o).setAttribute("aria-expanded", "false"); });
      if (!e.target.closest(".tip")) $$(".tip.open").forEach(function (t) { t.classList.remove("open"); $(".tip-btn", t).setAttribute("aria-expanded", "false"); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      $$(".nav-dd.open").forEach(function (o) { o.classList.remove("open"); $("button", o).setAttribute("aria-expanded", "false"); });
      $$(".tip.open").forEach(function (t) { t.classList.remove("open"); });
      if (document.body.classList.contains("nav-open") && toggle) toggle.click();
    });
    // Close the mobile menu when an in-page link is chosen
    $$(".nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        if (document.body.classList.contains("nav-open") && toggle) toggle.click();
      });
    });
  }

  /* ---------------- Floating demo button ---------------- */
  function initFloat() {
    if (document.body.classList.contains("no-float")) return;
    var forms = $$("[data-demo-form]");
    var visibleForm = false;
    if ("IntersectionObserver" in window && forms.length) {
      var io = new IntersectionObserver(function (entries) {
        visibleForm = entries.some(function (en) { return en.isIntersecting; });
        update();
      }, { threshold: 0.05 });
      forms.forEach(function (f) { io.observe(f); });
    }
    var footerVisible = false;
    var footer = document.querySelector(".site-footer");
    if ("IntersectionObserver" in window && footer) {
      new IntersectionObserver(function (entries) {
        footerVisible = entries.some(function (en) { return en.isIntersecting; });
        update();
      }, { threshold: 0 }).observe(footer);
    }
    function update() {
      var show = window.scrollY > 500 && !visibleForm && !footerVisible;
      document.body.classList.toggle("show-float", show);
    }
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* ---------------- Tooltips ---------------- */
  function initTips() {
    $$(".tip-btn").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var t = b.closest(".tip"), was = t.classList.contains("open");
        $$(".tip.open").forEach(function (o) { o.classList.remove("open"); $(".tip-btn", o).setAttribute("aria-expanded", "false"); });
        if (!was) { t.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
      });
    });
  }

  /* ---------------- ROI / money-leaking calculator ---------------- */
  function initCalc() {
    $$("[data-calc]").forEach(function (c) {
      var rev = $("[name=rev]", c), fee = $("[name=fee]", c), ar = $("[name=ar]", c), den = $("[name=den]", c);
      var o = {
        rev: $("[data-o=rev]", c), fee: $("[data-o=fee]", c),
        cash: $("[data-o=cash]", c), denial: $("[data-o=denial]", c),
        feediff: $("[data-o=feediff]", c), feelbl: $("[data-o=feelbl]", c),
        net: $("[data-o=net]", c), plan: $("[data-o=plan]", c), cta: $("[data-o=cta]", c),
        mathRev: $("[data-o=mrev]", c), mathAr: $("[data-o=mar]", c), mathPct: $("[data-o=mpct]", c)
      };
      function calc() {
        var R = +rev.value, F = +fee.value, D = +ar.value, Dn = +den.value;
        var planKey = (D >= 60 || Dn >= 15) ? "enterprise" : "velocity";
        var P = PLANS[planKey];
        var cash = Math.max(0, R * (D - P.ar) / 30);
        var denial = R * (Dn / 100) * 0.35;
        var feeDiff = R * 12 * (F - P.pct) / 100;
        var net = denial * 12 + feeDiff;
        o.rev.textContent = money(R);
        o.fee.textContent = F.toFixed(1) + "%";
        o.cash.textContent = money(cash);
        o.denial.textContent = money(denial);
        o.feediff.textContent = money(feeDiff);
        o.feelbl.textContent = feeDiff >= 0 ? "Billing-fee savings per year" : "Added billing fee per year";
        o.net.textContent = money(net);
        o.plan.textContent = P.name + " (" + P.pct.toFixed(1) + "% of collections)";
        if (o.mathRev) o.mathRev.textContent = money(R);
        if (o.mathAr) o.mathAr.textContent = D + " → " + P.ar + " days";
        if (o.mathPct) o.mathPct.textContent = P.pct.toFixed(1) + "%";
        var bucket = R < 50000 ? "lt50" : R < 150000 ? "50-150" : R < 300000 ? "150-300" : "300plus";
        o.cta.setAttribute("href", "/request-a-demo/?plan=" + planKey + "&collections=" + bucket + "#book");
        rev.setAttribute("aria-valuetext", money(R) + " per month");
        fee.setAttribute("aria-valuetext", F.toFixed(1) + " percent");
      }
      [rev, fee, ar, den].forEach(function (i) { i.addEventListener("input", calc); i.addEventListener("change", calc); });
      calc();
    });
  }

  /* ---------------- Switch & Save toggle ---------------- */
  function initSwitch() {
    $$("[data-switch]").forEach(function (box) {
      var btns = $$(".switch button", box);
      function set(mode) {
        box.setAttribute("data-mode", mode);
        btns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set") === mode ? "true" : "false"); });
        $$("[data-trad]", box).forEach(function (el) { el.textContent = el.getAttribute(mode === "mof" ? "data-mof" : "data-trad"); });
        var fill = $(".tl-fill", box);
        if (fill) {
          fill.style.width = mode === "mof" ? "33%" : "100%";
          fill.style.background = mode === "mof" ? "var(--green)" : "#6B7280";
          fill.textContent = mode === "mof" ? "Cash in by day 30" : "Cash trickles in through day 90+";
        }
      }
      btns.forEach(function (b) { b.addEventListener("click", function () { set(b.getAttribute("data-set")); }); });
      set(box.getAttribute("data-mode") || "mof");
    });
  }

  /* ---------------- Pricing volume filter ---------------- */
  function initPricing() {
    var box = $("[data-pricing]");
    if (!box) return;
    var btns = $$(".vol-filter button", box), custom = $("#custom-collections", box);
    function show(v) {
      $$("[data-est]", box).forEach(function (el) {
        var p = PLANS[el.getAttribute("data-est")];
        el.innerHTML = "At <b>" + money(v) + "</b>/month in collections, your fee is about <b>" + money(v * p.pct / 100) + "/month</b>.";
      });
    }
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        btns.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        if (custom) custom.value = "";
        show(+b.getAttribute("data-vol"));
      });
    });
    if (custom) {
      custom.addEventListener("input", function () {
        var v = parseInt(custom.value.replace(/[^0-9]/g, ""), 10);
        if (!v) return;
        btns.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        show(v);
      });
    }
    show(100000);
  }

  /* ---------------- FAQ search ---------------- */
  function initFaqSearch() {
    var input = $("#faq-search");
    if (!input) return;
    var count = $("#faq-count");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase(), shown = 0;
      $$(".faq details").forEach(function (d) {
        var hit = !q || d.textContent.toLowerCase().indexOf(q) !== -1;
        d.hidden = !hit; if (hit) shown++;
        if (q && hit) d.open = true;
        if (!q) d.open = false;
      });
      $$(".faq-cat").forEach(function (c) { c.hidden = !$$("details", c).some(function (d) { return !d.hidden; }); });
      if (count) count.textContent = q ? shown + " matching answer" + (shown === 1 ? "" : "s") : "";
    });
  }

  /* ---------------- Demo booking (2 steps) ---------------- */
  var HOLIDAYS = ["2026-11-26","2026-11-27","2026-12-24","2026-12-25","2026-12-31","2027-01-01","2027-01-18","2027-02-15","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-11-26","2027-12-24","2027-12-31"];
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function etOffset(y, m, d) { // minutes, e.g. -300 for EST
    try {
      var f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" });
      var part = f.formatToParts(new Date(Date.UTC(y, m - 1, d, 17))).filter(function (p) { return p.type === "timeZoneName"; })[0].value; // "GMT-5"
      var mm = part.match(/GMT([+-]\d+)(?::(\d+))?/);
      if (mm) return (+mm[1]) * 60 + (mm[2] ? (mm[1][0] === "-" ? -1 : 1) * +mm[2] : 0);
    } catch (e) {}
    return -300;
  }
  function etDateParts(d) {
    var f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
    var o = {}; f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function businessDays(n) {
    var out = [], t = new Date(), p = etDateParts(t);
    var y = +p.year, m = +p.month, d = +p.day;
    var cur = new Date(Date.UTC(y, m - 1, d));
    while (out.length < n) {
      cur = new Date(cur.getTime() + 864e5);
      var dow = cur.getUTCDay(), iso = cur.getUTCFullYear() + "-" + pad(cur.getUTCMonth() + 1) + "-" + pad(cur.getUTCDate());
      if (dow === 0 || dow === 6 || HOLIDAYS.indexOf(iso) !== -1) continue;
      out.push({ iso: iso, y: cur.getUTCFullYear(), m: cur.getUTCMonth() + 1, d: cur.getUTCDate(), dow: dow });
    }
    return out;
  }
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function slotDate(day, hh, mm) {
    var off = etOffset(day.y, day.m, day.d);
    return new Date(Date.UTC(day.y, day.m - 1, day.d, hh, mm) - off * 60000);
  }
  function fmtLocal(date) {
    return date.toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  }
  function fmtET(date) {
    return date.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) + " Eastern";
  }
  function icsStamp(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }


  /* ---------------- Homepage: "Where does your practice hurt?" and service tabs ---------------- */
  function track(ev, data) { try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: ev }, data || {})); } catch (e) {} }
  function initFinder() {
    $$("[data-finder]").forEach(function (box) {
      var chips = $$("[data-rx-open]", box);
      var panels = $$("[data-rx]", box);
      function show(id, user) {
        var p = $("[data-rx='" + id + "']", box);
        if (!p) return false;
        panels.forEach(function (x) { x.hidden = x !== p; });
        chips.forEach(function (c) { if (c.getAttribute("data-rx-open") === id) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
        if (user) {
          track("finder_problem", { finder_problem: id });
          if (window.innerWidth < 900) p.scrollIntoView({ behavior: "smooth", block: "start" });
          p.focus({ preventScroll: true });
        }
        return true;
      }
      chips.forEach(function (a) {
        a.addEventListener("click", function (e) { if (show(a.getAttribute("data-rx-open"), true)) e.preventDefault(); });
      });
      show(box.getAttribute("data-default") || (chips[0] && chips[0].getAttribute("data-rx-open")), false);
      $$("[data-track='finder_demo']", box).forEach(function (a) {
        a.addEventListener("click", function () { track("finder_demo", { finder_problem: a.getAttribute("data-problem") }); });
      });
    });
    $$("[data-track='demo_line']").forEach(function (a) { a.addEventListener("click", function () { track("ai_demo_line_call", {}); }); });
    $$("[data-track='dr_15min']").forEach(function (a) { a.addEventListener("click", function () { track("dr_agrawal_15min", { link_url: a.href }); }); });
  }
  function initTabs() {
    $$("[data-tabs]").forEach(function (box) {
      var tabs = $$("[role='tab']", box);
      if (!tabs.length) return;
      function select(t, focus) {
        tabs.forEach(function (x) {
          var on = x === t;
          x.setAttribute("aria-selected", on ? "true" : "false");
          x.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(x.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        if (focus) t.focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { select(t); track("service_tab", { service_tab: t.textContent.trim() }); });
        t.addEventListener("keydown", function (e) {
          var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
          if (n === null) return;
          e.preventDefault();
          select(tabs[(n + tabs.length) % tabs.length], true);
        });
      });
      box.classList.add("ready");
      select(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0]);
    });
  }

  function initDemoForms() {
    var params = new URLSearchParams(location.search);
    $$("[data-demo-form]").forEach(function (root, idx) {
      var form = $("form", root);
      var s1 = $("[data-step='1']", root), s2 = $("[data-step='2']", root), done = $("[data-step='done']", root);
      var tabs = $$(".form-steps .fs", root);
      var datesBox = $(".dates", root), timesBox = $(".times", root), slotOut = $(".selected-slot", root);
      var chosenDay = null, chosenTime = null;
      var activeRequestId = null;
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      var tzNote = $(".tz-note", root);
      if (tzNote && tz && tz !== "America/New_York") tzNote.textContent = "Times are shown in Eastern Time. Your local time (" + tz.replace(/_/g, " ") + ") appears after you pick a slot.";

      // Prefill from URL (pricing buttons and calculator)
      var plan = params.get("plan"), col = params.get("collections"), svc = params.get("service");
      if (plan && form.plan) { form.plan.value = plan; if (form.service && !svc) form.service.value = "rcm"; }
      if (svc && form.service) form.service.value = svc;
      if (col && form.collections) form.collections.value = col;
      var prob = params.get("problem");
      if (prob) {
        var PB = { denials: "High denials", calls: "Missed calls / voicemail", priorauth: "Prior-auth delays", balances: "Slow collections", staffing: "Staffing shortage", care: "Care management revenue", growth: "Need more new patients", "switch": "Slow collections" };
        $$("input[name='bottleneck']", form).forEach(function (c) { if (c.value === PB[prob]) c.checked = true; });
      }

      // Dates
      businessDays(15).forEach(function (day) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "date-btn"; b.setAttribute("aria-pressed", "false");
        b.innerHTML = "<small>" + DOW[day.dow] + "</small><b>" + MON[day.m - 1] + " " + day.d + "</b>";
        b.setAttribute("aria-label", DOW[day.dow] + " " + MON[day.m - 1] + " " + day.d);
        b.addEventListener("click", function () {
          $$(".date-btn", datesBox).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          chosenDay = day; chosenTime = null; renderTimes(); showSlot();
          hideErr("date");
        });
        datesBox.appendChild(b);
      });
      function renderTimes() {
        timesBox.innerHTML = "";
        if (!chosenDay) { timesBox.innerHTML = '<p class="muted small" style="grid-column:1/-1;margin:0">Pick a date first.</p>'; return; }
        var slots = [];
        for (var hh = 9; hh < 17; hh++) { slots.push([hh, 0]); slots.push([hh, 30]); }
        slots.forEach(function (s) {
          var h = s[0], mi = s[1];
          var b = document.createElement("button");
          var label = (h > 12 ? h - 12 : h) + ":" + pad(mi) + (h >= 12 ? " PM" : " AM");
          b.type = "button"; b.className = "time-btn"; b.textContent = label; b.setAttribute("aria-pressed", "false");
          b.setAttribute("aria-label", label + " Eastern");
          b.addEventListener("click", function () {
            $$(".time-btn", timesBox).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
            b.setAttribute("aria-pressed", "true");
            chosenTime = { h: h, m: mi }; showSlot(); hideErr("time");
          });
          timesBox.appendChild(b);
        });
      }
      function showSlot() {
        if (!chosenDay || !chosenTime) { slotOut.classList.remove("show"); slotOut.textContent = ""; return; }
        var dt = slotDate(chosenDay, chosenTime.h, chosenTime.m);
        var txt = "Selected: " + fmtET(dt);
        if (tz && tz !== "America/New_York") txt += " (your time: " + fmtLocal(dt) + ")";
        slotOut.textContent = txt; slotOut.classList.add("show");
      }
      renderTimes();

      function showErr(name, msg) {
        var el = $("[data-err='" + name + "']", root);
        if (el) { el.textContent = msg; el.classList.add("show"); }
        var f = form.elements[name]; if (f && f.classList) f.classList.add("err");
      }
      function hideErr(name) {
        var el = $("[data-err='" + name + "']", root);
        if (el) el.classList.remove("show");
        var f = form.elements[name]; if (f && f.classList) f.classList.remove("err");
      }
      ["service", "specialty", "collections", "name", "practice", "email", "phone"].forEach(function (n) {
        var f = form.elements[n]; if (f) f.addEventListener("input", function () { hideErr(n); });
      });
      $$("input[name=bottleneck]", form).forEach(function (c) { c.addEventListener("change", function () { hideErr("bottleneck"); }); });
      form.elements.consent.addEventListener("change", function () { hideErr("consent"); });

      function go(step, quiet) {
        s1.hidden = step !== 1; s2.hidden = step !== 2; done.hidden = step !== "done";
        tabs[0].classList.toggle("on", step === 1); tabs[0].classList.toggle("done", step !== 1);
        tabs[1].classList.toggle("on", step === 2); tabs[1].classList.toggle("done", step === "done");
        if (quiet) return;
        var top = root.getBoundingClientRect().top + window.scrollY - 110;
        if (Math.abs(window.scrollY - top) > 200) window.scrollTo({ top: top, behavior: "smooth" });
        var focusEl = step === 1 ? form.specialty : step === 2 ? $(".date-btn", datesBox) : $("h3", done);
        if (focusEl) setTimeout(function () { focusEl.focus({ preventScroll: true }); }, 350);
      }

      $("[data-next]", root).addEventListener("click", function () {
        var ok = true;
        if (form.service && !form.service.value) { showErr("service", "Please choose what you need help with."); ok = false; }
        if (!form.specialty.value) { showErr("specialty", "Please choose your specialty."); ok = false; }
        if (!form.collections.value) { showErr("collections", "Please choose your monthly collections."); ok = false; }
        if (!$$("input[name=bottleneck]:checked", form).length) { showErr("bottleneck", "Pick at least one bottleneck."); ok = false; }
        if (ok) go(2);
      });
      $("[data-back]", root).addEventListener("click", function () { go(1); });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var ok = true;
        if (!chosenDay) { showErr("date", "Please pick a date."); ok = false; }
        else if (!chosenTime) { showErr("time", "Please pick a time."); ok = false; }
        if (form.name.value.trim().length < 2) { showErr("name", "Please enter your name."); ok = false; }
        if (form.practice.value.trim().length < 2) { showErr("practice", "Please enter your practice name."); ok = false; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.value.trim())) { showErr("email", "Please enter a valid email."); ok = false; }
        if (form.phone.value.replace(/\D/g, "").length < 10) { showErr("phone", "Please enter a 10-digit phone number."); ok = false; }
        if (!form.consent.checked) { showErr("consent", "Please check the box so we can contact you."); ok = false; }
        if (!ok) { var first = $(".err-msg.show", root); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" }); return; }

        var start = slotDate(chosenDay, chosenTime.h, chosenTime.m), end = new Date(start.getTime() + 30 * 60000);
        var data = {
          service: form.service ? form.service.value : "", specialty: form.specialty.value, collections: form.collections.value,
          bottlenecks: $$("input[name=bottleneck]:checked", form).map(function (c) { return c.value; }),
          plan: form.plan.value, name: form.name.value.trim(), role: form.role.value,
          practice: form.practice.value.trim(), email: form.email.value.trim(), phone: form.phone.value.trim(),
          providers: form.providers.value, billing: form.billing.value, notes: form.notes.value.trim(),
          slotISO: start.toISOString(), slotET: fmtET(start), visitorTZ: tz,
          page: location.pathname, website: form.website.value, consent: form.consent.checked
        };
        var btn = $("button[type=submit]", form), old = btn.textContent;
        btn.disabled = true; btn.textContent = "Sending…";
        var title = "Medical Office Force: Free Consultation";
        var details = "Free consultation with Medical Office Force for " + data.practice + ". We will call " + data.phone + " or send a video link to " + data.email + ". Questions: " + CONTACT_PHONE;
        var gcal = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) +
          "&dates=" + icsStamp(start) + "/" + icsStamp(end) + "&details=" + encodeURIComponent(details) + "&location=" + encodeURIComponent("Phone / video call");
        var ics = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Medical Office Force//Demo//EN","BEGIN:VEVENT",
          "UID:" + Date.now() + "@medicalofficeforce.com","DTSTAMP:" + icsStamp(new Date()),"DTSTART:" + icsStamp(start),"DTEND:" + icsStamp(end),
          "SUMMARY:" + title,"DESCRIPTION:" + details.replace(/[,;]/g, "\\$&"),"LOCATION:Phone / video call","END:VEVENT","END:VCALENDAR"].join("\r\n");

        function finish(sent, result) {
          btn.disabled = false; btn.textContent = old;
          $("[data-o=slot]", done).textContent = fmtET(start) + (tz && tz !== "America/New_York" ? " | your time: " + fmtLocal(start) : "");
          $("[data-o=gcal]", done).href = gcal;
          var dl = $("[data-o=ics]", done);
          dl.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
          var okMessage = $("[data-o=sent]", done), fb = $("[data-o=fallback]", done);
          okMessage.hidden = false;
          fb.hidden = true;
          if (result && result.dryRun) {
            okMessage.textContent = "Test submission validated successfully. No lead was created in Monday CRM or Jotform because the local integration is running in safe test mode.";
          } else {
            okMessage.textContent = (result && result.message) || "Your enquiry has been received. An MOF specialist will contact you to confirm your requested meeting time. This is a request, not a confirmed calendar reservation.";
          }
          go("done");
          if (window.gtag) window.gtag("event", "generate_lead", { event_category: "demo", value: 1 }); window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: "demo_submitted", service: "" }); if (window.fbq) window.fbq("track", "Lead");
        }

        function createRequestId() {
          if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
          if (!window.crypto || typeof window.crypto.getRandomValues !== "function") {
            throw new Error("This browser cannot create a secure submission reference. Please use an up-to-date browser.");
          }
          var bytes = new Uint8Array(16); window.crypto.getRandomValues(bytes);
          bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
          var hex = Array.prototype.map.call(bytes, function (b) { return (b + 0x100).toString(16).slice(1); });
          return hex.slice(0, 4).join("") + "-" + hex.slice(4, 6).join("") + "-" + hex.slice(6, 8).join("") + "-" + hex.slice(8, 10).join("") + "-" + hex.slice(10, 16).join("");
        }

        var submitError = $("[data-err=submission]", root);
        if (submitError) { submitError.textContent = ""; submitError.classList.remove("show"); }
        try {
          activeRequestId = activeRequestId || createRequestId();
        } catch (idError) {
          showErr("submission", idError.message);
          btn.disabled = false; btn.textContent = old;
          return;
        }

        var endpoint = (window.MOF_INTEGRATION_CONFIG && window.MOF_INTEGRATION_CONFIG.demoEndpoint) || "/api/submit-demo";
        fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Idempotency-Key": activeRequestId },
          body: JSON.stringify(data)
        }).then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (payload) {
            return { httpOk: response.ok, status: response.status, payload: payload };
          });
        }).then(function (outcome) {
          if (outcome.httpOk && outcome.payload && outcome.payload.ok) {
            activeRequestId = null;
            finish(true, outcome.payload);
            return;
          }
          var message = (outcome.payload && outcome.payload.message) || "We couldn't deliver your enquiry. Please retry; your information will remain in this form.";
          showErr("submission", message);
          btn.disabled = false; btn.textContent = old;
          var firstError = $("[data-err=submission]", root);
          if (firstError) firstError.scrollIntoView({ behavior: "smooth", block: "center" });
        }).catch(function () {
          showErr("submission", "We couldn't connect to the enquiry service. Check your connection and retry. Your form details are still here.");
          btn.disabled = false; btn.textContent = old;
        });
      });

      $("[data-restart]", root).addEventListener("click", function () {
        form.reset(); chosenDay = null; chosenTime = null; activeRequestId = null;
        hideErr("submission");
        $$(".date-btn", datesBox).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        renderTimes(); showSlot(); go(1);
      });
      go(1, true);
    });
  }

  /* ---------------- Year in footer ---------------- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Example call that plays out once when it comes into view: [data-livecall] with [data-step] items */
  function initLiveCall() {
    $$("[data-livecall]").forEach(function (box) {
      var steps = $$("[data-step]", box), flips = $$("[data-flip]", box);
      if (reduceMotion || !("IntersectionObserver" in window)) { box.classList.add("is-done"); return; }
      box.classList.add("is-live");
      var gaps = { 1: 300, 2: 900, 3: 1700, 4: 3000, 5: 3600, 6: 4400, 7: 5100, 8: 5700 };
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        Object.keys(gaps).forEach(function (n) {
          setTimeout(function () {
            steps.forEach(function (el) {
              if (el.getAttribute("data-step") === n) el.classList.add("is-in");
              if (el.getAttribute("data-until") === n) el.classList.add("is-gone");
            });
            flips.forEach(function (el) { if (el.getAttribute("data-flip") === n) el.classList.add("is-flipped"); });
          }, gaps[n]);
        });
      }, { threshold: 0.35 });
      io.observe(box);
    });
  }

  /* Section bar: underline the section in view */
  function initSpy() {
    var bar = $(".mx-subnav"); if (!bar || !("IntersectionObserver" in window)) return;
    var links = $$('a[href^="#"]', bar).filter(function (a) { return a.getAttribute("href").length > 1 && document.getElementById(a.getAttribute("href").slice(1)); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (a) { io.observe(document.getElementById(a.getAttribute("href").slice(1))); });
  }

  /* Numbers that glide to their new value */
  function tween(el, to, fmt) {
    if (!el) return;
    var from = +el.getAttribute("data-v") || 0; el.setAttribute("data-v", to);
    if (reduceMotion || Math.abs(to - from) < 0.01) { el.textContent = fmt(to); return; }
    var t0 = null, dur = 650;
    cancelAnimationFrame(el._raf);
    (function step(t) { t0 = t0 || t; var k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * k); if (k < 1) el._raf = requestAnimationFrame(step); })(performance.now());
  }

  /* Homepage problem finder [data-finder2], as on the reference home page: tap problems, see the best-fit service.
     Problems in 3 or more areas recommend full practice management. Nothing is sent anywhere. */
  function initFinder2() {
    $$("[data-finder2]").forEach(function (box) {
      var chips = $$("[data-sol]", box), picks = $("[data-f2-picks]", box), order = ["management", "billing", "receptionist", "assistant", "growth"];
      function render() {
        var score = {};
        chips.forEach(function (c) { if (c.getAttribute("aria-pressed") === "true") score[c.getAttribute("data-sol")] = (score[c.getAttribute("data-sol")] || 0) + 1; });
        var areas = Object.keys(score);
        if (areas.length >= 3) score.management = (score.management || 0) + 10;
        var ranked = Object.keys(score).sort(function (a, b) { return (score[b] - score[a]) || (order.indexOf(a) - order.indexOf(b)); });
        $$("[data-pick]", picks).forEach(function (p) { p.hidden = true; p.classList.remove("is-top"); $(".hp-f2-tag", p).hidden = true; });
        ranked.forEach(function (k, i) {
          var p = $('[data-pick="' + k + '"]', picks); if (!p) return;
          picks.appendChild(p); p.hidden = false;
          if (i === 0) { p.classList.add("is-top"); $(".hp-f2-tag", p).hidden = false; }
        });
        var any = ranked.length > 0;
        $("[data-f2-empty]", box).hidden = any; $("[data-f2-clear]", box).hidden = !any; $("[data-f2-multi]", box).hidden = areas.length < 3;
        $("[data-f2-title]", box).textContent = ranked.length > 1 ? "Your best fits, best first" : "Your best fit";
      }
      chips.forEach(function (c) {
        c.addEventListener("click", function () {
          c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); render();
          track("finder_problem", { finder_problem: c.getAttribute("data-sol") });
        });
      });
      $("[data-f2-clear]", box).addEventListener("click", function () { chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); }); render(); chips[0].focus(); });
      render();
    });
  }

  /* Care management calculator [data-ccmcalc] */
  function initCcmCalc() {
    $$("[data-ccmcalc]").forEach(function (box) {
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      function calc() {
        var v = {}; $$("[data-k]", box).forEach(function (r) { v[r.getAttribute("data-k")] = +r.value; });
        var e = Math.round(v.pts * v.enr / 100), mo = e * v.pay;
        $('[data-out="enr"]', box).textContent = e; tween($('[data-out="mo"]', box), mo, usd); tween($('[data-out="yr"]', box), mo * 12, usd);
      }
      $$("[data-k]", box).forEach(function (r) { var n = $('[data-n="' + r.getAttribute("data-k") + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); }); });
    });
  }

  /* Practice management page: 90-day plan [data-plan90], no-show demo [data-noshow], fee calculator [data-pmcalc] */
  function initPm() {
    $$("[data-plan90]").forEach(function (box) {
      var tabs = $$("[data-ph]", box);
      function show(id, focus) {
        tabs.forEach(function (t) { var on = t.getAttribute("data-ph") === id; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
        $$("[data-ph-panel]", box).forEach(function (p) { p.hidden = p.getAttribute("data-ph-panel") !== id; });
      }
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { show(t.getAttribute("data-ph"), false); });
        t.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return; e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length].getAttribute("data-ph"), true);
        });
      });
    });
    $$("[data-noshow]").forEach(function (box) {
      var rows = $$("[data-appt]", box), timers = [], run = $("[data-ns-run]", box);
      var count = function (k, n) { $('[data-ns="' + k + '"]', box).textContent = n; };
      function reset() {
        timers.forEach(clearTimeout); timers = [];
        rows.forEach(function (r) { r.className = ""; $("em", r).textContent = "Not confirmed yet"; var f = $(".pm-ns-fill", r); if (f) f.remove(); });
        count("ok", 0); count("move", 0); count("fill", 0); run.disabled = false;
      }
      run.addEventListener("click", function () {
        reset(); run.disabled = true;
        var ok = 0, mv = 0, fl = 0, gap = reduceMotion ? 0 : 650;
        rows.forEach(function (r, i) {
          timers.push(setTimeout(function () {
            r.className = "is-calling"; $("em", r).textContent = "Calling…";
            timers.push(setTimeout(function () {
              if (r.getAttribute("data-r") === "ok") { r.className = "is-ok"; $("em", r).textContent = "Confirmed"; count("ok", ++ok); }
              else {
                r.className = "is-move"; $("em", r).textContent = "Moved to " + r.getAttribute("data-to"); count("move", ++mv);
                var fill = r.getAttribute("data-fill");
                if (fill) timers.push(setTimeout(function () {
                  var d = document.createElement("span"); d.className = "pm-ns-fill"; d.textContent = "Slot filled: " + fill; r.appendChild(d); count("fill", ++fl);
                }, gap));
              }
              if (i === rows.length - 1) timers.push(setTimeout(function () { run.disabled = false; }, gap * 2));
            }, gap));
          }, i * gap * 1.6));
        });
      });
      $("[data-ns-reset]", box).addEventListener("click", reset);
    });
    $$("[data-pmcalc]").forEach(function (box) {
      var A0 = +box.getAttribute("data-min"), pct = +box.getAttribute("data-pct"), share = +box.getAttribute("data-share");
      var ecwC = box.getAttribute("data-ecw").split(",").map(Number), amdC = box.getAttribute("data-amd").split(",").map(Number);
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      var out = function (k) { return $('[data-out="' + k + '"]', box); };
      var why = { A: "The monthly minimum is the highest of the three.", B: pct + "% of your collections is the highest of the three.", C: share + "% of your increase is the highest of the three." };
      function calc() {
        var v = {}; $$("[data-k]", box).forEach(function (r) { v[r.getAttribute("data-k")] = +r.value; });
        var now = v.last * (1 + v.grow / 100), inc = Math.max(0, now - v.last);
        var A = A0, B = now * pct / 100, C = inc * share / 100, fee = Math.max(A, B, C);
        var which = fee === C && C > Math.max(A, B) ? "C" : fee === B && B > A ? "B" : "A";
        var ecw = v.prov * ecwC[0] + now * ecwC[1] / 100, amd = v.prov * amdC[0] + now * amdC[1] / 100, top = Math.max(fee, ecw, amd, 1);
        out("A").textContent = usd(A); out("B").textContent = usd(B); out("C").textContent = usd(C);
        $$("[data-fp]", box).forEach(function (d) { d.classList.toggle("is-best", d.getAttribute("data-fp") === which); });
        tween(out("fee"), fee, usd); out("why").textContent = why[which];
        [["fee", fee, "v1"], ["ecw", ecw, "v2"], ["amd", amd, "v3"]].forEach(function (b) { $('[data-bar="' + b[0] + '"]', box).style.width = (b[1] / top * 100) + "%"; out(b[2]).textContent = usd(b[1]); });
        out("note").innerHTML = "With " + usd(now) + " a month in collections, you keep <b>" + usd(now - fee) + "</b> a month after our fee. The software prices above do not include an AI receptionist, website, Google profile or old AR clean-up.";
        out("math").innerHTML = [["Monthly collections last year", usd(v.last)], ["Monthly collections with us (+" + v.grow + "%)", usd(now)], ["Increase over last year", usd(inc)], ["Monthly minimum", usd(A)], [pct + "% of " + usd(now), usd(B)], [share + "% of " + usd(inc), usd(C)], ["Your fee: the highest of the three", usd(fee)]].map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("");
      }
      $$("[data-k]", box).forEach(function (r) {
        var k = r.getAttribute("data-k"), n = $('[data-n="' + k + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); });
        n.addEventListener("blur", function () { n.value = r.value; });
      });
      calc();
    });
  }

  /* Virtual assistant cost calculator: [data-vacalc] */
  function initVaCalc() {
    $$("[data-vacalc]").forEach(function (box) {
      var A = function (k) { return +box.getAttribute("data-" + k); };
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      var out = function (k) { return $('[data-out="' + k + '"]', box); };
      var month = function (rate, h) { return rate * h * 52 / 12; };
      function calc() {
        var v = {}; $$("[data-k]", box).forEach(function (r) { v[r.getAttribute("data-k")] = +r.value; });
        var full = v.hours >= 40, rate = full ? A("full") : A("part");
        var mof = month(rate, v.hours), inhouse = month(v.wage * (1 + v.extra / 100), v.hours), hr = month(A("hr"), v.hours), pv = month(A("pv"), v.hours);
        var save = (inhouse - mof) * 12, max = Math.max(mof, inhouse, hr, pv, 1);
        tween(out("mof"), mof, usd); tween(out("inhouse"), inhouse, usd); tween(out("save"), save, function (n) { return n < 0 ? "-" + usd(-n) : usd(n); });
        out("mof2").textContent = usd(mof); out("inhouse2").textContent = usd(inhouse); out("hr").textContent = usd(hr); out("pv").textContent = usd(pv);
        [["mof", mof], ["inhouse", inhouse], ["hr", hr], ["pv", pv]].forEach(function (b) { $('[data-bar="' + b[0] + '"]', box).style.width = (b[1] / max * 100) + "%"; });
        out("rate").textContent = "Rate used: $" + rate + " an hour (" + (full ? "full time" : "part time") + "). Monthly cost is the hourly rate × hours × 52 weeks ÷ 12. Estimates only.";
        out("math").innerHTML = [["Hours each week", v.hours], ["Our rate", "$" + rate + " an hour (" + (full ? "full time, 40+ hours" : "part time, under 40 hours") + ")"], ["Your assistant per month", "$" + rate + " × " + v.hours + " × 52 ÷ 12 = " + usd(mof)], ["In-house wage with taxes and benefits", "$" + v.wage.toFixed(2) + " + " + v.extra + "% = $" + (v.wage * (1 + v.extra / 100)).toFixed(2) + " an hour"], ["Hiring in-house per month", usd(inhouse)], ["You save per year", "(" + usd(inhouse) + " − " + usd(mof) + ") × 12 = " + usd(save)]].map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("");
      }
      $$("[data-k]", box).forEach(function (r) {
        var k = r.getAttribute("data-k"), n = $('[data-n="' + k + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); });
        n.addEventListener("blur", function () { n.value = r.value; });
      });
      calc();
    });
  }

  /* Practice growth page: booking demo [data-bookdemo], 60-mile reach [data-reach], value calculator [data-growcalc] */
  function initGrowth() {
    $$("[data-bookdemo]").forEach(function (box) {
      var times = (box.getAttribute("data-times") || "").split("|"), pick = {};
      var go = function (n) {
        $$("[data-bd]", box).forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-bd") === String(n)); });
        $("[data-bd-n]", box).textContent = Math.min(n, 3);
        var f = $('[data-bd="' + n + '"] button', box); if (f && n > 1) f.focus({ preventScroll: true });
      };
      var days = [], d = new Date(); d.setDate(d.getDate() + 1);
      while (days.length < 5) { if (d.getDay() % 6) days.push(new Date(d)); d.setDate(d.getDate() + 1); }
      var dayBox = $("[data-bd-days]", box), timeBox = $("[data-bd-times]", box);
      dayBox.innerHTML = days.map(function (x, i) { return '<button type="button" data-day="' + i + '" aria-pressed="' + (i === 0) + '"><small>' + x.toLocaleDateString("en-US", { weekday: "short" }) + "</small>" + x.getDate() + "</button>"; }).join("");
      timeBox.innerHTML = times.map(function (t) { return '<button type="button" data-time="' + t + '">' + t + "</button>"; }).join("");
      pick.day = 0;
      $$("[data-reason]", box).forEach(function (b) { b.addEventListener("click", function () { pick.reason = b.getAttribute("data-reason"); go(2); }); });
      $$("[data-day]", box).forEach(function (b) { b.addEventListener("click", function () { pick.day = +b.getAttribute("data-day"); $$("[data-day]", box).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }); });
      $$("[data-time]", box).forEach(function (b) { b.addEventListener("click", function () {
        $("[data-bd-reason]", box).textContent = pick.reason;
        $("[data-bd-when]", box).textContent = days[pick.day].toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + ", " + b.getAttribute("data-time");
        go(3);
      }); });
      $("[data-bd-send]", box).addEventListener("click", function () { go(4); });
      $$("[data-bd-back]", box).forEach(function (b) { b.addEventListener("click", function () { go(+b.getAttribute("data-bd-back")); }); });
    });
    $$("[data-reach]").forEach(function (box) {
      var set = function (m) {
        box.setAttribute("data-reach", m);
        $$("[data-mi]", box).forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-mi") === m)); });
        $$("[data-ring]", box).forEach(function (e) { e.classList.toggle("is-on", +e.getAttribute("data-ring") <= m); });
      };
      $$("[data-mi]", box).forEach(function (b) { b.addEventListener("click", function () { set(+b.getAttribute("data-mi")); }); });
      set(+box.getAttribute("data-reach") || 60);
    });
    $$("[data-growcalc]").forEach(function (box) {
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      var usd2 = function (n) { return "$" + n.toFixed(2); };
      var out = function (k) { return $('[data-out="' + k + '"]', box); };
      function calc() {
        var v = {}; $$("[data-k]", box).forEach(function (r) { v[r.getAttribute("data-k")] = +r.value; });
        var price = +$('input[name="gc-plan"]:checked', box).value, plan = price === 800 ? "Premium" : "Growth";
        var perPatient = v.visits * v.pay, rev = v["new"] * 12 * perPatient, cost = price * 12, need = Math.max(1, Math.ceil(price / perPatient));
        tween(out("rev"), rev, usd); tween(out("cost"), cost, usd); tween(out("roi"), cost ? rev / cost : 0, usd2);
        out("rev2").textContent = usd(rev); out("cost2").textContent = usd(cost);
        var max = Math.max(rev, cost, 1);
        $('[data-bar="rev"]', box).style.width = (rev / max * 100) + "%"; $('[data-bar="cost"]', box).style.width = (cost / max * 100) + "%";
        out("pays").textContent = "About " + need + " new patient" + (need === 1 ? "" : "s") + " a month pays for the " + plan + " plan.";
        out("math").innerHTML = [["Extra new patients a month", v["new"]], ["Times 12 months", v["new"] * 12 + " patients a year"], ["Visits per patient a year", v.visits], ["Payment per visit", usd(v.pay)], ["Revenue per new patient a year", usd(perPatient)], ["New-patient revenue a year", usd(rev)], [plan + " plan, " + usd(price) + " times 12", usd(cost)]].map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("");
      }
      $$("[data-k]", box).forEach(function (r) {
        var k = r.getAttribute("data-k"), n = $('[data-n="' + k + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); });
        n.addEventListener("blur", function () { n.value = r.value; });
      });
      $$('input[name="gc-plan"]', box).forEach(function (r) { r.addEventListener("change", calc); });
      calc();
    });
  }

  /* RCM calculator: [data-rcmcalc] — money stuck in denials and old claims, and each package's monthly fee */
  function initRcmCalc() {
    $$("[data-rcmcalc]").forEach(function (box) {
      var rates = (box.getAttribute("data-rates") || "").split(",").map(Number);
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      var out = function (k) { return $('[data-out="' + k + '"]', box); };
      function calc() {
        var v = {}; $$("[data-k]", box).forEach(function (r) { v[r.getAttribute("data-k")] = +r.value; });
        var denied = v.billed * v.denied / 100, unfixed = denied * v.unfixed / 100, year = unfixed * 12;
        tween(out("denied"), denied, usd); tween(out("lost"), year, usd); tween(out("old"), v.old, usd);
        $$("[data-fee]", box).forEach(function (td) { tween(td, v.collected * (+td.getAttribute("data-fee")) / 100, usd); });
        out("math").innerHTML = [["Claims billed each month", usd(v.billed)], ["× share denied (" + v.denied + "%)", usd(denied)], ["× share never fixed (" + v.unfixed + "%)", usd(unfixed) + " / month"], ["× 12 months", usd(year) + " / year"], ["Old unpaid balance (your number)", usd(v.old)], ["Fee = money collected × package rate", rates.map(function (r) { return r + "%"; }).join(", ")]].map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("");
      }
      $$("[data-k]", box).forEach(function (r) {
        var k = r.getAttribute("data-k"), n = $('[data-n="' + k + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); });
        n.addEventListener("blur", function () { n.value = r.value; });
      });
      calc();
    });
  }

  /* ROI calculator (AI receptionist page): [data-roi] with range inputs [data-k], number boxes [data-n], plan select [data-plan] */
  function initRoi() {
    $$("[data-roi]").forEach(function (box) {
      var perMin = +box.getAttribute("data-per-minute") || 0, perText = +box.getAttribute("data-per-text") || 0;
      var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
      var out = function (k) { return $('[data-out="' + k + '"]', box); };
      function vals() { var o = {}; $$("[data-k]", box).forEach(function (r) { o[r.getAttribute("data-k")] = +r.value; }); return o; }
      function calc() {
        var v = vals(), plan = +$("[data-plan]", box).value, days = 22, weeks = 4.33;
        var callsMo = v.calls * days, newBooked = callsMo * (v.missed / 100) * (v.book / 100), recovered = v.noshow * weeks * (v.recover / 100);
        var revCalls = newBooked * v.value, revNs = recovered * v.value, revenue = revCalls + revNs;
        var minutes = callsMo * v.mins, visits = callsMo * 0.5, texts = Math.round(visits * 2 + v.noshow * weeks * 2 + visits * 0.6);
        var cost = plan + minutes * perMin + texts * perText, x = cost > 0 ? revenue / cost : 0, net = revenue - cost, max = Math.max(revenue, cost, 1);
        tween(out("rev"), revenue, usd); tween(out("cost"), cost, usd); tween(out("x"), x, function (v) { return v.toFixed(1) + "x"; });
        out("revCalls").textContent = usd(revCalls); out("revNs").textContent = usd(revNs); out("cost2").textContent = usd(cost);
        [["calls", revCalls], ["ns", revNs], ["cost", cost]].forEach(function (b) { $('[data-bar="' + b[0] + '"]', box).style.width = Math.max(1, b[1] / max * 100) + "%"; });
        var n = out("net"); n.textContent = net >= 0 ? "About " + usd(net) + " more each month than it costs." : "At these numbers the cost is " + usd(-net) + " more than the recovered revenue."; n.classList.toggle("neg", net < 0);
        var pay = Math.ceil(cost / v.value);
        out("pay").textContent = "It pays for itself after about " + pay + " recovered visit" + (pay === 1 ? "" : "s") + " a month. Estimate: " + Math.round(newBooked) + " new bookings from missed calls and " + Math.round(recovered) + " rebooked no-shows a month.";
        out("math").innerHTML = [["Calls per month (22 work days)", Math.round(callsMo).toLocaleString()], ["New visits from answered missed calls", Math.round(newBooked)], ["No-shows rebooked per month", Math.round(recovered)], ["AI minutes (if the AI answers every call)", Math.round(minutes).toLocaleString()], ["Texts (reminders, no-shows, reviews)", texts.toLocaleString()], ["Plan", usd(plan)], ["Minutes at $" + perMin.toFixed(2), usd(minutes * perMin)], ["Texts at $" + perText.toFixed(2), usd(texts * perText)], ["Total monthly cost", usd(cost)]].map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("");
      }
      $$("[data-k]", box).forEach(function (r) {
        var k = r.getAttribute("data-k"), n = $('[data-n="' + k + '"]', box);
        r.addEventListener("input", function () { n.value = r.value; calc(); });
        n.addEventListener("input", function () { if (n.value === "") return; r.value = Math.min(+r.max, Math.max(+r.min, +n.value)); calc(); });
        n.addEventListener("blur", function () { n.value = r.value; });
      });
      $("[data-plan]", box).addEventListener("change", calc);
      calc();
    });
  }

  function initYear() { $$("[data-year]").forEach(function (e) { e.textContent = new Date().getFullYear(); }); }

  function start() {
    initNav(); initTips(); initCalc(); initSwitch(); initPricing(); initFaqSearch(); initYear();
    initFinder(); initFinder2(); initTabs(); initRoi(); initRcmCalc(); initGrowth(); initVaCalc(); initPm(); initCcmCalc(); initLiveCall(); initSpy();
    initDemoForms();
    initFloat();
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView(); }, 50); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
