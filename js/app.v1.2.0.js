// Food as Medicine Companion - app.v1.2.0.js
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
  var APP_VERSION = "1.2.0";
  var SCHEMA_VERSION = 2; // [NEW] bump when stored shapes change; see migrate()

  var STORAGE = {
    conditions: "fam_conditions",
    blood: "fam_blood",
    logs: "fam_logs",
    profile: "fam_profile",
    schema: "fam_schema"
  };

  var LIMITS = { maxLogs: 20000, maxBlood: 5000, maxImportBytes: 5 * 1024 * 1024, maxServings: 20 };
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
      custom: !!l.custom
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
      name: typeof p.name === "string" ? p.name.slice(0, 60) : "",
      calorieGoal: cal ? clamp(Math.round(cal), 800, 6000) : 2000,
      fiberGoal: fib ? clamp(Math.round(fib), 5, 80) : FIBER_GOAL.min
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
    if (v < SCHEMA_VERSION) {
      persist("all");
      try { localStorage.setItem(STORAGE.schema, JSON.stringify(SCHEMA_VERSION)); } catch (e) { /* reported by persist */ }
    }
  }

  var state = {
    conditions: cleanConditions(readJSON(STORAGE.conditions, [])),
    blood: cleanList(readJSON(STORAGE.blood, []), cleanBlood, LIMITS.maxBlood),
    logs: cleanList(readJSON(STORAGE.logs, []), cleanLog, LIMITS.maxLogs),
    profile: cleanProfile(readJSON(STORAGE.profile, {})),
    view: "home",
    logDate: localISO()
  };

  // [FIX][PERF] save() rewrote all four keys on every change and silently swallowed errors
  // (QuotaExceededError / Safari private mode = silent data loss). Now writes only the changed key
  // and tells the user when it fails.
  function persist(which) {
    var map = { conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile };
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
      var d = t[l.date] || (t[l.date] = { calories: 0, fiber: 0, protein: 0, carbs: 0, count: 0, unknown: 0 });
      d.count++;
      if (l.calories === null) d.unknown++;
      ["calories", "fiber", "protein", "carbs"].forEach(function (k) { if (l[k] !== null) d[k] += l[k] * l.servings; });
    });
    return (cache.totals = t);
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
  var VIEWS = ["home", "tracker", "conditions", "blood", "more", "ratios", "shopping", "profile"];
  var MORE_CHILDREN = ["more", "ratios", "shopping", "profile"];

  function showView(view) {
    if (VIEWS.indexOf(view) < 0) view = "home";
    document.querySelectorAll(".view").forEach(function (el) { el.classList.toggle("hidden", el.id !== view); });
    document.querySelectorAll(".bottom-nav button").forEach(function (btn) {
      // [FIX] "More" was never highlighted because its data-view ("more") never equaled the shown view.
      var active = btn.dataset.view === view || (btn.dataset.view === "more" && MORE_CHILDREN.indexOf(view) >= 0);
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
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
    html += "<p class='muted'>" + state.conditions.length + " condition(s) selected · " + state.blood.length + " lab result(s)</p>";
    el.innerHTML = html;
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
      rec.appendChild(chip(item, function () { quickLog(item); }, f ? f.name : "No nutrition data — logged by name only"));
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
    notify("Logged " + c.name + (c.date !== localISO() ? " for " + fmtDate(c.date) : ""));
    renderTracker();
    return true;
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
    addLog(f
      ? { name: f.name, date: currentLogDate(), servings: 1, calories: f.calories, fiber: f.fiber, protein: f.protein, carbs: f.carbs }
      : { name: item, date: currentLogDate(), servings: 1, calories: null, fiber: null, protein: null, carbs: null });
  }

  function relog(l) {
    if (!l) return;
    addLog({ name: l.name, date: currentLogDate(), servings: l.servings, calories: l.calories, fiber: l.fiber, protein: l.protein, carbs: l.carbs, custom: l.custom });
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
    if (addLog({ name: base.name, date: currentLogDate(), servings: qty, calories: base.calories, fiber: base.fiber, protein: base.protein, carbs: base.carbs })) {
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
    var vals = { calories: field("meal-cal"), fiber: field("meal-fiber"), protein: field("meal-protein"), carbs: field("meal-carbs") };
    if (Object.keys(vals).some(function (k) { return Number.isNaN(vals[k]); })) { notify("Nutrition values must be non-negative numbers.", true); return; }
    if (addLog({ name: name, date: currentLogDate(), servings: 1, calories: vals.calories, fiber: vals.fiber, protein: vals.protein, carbs: vals.carbs, custom: true })) {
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

  function progressRow(label, value, goal, unit, lowIsBad) {
    var pct = goal > 0 ? clamp((value / goal) * 100, 0, 100) : 0;
    var cls = lowIsBad ? (pct >= 100 ? "good" : pct < 50 ? "low" : "") : (value > goal ? "low" : "good");
    return { html: "<div class='progress-row'><div class='progress-label'><span>" + escapeHtml(label) + "</span><span>" +
      escapeHtml(round1(value) + " / " + goal + " " + unit) + "</span></div><div class='progress-bar'><div class='progress-fill " + cls +
      "' data-pct='" + pct.toFixed(1) + "'></div></div></div>" };
  }

  // [NEW] "Today's summary" container existed but was never rendered.
  function renderSummary() {
    var d = state.logDate, t = totalsByDate()[d] || { calories: 0, fiber: 0, protein: 0, carbs: 0, count: 0, unknown: 0 };
    $("summary-date").textContent = d === localISO() ? "today" : fmtDate(d);
    var p = state.profile;
    var prog = $("today-progress");
    prog.innerHTML = progressRow("Fiber", t.fiber, p.fiberGoal, "g", true).html + progressRow("Calories", t.calories, p.calorieGoal, "kcal", false).html +
      statRow([[round1(t.protein) + " g", "protein"], [round1(t.carbs) + " g", "carbs"], [t.count, "entries"]]);
    // [SEC] widths applied via CSSOM, not inline style attributes, so the strict CSP holds.
    prog.querySelectorAll(".progress-fill").forEach(function (el) { el.style.width = el.dataset.pct + "%"; });

    var bullets = [];
    if (!t.count) bullets.push("No entries for this date yet.");
    else {
      if (t.fiber < p.fiberGoal) bullets.push("About " + Math.ceil(p.fiberGoal - t.fiber) + " g fiber to go — beans, oats, berries, or vegetables help.");
      else bullets.push("Fiber goal reached.");
      if (t.calories > p.calorieGoal) bullets.push("Calories are above your goal for this date.");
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
    var today = localISO(), labels = [], fiber = [], cal = [], totals = totalsByDate();
    for (var i = 13; i >= 0; i--) {
      var d = addDays(today, -i), t = totals[d];
      labels.push(d.slice(5));
      fiber.push(t ? round1(t.fiber) : 0);
      cal.push(t ? Math.round(t.calories) : 0);
    }
    var css = getComputedStyle(document.documentElement);
    var accent = css.getPropertyValue("--accent").trim() || "#2ea043";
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
    } catch (err) {
      fallback.classList.remove("hidden"); // [FIX] a chart failure must not break the rest of the view
    }
  }

  function renderLogList() {
    var list = $("log-list");
    if (!state.logs.length) { list.innerHTML = "<p class='muted'>No entries.</p>"; return; }
    // [FIX] Showed only names of the last 5 *inserted* items; now newest by date, with details + delete.
    var recent = state.logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 20);
    list.innerHTML = recent.map(function (l) {
      var kcal = l.calories === null ? "— kcal" : Math.round(l.calories * l.servings) + " kcal";
      var fib = l.fiber === null ? "" : " · " + round1(l.fiber * l.servings) + " g fiber";
      return "<div class='log-item'><div><div>" + escapeHtml(l.name) + (l.servings !== 1 ? " ×" + escapeHtml(l.servings) : "") +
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
    if (!state.blood.length) { list.innerHTML = "<p class='muted'>No labs.</p>"; return; }
    var byMarker = {};
    state.blood.forEach(function (t, i) { (byMarker[t.marker] = byMarker[t.marker] || []).push({ t: t, i: i }); });
    var html = "";
    Object.keys(byMarker).sort().forEach(function (m) {
      // stable sort: by date, then insertion order for same-day entries
      var rows = byMarker[m].sort(function (a, b) { return a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i; });
      var info = BLOOD_MARKERS[m], unit = info ? " " + info.unit : "";
      html += "<div class='card'><h3>" + escapeHtml(m) + "</h3>" + (info ? "<p class='muted'>Typical: " + escapeHtml(info.range) + "</p>" : "");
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
    var names = state.conditions.map(function (id) { var c = findCondition(id); return c ? c.name : id; });
    $("profile-view").innerHTML = "<div class='card'><h3>Summary</h3>" +
      statRow([[state.logs.length, "food logs"], [state.blood.length, "lab results"], [state.conditions.length, "conditions"]]) +
      (names.length ? "<ul class='summary-bullets'>" + names.map(function (n) { return "<li>" + escapeHtml(n) + "</li>"; }).join("") + "</ul>" : "") +
      "<p class='muted'>App v" + APP_VERSION + " · data v" + escapeHtml(DATA_VERSION) + "</p></div>";
  }

  var profileTimer = null;
  function onProfileInput() {
    // [PERF] debounce: writing localStorage on every keystroke is wasteful
    clearTimeout(profileTimer);
    profileTimer = setTimeout(function () {
      state.profile = cleanProfile({
        name: $("profile-name").value.trim(),
        calorieGoal: $("profile-cal-goal").value,
        fiberGoal: $("profile-fiber-goal").value
      });
      persist("profile");
    }, 300);
  }

  function exportData() {
    var payload = { app: "food-as-medicine", version: APP_VERSION, schema: SCHEMA_VERSION, exported: new Date().toISOString(),
      conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "food-as-medicine-backup-" + localISO() + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0); // [PERF] release blob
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
      if (!window.confirm("Replace the data in this browser with the backup? This cannot be undone.")) return;
      var prev = { conditions: state.conditions, blood: state.blood, logs: state.logs, profile: state.profile };
      state.conditions = cleanConditions(data.conditions);
      state.blood = cleanList(data.blood, cleanBlood, LIMITS.maxBlood);
      state.logs = cleanList(data.logs, cleanLog, LIMITS.maxLogs);
      state.profile = cleanProfile(data.profile);
      invalidateCaches();
      if (!persist("all")) { Object.assign(state, prev); persist("all"); return; } // [FIX] all-or-nothing
      notify("Backup imported: " + state.logs.length + " logs, " + state.blood.length + " labs.");
      renderProfile();
    };
    reader.readAsText(file);
  }

  function clearData() {
    if (!window.confirm("Delete all conditions, food logs, lab results and profile from this browser?")) return;
    try { Object.keys(STORAGE).forEach(function (k) { localStorage.removeItem(STORAGE[k]); }); } catch (e) { /* ignore */ }
    state.conditions = []; state.blood = []; state.logs = []; state.profile = cleanProfile({});
    invalidateCaches();
    notify("All data deleted.");
    renderProfile();
  }

  // ---------------------------------------------------------------------------
  // Init — all events bound here ([SEC] no inline handlers, CSP-compatible)
  // ---------------------------------------------------------------------------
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
      var t = e.target.closest ? e.target.closest("[data-goto],[data-del-log],[data-del-lab],.condition-card") : null;
      if (!t) return;
      if (t.dataset.goto) go(t.dataset.goto);
      else if (t.dataset.delLog) { var r = deleteById("logs", t.dataset.delLog, "logs"); if (r) { notify("Deleted " + r.name); renderTracker(); } }
      else if (t.dataset.delLab) { if (deleteById("blood", t.dataset.delLab, "blood")) { notify("Deleted result"); renderBlood(); } }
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
    $("import-file").addEventListener("change", function () { importData(this.files && this.files[0]); this.value = ""; });
    $("clear-btn").addEventListener("click", clearData);

    $("today-label").textContent = fmtDate(localISO());

    // [NEW v1.2.0] Chart colours are read from CSS variables at creation time, so rebuild the charts
    // when the OS theme flips (e.g. automatic dark mode at sunset) instead of leaving stale colours.
    var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    function onThemeChange() {
      Object.keys(charts).forEach(function (k) { try { charts[k].destroy(); } catch (e) { /* ignore */ } delete charts[k]; });
      if (state.view === "tracker") renderCharts();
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
