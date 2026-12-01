// Food as Medicine Companion - app.v1.3.1.js
//
// v1.3.1 AUDIT (tags: [FIX] bug, [SAFETY] health-safety, [SEC] security, [PERF], [ROBUST] I/O):
//   [SAFETY] medicine–food keywords matched as substrings: "gin"/"rum" flagged olive oil, ginger, "Original…",
//            drumsticks; "no salt" flagged no-salt-added foods. Now whole-word with exclusions (data.foodKeywordFlags).
//   [SAFETY] potassium was a green "goal" even for ACE/ARB/K-sparing users; now shown as neutral "ask your clinician".
//   [FIX] potassium flag ignored servings (2 × 250 mg was not flagged); search results ignored nutrient data.
//   [FIX] Open Food Facts answers an unknown barcode with HTTP 404 -> app said "couldn't reach the database".
//   [FIX] stale search responses (text vs barcode, cache hits) could overwrite newer results -> sequence token.
//   [FIX] scanner start race: a double tap or leaving the view during the permission prompt left the camera on.
//   [FIX] food log list hid the newest entries when >20 were logged on one day (stable sort kept oldest first).
//   [FIX] export revoked the blob URL at 0 ms (Firefox/Safari can cancel the download).
//   [FIX] profile edits within 300 ms of closing the tab were lost; Clear could resurrect the profile.
//   [FIX] app left open past midnight kept yesterday as "today" (label, date limits, BP 7-day window).
//   [FIX] import/clear left the USDA source picker stale; newer-schema backups now warn.
//   [ROBUST] response-size cap is enforced while streaming (chunked responses had no Content-Length).
//   [ROBUST] scanned barcodes must pass the GTIN check digit (rejects camera misreads).
//
// v1.3.0: [NEW] sodium/potassium/saturated-fat tracking; medicine–food warnings; Open Food Facts search and
//         barcode scan (BarcodeDetector) with timeouts, rate limiting, caching and validation of remote data;
//         optional USDA search via a key-holding proxy; lab trend charts with shaded typical range; one-page
//         doctor summary (print → Save as PDF); weekly meal plan + combined shopping list; home BP log with
//         ACC/AHA 7-day averaging. Chart.js is bundled locally.
//
// v1.2.0: [NEW] charts re-read theme colours when the phone switches light/dark (see onThemeChange).
//
// v1.1.0 AUDIT CHANGES (see README "Changelog" for the full list). Inline tags used below:
//   [FIX]  bug fix            [SEC] security hardening
//   [PERF] performance        [NEW] new / completed feature
//
// Critical: v1.0 shipped with a SyntaxError in escapeHtml(), so NO JavaScript ran on the live site
// (no nav, no forms, nothing). Even if it had parsed, the escaping was a no-op for & < > (XSS).
"use strict";

