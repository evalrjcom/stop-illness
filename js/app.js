// Food as Medicine Companion
const STORAGE = { conditions: "fam_conditions", blood: "fam_blood", logs: "fam_logs", profile: "fam_profile" };

function safeParse(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch { return fallback; }
}

let selectedConditions = safeParse(STORAGE.conditions, []);
let bloodTests = safeParse(STORAGE.blood, []);
let foodLogs = safeParse(STORAGE.logs, []);
let profile = safeParse(STORAGE.profile, {});
let currentView = "home";

function save() {
  try {
    localStorage.setItem(STORAGE.conditions, JSON.stringify(selectedConditions));
    localStorage.setItem(STORAGE.blood, JSON.stringify(bloodTests));
    localStorage.setItem(STORAGE.logs, JSON.stringify(foodLogs));
    localStorage.setItem(STORAGE.profile, JSON.stringify(profile));
  } catch (e) {}
}

function $(id) { return document.getElementById(id); }

function escapeHtml(s) {
  return String(s || "").split("&").join("&").split("<").join("<").split(">").join(">").split('"').join(""");
}

function showView(view) {
  document.querySelectorAll(".view").forEach(function(el) { el.classList.add("hidden"); });
  var el = $(view);
  if (el) el.classList.remove("hidden");
  document.querySelectorAll(".bottom-nav button").forEach(function(btn) {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  currentView = view;
  if (view === "tracker") renderTracker();
  if (view === "conditions") renderConditions();
  if (view === "ratios") {
    renderRatios();
    renderInflammationAndMeals();
    renderSuperfoodsLi();
  }
  if (view === "home") renderHome();
  if (view === "blood") renderBlood();
  if (view === "shopping") renderShopping();
  if (view === "profile") renderProfile();
}

function init() {
  var buttons = document.querySelectorAll(".bottom-nav button");
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function() {
      var view = this.dataset.view;
      if (view === "more") {
        var order = ["ratios", "shopping", "profile"];
        var idx = order.indexOf(currentView);
        showView(order[(idx + 1) % order.length]);
      } else {
        showView(view);
      }
    });
  }

  var trackerForm = $("tracker-form");
  if (trackerForm) trackerForm.onsubmit = addFoodLog;
  var bloodForm = $("blood-form");
  if (bloodForm) bloodForm.onsubmit = addBloodTest;

  renderConditions();
  showView("home");
}

function renderConditions() {
  var list = $("condition-list");
  if (!list) return;
  list.innerHTML = "";
  CONDITIONS.forEach(function(c) {
    var card = document.createElement("div");
    card.className = "card condition-card" + (selectedConditions.indexOf(c.id) >= 0 ? " selected" : "");
    card.innerHTML = "<h4>" + escapeHtml(c.name) + "</h4><div class=\"muted\">" + escapeHtml(c.category) + "</div><p style=\"margin-top:8px;font-size:0.9rem\">" + escapeHtml(c.summary) + "</p>";
    card.onclick = function() { toggleCondition(c.id); };
    list.appendChild(card);
  });
  renderRecommendations();
}

function toggleCondition(id) {
  var idx = selectedConditions.indexOf(id);
  if (idx >= 0) selectedConditions.splice(idx, 1);
  else selectedConditions.push(id);
  save();
  renderConditions();
}

function renderRecommendations() {
  var out = $("recommendations");
  if (!out) return;
  if (selectedConditions.length === 0) {
    out.innerHTML = "<p class='muted'>Select conditions.</p>";
    return;
  }
  var html = "<div class='warning-box'>Educational only. Foods do not cure disease.</div>";
  selectedConditions.forEach(function(id) {
    var c = CONDITIONS.find(function(x) { return x.id === id; });
    if (!c) return;
    html += "<div class=\"card\"><h3>" + escapeHtml(c.name) + "</h3><ul>";
    (c.mayHelp || []).forEach(function(x) { html += "<li>" + escapeHtml(x) + "</li>"; });
    html += "</ul><div class=\"warning-box\">" + escapeHtml(c.limitation) + "</div></div>";
  });
  out.innerHTML = html;
}

function getRecommendedItems() {
  var items = [];
  selectedConditions.forEach(function(id) {
    var c = CONDITIONS.find(function(x) { return x.id === id; });
    if (c && c.shopping) items = items.concat(c.shopping);
  });
  return Array.from(new Set(items));
}

function renderTracker() {
  var rec = $("recommended-foods");
  if (rec) {
    rec.innerHTML = "";
    var items = getRecommendedItems();
    items.forEach(function(item) {
      var btn = document.createElement("button");
      btn.className = "btn secondary";
      btn.style.margin = "4px";
      btn.textContent = item;
      btn.onclick = function() { quickLog(item); };
      rec.appendChild(btn);
    });
  }
  var list = $("log-list");
  if (list) list.innerHTML = foodLogs.length ? foodLogs.slice(-5).map(function(l) { return "<div>" + escapeHtml(l.name) + "</div>"; }).join("") : "<p class='muted'>No entries.</p>";
}

function quickLog(name) {
  foodLogs.push({ id: Date.now().toString(), date: new Date().toISOString().slice(0,10), name: name, calories: 100, fiber: 2, protein: 3, carbs: 15 });
  save();
  renderTracker();
}

function addFoodLog(e) {
  e.preventDefault();
  var sel = $("food-select");
  if (!sel || !sel.value) return;
  var idx = parseInt(sel.value, 10);
  if (isNaN(idx) || !FOODS[idx]) return;
  var base = FOODS[idx];
  foodLogs.push({ id: Date.now().toString(), date: new Date().toISOString().slice(0,10), name: base.name, calories: base.calories || 100, fiber: base.fiber || 0, protein: base.protein || 0, carbs: base.carbs || 0 });
  save();
  e.target.reset();
  renderTracker();
}

function addBloodTest(e) {
  e.preventDefault();
  var marker = $("blood-marker").value;
  var value = $("blood-value").value;
  if (!marker || !value) return;
  bloodTests.push({ marker: marker, value: parseFloat(value), date: new Date().toISOString().slice(0,10) });
  save();
  e.target.reset();
  renderBlood();
}

function renderBlood() {
  var list = $("blood-list");
  if (list) list.innerHTML = bloodTests.length ? bloodTests.map(function(t) { return "<div class=\"card\">" + escapeHtml(t.marker) + ": " + t.value + "</div>"; }).join("") : "<p class='muted'>No labs.</p>";
}

function renderHome() {
  var el = $("home-today");
  if (el) el.innerHTML = "<div>" + foodLogs.length + " total logs</div>";
}

function renderShopping() {
  var out = $("shopping-list");
  if (out) out.innerHTML = getRecommendedItems().map(function(item) { return "<div class=\"card\">" + escapeHtml(item) + "</div>"; }).join("") || "<p class='muted'>Select conditions.</p>";
}

function renderRatios() {
  var out = $("ratios-content");
  if (out && typeof PLATE_RATIOS !== "undefined") {
    out.innerHTML = "<div class=\"card\"><h3>" + escapeHtml(PLATE_RATIOS.standard.name) + "</h3><p>" + escapeHtml(PLATE_RATIOS.standard.description) + "</p></div>";
  }
}

function renderProfile() {
  var el = $("profile-view");
  if (el) el.innerHTML = "<div class=\"card\">Profile (local only)</div>";
}

function renderInflammationAndMeals() {
  var out = $("inflammation-meals");
  if (!out) return;
  var html = "";
  if (typeof INFLAMMATION !== "undefined") {
    html += "<div class=\"card\"><h3>Avoid (higher inflammation)</h3><ul>";
    INFLAMMATION.avoid.forEach(function(x) { html += "<li>" + escapeHtml(x) + "</li>"; });
    html += "</ul></div><div class=\"card\"><h3>Include with meals</h3><ul>";
    INFLAMMATION.eatWithMeals.forEach(function(x) { html += "<li>" + escapeHtml(x) + "</li>"; });
    html += "</ul></div>";
  }
  if (typeof EASY_MEALS !== "undefined") {
    html += "<h3>Easy meals</h3>";
    EASY_MEALS.forEach(function(m) {
      html += "<div class=\"card\"><h4>" + escapeHtml(m.name) + "</h4><p>" + escapeHtml((m.ingredients || []).join(", ")) + "</p></div>";
    });
  }
  out.innerHTML = html;
}

function renderSuperfoodsLi() {
  var out = $("superfoods-li");
  if (!out || typeof SUPERFOODS_LI === "undefined") return;
  var html = "<div class=\"card\"><h3>Dr. Li superfoods</h3><ul>";
  SUPERFOODS_LI.forEach(function(f) {
    html += "<li><strong>" + escapeHtml(f.name) + "</strong> — " + escapeHtml(f.benefit) + "</li>";
  });
  html += "</ul></div>";
  out.innerHTML = html;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}