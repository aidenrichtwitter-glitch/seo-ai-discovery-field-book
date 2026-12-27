(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var toastEl = $("#toast"), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 1800);
  }
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); toast(ok ? okMsg : "Copy failed. Select the text and copy it manually.");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else { fallback(); }
  }

  /* Theme toggle */
  var themeBtn = $("#theme-btn");
  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t) return t === "dark";
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function syncThemeBtn() { if (themeBtn) { themeBtn.textContent = isDark() ? "☀" : "☾"; themeBtn.setAttribute("aria-pressed", String(isDark())); } }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      store.set("fb-theme", next); syncThemeBtn();
    });
    syncThemeBtn();
  }
  var printBtn = $("#print-btn");
  if (printBtn) printBtn.addEventListener("click", function () {
    $$("details.law").forEach(function (d) { d.open = true; });
    window.print();
  });

  /* Reading progress + active TOC */
  var bar = $("#progress");
  function onScroll() {
    if (!bar) return;
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
  }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  var tocLinks = $$("nav.toc a");
  if ("IntersectionObserver" in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.remove("active"); a.removeAttribute("aria-current"); });
          var a = byId[en.target.id];
          if (a) { a.classList.add("active"); a.setAttribute("aria-current", "true"); if (window.innerWidth <= 960) { var ol = a.parentElement.parentElement; if (ol && ol.scrollWidth > ol.clientWidth) { var target = a.offsetLeft - (ol.clientWidth - a.offsetWidth) / 2; ol.scrollLeft = Math.max(0, target); } } }
        }
      });
    }, { rootMargin: "-80px 0px -70% 0px", threshold: 0 });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
  /* Open a law when linked directly */
  function openHash() {
    var id = location.hash.slice(1); if (!id) return;
    var el = document.getElementById(id);
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  window.addEventListener("hashchange", openHash); openHash();

  /* Bottleneck finder */
  var BN = [
    { see: "Money pages are not indexed", pillar: "Pillar 1 · Money pages and live indexing", means: "Nothing else can work yet. Usually the page is hard to reach, too similar to another page, or too thin to be worth storing.", move: "Link to it from pages that are already indexed, give it something no sibling page has, put it in the sitemap, then request indexing once.", laws: [[2, "Law 2"], [5, "Law 5"]] },
    { see: "Indexed, but no impressions", pillar: "Pillar 3 · Live top-20 teardowns", means: "Google has the page and does not see it as an answer to anything people search.", move: "Pick one real query, tear down its live top 20 (pages 1–2), and rebuild the page in the format that wins in the top 5.", laws: [[7, "Law 7"]] },
    { see: "Impressions, stuck at #4 to #20", pillar: "Pillar 3 · Relevance", means: "You are relevant but not the best answer. This is the cheapest traffic you will ever win. Positions 6–20 are a leading-indicator radar; the scoring bar for real visibility is the top 5.", move: "Run Law 6: answer first, add the one missing section, add three internal links. Watch the climb through #6 to #20, and count the win when the page reaches the top 5.", laws: [[6, "Law 6"]] },
    { see: "Top five, but few clicks", pillar: "Pillar 3 · Relevance (title and snippet)", means: "The result is seen and skipped. The title may be weak, or an AI answer or ad may be taking the click.", move: "Look at the live results page first. If the title is the problem, change only the title.", laws: [[6, "Law 6"], ["#calc", "Sample-size calculator"]] },
    { see: "Two of your pages swap places", pillar: "Pillar 3 · Relevance (one intent, one page)", means: "They compete for the same intent, so neither builds strength.", move: "Choose one owner page. Merge and redirect the other, or point it at a different intent.", laws: [[5, "Law 5"]] },
    { see: "You rank, but AI answers skip you", pillar: "Pillar 2 · Third-party links and mentions", means: "The answer is built from other pages. Often those are roundups, reviews and videos that never mention you.", move: "List every source the answer cites. Those pages are your outreach list.", laws: [[11, "Law 11"], [8, "Law 8"]] },
    { see: "AI answers get your facts wrong", pillar: "Pillar 4 · AI and agent readability", means: "Your own surfaces disagree, or the fact only exists in an image, a script or a sales call.", move: "Fix the fact ledger, then state the fact in plain text on the page that owns it.", laws: [[4, "Law 4"], [3, "Law 3"]] },
    { see: "Traffic arrives, nobody starts", pillar: "Pillar 4 · AI and agent readability (first run)", means: "The first run may be broken in a way you cannot see from your own machine.", move: "Run Law 12 today: clean device, no saved login, follow your own instructions exactly.", laws: [[12, "Law 12"]] }
  ];
  var bnGrid = $("#bn-grid"), bnRes = $("#bn-result");
  if (bnGrid && bnRes) {
    BN.forEach(function (b, i) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "bn"; btn.textContent = b.see; btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () {
        $$(".bn", bnGrid).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        btn.setAttribute("aria-pressed", "true");
        var links = b.laws.map(function (l) {
          var href = typeof l[0] === "number" ? "#law-" + l[0] : l[0];
          return '<a href="' + href + '">' + l[1] + "</a>";
        }).join(" · ");
        bnRes.innerHTML = "<h4>" + esc(b.see) + "</h4>" +
          '<p><span class="pill">Fix first: ' + esc(b.pillar) + "</span></p>" +
          "<p><strong>What it usually means:</strong> " + esc(b.means) + "</p>" +
          "<p><strong>First move:</strong> " + esc(b.move) + "</p>" +
          "<p><strong>Go to:</strong> " + links + "</p>";
      });
      bnGrid.appendChild(btn);
    });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* Business adapter tabs */
  var tabs = $$("#biz-tabs [role=tab]");
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      var p = document.getElementById(t.getAttribute("aria-controls"));
      if (p) p.hidden = !on;
    });
    if (focus) tab.focus();
    store.set("fb-biz", tab.id);
  }
  if (tabs.length) {
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { selectTab(t); });
      t.addEventListener("keydown", function (e) {
        var n = null;
        if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") n = tabs[0];
        if (e.key === "End") n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); selectTab(n, true); }
      });
    });
    var savedTab = store.get("fb-biz");
    selectTab(tabs.filter(function (t) { return t.id === savedTab; })[0] || tabs[0]);
  }

  /* Laws search + pillar filter */
  var laws = $$("#law-list .law");
  var lawSearch = $("#law-search"), lawPillar = "all";
  function filterLaws() {
    var q = (lawSearch && lawSearch.value || "").trim().toLowerCase();
    var shown = 0;
    laws.forEach(function (l) {
      var okP = lawPillar === "all" || l.getAttribute("data-pillar") === lawPillar;
      var okQ = !q || l.textContent.toLowerCase().indexOf(q) !== -1;
      var show = okP && okQ;
      l.classList.toggle("hidden", !show);
      if (show) { shown++; if (q) l.open = true; }
    });
    var c = $("#law-count");
    if (c) c.textContent = shown === laws.length ? "Showing all 12 must-dos." : "Showing " + shown + " of 12 must-dos.";
  }
  if (lawSearch) lawSearch.addEventListener("input", filterLaws);
  $$("#law-pillars .chip").forEach(function (ch) {
    ch.addEventListener("click", function () {
      lawPillar = ch.getAttribute("data-pillar");
      $$("#law-pillars .chip").forEach(function (x) { x.setAttribute("aria-pressed", String(x === ch)); });
      filterLaws();
    });
  });
  var expandBtn = $("#law-expand");
  if (expandBtn) expandBtn.addEventListener("click", function () {
    var anyClosed = laws.some(function (l) { return !l.open && !l.classList.contains("hidden"); });
    laws.forEach(function (l) { l.open = anyClosed; });
    expandBtn.textContent = anyClosed ? "Collapse all" : "Expand all";
  });
  filterLaws();

  /* Trap search */
  var traps = $$("#trap-list .trap"), trapSearch = $("#trap-search");
  function filterTraps() {
    var q = (trapSearch && trapSearch.value || "").trim().toLowerCase(), shown = 0;
    traps.forEach(function (t) {
      var show = !q || t.textContent.toLowerCase().indexOf(q) !== -1;
      t.classList.toggle("hidden", !show); if (show) shown++;
    });
    var c = $("#trap-count");
    if (c) c.textContent = shown === traps.length ? "Showing all 9 traps." : "Showing " + shown + " of 9 traps.";
  }
  if (trapSearch) trapSearch.addEventListener("input", filterTraps);
  filterTraps();

  /* Research filter */
  var rSearch = $("#research-search");
  if (rSearch) rSearch.addEventListener("input", function () {
    var q = rSearch.value.trim().toLowerCase();
    $$("#research-table tbody tr").forEach(function (tr) {
      tr.classList.toggle("hidden", !!q && tr.textContent.toLowerCase().indexOf(q) === -1);
    });
  });

  /* Checklists with localStorage */
  function boxes(group) { return $$('.check-list[data-group="' + group + '"] input[type=checkbox]'); }
  function loadGroup(group, key) {
    var saved = {};
    try { saved = JSON.parse(store.get(key) || "{}") || {}; } catch (e) { saved = {}; }
    boxes(group).forEach(function (b) { b.checked = !!saved[b.getAttribute("data-id")]; });
  }
  function saveGroup(group, key) {
    var out = {};
    boxes(group).forEach(function (b) { if (b.checked) out[b.getAttribute("data-id")] = true; });
    store.set(key, JSON.stringify(out));
  }
  function countChecked(group) { return boxes(group).filter(function (b) { return b.checked; }).length; }
  function setMeter(id, n, total) {
    var m = document.getElementById(id); if (!m) return;
    m.setAttribute("aria-valuenow", String(n));
    m.firstElementChild.style.width = (total ? (n / total) * 100 : 0) + "%";
  }
  function updatePlan() {
    var n = countChecked("plan");
    $("#plan-count").textContent = n + " / 25";
    setMeter("plan-meter", n, 25);
  }
  function updateScore() {
    var n = countChecked("score");
    $("#score-count").textContent = n + " / 12";
    setMeter("score-meter", n, 12);
    var band = n <= 4 ? "0 to 4: fix the foundation. Publish nothing new yet." : n <= 8 ? "5 to 8: you have a base. Close the weakest pillar before adding volume." : "9 to 12: you are ready to scale what your own tests have shown to work.";
    $("#score-band").textContent = "Your band — " + band;
    var law2 = $('input[data-id="s2"]');
    $("#score-law2").classList.toggle("hidden", !!(law2 && law2.checked));
  }
  loadGroup("plan", "fb-plan-v1"); loadGroup("score", "fb-score-v1");
  boxes("plan").forEach(function (b) { b.addEventListener("change", function () { saveGroup("plan", "fb-plan-v1"); updatePlan(); }); });
  boxes("score").forEach(function (b) { b.addEventListener("change", function () { saveGroup("score", "fb-score-v1"); updateScore(); }); });
  updatePlan(); updateScore();

  function progressMarkdown() {
    var lines = ["# Field Book progress", "", "Saved " + new Date().toISOString().slice(0, 10), ""];
    lines.push("## 30-day plan (" + countChecked("plan") + " / 25)", "");
    var week = "";
    $$('.check-list[data-group="plan"]').forEach(function (ul) {
      var h = ul.previousElementSibling;
      if (h && h.tagName === "H3" && h.textContent !== week) { week = h.textContent; lines.push("### " + week, ""); }
      $$("input", ul).forEach(function (b) {
        lines.push("- [" + (b.checked ? "x" : " ") + "] " + b.nextElementSibling.textContent.replace(/\s+/g, " ").trim());
      });
      lines.push("");
    });
    lines.push("## Readiness scorecard (" + countChecked("score") + " / 12)", "");
    boxes("score").forEach(function (b) {
      lines.push("- [" + (b.checked ? "x" : " ") + "] " + b.nextElementSibling.textContent.replace(/\s+/g, " ").trim());
    });
    lines.push("", $("#score-band").textContent);
    var law2 = $('input[data-id="s2"]');
    if (!(law2 && law2.checked)) lines.push("Law 2 is not done: start there whatever your total is.");
    return lines.join("\n") + "\n";
  }
  ["#plan-copy", "#score-copy"].forEach(function (sel) {
    var b = $(sel); if (b) b.addEventListener("click", function () { copyText(progressMarkdown(), "Progress copied as Markdown"); });
  });
  var pr = $("#plan-reset");
  if (pr) pr.addEventListener("click", function () {
    if (!countChecked("plan") || window.confirm("Clear all 30-day plan checkmarks?")) { boxes("plan").forEach(function (b) { b.checked = false; }); store.del("fb-plan-v1"); updatePlan(); }
  });
  var sr = $("#score-reset");
  if (sr) sr.addEventListener("click", function () {
    if (!countChecked("score") || window.confirm("Clear all scorecard checkmarks?")) { boxes("score").forEach(function (b) { b.checked = false; }); store.del("fb-score-v1"); updateScore(); }
  });

  /* CTR sample-size calculator: two-proportion z-test, pooled variance, continuity correction */
  function normInv(p) { /* Acklam's approximation */
    var a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
    var b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    var c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    var pl = 0.02425, q, r;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p <= 1 - pl) { q = p - 0.5; r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  function sampleSize(p, lift) {
    var q = p * (1 + lift);
    if (!(p > 0 && q < 1 && q > p)) return null;
    var za = normInv(0.975), zb = normInv(0.8), pb = (p + q) / 2;
    var n0 = Math.pow(za * Math.sqrt(2 * pb * (1 - pb)) + zb * Math.sqrt(p * (1 - p) + q * (1 - q)), 2) / Math.pow(q - p, 2);
    var nc = n0 / 4 * Math.pow(1 + Math.sqrt(1 + 2 / (n0 * Math.abs(q - p))), 2);
    return Math.ceil(nc);
  }
  var cCtr = $("#c-ctr"), cLift = $("#c-lift"), cCustom = $("#c-custom"), cWeekly = $("#c-weekly");
  function fmt(n) { return n.toLocaleString("en-US"); }
  function runCalc() {
    if (!cCtr) return;
    var ctr = parseFloat(cCtr.value) / 100;
    var liftPct = cLift.value === "custom" ? parseFloat(cCustom.value) : parseFloat(cLift.value);
    $("#c-custom-wrap").classList.toggle("hidden", cLift.value !== "custom");
    var n = sampleSize(ctr, liftPct / 100);
    var note = $("#c-note");
    if (n === null || !isFinite(n)) {
      $("#c-n").textContent = "—"; $("#c-target").textContent = "—"; $("#c-weeks").textContent = "—";
      note.textContent = "Enter a starting CTR above 0 and a lift that keeps the target CTR below 100%.";
      return;
    }
    $("#c-n").textContent = fmt(n);
    $("#c-target").textContent = (ctr * (1 + liftPct / 100) * 100).toFixed(2).replace(/\.?0+$/, "") + "%";
    var weekly = parseFloat(cWeekly.value);
    if (weekly > 0) {
      var w = Math.ceil(n / weekly);
      $("#c-weeks").textContent = fmt(Math.max(w, 4));
      note.textContent = w < 4 ? "Sample size is reached in about " + w + " week" + (w === 1 ? "" : "s") + ", but still wait at least four weeks for a page edit." : "At " + fmt(weekly) + " impressions a week, each period needs about " + fmt(w) + " weeks, so the whole test takes about " + fmt(w * 2) + " weeks.";
    } else {
      $("#c-weeks").textContent = "—";
      note.textContent = "Add weekly impressions to estimate how long each period must run. Low-traffic page? Make the improvement anyway if it is clearly better, but do not claim the test proved it.";
    }
  }
  [cCtr, cLift, cCustom, cWeekly].forEach(function (el) { if (el) { el.addEventListener("input", runCalc); el.addEventListener("change", runCalc); } });
  runCalc();
  window.__fbSampleSize = sampleSize;

  /* Template copy buttons */
  $$("button[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var el = document.getElementById(b.getAttribute("data-copy"));
      if (el) copyText(el.textContent, "Template copied");
    });
  });
})();