(function () {
  var APP_VERSION = "1.3.1";
  var SCHEMA_VERSION = 3; // v3 (1.3.0): logs gain sodium/potassium/satFat; new meds/bp/plan keys

  var STORAGE = {
    conditions: "fam_conditions",
    blood: "fam_blood",
    logs: "fam_logs",
    profile: "fam_profile",
    meds: "fam_meds",
    bp: "fam_bp",
    plan: "fam_plan",
    schema: "fam_schema"
  };

  var LIMITS = { maxLogs: 20000, maxBlood: 5000, maxBp: 10000, maxImportBytes: 5 * 1024 * 1024, maxServings: 20, maxGrams: 2000 };
  var NUTRIENTS = ["calories", "fiber", "protein", "carbs", "sodium", "potassium", "satFat"]; // [NEW v1.3.0]
  var STORE_URLS = [
    { label: "Amazon", url: "https://www.amazon.com/s?k=" },
    { label: "Google Shopping", url: "https://www.google.com/search?tbm=shop&q=" },
    { label: "Walmart", url: "https://www.walmart.com/search?q=" }
  ];

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }

  // [FIX][SEC] Was: String(s || "").split("&").join("&")... -> SyntaxError at `join(""")` and the
  // remaining replacements were identity no-ops (entities had been decoded by an editor), so the
  // function never escaped anything. Also `s || ""` turned the number 0 into "".
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function escapeHtml(s) {
    return (s === null || s === undefined ? "" : String(s)).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  // [FIX] new Date().toISOString().slice(0,10) returns the *UTC* date: after ~5-8 pm in the Americas
  // entries landed on tomorrow. Use the local calendar date everywhere.
  function localISO(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function isISODate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split("-").map(Number), d = new Date(p[0], p[1] - 1, p[2]);
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }
  function addDays(iso, n) {
    var p = iso.split("-").map(Number);
    return localISO(new Date(p[0], p[1] - 1, p[2] + n)); // DST-safe: calendar arithmetic, not ms
  }
  function fmtDate(iso) {
    if (!isISODate(iso)) return "";
    var p = iso.split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  // [FIX] Date.now().toString() ids collide when two entries are added in the same millisecond
  // (e.g. a double-tap on a quick-log chip). Prefer crypto.randomUUID.
  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function num(v) { var n = typeof v === "number" ? v : parseFloat(v); return isFinite(n) ? n : null; }
  function round1(n) { return Math.round(n * 10) / 10; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function findCondition(id) {
    for (var i = 0; i < CONDITIONS.length; i++) if (CONDITIONS[i].id === id) return CONDITIONS[i];
    return null;
  }

  var statusTimer = null;
  function notify(msg, isError) {
    var el = $("status");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
    el.classList.remove("hidden");
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { el.classList.add("hidden"); }, isError ? 6000 : 2500);
  }

  // ---------------------------------------------------------------------------
  // Storage with validation
  // ---------------------------------------------------------------------------
  // [FIX] safeParse accepted anything: a stored "null" made selectedConditions null and crashed
  // every .indexOf() call; a tampered/corrupt record could inject non-strings into innerHTML paths.
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      var v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }

  function cleanConditions(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(function (id) {
      if (typeof id !== "string" || seen[id] || !findCondition(id)) return false;
      return (seen[id] = true);
    });
  }

  function cleanLog(l) {
    if (!l || typeof l !== "object" || typeof l.name !== "string" || !l.name.trim()) return null;
    var date = isISODate(l.date) ? l.date : localISO();
    var servings = num(l.servings);
    function n(v) { var x = num(v); return x === null || x < 0 ? null : x; }
    return {
      id: typeof l.id === "string" && l.id ? l.id.slice(0, 64) : uid(),
      date: date,
      name: l.name.trim().slice(0, 120),
      servings: servings && servings > 0 ? Math.min(servings, LIMITS.maxServings) : 1,
      calories: n(l.calories), fiber: n(l.fiber), protein: n(l.protein), carbs: n(l.carbs),
      sodium: n(l.sodium), potassium: n(l.potassium), satFat: n(l.satFat), // [NEW v1.3.0] (null = unknown)
      custom: !!l.custom,
      source: ["off", "usda", "custom", "app"].indexOf(l.source) >= 0 ? l.source : (l.custom ? "custom" : "app")
    };
  }

  function cleanBlood(t) {
    if (!t || typeof t !== "object" || typeof t.marker !== "string" || !t.marker) return null;
    var v = num(t.value);
    if (v === null) return null;
    return {
      id: typeof t.id === "string" && t.id ? t.id.slice(0, 64) : uid(),
      marker: t.marker.slice(0, 60),
      value: v,
      date: isISODate(t.date) ? t.date : localISO()
    };
  }

  function cleanProfile(p) {
    p = p && typeof p === "object" && !Array.isArray(p) ? p : {};
    var cal = num(p.calorieGoal), fib = num(p.fiberGoal);
    return {
      usdaProxy: cleanProxyUrl(p.usdaProxy),
      name: typeof p.name === "string" ? p.name.slice(0, 60) : "",
      calorieGoal: cal ? clamp(Math.round(cal), 800, 6000) : 2000,
      fiberGoal: fib ? clamp(Math.round(fib), 5, 80) : FIBER_GOAL.min
    };
  }

  // [SEC v1.3.0] Only https://<sub>.workers.dev origins are allowed (also enforced by CSP connect-src).
  function cleanProxyUrl(u) {
    if (typeof u !== "string" || !u.trim()) return "";
    try {
      var url = new URL(u.trim());
      if (url.protocol !== "https:" || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i.test(url.hostname) || url.username || url.password) return "";
      return url.origin + url.pathname.replace(/\/+$/, "");
    } catch (e) { return ""; }
  }

  function cleanMeds(arr) {
    if (!Array.isArray(arr)) return [];
    var ids = MEDICATIONS.map(function (m) { return m.id; });
    return arr.filter(function (id, i) { return typeof id === "string" && ids.indexOf(id) >= 0 && arr.indexOf(id) === i; });
  }

  // [NEW v1.3.0] Home BP readings
  function cleanBp(r) {
    if (!r || typeof r !== "object") return null;
    var sys = num(r.sys), dia = num(r.dia), pulse = num(r.pulse);
    if (sys === null || dia === null || sys < 60 || sys > 260 || dia < 30 || dia > 160 || dia >= sys) return null;
    return {
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 64) : uid(),
      date: isISODate(r.date) ? r.date : localISO(),
      slot: r.slot === "pm" ? "pm" : "am",
      sys: Math.round(sys), dia: Math.round(dia),
      pulse: pulse !== null && pulse >= 30 && pulse <= 220 ? Math.round(pulse) : null,
      t: num(r.t) || Date.now()
    };
  }

  function cleanPlan(p) {
    if (!p || typeof p !== "object" || !Array.isArray(p.days)) return null;
    var names = EASY_MEALS.map(function (m) { return m.name; });
    var days = p.days.slice(0, 7).map(function (d) {
      if (!d || !isISODate(d.date)) return null;
      var o = { date: d.date };
      ["breakfast", "lunch", "dinner"].forEach(function (k) { o[k] = names.indexOf(d[k]) >= 0 ? d[k] : null; });
      return o;
    }).filter(Boolean);
    if (!days.length) return null;
    return {
      seed: (num(p.seed) || 1) >>> 0,
      days: days,
      checked: Array.isArray(p.checked) ? p.checked.filter(function (x) { return typeof x === "string"; }).slice(0, 500) : []
    };
  }

  function cleanList(arr, fn, max) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < max; i++) { var c = fn(arr[i]); if (c) out.push(c); }
    return out;
  }

  // [NEW] One-time migration from v1.0 shape (no servings/id on logs, no id on labs).
  function migrate() {
    var v = readJSON(STORAGE.schema, 1);
    if (typeof v !== "number" || !(v >= SCHEMA_VERSION)) { // [FIX v1.3.1] a corrupt (non-numeric) marker skipped migration
      persist("all");
      try { localStorage.setItem(STORAGE.schema, JSON.stringify(SCHEMA_VERSION)); } catch (e) { /* reported by persist */ }
    }
  }

  var state = {
    conditions: cleanConditions(readJSON(STORAGE.conditions, [])),
    blood: cleanList(readJSON(STORAGE.blood, []), cleanBlood, LIMITS.maxBlood),
    logs: cleanList(readJSON(STORAGE.logs, []), cleanLog, LIMITS.maxLogs),
    profile: cleanProfile(readJSON(STORAGE.profile, {})),
    meds: cleanMeds(readJSON(STORAGE.meds, [])),
    bp: cleanList(readJSON(STORAGE.bp, []), cleanBp, LIMITS.maxBp),
    plan: cleanPlan(readJSON(STORAGE.plan, null)),
    view: "home",
    logDate: localISO()
  };

  // [FIX][PERF] save() rewrote all four keys on every change and silently swallowed errors
  // (QuotaExceededError / Safari private mode = silent data loss). Now writes only the changed key
  // and tells the user when it fails.
  function persist(which) {
    var map = { conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile, meds: state.meds, bp: state.bp, plan: state.plan };
    var keys = which === "all" ? Object.keys(map) : [which];
    try {
      keys.forEach(function (k) { localStorage.setItem(STORAGE[k], JSON.stringify(map[k])); });
      return true;
    } catch (e) {
      notify("Could not save — browser storage is full or disabled. Export a backup.", true);
      return false;
    }
  }

  // [NEW] Keep multiple tabs in sync instead of the last tab silently overwriting the others.
  window.addEventListener("storage", function (e) {
    if (!e.key) return;
    if (e.key === STORAGE.conditions) state.conditions = cleanConditions(readJSON(e.key, []));
    else if (e.key === STORAGE.blood) state.blood = cleanList(readJSON(e.key, []), cleanBlood, LIMITS.maxBlood);
    else if (e.key === STORAGE.logs) state.logs = cleanList(readJSON(e.key, []), cleanLog, LIMITS.maxLogs);
    else if (e.key === STORAGE.profile) state.profile = cleanProfile(readJSON(e.key, {}));
    else if (e.key === STORAGE.meds) state.meds = cleanMeds(readJSON(e.key, []));
    else if (e.key === STORAGE.bp) state.bp = cleanList(readJSON(e.key, []), cleanBp, LIMITS.maxBp);
    else if (e.key === STORAGE.plan) state.plan = cleanPlan(readJSON(e.key, null));
    else return;
    invalidateCaches();
    render(state.view);
  });

  // ---------------------------------------------------------------------------
  // Derived data (memoized)
  // ---------------------------------------------------------------------------
  var cache = {};
  function invalidateCaches() { cache = {}; }

  function totalsByDate() {
    // [PERF] One O(n) pass shared by summary, home and both charts instead of per-view rescans.
    if (cache.totals) return cache.totals;
    var t = {};
    state.logs.forEach(function (l) {
      var d = t[l.date] || (t[l.date] = emptyTotals());
      d.count++;
      if (l.calories === null) d.unknown++;
      if (l.sodium === null) d.unknownSodium++;
      NUTRIENTS.forEach(function (k) { if (l[k] !== null) d[k] += l[k] * l.servings; });
    });
    return (cache.totals = t);
  }

  function emptyTotals() {
    return { calories: 0, fiber: 0, protein: 0, carbs: 0, sodium: 0, potassium: 0, satFat: 0, count: 0, unknown: 0, unknownSodium: 0 };
  }

  // ---------------------------------------------------------------------------
  // [NEW v1.3.0] Medicine–food flags
  // ---------------------------------------------------------------------------
  var FOOD_BY_NAME = {};
  FOODS.forEach(function (f) { FOOD_BY_NAME[f.name] = f; });

  // [FIX][SAFETY v1.3.1] Was a lowercase substring scan: "gin" matched ginger/virgin/original and "rum" matched
  // drumstick, so metformin/insulin users got alcohol warnings on olive oil. foodKeywordFlags (data file) is a
  // precompiled whole-word matcher with exclusions, unit-tested by tools/check_data.
  // `servings` multiplies the potassium amount: 2 × 250 mg is a 500 mg portion. [FIX: servings were ignored]
  function flagsFor(name, nutrients, servings) {
    var out = {};
    var known = FOOD_BY_NAME[name];
    if (known) (known.flags || []).forEach(function (f) { out[f] = true; });
    foodKeywordFlags(name).forEach(function (f) { out[f] = true; });
    var k = nutrients ? num(nutrients.potassium) : null;
    if (k !== null && k * (num(servings) || 1) >= POTASSIUM_FLAG_MG) out.potassium = true;
    return Object.keys(out);
  }

  function medHits(flags) {
    if (!state.meds.length || !flags.length) return [];
    return MEDICATIONS.filter(function (m) {
      return state.meds.indexOf(m.id) >= 0 && m.flags.some(function (f) { return flags.indexOf(f) >= 0; });
    });
  }

  function warningText(name, flags, hits) {
    var labels = flags.filter(function (f) { return hits.some(function (m) { return m.flags.indexOf(f) >= 0; }); })
      .map(function (f) { return FLAG_LABELS[f] || f; });
    return "⚠ " + name + " (" + labels.join(", ") + ") — check with your medicines: " + hits.map(function (m) { return m.name.split(" (")[0]; }).join("; ") + ".";
  }

  function getRecommendedItems() {
    var items = [], seen = {};
    state.conditions.forEach(function (id) {
      var c = findCondition(id);
      (c && c.shopping || []).forEach(function (s) { if (!seen[s]) { seen[s] = true; items.push(s); } });
    });
    return items;
  }

  function foodForItem(item) {
    var key = item.toLowerCase();
    for (var i = 0; i < FOODS.length; i++) {
      if ((FOODS[i].match || []).some(function (m) { return m.toLowerCase() === key; })) return FOODS[i];
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Navigation  ([NEW] hash routing so browser Back works and views are linkable)
  // ---------------------------------------------------------------------------
  var VIEWS = ["home", "tracker", "conditions", "blood", "more", "ratios", "shopping", "profile", "plan", "bp"];
  var MORE_CHILDREN = ["more", "ratios", "shopping", "profile", "plan"];

  function showView(view) {
    if (VIEWS.indexOf(view) < 0) view = "home";
    document.querySelectorAll(".view").forEach(function (el) { el.classList.toggle("hidden", el.id !== view); });
    document.querySelectorAll(".bottom-nav button").forEach(function (btn) {
      // [FIX] "More" was never highlighted because its data-view ("more") never equaled the shown view.
      var active = btn.dataset.view === view || (btn.dataset.view === "more" && MORE_CHILDREN.indexOf(view) >= 0);
      if (btn.dataset.view === "blood" && view === "bp") active = true; // BP log lives under Labs
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
    if (state.view === "tracker" && view !== "tracker") stopScanner(); // [FIX] never leave the camera running
    state.view = view;
    render(view);
    window.scrollTo(0, 0);
  }

  function go(view) {
    // Render synchronously; pushState records history without firing hashchange (no double render).
    if (location.hash !== "#" + view && window.history && history.pushState) history.pushState(null, "", "#" + view);
    showView(view);
  }

  function render(view) {
    switch (view) {
      case "home": renderHome(); break;
      case "tracker": renderTracker(); break;
      case "conditions": renderConditions(); break;
      case "blood": renderBlood(); break;
      case "ratios": renderRatios(); renderInflammationAndMeals(); renderSuperfoodsLi(); break;
      case "shopping": renderShopping(); break;
      case "profile": renderProfile(); break;
      case "plan": renderPlan(); break;
      case "bp": renderBp(); break;
    }
  }

  // ---------------------------------------------------------------------------
  // Home
  // ---------------------------------------------------------------------------
  function renderHome() {
    var el = $("home-today");
    if (!el) return;
    var today = localISO(), t = totalsByDate()[today];
    $("home-greeting").textContent = state.profile.name ? "Today, " + state.profile.name : "Today";
    var html = "";
    // [FIX] Was "<n> total logs" (all-time count) under a "Today" heading.
    if (t) {
      html += statRow([[Math.round(t.calories), "kcal"], [round1(t.fiber) + " g", "fiber"], [round1(t.protein) + " g", "protein"]]);
    } else {
      html += "<p class='muted'>Nothing logged today yet.</p>";
    }
    html += "<p class='muted'>" + state.conditions.length + " condition(s) selected · " + state.blood.length + " lab result(s) · " + state.bp.length + " BP reading(s)</p>";
    el.innerHTML = html;
    renderMedNotes($("home-meds"));
  }

  function renderMedNotes(el) {
    if (!el) return;
    var meds = MEDICATIONS.filter(function (m) { return state.meds.indexOf(m.id) >= 0; });
    el.classList.toggle("hidden", !meds.length);
    if (!meds.length) { el.innerHTML = ""; return; }
    el.innerHTML = "<h3>Medicine &amp; food notes</h3><ul class='summary-bullets'>" + meds.map(function (m) {
      return "<li><strong>" + escapeHtml(m.name) + ":</strong> " + escapeHtml(m.advice) + "</li>";
    }).join("") + "</ul><p class='muted'>Educational summary. Ask your pharmacist about your exact medicines and doses.</p>";
  }

  function statRow(items) {
    return "<div class='stat-row'>" + items.map(function (s) {
      return "<div class='stat'><strong>" + escapeHtml(s[0]) + "</strong><span>" + escapeHtml(s[1]) + "</span></div>";
    }).join("") + "</div>";
  }

  // ---------------------------------------------------------------------------
  // Conditions
  // ---------------------------------------------------------------------------
  function renderConditions() {
    var list = $("condition-list");
    if (!list) return;
    var q = ($("condition-filter").value || "").trim().toLowerCase();
    var frag = document.createDocumentFragment(); // [PERF] single reflow
    CONDITIONS.forEach(function (c) {
      if (q && (c.name + " " + c.category).toLowerCase().indexOf(q) < 0) return;
      var selected = state.conditions.indexOf(c.id) >= 0;
      // [A11Y] was a clickable <div> (no keyboard access); now a real toggle button.
      var card = document.createElement("button");
      card.type = "button";
      card.className = "card condition-card" + (selected ? " selected" : "");
      card.setAttribute("aria-pressed", selected ? "true" : "false");
      card.dataset.id = c.id;
      card.innerHTML = "<h4>" + escapeHtml(c.name) + "</h4><div class='muted'>" + escapeHtml(c.category) +
        "</div><p class='condition-summary'>" + escapeHtml(c.summary) + "</p>";
      frag.appendChild(card);
    });
    list.innerHTML = "";
    list.appendChild(frag);
    renderRecommendations();
  }

  function toggleCondition(id) {
    if (!findCondition(id)) return;
    var idx = state.conditions.indexOf(id);
    if (idx >= 0) state.conditions.splice(idx, 1); else state.conditions.push(id);
    persist("conditions");
    renderConditions();
  }

  function listHtml(title, items) {
    if (!items || !items.length) return "";
    return "<h4>" + escapeHtml(title) + "</h4><ul>" + items.map(function (x) { return "<li>" + escapeHtml(x) + "</li>"; }).join("") + "</ul>";
  }

  function renderRecommendations() {
    var out = $("recommendations");
    if (!out) return;
    if (!state.conditions.length) { out.innerHTML = "<p class='muted'>Select conditions.</p>"; return; }
    var html = "<div class='warning-box'>Educational only. Foods do not cure disease.</div>";
    state.conditions.forEach(function (id) {
      var c = findCondition(id);
      if (!c) return;
      // [NEW] nutrients and limit lists existed in data but were never displayed.
      html += "<div class='card'><h3>" + escapeHtml(c.name) + "</h3>" +
        listHtml("May help", c.mayHelp) + listHtml("Key nutrients", c.nutrients) + listHtml("Limit", c.limit) +
        "<div class='warning-box'>" + escapeHtml(c.limitation) + "</div></div>";
    });
    out.innerHTML = html;
  }

  // ---------------------------------------------------------------------------
  // Tracker
  // ---------------------------------------------------------------------------
  function populateFoodSelect() {
    // [FIX] #food-select was never populated -> the "required" select could never be submitted.
    var sel = $("food-select");
    if (!sel || sel.options.length > 1) return;
    var frag = document.createDocumentFragment();
    FOODS.forEach(function (f, i) {
      var o = document.createElement("option");
      o.value = String(i);
      o.textContent = f.name + " — " + f.calories + " kcal, " + f.fiber + " g fiber";
      frag.appendChild(o);
    });
    sel.appendChild(frag);
  }

  function chip(text, onClick, title) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn secondary chip";
    b.textContent = text;
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderTracker() {
    populateFoodSelect();
    var dateEl = $("log-date");
    var today = localISO();
    dateEl.max = today;
    if (!isISODate(dateEl.value)) dateEl.value = state.logDate;
    state.logDate = isISODate(dateEl.value) ? dateEl.value : today;

    var rec = $("recommended-foods");
    rec.innerHTML = "";
    var items = getRecommendedItems();
    if (!items.length) rec.innerHTML = "<p class='muted'>Select conditions to see suggestions.</p>";
    items.forEach(function (item) {
      var f = foodForItem(item);
      var hit = medHits(flagsFor(f ? f.name : item, f)).length;
      rec.appendChild(chip((hit ? "⚠ " : "") + item, function () { quickLog(item); }, f ? f.name : "No nutrition data — logged by name only"));
    });

    // [NEW] "Frequently logged" container existed but was never filled.
    var freq = $("frequent-foods");
    freq.innerHTML = "";
    var counts = {}, latest = {};
    state.logs.forEach(function (l) { counts[l.name] = (counts[l.name] || 0) + 1; latest[l.name] = l; });
    var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 8);
    if (!top.length) freq.innerHTML = "<p class='muted'>Nothing yet.</p>";
    top.forEach(function (name) {
      freq.appendChild(chip(name + " ×" + counts[name], function () { relog(latest[name]); }));
    });

    renderMealHint();
    renderSummary();
    renderCharts();
    renderLogList();
  }

  function addLog(entry) {
    var c = cleanLog(entry);
    if (!c) return false;
    if (state.logs.length >= LIMITS.maxLogs) { notify("Log is full (" + LIMITS.maxLogs + " entries). Export and delete old entries.", true); return false; }
    state.logs.push(c);
    invalidateCaches();
    if (!persist("logs")) { state.logs.pop(); invalidateCaches(); return false; } // [FIX] keep memory == storage
    // [NEW v1.3.0] medicine–food check on every logged item (warning only, never blocks logging)
    var flags = flagsFor(c.name, c, c.servings); // [PERF] computed once (was twice)
    var hits = medHits(flags);
    if (hits.length) notify(warningText(c.name, flags, hits), true);
    else notify("Logged " + c.name + (c.date !== localISO() ? " for " + fmtDate(c.date) : ""));
    if (state.view === "tracker") renderTracker();
    return true;
  }

  // Copy every known nutrient from a FOODS row / prior log entry.
  function nutrientsOf(src, factor) {
    var o = {};
    factor = factor || 1;
    NUTRIENTS.forEach(function (k) { var v = num(src[k]); o[k] = v === null ? null : round1(v * factor); });
    return o;
  }
  function entryFrom(name, src, extra) {
    var e = nutrientsOf(src || {});
    e.name = name; e.date = currentLogDate(); e.servings = 1;
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }

  function currentLogDate() {
    var v = $("log-date") && $("log-date").value;
    return isISODate(v) && v <= localISO() ? v : localISO();
  }

  // [FIX] quickLog fabricated nutrition (100 kcal, 2 g fiber...) for every item — misleading in a
  // health tracker. Now uses real FOODS data when the item maps to a food, otherwise logs by name
  // with unknown (null) nutrients which are excluded from totals and flagged in the UI.
  function quickLog(item) {
    var f = foodForItem(item);
    addLog(f ? entryFrom(f.name, f) : entryFrom(item, null));
  }

  function relog(l) {
    if (!l) return;
    addLog(entryFrom(l.name, l, { servings: l.servings, custom: l.custom, source: l.source }));
  }

  function addFoodLog(e) {
    e.preventDefault();
    var sel = $("food-select");
    var idx = parseInt(sel.value, 10);
    if (isNaN(idx) || !FOODS[idx]) { notify("Choose a food first.", true); sel.focus(); return; }
    // [FIX] Servings and Date inputs were ignored (always 1 serving, always today in UTC).
    var qty = num($("food-qty").value);
    if (qty === null || qty <= 0 || qty > LIMITS.maxServings) { notify("Servings must be between 0.25 and " + LIMITS.maxServings + ".", true); return; }
    var base = FOODS[idx];
    // [FIX] `base.calories || 100` replaced a legitimate 0 with 100.
    if (addLog(entryFrom(base.name, base, { servings: qty }))) {
      sel.value = "";
      $("food-qty").value = "1"; // [FIX] form.reset() also wiped the chosen date
    }
  }

  // [NEW] Custom meal form (the input existed but did nothing).
  function addCustomMeal(e) {
    e.preventDefault();
    var name = $("meal-name").value.trim();
    if (!name) { notify("Give the meal a name.", true); $("meal-name").focus(); return; }
    function field(id) { var v = $(id).value; if (v === "") return null; var n = num(v); return n === null || n < 0 ? NaN : n; }
    var vals = { calories: field("meal-cal"), fiber: field("meal-fiber"), protein: field("meal-protein"), carbs: field("meal-carbs"),
      sodium: field("meal-sodium"), potassium: field("meal-potassium"), satFat: field("meal-satfat") };
    if (Object.keys(vals).some(function (k) { return Number.isNaN(vals[k]); })) { notify("Nutrition values must be non-negative numbers.", true); return; }
    if (addLog(entryFrom(name, vals, { custom: true, source: "custom" }))) {
      $("meal-form").reset();
    }
  }

  function renderMealHint() {
    var el = $("meal-hint");
    var meals = EASY_MEALS.filter(function (m) { return m.conditions.some(function (c) { return state.conditions.indexOf(c) >= 0; }); });
    el.textContent = meals.length
      ? "Ideas for your conditions: " + meals.slice(0, 4).map(function (m) { return m.name; }).join(" · ") + " (see More → Plate & meals)."
      : "Select conditions for personalized meal ideas.";
  }

  // lowIsBad: true = target to reach, false = limit not to exceed, null = neutral (no good/bad colouring)
  function progressRow(label, value, goal, unit, lowIsBad) {
    var pct = goal > 0 ? clamp((value / goal) * 100, 0, 100) : 0;
    var cls = lowIsBad === null ? "neutral" : lowIsBad ? (pct >= 100 ? "good" : pct < 50 ? "low" : "") : (value > goal ? "low" : "good");
    return { html: "<div class='progress-row'><div class='progress-label'><span>" + escapeHtml(label) + "</span><span>" +
      escapeHtml(round1(value) + " / " + goal + " " + unit) + "</span></div><div class='progress-bar'><div class='progress-fill " + cls +
      "' data-pct='" + pct.toFixed(1) + "'></div></div></div>" };
  }

  // [NEW v1.3.0] Sodium limit drops to 1500 mg with high blood pressure (AHA); sat fat = 10% of calories.
  function nutrientGoals() {
    var htn = state.conditions.indexOf("htn") >= 0;
    return {
      sodium: htn ? NUTRIENT_GOALS.sodiumMaxHtn : NUTRIENT_GOALS.sodiumMax,
      satFat: Math.round((state.profile.calorieGoal * NUTRIENT_GOALS.satFatPctMax / 100) / 9),
      potassium: NUTRIENT_GOALS.potassium,
      potassiumCaution: state.meds.indexOf("acearb") >= 0 || state.meds.indexOf("ksparing") >= 0
    };
  }

  // [NEW] "Today's summary" container existed but was never rendered.
  function renderSummary() {
    var d = state.logDate, t = totalsByDate()[d] || emptyTotals();
    $("summary-date").textContent = d === localISO() ? "today" : fmtDate(d);
    var p = state.profile;
    var prog = $("today-progress");
    var g = nutrientGoals();
    prog.innerHTML = progressRow("Fiber", t.fiber, p.fiberGoal, "g", true).html + progressRow("Calories", t.calories, p.calorieGoal, "kcal", false).html +
      progressRow("Sodium (limit)", t.sodium, g.sodium, "mg", false).html +
      progressRow("Saturated fat (limit)", t.satFat, g.satFat, "g", false).html +
      // [SAFETY v1.3.1] With ACE/ARB or K-sparing diuretics more potassium can be dangerous (hyperkalaemia), so the
      // general-population target is shown without the green "goal reached" colouring that encouraged eating more.
      (g.potassiumCaution ? progressRow("Potassium (ask your clinician)", t.potassium, g.potassium, "mg", null).html
                          : progressRow("Potassium", t.potassium, g.potassium, "mg", true).html) +
      statRow([[round1(t.protein) + " g", "protein"], [round1(t.carbs) + " g", "carbs"], [t.count, "entries"]]);
    // [SEC] widths applied via CSSOM, not inline style attributes, so the strict CSP holds.
    prog.querySelectorAll(".progress-fill").forEach(function (el) { el.style.width = el.dataset.pct + "%"; });

    var bullets = [];
    if (!t.count) bullets.push("No entries for this date yet.");
    else {
      if (t.fiber < p.fiberGoal) bullets.push("About " + Math.ceil(p.fiberGoal - t.fiber) + " g fiber to go — beans, oats, berries, or vegetables help.");
      else bullets.push("Fiber goal reached.");
      if (t.calories > p.calorieGoal) bullets.push("Calories are above your goal for this date.");
      if (t.sodium > g.sodium) bullets.push("Sodium is over your " + g.sodium + " mg limit — restaurant food, bread, deli meat and canned soup are the usual sources.");
      if (t.satFat > g.satFat) bullets.push("Saturated fat is over " + g.satFat + " g (10% of calories) — swap butter or fatty meat for olive oil, nuts or fish.");
      if (g.potassiumCaution) bullets.push("Potassium target shown is for healthy kidneys. Your medicines can raise potassium — ask your clinician what is right for you.");
      if (t.unknownSodium && t.unknownSodium !== t.unknown) bullets.push(t.unknownSodium + " entr" + (t.unknownSodium === 1 ? "y has" : "ies have") + " no sodium data.");
      if (t.unknown) bullets.push(t.unknown + " entr" + (t.unknown === 1 ? "y has" : "ies have") + " no nutrition data and " + (t.unknown === 1 ? "is" : "are") + " not counted in totals.");
    }
    $("today-bullets").innerHTML = bullets.map(function (b) { return "<li>" + escapeHtml(b) + "</li>"; }).join("");
  }

  // [NEW] Charts: Chart.js was loaded but never used. Charts are reused (update) rather than
  // re-created on every render to avoid leaking canvases/listeners. [PERF]
  var charts = {};
  function renderCharts() {
    var fallback = $("chart-fallback");
    if (typeof Chart === "undefined") { fallback.classList.remove("hidden"); return; }
    fallback.classList.add("hidden");
    var today = localISO(), labels = [], fiber = [], cal = [], sodium = [], totals = totalsByDate();
    for (var i = 13; i >= 0; i--) {
      var d = addDays(today, -i), t = totals[d];
      labels.push(d.slice(5));
      fiber.push(t ? round1(t.fiber) : 0);
      cal.push(t ? Math.round(t.calories) : 0);
      sodium.push(t ? Math.round(t.sodium) : 0);
    }
    var css = getComputedStyle(document.documentElement);
    var accent = css.getPropertyValue("--accent").trim() || "#15803d";
    var muted = css.getPropertyValue("--text-muted").trim() || "#8b949e";
    var grid = css.getPropertyValue("--border").trim() || "#30363d";
    function upsert(key, canvasId, label, data, goal) {
      if (charts[key]) {
        charts[key].data.labels = labels;
        charts[key].data.datasets[0].data = data;
        charts[key].options.plugins.title.text = label + (goal ? " (goal " + goal + ")" : "");
        charts[key].update("none");
        return;
      }
      charts[key] = new Chart($(canvasId), {
        type: "bar",
        data: { labels: labels, datasets: [{ label: label, data: data, backgroundColor: accent, borderRadius: 4 }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          plugins: { legend: { display: false }, title: { display: true, text: label + (goal ? " (goal " + goal + ")" : ""), color: muted } },
          scales: { x: { ticks: { color: muted }, grid: { color: grid } }, y: { beginAtZero: true, ticks: { color: muted }, grid: { color: grid } } }
        }
      });
    }
    try {
      upsert("fiber", "chart-fiber", "Fiber (g)", fiber, state.profile.fiberGoal);
      upsert("cal", "chart-calories", "Calories (kcal)", cal, state.profile.calorieGoal);
      upsert("sodium", "chart-sodium", "Sodium (mg)", sodium, nutrientGoals().sodium);
    } catch (err) {
      fallback.classList.remove("hidden"); // [FIX] a chart failure must not break the rest of the view
    }
  }

  function renderLogList() {
    var list = $("log-list");
    if (!state.logs.length) { list.innerHTML = "<p class='muted'>No entries.</p>"; return; }
    // [FIX] Showed only names of the last 5 *inserted* items; now newest by date, with details + delete.
    // [FIX v1.3.1] Same-date ties kept insertion order (oldest first), so with >20 entries on one day the newest
    // ones were cut off by slice(0, 20). Tie-break on insertion index, newest first.
    var recent = state.logs.map(function (l, i) { return { l: l, i: i }; }).sort(function (a, b) {
      return a.l.date < b.l.date ? 1 : a.l.date > b.l.date ? -1 : b.i - a.i;
    }).slice(0, 20).map(function (x) { return x.l; });
    list.innerHTML = recent.map(function (l) {
      var kcal = l.calories === null ? "— kcal" : Math.round(l.calories * l.servings) + " kcal";
      var fib = l.fiber === null ? "" : " · " + round1(l.fiber * l.servings) + " g fiber";
      var na = l.sodium === null ? "" : " · " + Math.round(l.sodium * l.servings) + " mg Na";
      var warn = medHits(flagsFor(l.name, l, l.servings)).length ? "<span class='warn-icon' title='Check with your medicines'>⚠ </span>" : "";
      fib += na;
      return "<div class='log-item'><div><div>" + warn + escapeHtml(l.name) + (l.servings !== 1 ? " ×" + escapeHtml(l.servings) : "") +
        "</div><div class='muted'>" + escapeHtml(fmtDate(l.date) + " · " + kcal + fib) + "</div></div>" +
        "<button type='button' class='icon-btn' data-del-log='" + escapeHtml(l.id) + "' aria-label='Delete " + escapeHtml(l.name) + "'>✕</button></div>";
    }).join("");
  }

  function deleteById(listName, id, persistKey) {
    var arr = state[listName];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].id === id) {
        var removed = arr.splice(i, 1)[0];
        invalidateCaches();
        if (!persist(persistKey)) { arr.splice(i, 0, removed); invalidateCaches(); return null; }
        return removed;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Blood tests
  // ---------------------------------------------------------------------------
  function relevantMarkers() {
    var seen = {}, out = [];
    state.conditions.forEach(function (id) {
      var c = findCondition(id);
      (c && c.bloodMarkers || []).forEach(function (m) { if (!seen[m]) { seen[m] = true; out.push(m); } });
    });
    // [NEW v1.3.0] medicine-related monitoring (e.g. metformin -> B12, levothyroxine -> TSH)
    MEDICATIONS.forEach(function (med) {
      if (state.meds.indexOf(med.id) >= 0) (med.labs || []).forEach(function (m) { if (!seen[m]) { seen[m] = true; out.push(m); } });
    });
    return out;
  }

  function populateMarkerSelect() {
    // [FIX] #blood-marker was never populated -> lab form could never be submitted.
    var sel = $("blood-marker");
    var keep = sel.value;
    var rel = relevantMarkers();
    var others = Object.keys(BLOOD_MARKERS).filter(function (m) { return rel.indexOf(m) < 0; }).sort();
    sel.innerHTML = "<option value=''>Select…</option>";
    function group(label, arr) {
      if (!arr.length) return;
      var g = document.createElement("optgroup");
      g.label = label;
      arr.forEach(function (m) {
        var o = document.createElement("option");
        o.value = m;
        o.textContent = m + (BLOOD_MARKERS[m] ? " (" + BLOOD_MARKERS[m].unit + ")" : "");
        g.appendChild(o);
      });
      sel.appendChild(g);
    }
    group("For your conditions", rel);
    group("All markers", others);
    if (keep) sel.value = keep;
    renderMarkerInfo();
  }

  function renderMarkerInfo() {
    var m = $("blood-marker").value, info = BLOOD_MARKERS[m];
    $("blood-marker-info").textContent = info ? "Typical: " + info.range + (info.note ? " — " + info.note : "") : "";
  }

  function addBloodTest(e) {
    e.preventDefault();
    var marker = $("blood-marker").value;
    var value = num($("blood-value").value);
    var date = $("blood-date").value;
    if (!marker) { notify("Choose a marker.", true); return; }
    // [FIX] parseFloat("") / "1e999" / negatives were accepted; Infinity broke JSON round-trips (became null).
    if (value === null || value < 0 || value > 1e6) { notify("Enter a valid, non-negative value.", true); return; }
    // [FIX] The Date field was ignored; every result was stamped with today's UTC date.
    if (!isISODate(date) || date > localISO()) { notify("Enter a valid date (not in the future).", true); return; }
    if (state.blood.length >= LIMITS.maxBlood) { notify("Lab log is full.", true); return; }
    var t = cleanBlood({ marker: marker, value: value, date: date });
    state.blood.push(t);
    if (!persist("blood")) { state.blood.pop(); return; }
    $("blood-value").value = "";
    notify("Saved " + marker);
    renderBlood();
  }

  function renderBlood() {
    populateMarkerSelect();
    var dateEl = $("blood-date");
    dateEl.max = localISO();
    if (!dateEl.value) dateEl.value = localISO();

    // [NEW] suggested-tests / test-schedule containers existed but were never rendered.
    var rel = relevantMarkers();
    $("suggested-tests").innerHTML = "<h3>Related labs</h3>" + (rel.length
      ? "<p class='muted'>Commonly checked for your selected conditions:</p><ul class='summary-bullets'>" +
        rel.map(function (m) { var i = BLOOD_MARKERS[m]; return "<li><strong>" + escapeHtml(m) + "</strong>" + (i ? " — " + escapeHtml(i.range + " " + i.unit) : "") + "</li>"; }).join("") + "</ul>"
      : "<p class='muted'>Select conditions to see related labs.</p>");

    var sched = (TEST_SCHEDULE.default || []).slice();
    state.conditions.forEach(function (id) { (TEST_SCHEDULE[id] || []).forEach(function (s) { sched.push(s); }); });
    var seenTest = {};
    sched = sched.filter(function (s) { var k = s.test + "|" + s.frequency; return seenTest[k] ? false : (seenTest[k] = true); });
    $("test-schedule").innerHTML = "<h3>Typical testing intervals</h3><p class='muted'>General guidance; your clinician sets your schedule.</p><ul class='summary-bullets'>" +
      sched.map(function (s) { return "<li><strong>" + escapeHtml(s.test) + "</strong>: " + escapeHtml(s.frequency) + (s.note ? " <span class='muted'>(" + escapeHtml(s.note) + ")</span>" : "") + "</li>"; }).join("") + "</ul>";

    // [NEW] "Changes are shown relative to prior results" was promised but not implemented.
    var list = $("blood-list");
    destroyLabCharts(); // [PERF] release previous Chart instances before their canvases are replaced
    if (!state.blood.length) { list.innerHTML = "<p class='muted'>No labs.</p>"; return; }
    var trend = [];
    var byMarker = {};
    state.blood.forEach(function (t, i) { (byMarker[t.marker] = byMarker[t.marker] || []).push({ t: t, i: i }); });
    var html = "";
    Object.keys(byMarker).sort().forEach(function (m) {
      // stable sort: by date, then insertion order for same-day entries
      var rows = byMarker[m].sort(function (a, b) { return a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i; });
      var info = BLOOD_MARKERS[m], unit = info ? " " + info.unit : "";
      html += "<div class='card'><h3>" + escapeHtml(m) + "</h3>" + (info ? "<p class='muted'>Typical: " + escapeHtml(info.range) + "</p>" : "");
      if (rows.length >= 2) {
        // [NEW v1.3.0] trend chart; shaded band = typical range
        html += "<div class='chart-container chart-small'><canvas data-lab-trend='" + trend.length + "' role='img' aria-label='" + escapeHtml(m) + " trend'></canvas></div>";
        trend.push({ rows: rows.slice(), info: info });
      }
      for (var k = rows.length - 1; k >= 0; k--) {
        var t = rows[k].t, prev = k > 0 ? rows[k - 1].t : null, delta = "";
        if (prev) {
          var diff = t.value - prev.value;
          var pct = prev.value !== 0 ? " (" + (diff >= 0 ? "+" : "") + round1((diff / prev.value) * 100) + "%)" : ""; // [FIX] avoid ÷0
          delta = (diff > 0 ? "▲ +" : diff < 0 ? "▼ " : "= ") + round1(diff) + pct;
        }
        html += "<div class='log-item'><div><div><strong>" + escapeHtml(t.value + unit) + "</strong> <span class='muted'>" + escapeHtml(delta) +
          "</span></div><div class='muted'>" + escapeHtml(fmtDate(t.date)) + "</div></div>" +
          "<button type='button' class='icon-btn' data-del-lab='" + escapeHtml(t.id) + "' aria-label='Delete result'>✕</button></div>";
      }
      html += "</div>";
    });
    list.innerHTML = html;
    list.querySelectorAll("canvas[data-lab-trend]").forEach(function (cv) {
      var t = trend[+cv.dataset.labTrend];
      try { drawLabChart(cv, t.rows, t.info); } catch (e) { /* chart failure must not break the list */ }
    });
  }

  // ---------------------------------------------------------------------------
  // Shopping  ([NEW] README promised Amazon / Google Shopping / Walmart links; none existed)
  // ---------------------------------------------------------------------------
  function renderShopping() {
    var out = $("shopping-list");
    var items = getRecommendedItems();
    if (!items.length) { out.innerHTML = "<p class='muted'>Select conditions.</p>"; return; }
    out.innerHTML = items.map(function (item) {
      // [SEC] encodeURIComponent + escapeHtml for the attribute; noopener/noreferrer stops
      // reverse-tabnabbing and leaking the page URL to the store.
      var q = encodeURIComponent(item);
      return "<div class='card shop-item'><strong>" + escapeHtml(item) + "</strong><div class='chip-row'>" +
        STORE_URLS.map(function (s) {
          return "<a class='btn secondary chip' target='_blank' rel='noopener noreferrer' href='" + escapeHtml(s.url + q) + "'>" + escapeHtml(s.label) + "</a>";
        }).join("") + "</div></div>";
    }).join("");
  }

  // ---------------------------------------------------------------------------
  // Plate / meals / superfoods
  // ---------------------------------------------------------------------------
  function renderRatios() {
    var p = PLATE_RATIOS, fg = state.profile.fiberGoal;
    $("ratios-content").innerHTML = "<div class='card'><h3>" + escapeHtml(p.standard.name) + "</h3><p>" + escapeHtml(p.standard.description) +
      "</p><div class='plate' aria-hidden='true'><div class='plate-veg'>½ veg</div><div class='plate-pro'>¼ protein</div><div class='plate-carb'>¼ fiber carb</div></div>" +
      "<ul class='summary-bullets'><li>" + escapeHtml(p.fiberGoal + " (your goal: " + fg + " g)") + "</li><li>" + escapeHtml(p.omegaNote) + "</li><li>" + escapeHtml(p.sodiumNote) + "</li></ul></div>";
  }

  function renderInflammationAndMeals() {
    var html = "<div class='card'>" + listHtml("Avoid (higher inflammation)", INFLAMMATION.avoid) + listHtml("Include with meals", INFLAMMATION.eatWithMeals) + "</div>";
    // [NEW] Meals now prioritised for selected conditions and show steps + time (previously ingredients only).
    var sel = state.conditions;
    var meals = EASY_MEALS.slice().sort(function (a, b) {
      function score(m) { return m.conditions.filter(function (c) { return sel.indexOf(c) >= 0; }).length; }
      return score(b) - score(a);
    });
    html += "<h3 class='section-title'>Easy meals</h3>";
    meals.forEach(function (m) {
      var match = sel.length && m.conditions.some(function (c) { return sel.indexOf(c) >= 0; });
      html += "<details class='card meal'" + (match ? " open" : "") + "><summary><strong>" + escapeHtml(m.name) + "</strong> <span class='muted'>" + escapeHtml(m.time || "") +
        (match ? " · fits your conditions" : "") + "</span></summary>" + listHtml("Ingredients", m.ingredients) +
        (m.steps && m.steps.length ? "<h4>Steps</h4><ol>" + m.steps.map(function (s) { return "<li>" + escapeHtml(s) + "</li>"; }).join("") + "</ol>" : "") + "</details>";
    });
    $("inflammation-meals").innerHTML = html;
  }

  function renderSuperfoodsLi() {
    var sel = state.conditions;
    var html = "<div class='card'><h3>Foods highlighted by Dr. William Li</h3><p class='muted'>From <em>Eat to Beat Disease</em>. Much of the evidence is observational or laboratory-based.</p><ul>";
    SUPERFOODS_LI.forEach(function (f) {
      var hit = f.conditions.some(function (c) { return sel.indexOf(c) >= 0; });
      html += "<li" + (hit ? " class='highlight'" : "") + "><strong>" + escapeHtml(f.name) + "</strong> — " + escapeHtml(f.benefit) + "</li>";
    });
    $("superfoods-li").innerHTML = html + "</ul></div>";
  }

  // ---------------------------------------------------------------------------
  // Profile + backup  ([FIX] name input was never loaded or saved; [NEW] goals, export/import/clear)
  // ---------------------------------------------------------------------------
  function renderProfile() {
    $("profile-name").value = state.profile.name;
    $("profile-cal-goal").value = state.profile.calorieGoal;
    $("profile-fiber-goal").value = state.profile.fiberGoal;
    $("profile-usda").value = state.profile.usdaProxy;
    $("med-list").innerHTML = MEDICATIONS.map(function (m) {
      return "<label class='check-item'><input type='checkbox' data-med='" + escapeHtml(m.id) + "'" + (state.meds.indexOf(m.id) >= 0 ? " checked" : "") + "> " + escapeHtml(m.name) + "</label>";
    }).join("");
    var names = state.conditions.map(function (id) { var c = findCondition(id); return c ? c.name : id; });
    $("profile-view").innerHTML = "<div class='card'><h3>Summary</h3>" +
      statRow([[state.logs.length, "food logs"], [state.blood.length, "lab results"], [state.bp.length, "BP readings"]]) +
      (names.length ? "<ul class='summary-bullets'>" + names.map(function (n) { return "<li>" + escapeHtml(n) + "</li>"; }).join("") + "</ul>" : "") +
      "<p class='muted'>App v" + APP_VERSION + " · data v" + escapeHtml(DATA_VERSION) + "</p></div>";
  }

  var profileTimer = null;
  function saveProfileFields() {
    profileTimer = null;
    state.profile = cleanProfile({
      usdaProxy: state.profile.usdaProxy,
      name: $("profile-name").value.trim(),
      calorieGoal: $("profile-cal-goal").value,
      fiberGoal: $("profile-fiber-goal").value
    });
    invalidateCaches();
    persist("profile");
  }
  function onProfileInput() {
    // [PERF] debounce: writing localStorage on every keystroke is wasteful
    clearTimeout(profileTimer);
    profileTimer = setTimeout(saveProfileFields, 300);
  }
  // [FIX v1.3.1] Edits typed within 300 ms of closing/backgrounding the app were dropped; flush pending saves.
  function flushProfile() { if (profileTimer) { clearTimeout(profileTimer); saveProfileFields(); } }

  function syncSearchSources() {
    var opt = $("search-source").querySelector("option[value=usda]");
    opt.disabled = !state.profile.usdaProxy;
    opt.textContent = state.profile.usdaProxy ? "USDA FoodData Central" : "USDA (set proxy in Profile)";
    if (!state.profile.usdaProxy) $("search-source").value = "off";
    $("usda-note").classList.toggle("hidden", !state.profile.usdaProxy);
  }

  function exportData() {
    var payload = { app: "food-as-medicine", version: APP_VERSION, schema: SCHEMA_VERSION, exported: new Date().toISOString(),
      conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile, meds: state.meds, bp: state.bp, plan: state.plan };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "food-as-medicine-backup-" + localISO() + ".json";
    document.body.appendChild(a);
    a.click();
    // [FIX v1.3.1] Revoking at 0 ms can cancel the download in Firefox/Safari, which start it asynchronously.
    // Keep the blob alive briefly, then release it. [PERF]
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
  }

  function importData(file) {
    if (!file) return;
    // [SEC] size cap before reading; contents are validated record-by-record (never eval'd / trusted)
    if (file.size > LIMITS.maxImportBytes) { notify("Backup file is too large.", true); return; }
    var reader = new FileReader();
    reader.onerror = function () { notify("Could not read that file.", true); };
    reader.onload = function () {
      var data;
      try { data = JSON.parse(reader.result); } catch (e) { notify("That file is not valid JSON.", true); return; }
      if (!data || data.app !== "food-as-medicine") { notify("That is not a Food as Medicine backup.", true); return; }
      // [FIX v1.3.1] A backup from a newer app version may hold fields this version would silently drop.
      var newer = typeof data.schema === "number" && data.schema > SCHEMA_VERSION;
      if (!window.confirm((newer ? "This backup is from a newer version of the app (" + String(data.version).slice(0, 12) + "); some data may not be kept.\n\n" : "") +
        "Replace the data in this browser with the backup? This cannot be undone.")) return;
      clearTimeout(profileTimer); profileTimer = null; // [FIX v1.3.1] a pending debounce must not overwrite the imported profile
      var prev = { conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile, meds: state.meds, bp: state.bp, plan: state.plan };
      state.conditions = cleanConditions(data.conditions);
      state.blood = cleanList(data.blood, cleanBlood, LIMITS.maxBlood);
      state.logs = cleanList(data.logs, cleanLog, LIMITS.maxLogs);
      state.profile = cleanProfile(data.profile);
      state.meds = cleanMeds(data.meds);                         // v1.3.0 fields; absent in older backups -> []
      state.bp = cleanList(data.bp, cleanBp, LIMITS.maxBp);
      state.plan = cleanPlan(data.plan);
      invalidateCaches();
      if (!persist("all")) { Object.assign(state, prev); persist("all"); return; } // [FIX] all-or-nothing
      notify("Backup imported: " + state.logs.length + " logs, " + state.blood.length + " labs, " + state.bp.length + " BP readings.");
      syncSearchSources(); // [FIX v1.3.1] USDA option reflected the old proxy setting
      renderProfile();
    };
    reader.readAsText(file);
  }

  function clearData() {
    if (!window.confirm("Delete all conditions, food logs, lab results, BP readings, medicines, meal plan and profile from this browser?")) return;
    clearTimeout(profileTimer); profileTimer = null; // [FIX v1.3.1] a pending debounce re-saved the deleted profile
    try { Object.keys(STORAGE).forEach(function (k) { localStorage.removeItem(STORAGE[k]); }); }
    catch (e) { notify("Could not delete stored data — browser storage is unavailable.", true); return; } // [FIX] said "deleted" anyway
    state.conditions = []; state.blood = []; state.logs = []; state.profile = cleanProfile({}); state.meds = []; state.bp = []; state.plan = null;
    invalidateCaches();
    notify("All data deleted.");
    syncSearchSources(); // [FIX v1.3.1]
    renderProfile();
  }

  // ===========================================================================
  // [NEW v1.3.0] Remote food data: Open Food Facts (direct, keyless, CORS) and USDA via optional proxy
  // ===========================================================================
  // [ROBUST] Every request: per-source minimum spacing (OFF allows ~10 searches/min, 100 product reads/min),
  // 10 s timeout via AbortController, latest-request-wins cancellation, 2 MB response cap, small LRU cache.
  var NET = {
    minGapMs: { offSearch: 6500, offProduct: 700, usda: 1200 },
    timeoutMs: 10000,
    maxBytes: 2 * 1024 * 1024,
    last: {},
    inflight: {},
    cache: new Map(),
    cacheMax: 60
  };
  var OFF_FIELDS = "code,product_name,brands,nutriments,serving_size,serving_quantity";

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function fetchJSON(url, bucket) {
    if (NET.cache.has(url)) {
      var hit = NET.cache.get(url);
      NET.cache.delete(url); NET.cache.set(url, hit); // LRU touch
      return Promise.resolve(hit);
    }
    if (NET.inflight[bucket]) NET.inflight[bucket].abort(); // latest request wins
    var ctrl = new AbortController();
    NET.inflight[bucket] = ctrl;
    var wait = Math.max(0, (NET.last[bucket] || 0) + NET.minGapMs[bucket] - Date.now());
    if (wait > 1500) setSearchStatus("Waiting " + Math.ceil(wait / 1000) + " s (rate limit)…");
    return sleep(wait).then(function () {
      if (ctrl.signal.aborted) throw new DOMException("Aborted", "AbortError");
      NET.last[bucket] = Date.now();
      var timer = setTimeout(function () { ctrl.timedOut = true; ctrl.abort(); }, NET.timeoutMs);
      return fetch(url, { signal: ctrl.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "default", headers: { Accept: "application/json" } })
        .then(function (res) {
          if (res.status === 429 || res.status === 503) throw new Error("busy");
          // [FIX v1.3.1] OFF API v2 answers an unknown barcode with HTTP 404 (+ {"status":0}); callers treat
          // "notfound" as an empty result instead of "couldn't reach the database".
          if (res.status === 404) throw new Error("notfound");
          if (!res.ok) throw new Error("HTTP " + res.status);
          var len = num(res.headers.get("content-length"));
          if (len !== null && len > NET.maxBytes) throw new Error("too large");
          return readCapped(res, NET.maxBytes, ctrl);
        })
        .then(function (txt) {
          var data = JSON.parse(txt); // [SEC] parse only; never eval or inject unescaped
          NET.cache.set(url, data);
          if (NET.cache.size > NET.cacheMax) NET.cache.delete(NET.cache.keys().next().value);
          return data;
        })
        .catch(function (err) { if (ctrl.timedOut) throw new Error("timeout"); throw err; })
        .finally(function () { clearTimeout(timer); if (NET.inflight[bucket] === ctrl) delete NET.inflight[bucket]; });
    });
  }

  // [ROBUST v1.3.1] res.text() buffered the whole body before the size check, so a chunked response (no
  // Content-Length) could be arbitrarily large. Stream it and abort the request once the cap is passed.
  function readCapped(res, max, ctrl) {
    if (!res.body || !res.body.getReader || typeof TextDecoder === "undefined") {
      return res.text().then(function (t) { if (t.length > max) throw new Error("too large"); return t; });
    }
    var reader = res.body.getReader(), dec = new TextDecoder(), out = "", bytes = 0;
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) return out + dec.decode();
        bytes += r.value.byteLength;
        if (bytes > max) { ctrl.abort(); throw new Error("too large"); }
        out += dec.decode(r.value, { stream: true });
        return pump();
      });
    }
    return pump();
  }

  function netError(err) {
    if (err && err.name === "AbortError") return null; // superseded by a newer search
    if (err && err.message === "timeout") return "The food database took too long to respond. Try again.";
    if (err && err.message === "busy") return "The food database is busy. Try again in a minute.";
    if (err && err.message === "too large") return "The food database sent an unexpectedly large response. Try a more specific search.";
    if (!navigator.onLine) return "You're offline. Food search needs a connection; logging still works.";
    return "Couldn't reach the food database. Check your connection and try again.";
  }

  // [SEC] Remote values are untrusted: coerce to finite numbers within physical limits, else null.
  function bounded(x, max) { x = num(x); return x === null || x < 0 || x > max ? null : round1(x); }

  function offToFood(p) {
    if (!p || typeof p !== "object") return null;
    var n = p.nutriments && typeof p.nutriments === "object" ? p.nutriments : {};
    var brand = typeof p.brands === "string" ? p.brands.split(",")[0].trim() : "";
    var title = typeof p.product_name === "string" ? p.product_name.trim() : "";
    var name = (brand && title.toLowerCase().indexOf(brand.toLowerCase()) < 0 ? brand + " " : "") + title;
    if (!title) return null;
    var kcal = bounded(n["energy-kcal_100g"], 900);
    if (kcal === null) { var kj = bounded(n.energy_100g, 3800); kcal = kj === null ? null : round1(kj / 4.184); }
    var gram = function (k, max) { var v = num(n[k]); return v === null ? null : bounded(v * 1000, max); }; // g -> mg
    return {
      name: name.slice(0, 100),
      code: typeof p.code === "string" && /^\d{8,14}$/.test(p.code) ? p.code : "",
      per100: {
        calories: kcal, fiber: bounded(n.fiber_100g, 100), protein: bounded(n.proteins_100g, 100), carbs: bounded(n.carbohydrates_100g, 100),
        sodium: gram("sodium_100g", 40000), potassium: gram("potassium_100g", 20000), satFat: bounded(n["saturated-fat_100g"], 100)
      },
      servingG: bounded(p.serving_quantity, LIMITS.maxGrams) || null,
      servingLabel: typeof p.serving_size === "string" ? p.serving_size.slice(0, 40) : "",
      source: "off"
    };
  }

  function usdaToFood(f) {
    if (!f || typeof f !== "object" || typeof f.description !== "string") return null;
    var byNum = {};
    (Array.isArray(f.foodNutrients) ? f.foodNutrients : []).forEach(function (x) {
      if (x && (typeof x.nutrientNumber === "string" || typeof x.nutrientNumber === "number")) byNum[String(x.nutrientNumber)] = x.value;
    });
    var kcal = bounded(byNum["208"], 900);
    if (kcal === null) kcal = bounded(byNum["958"], 900);
    if (kcal === null) kcal = bounded(byNum["957"], 900);
    var brand = typeof f.brandOwner === "string" ? f.brandOwner.trim() + " " : "";
    var sg = typeof f.servingSizeUnit === "string" && f.servingSizeUnit.toLowerCase() === "g" ? bounded(f.servingSize, LIMITS.maxGrams) : null;
    return {
      name: (brand + f.description).slice(0, 100),
      code: typeof f.gtinUpc === "string" && /^\d{8,14}$/.test(f.gtinUpc) ? f.gtinUpc : "",
      per100: {
        calories: kcal, fiber: bounded(byNum["291"], 100), protein: bounded(byNum["203"], 100), carbs: bounded(byNum["205"], 100),
        sodium: bounded(byNum["307"], 40000), potassium: bounded(byNum["306"], 20000), satFat: bounded(byNum["606"], 100)
      },
      servingG: sg, servingLabel: sg ? sg + " g" : "", source: "usda"
    };
  }

  var searchResults = [];
  // [FIX v1.3.1] "Latest request wins" only worked within one rate-limit bucket: a slow text search (offSearch)
  // could land after a barcode lookup (offProduct) or a cache hit and overwrite the newer results. Every
  // search/lookup now takes a ticket; only the newest ticket may render.
  var searchSeq = 0;
  function setSearchStatus(msg) { $("search-results").innerHTML = "<p class='muted'>" + escapeHtml(msg) + "</p>"; }

  function runSearch(e) {
    if (e) e.preventDefault();
    var q = $("search-q").value.trim().slice(0, 80);
    if (!q) { $("search-q").focus(); return; }
    if (/^\d{8,14}$/.test(q)) { lookupBarcode(q); return; }
    if (q.length < 2) { setSearchStatus("Type at least 2 letters."); return; }
    var src = $("search-source").value === "usda" && state.profile.usdaProxy ? "usda" : "off";
    var ticket = ++searchSeq;
    setSearchStatus("Searching…");
    var url = src === "usda"
      ? state.profile.usdaProxy + "/search?q=" + encodeURIComponent(q)
      : "https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=12&fields=" + OFF_FIELDS + "&search_terms=" + encodeURIComponent(q);
    fetchJSON(url, src === "usda" ? "usda" : "offSearch").then(function (data) {
      if (ticket !== searchSeq) return; // superseded
      var list = src === "usda" ? (data && Array.isArray(data.foods) ? data.foods.map(usdaToFood) : [])
                                : (data && Array.isArray(data.products) ? data.products.map(offToFood) : []);
      showResults(list.filter(Boolean).slice(0, 12), q);
    }).catch(function (err) {
      if (ticket !== searchSeq) return;
      if (err && err.message === "notfound") { showResults([], q); return; }
      var m = netError(err); if (m) setSearchStatus(m);
    });
  }

  function lookupBarcode(code) {
    if (!/^\d{8,14}$/.test(code)) { setSearchStatus("Barcodes are 8–14 digits."); return; }
    var ticket = ++searchSeq;
    var notFound = function () { setSearchStatus("No product found for " + code + ". You can add it as a custom meal below."); };
    setSearchStatus("Looking up " + code + "…");
    fetchJSON("https://world.openfoodfacts.org/api/v2/product/" + code + ".json?fields=" + OFF_FIELDS, "offProduct").then(function (data) {
      if (ticket !== searchSeq) return;
      var f = data && data.status === 1 ? offToFood(data.product) : null;
      if (!f) { notFound(); return; }
      showResults([f], code);
    }).catch(function (err) {
      if (ticket !== searchSeq) return;
      if (err && err.message === "notfound") { notFound(); return; } // [FIX v1.3.1] real OFF behaviour (HTTP 404)
      var m = netError(err); if (m) setSearchStatus(m);
    });
  }

  function showResults(list, q) {
    searchResults = list;
    if (!list.length) { setSearchStatus("No results for “" + q + "”."); return; }
    $("search-results").innerHTML = list.map(function (f, i) {
      var p = f.per100, grams = f.servingG || 100;
      var facts = [p.calories === null ? "? kcal" : p.calories + " kcal", p.fiber === null ? null : p.fiber + " g fiber",
        p.sodium === null ? null : Math.round(p.sodium) + " mg Na", p.satFat === null ? null : p.satFat + " g sat fat"].filter(Boolean).join(" · ");
      // [FIX v1.3.1] nutrients were ignored (null), so high-potassium products were never flagged; check the default portion
      var warn = medHits(flagsFor(f.name, nutrientsOf(p, grams / 100))).length ? "<span class='warn-icon' title='Check with your medicines'>⚠ </span>" : "";
      return "<div class='result-item'><div class='result-main'><div>" + warn + escapeHtml(f.name) + "</div><div class='muted'>per 100 g: " + escapeHtml(facts) +
        (f.servingLabel ? " · serving " + escapeHtml(f.servingLabel) : "") + "</div></div>" +
        "<div class='result-add'><label class='visually-hidden' for='res-g-" + i + "'>Grams</label><input type='number' id='res-g-" + i + "' min='1' max='" + LIMITS.maxGrams +
        "' step='1' value='" + escapeHtml(grams) + "' inputmode='numeric' aria-label='Grams'><span class='muted'>g</span>" +
        "<button type='button' class='btn chip' data-add-result='" + i + "'>Add</button></div></div>";
    }).join("") + "<p class='muted'>Data: " + (list[0].source === "usda" ? "USDA FoodData Central" : "Open Food Facts (ODbL), community-sourced — check the label") + ".</p>";
  }

  function addResult(i) {
    var f = searchResults[i];
    if (!f) return;
    var grams = num($("res-g-" + i).value);
    if (grams === null || grams <= 0 || grams > LIMITS.maxGrams) { notify("Enter grams between 1 and " + LIMITS.maxGrams + ".", true); return; }
    var e = nutrientsOf(f.per100, grams / 100);
    e.name = f.name + " (" + Math.round(grams) + " g)"; e.date = currentLogDate(); e.servings = 1; e.source = f.source;
    addLog(e);
  }

  // [NEW v1.3.0] Camera barcode scanning via the native BarcodeDetector (Chrome/Edge on Android, ChromeOS, macOS).
  // [ROBUST] Stream tracks are always stopped: on detection, Stop, 60 s timeout, leaving the view, or tab hidden.
  // [FIX v1.3.1] `gen` invalidates a start that is still waiting on the permission prompt: before, a double tap
  // opened two streams (the first leaked, camera light stayed on) and leaving the view mid-prompt started the
  // camera on a screen without a Stop button. `starting` blocks re-entry while getUserMedia is pending.
  var scan = { stream: null, timer: null, detector: null, deadline: 0, gen: 0, starting: false };

  // [ROBUST v1.3.1] GTIN check digit (EAN-8, UPC-A, EAN-13, GTIN-14). Camera decoders occasionally misread a
  // digit; a failed checksum keeps scanning instead of looking up the wrong product. UPC-E (8 digits, its
  // check digit belongs to the expanded UPC-A) is accepted as-is.
  function gtinValid(code, format) {
    if (format === "upc_e") return /^\d{8}$/.test(code);
    if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
    var sum = 0, digits = code.split("").map(Number), check = digits.pop();
    for (var i = digits.length - 1, w = 3; i >= 0; i--, w = 4 - w) sum += digits[i] * w;
    return (10 - (sum % 10)) % 10 === check;
  }

  function startScanner() {
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      notify("Camera scanning isn't supported in this browser (e.g. iPhone Safari). Type the barcode digits into the search box instead.", true);
      $("search-q").focus();
      return;
    }
    if (scan.stream || scan.starting) return;
    scan.starting = true;
    var gen = ++scan.gen;
    window.BarcodeDetector.getSupportedFormats().then(function (formats) {
      var want = ["ean_13", "ean_8", "upc_a", "upc_e"].filter(function (f) { return formats.indexOf(f) >= 0; });
      if (!want.length) throw new Error("formats");
      scan.detector = new window.BarcodeDetector({ formats: want });
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    }).then(function (stream) {
      scan.starting = false;
      // Cancelled while the permission prompt was open (Stop, view change, tab hidden): release immediately.
      if (gen !== scan.gen || state.view !== "tracker" || document.hidden) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      scan.stream = stream;
      var v = $("scanner-video");
      v.srcObject = stream;
      $("scanner").classList.remove("hidden");
      $("scanner-msg").textContent = "Point the camera at a barcode.";
      scan.deadline = Date.now() + 60000;
      return v.play().then(scanTick);
    }).catch(function (err) {
      scan.starting = false;
      if (gen !== scan.gen) return; // a newer stop/start owns the UI
      stopScanner();
      notify(err && err.name === "NotAllowedError" ? "Camera permission was denied." : "Couldn't start the camera scanner. Type the barcode instead.", true);
    });
  }
  function scanTick() {
    if (!scan.stream) return;
    if (Date.now() > scan.deadline) { stopScanner(); notify("Scanner stopped after 60 seconds."); return; }
    scan.timer = setTimeout(function () {
      if (!scan.stream) return;
      scan.detector.detect($("scanner-video")).then(function (codes) {
        var c = (codes || []).filter(function (x) { return x && typeof x.rawValue === "string" && gtinValid(x.rawValue, x.format); })[0];
        if (c) { stopScanner(); $("search-q").value = c.rawValue; lookupBarcode(c.rawValue); }
        else scanTick();
      }).catch(scanTick);
    }, 250); // ~4 fps is plenty and keeps CPU/battery low
  }
  function stopScanner() {
    scan.gen++; // cancels any start still waiting on getUserMedia
    clearTimeout(scan.timer);
    if (scan.stream) scan.stream.getTracks().forEach(function (t) { t.stop(); });
    scan.stream = null;
    var v = $("scanner-video");
    if (v) { v.pause(); v.srcObject = null; }
    if ($("scanner")) $("scanner").classList.add("hidden");
  }

  // ===========================================================================
  // [NEW v1.3.0] Chart helpers: theme colours + shaded typical-range band plugin
  // ===========================================================================
  function themeColors() {
    var css = getComputedStyle(document.documentElement);
    function v(n, d) { return css.getPropertyValue(n).trim() || d; }
    return { accent: v("--accent", "#15803d"), muted: v("--text-muted", "#53625a"), grid: v("--border", "#d3dcd6"), danger: v("--danger", "#c62828"), soft: v("--accent-soft", "rgba(21,128,61,0.1)") };
  }
  var bandPlugin = {
    id: "rangeBand",
    beforeDatasetsDraw: function (chart, args, opts) {
      if (!opts || !opts.band) return;
      var y = chart.scales.y, a = chart.chartArea, ctx = chart.ctx;
      var top = Math.max(a.top, y.getPixelForValue(opts.band[1])), bottom = Math.min(a.bottom, y.getPixelForValue(opts.band[0]));
      if (!(bottom > top)) return;
      ctx.save();
      ctx.fillStyle = opts.color;
      ctx.fillRect(a.left, top, a.right - a.left, bottom - top);
      ctx.restore();
    }
  };

  var labCharts = [];
  function destroyLabCharts() { labCharts.forEach(function (c) { try { c.destroy(); } catch (e) { /* ignore */ } }); labCharts = []; }

  function drawLabChart(canvas, rows, info) {
    if (typeof Chart === "undefined" || !canvas) return;
    var c = themeColors(), vals = rows.map(function (r) { return r.t.value; });
    var band = info && info.band ? info.band : null;
    var lo = Math.min.apply(null, vals.concat(band ? [band[0]] : [])), hi = Math.max.apply(null, vals.concat(band ? [band[1]] : []));
    var pad = (hi - lo) * 0.15 || 1;
    labCharts.push(new Chart(canvas, {
      type: "line",
      data: { labels: rows.map(function (r) { return r.t.date.slice(2); }),
        datasets: [{ data: vals, borderColor: c.accent, backgroundColor: c.accent, pointRadius: 4, tension: 0.2 }] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { display: false }, rangeBand: { band: band, color: c.soft }, tooltip: { callbacks: { label: function (x) { return x.parsed.y + (info ? " " + info.unit : ""); } } } },
        scales: { x: { ticks: { color: c.muted, maxRotation: 0, autoSkip: true }, grid: { color: c.grid } },
                  y: { suggestedMin: Math.max(0, lo - pad), suggestedMax: hi + pad, ticks: { color: c.muted }, grid: { color: c.grid } } }
      },
      plugins: [bandPlugin]
    }));
  }

  // ===========================================================================
  // [NEW v1.3.0] Home blood pressure (2017 ACC/AHA home-monitoring protocol)
  // ===========================================================================
  function bpCategory(s, d) {
    for (var i = BP_CATEGORIES.length - 1; i >= 0; i--) if (BP_CATEGORIES[i].test(s, d)) return BP_CATEGORIES[i]; // highest wins
    return BP_CATEGORIES[0];
  }
  function isSevere(r) { return r.sys >= BP_SEVERE.systolic || r.dia >= BP_SEVERE.diastolic; }

  // Average of the last 7 days; when 4+ days are present the first day is dropped (protocol).
  function bpStats() {
    if (cache.bpStats) return cache.bpStats;
    var from = addDays(localISO(), -6);
    var recent = state.bp.filter(function (r) { return r.date >= from; });
    var days = recent.map(function (r) { return r.date; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
    var dropped = days.length >= 4 ? days[0] : null;
    if (dropped) recent = recent.filter(function (r) { return r.date !== dropped; });
    function avg(list) {
      if (!list.length) return null;
      var s = 0, d = 0;
      list.forEach(function (r) { s += r.sys; d += r.dia; });
      return { sys: Math.round(s / list.length), dia: Math.round(d / list.length), n: list.length };
    }
    var all = avg(recent);
    return (cache.bpStats = {
      all: all, am: avg(recent.filter(function (r) { return r.slot === "am"; })), pm: avg(recent.filter(function (r) { return r.slot === "pm"; })),
      days: days.length - (dropped ? 1 : 0), dropped: dropped, category: all ? bpCategory(all.sys, all.dia) : null
    });
  }

  function sortedBp() {
    return state.bp.slice().sort(function (a, b) {
      return a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.slot !== b.slot ? (a.slot === "am" ? -1 : 1) : a.t - b.t;
    });
  }

  function addBp(e) {
    e.preventDefault();
    var date = $("bp-date").value, sys = num($("bp-sys").value), dia = num($("bp-dia").value), pulseRaw = $("bp-pulse").value;
    var pulse = pulseRaw === "" ? null : num(pulseRaw);
    if (!isISODate(date) || date > localISO()) { notify("Enter a valid date (not in the future).", true); return; }
    if (sys === null || dia === null || sys < 60 || sys > 260 || dia < 30 || dia > 160) { notify("Systolic 60–260 and diastolic 30–160 mmHg.", true); return; }
    if (dia >= sys) { notify("Diastolic (bottom number) must be lower than systolic (top number).", true); return; }
    if (pulseRaw !== "" && (pulse === null || pulse < 30 || pulse > 220)) { notify("Pulse must be 30–220 bpm.", true); return; }
    if (state.bp.length >= LIMITS.maxBp) { notify("BP log is full.", true); return; }
    var r = cleanBp({ date: date, slot: $("bp-slot").value, sys: sys, dia: dia, pulse: pulse });
    state.bp.push(r);
    invalidateCaches();
    if (!persist("bp")) { state.bp.pop(); invalidateCaches(); return; }
    ["bp-sys", "bp-dia", "bp-pulse"].forEach(function (id) { $(id).value = ""; });
    notify("Saved " + r.sys + "/" + r.dia);
    renderBp();
  }

  function renderBp() {
    var dateEl = $("bp-date");
    dateEl.max = localISO();
    if (!dateEl.value) dateEl.value = localISO();
    if (!$("bp-slot").dataset.touched) $("bp-slot").value = new Date().getHours() < 12 ? "am" : "pm";

    var sorted = sortedBp(), latest = sorted[sorted.length - 1];
    var alertEl = $("bp-alert");
    // Severe reading: AHA advises rechecking after 5 minutes and calling 911 with symptoms.
    if (latest && isSevere(latest) && latest.date >= addDays(localISO(), -1)) {
      alertEl.classList.remove("hidden");
      alertEl.innerHTML = "<strong>Very high reading (" + latest.sys + "/" + latest.dia + ").</strong> Wait 5 minutes and measure again. " +
        "If it is still 180/120 or higher, contact your clinician now. If you also have chest pain, shortness of breath, back pain, numbness or weakness, " +
        "vision changes, or difficulty speaking, call 911.";
    } else { alertEl.classList.add("hidden"); alertEl.innerHTML = ""; }

    var st = bpStats();
    var sum = "<h3>7-day average</h3>";
    if (!st.all) sum += "<p class='muted'>Add morning and evening readings for a few days to see your average.</p>";
    else {
      sum += "<div class='bp-big'><strong>" + st.all.sys + "/" + st.all.dia + "</strong> <span class='muted'>mmHg</span> <span class='badge badge-" + st.category.id + "'>" +
        escapeHtml(st.category.label) + "</span></div>" +
        statRow([[st.am ? st.am.sys + "/" + st.am.dia : "—", "morning avg"], [st.pm ? st.pm.sys + "/" + st.pm.dia : "—", "evening avg"], [st.all.n, "readings"]]) +
        "<p class='muted'>" + st.days + " day(s) counted" + (st.dropped ? " (first day " + escapeHtml(fmtDate(st.dropped)) + " excluded, per protocol)" : "") +
        ". Categories (ACC/AHA): normal &lt;120/80 · elevated 120–129/&lt;80 · stage 1 130–139 or 80–89 · stage 2 ≥140 or ≥90. A diagnosis needs your clinician.</p>";
    }
    $("bp-summary").innerHTML = sum;

    $("bp-list").innerHTML = sorted.length ? sorted.slice(-30).reverse().map(function (r) {
      return "<div class='log-item'><div><div><strong>" + r.sys + "/" + r.dia + "</strong>" + (r.pulse ? " <span class='muted'>· pulse " + r.pulse + "</span>" : "") +
        (isSevere(r) ? " <span class='badge badge-stage2'>very high</span>" : "") + "</div><div class='muted'>" + escapeHtml(fmtDate(r.date)) + " · " + (r.slot === "am" ? "morning" : "evening") +
        "</div></div><button type='button' class='icon-btn' data-del-bp='" + escapeHtml(r.id) + "' aria-label='Delete reading'>✕</button></div>";
    }).join("") : "<p class='muted'>No readings yet.</p>";

    if (typeof Chart === "undefined") return;
    var pts = sorted.slice(-30), c = themeColors();
    var labels = pts.map(function (r) { return r.date.slice(5) + (r.slot === "am" ? " AM" : " PM"); });
    var data = {
      labels: labels,
      datasets: [
        { label: "Systolic", data: pts.map(function (r) { return r.sys; }), borderColor: c.danger, backgroundColor: c.danger, pointRadius: 3, tension: 0.2 },
        { label: "Diastolic", data: pts.map(function (r) { return r.dia; }), borderColor: c.accent, backgroundColor: c.accent, pointRadius: 3, tension: 0.2 },
        { label: "130 (stage 1)", data: pts.map(function () { return 130; }), borderColor: c.muted, borderDash: [5, 5], pointRadius: 0, borderWidth: 1 },
        { label: "80", data: pts.map(function () { return 80; }), borderColor: c.muted, borderDash: [5, 5], pointRadius: 0, borderWidth: 1 }
      ]
    };
    if (charts.bp) { charts.bp.data = data; charts.bp.update("none"); return; }
    charts.bp = new Chart($("chart-bp"), {
      type: "line", data: data,
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { labels: { color: c.muted, boxWidth: 12, filter: function (i) { return i.datasetIndex < 2; } } } },
        scales: { x: { ticks: { color: c.muted, maxRotation: 0, autoSkip: true }, grid: { color: c.grid } }, y: { suggestedMin: 60, suggestedMax: 160, ticks: { color: c.muted }, grid: { color: c.grid } } } }
    });
  }

  // ===========================================================================
  // [NEW v1.3.0] Weekly meal plan + combined shopping list
  // ===========================================================================
  // Seeded PRNG so a plan is reproducible from its seed (mulberry32).
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var SLOTS = ["breakfast", "lunch", "dinner"];

  function makePlan(seed) {
    var rnd = mulberry32(seed), sel = state.conditions, start = localISO(), days = [], prev = {};
    function weight(m) {
      var w = 1 + 3 * m.conditions.filter(function (c) { return sel.indexOf(c) >= 0; }).length;
      if (medHits(m.flags || []).length) w = w / 3; // prefer meals without medicine conflicts
      return w;
    }
    function pick(slot, exclude) {
      var pool = EASY_MEALS.filter(function (m) { return m.slot.indexOf(slot) >= 0 && exclude.indexOf(m.name) < 0; });
      if (!pool.length) pool = EASY_MEALS.filter(function (m) { return m.slot.indexOf(slot) >= 0; });
      var total = pool.reduce(function (s, m) { return s + weight(m); }, 0), r = rnd() * total;
      for (var i = 0; i < pool.length; i++) { r -= weight(pool[i]); if (r <= 0) return pool[i].name; }
      return pool[pool.length - 1].name;
    }
    for (var i = 0; i < 7; i++) {
      var day = { date: addDays(start, i) }, today = [];
      SLOTS.forEach(function (slot) {
        var name = pick(slot, today.concat(prev[slot] ? [prev[slot]] : [])); // no repeats within a day or on consecutive days
        day[slot] = name; today.push(name); prev[slot] = name;
      });
      days.push(day);
    }
    return { seed: seed >>> 0, days: days, checked: [] };
  }

  function mealByName(n) { for (var i = 0; i < EASY_MEALS.length; i++) if (EASY_MEALS[i].name === n) return EASY_MEALS[i]; return null; }

  function newPlan() {
    var seed = (window.crypto && window.crypto.getRandomValues) ? window.crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296);
    state.plan = makePlan(seed);
    persist("plan");
    renderPlan();
  }

  function planShopping() {
    var counts = {}, order = [];
    state.plan.days.forEach(function (d) {
      SLOTS.forEach(function (s) {
        var m = mealByName(d[s]);
        (m ? m.ingredients : []).forEach(function (ing) { if (!counts[ing]) { counts[ing] = 0; order.push(ing); } counts[ing]++; });
      });
    });
    return order.sort(function (a, b) { return counts[b] - counts[a] || (a < b ? -1 : 1); }).map(function (ing) { return { ing: ing, n: counts[ing] }; });
  }

  function renderPlan() {
    // Auto-refresh a plan that has fully expired; keep the current one otherwise.
    if (!state.plan || state.plan.days[state.plan.days.length - 1].date < localISO()) { newPlan(); return; }
    var today = localISO();
    $("plan-days").innerHTML = state.plan.days.map(function (d) {
      return "<div class='card plan-day" + (d.date === today ? " today" : "") + "'><h3>" + escapeHtml(fmtDate(d.date)) + (d.date === today ? " · today" : "") + "</h3>" +
        SLOTS.map(function (s) {
          var m = mealByName(d[s]), hits = m ? medHits(m.flags || []) : [];
          return "<div class='plan-row'><span class='plan-slot'>" + s.charAt(0).toUpperCase() + s.slice(1) + "</span><span>" +
            (hits.length ? "<span class='warn-icon' title='" + escapeHtml(warningText(d[s], m.flags, hits)) + "'>⚠ </span>" : "") + escapeHtml(d[s] || "—") +
            (m ? " <span class='muted'>" + escapeHtml(m.time) + "</span>" : "") + "</span></div>";
        }).join("") + "</div>";
    }).join("");
    var list = planShopping(), checked = state.plan.checked;
    $("plan-shopping").innerHTML = "<ul class='check-list plain'>" + list.map(function (x, i) {
      return "<li><label><input type='checkbox' data-ing='" + escapeHtml(x.ing) + "'" + (checked.indexOf(x.ing) >= 0 ? " checked" : "") + "> " +
        escapeHtml(x.ing) + (x.n > 1 ? " <span class='muted'>×" + x.n + "</span>" : "") + "</label></li>";
    }).join("") + "</ul>";
  }

  function copyPlanList() {
    var text = planShopping().map(function (x) { return "- " + x.ing + (x.n > 1 ? " (x" + x.n + ")" : ""); }).join("\n");
    var done = function () { notify("Shopping list copied."); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { notify("Couldn't copy — select the list manually.", true); });
    else notify("Copy isn't available in this browser.", true);
  }

  // ===========================================================================
  // [NEW v1.3.0] One-page doctor summary → window.print() (Save as PDF). No PDF library needed.
  // ===========================================================================
  function buildReport() {
    var p = state.profile, today = localISO();
    var conds = state.conditions.map(function (id) { var c = findCondition(id); return c ? c.name : id; });
    var meds = MEDICATIONS.filter(function (m) { return state.meds.indexOf(m.id) >= 0; });

    // latest + previous value per marker
    var byMarker = {};
    state.blood.forEach(function (t, i) { (byMarker[t.marker] = byMarker[t.marker] || []).push({ t: t, i: i }); });
    var markerNames = Object.keys(byMarker).sort();
    var labRows = markerNames.slice(0, 16).map(function (m) {
      var rows = byMarker[m].sort(function (a, b) { return a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i; });
      var last = rows[rows.length - 1].t, prev = rows.length > 1 ? rows[rows.length - 2].t : null, info = BLOOD_MARKERS[m];
      var change = prev ? (last.value - prev.value >= 0 ? "+" : "") + round1(last.value - prev.value) : "";
      return "<tr><td>" + escapeHtml(m) + "</td><td><strong>" + escapeHtml(last.value) + "</strong> " + escapeHtml(info ? info.unit : "") + "</td><td>" + escapeHtml(last.date) +
        "</td><td>" + escapeHtml(prev ? prev.value + " (" + prev.date + ")" : "—") + "</td><td>" + escapeHtml(change) + "</td><td>" + escapeHtml(info ? info.range : "") + "</td></tr>";
    }).join("");

    var bp = bpStats();
    var from = addDays(today, -6), tot = totalsByDate(), nd = 0, sums = emptyTotals();
    Object.keys(tot).forEach(function (d) { if (d >= from && d <= today) { nd++; NUTRIENTS.forEach(function (k) { sums[k] += tot[d][k]; }); } });
    function av(k) { return nd ? Math.round(sums[k] / nd) : "—"; }

    var html = "<h1>Food as Medicine — summary for clinician</h1>" +
      "<p class='r-meta'>" + (p.name ? escapeHtml(p.name) + " · " : "") + "Generated " + escapeHtml(fmtDate(today)) + " · App v" + APP_VERSION + " · Patient-entered data, not verified</p>" +
      "<h2>Conditions</h2><p>" + (conds.length ? escapeHtml(conds.join("; ")) : "None selected") + "</p>" +
      "<h2>Medicines (as entered)</h2><p>" + (meds.length ? escapeHtml(meds.map(function (m) { return m.name; }).join("; ")) : "None entered") + "</p>" +
      "<h2>Lab results</h2>" + (labRows ? "<table><thead><tr><th>Marker</th><th>Latest</th><th>Date</th><th>Previous</th><th>Change</th><th>Typical range</th></tr></thead><tbody>" + labRows + "</tbody></table>" +
        // [FIX v1.3.1] markers beyond 16 (one-page limit) were dropped silently
        (markerNames.length > 16 ? "<p class='r-meta'>" + (markerNames.length - 16) + " more marker(s) not shown: " + escapeHtml(markerNames.slice(16).join(", ")) + "</p>" : "")
        : "<p>No lab results logged.</p>") +
      "<h2>Home blood pressure (7-day average)</h2>" + (bp.all
        ? "<p><strong>" + bp.all.sys + "/" + bp.all.dia + " mmHg</strong> (" + escapeHtml(bp.category.label) + ") · morning " + (bp.am ? bp.am.sys + "/" + bp.am.dia : "—") +
          " · evening " + (bp.pm ? bp.pm.sys + "/" + bp.pm.dia : "—") + " · " + bp.all.n + " readings over " + bp.days + " day(s)" + (bp.dropped ? ", first day excluded" : "") + "</p>"
        : "<p>No readings in the last 7 days.</p>") +
      "<h2>Nutrition (average of " + nd + " logged day(s), last 7 days)</h2>" +
      "<p>Calories " + av("calories") + " kcal · Fiber " + av("fiber") + " g · Sodium " + av("sodium") + " mg · Potassium " + av("potassium") + " mg · Saturated fat " + av("satFat") + " g · Protein " + av("protein") + " g</p>" +
      "<p class='r-foot'>Educational self-tracking tool. Values are self-reported and may be incomplete. Not a medical record.</p>";
    $("report").innerHTML = html;
  }

  function printReport() {
    buildReport();
    window.print(); // user picks "Save as PDF" in the print dialog
  }

  // ---------------------------------------------------------------------------
  // Init — all events bound here ([SEC] no inline handlers, CSP-compatible)
  // ---------------------------------------------------------------------------
  // [FIX v1.3.1] An installed PWA can stay open for days. "Today" (header label, date-input max, the default
  // log date, BP 7-day window, home totals) was computed once; refresh it when the calendar date changes.
  var currentDay = localISO();
  function checkDayRollover() {
    var d = localISO();
    if (d === currentDay) return;
    var prev = currentDay;
    currentDay = d;
    // Only move date fields that still show the old "today"; a past date the user picked on purpose is kept.
    if (state.logDate === prev) state.logDate = d;
    ["log-date", "blood-date", "bp-date"].forEach(function (id) { var el = $(id); if (el && el.value === prev) el.value = d; });
    $("today-label").textContent = fmtDate(d);
    invalidateCaches();
    render(state.view);
  }

  function init() {
    // [FIX] Guard: if data.js failed to load, show a message instead of throwing on every view.
    if (typeof CONDITIONS === "undefined" || typeof FOODS === "undefined") {
      $("main").innerHTML = "<div class='card warning-box'>App data failed to load. Please reload the page.</div>";
      return;
    }
    migrate();

    document.querySelectorAll(".bottom-nav button").forEach(function (btn) {
      // [FIX] "More" used to cycle ratios -> shopping -> profile depending on the current view;
      // from Home it always jumped to Plate and the other two were hard to reach.
      btn.addEventListener("click", function () { go(btn.dataset.view); });
    });
    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-goto],[data-del-log],[data-del-lab],[data-del-bp],[data-add-result],.condition-card") : null;
      if (!t) return;
      if (t.dataset.goto) go(t.dataset.goto);
      else if (t.dataset.delLog) { var r = deleteById("logs", t.dataset.delLog, "logs"); if (r) { notify("Deleted " + r.name); renderTracker(); } }
      else if (t.dataset.delLab) { if (deleteById("blood", t.dataset.delLab, "blood")) { notify("Deleted result"); renderBlood(); } }
      else if (t.dataset.delBp) { if (deleteById("bp", t.dataset.delBp, "bp")) { notify("Deleted reading"); renderBp(); } }
      else if (t.dataset.addResult !== undefined) addResult(+t.dataset.addResult);
      else if (t.classList.contains("condition-card")) toggleCondition(t.dataset.id);
    });

    $("tracker-form").addEventListener("submit", addFoodLog);
    $("meal-form").addEventListener("submit", addCustomMeal);
    $("blood-form").addEventListener("submit", addBloodTest);
    $("blood-marker").addEventListener("change", renderMarkerInfo);
    $("log-date").addEventListener("change", function () {
      state.logDate = currentLogDate();
      renderSummary();
    });
    $("condition-filter").addEventListener("input", renderConditions);
    ["profile-name", "profile-cal-goal", "profile-fiber-goal"].forEach(function (id) { $(id).addEventListener("input", onProfileInput); });
    $("export-btn").addEventListener("click", exportData);
    // [NEW v1.3.0]
    $("search-form").addEventListener("submit", runSearch);
    $("scan-btn").addEventListener("click", startScanner);
    $("scan-stop").addEventListener("click", stopScanner);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { stopScanner(); flushProfile(); } else checkDayRollover();
    });
    window.addEventListener("pagehide", flushProfile); // [FIX v1.3.1] iOS may skip visibilitychange on close
    window.addEventListener("focus", checkDayRollover);
    setInterval(checkDayRollover, 60000); // cheap: one string compare per minute
    $("report-btn").addEventListener("click", printReport);
    window.addEventListener("beforeprint", buildReport); // also covers the browser's own Print menu
    $("plan-new").addEventListener("click", newPlan);
    $("plan-copy").addEventListener("click", copyPlanList);
    $("plan-shopping").addEventListener("change", function (e) {
      var ing = e.target && e.target.dataset ? e.target.dataset.ing : null;
      if (!ing || !state.plan) return;
      var i = state.plan.checked.indexOf(ing);
      if (e.target.checked && i < 0) state.plan.checked.push(ing);
      if (!e.target.checked && i >= 0) state.plan.checked.splice(i, 1);
      if (!persist("plan")) { // [FIX v1.3.1] keep memory == storage == screen
        var j = state.plan.checked.indexOf(ing);
        if (e.target.checked && j >= 0) state.plan.checked.splice(j, 1);
        if (!e.target.checked && j < 0) state.plan.checked.push(ing);
        e.target.checked = !e.target.checked;
      }
    });
    $("bp-form").addEventListener("submit", addBp);
    $("bp-slot").addEventListener("change", function () { this.dataset.touched = "1"; });
    $("med-list").addEventListener("change", function () {
      state.meds = cleanMeds(Array.prototype.map.call(document.querySelectorAll("#med-list input:checked"), function (x) { return x.dataset.med; }));
      invalidateCaches();
      persist("meds");
    });
    $("profile-usda").addEventListener("change", function () {
      var raw = this.value.trim(), clean = cleanProxyUrl(raw);
      if (raw && !clean) { notify("Proxy URL must be https://<name>.workers.dev", true); return; }
      state.profile.usdaProxy = clean;
      persist("profile");
      syncSearchSources();
      notify(clean ? "USDA search enabled." : "USDA search disabled.");
    });
    syncSearchSources();
    $("import-file").addEventListener("change", function () { importData(this.files && this.files[0]); this.value = ""; });
    $("clear-btn").addEventListener("click", clearData);

    $("today-label").textContent = fmtDate(localISO());

    // [NEW v1.2.0] Chart colours are read from CSS variables at creation time, so rebuild the charts
    // when the OS theme flips (e.g. automatic dark mode at sunset) instead of leaving stale colours.
    var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    function onThemeChange() {
      Object.keys(charts).forEach(function (k) { try { charts[k].destroy(); } catch (e) { /* ignore */ } delete charts[k]; });
      destroyLabCharts();
      if (state.view === "tracker") renderCharts();
      else if (state.view === "blood") renderBlood();
      else if (state.view === "bp") renderBp();
    }
    if (mq) { if (mq.addEventListener) mq.addEventListener("change", onThemeChange); else if (mq.addListener) mq.addListener(onThemeChange); }
    // Back/Forward and manually edited URLs
    window.addEventListener("hashchange", function () { var v = location.hash.slice(1) || "home"; if (v !== state.view) showView(v); });
    window.addEventListener("popstate", function () { var v = location.hash.slice(1) || "home"; if (v !== state.view) showView(v); });
    showView(location.hash.slice(1) || "home");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
