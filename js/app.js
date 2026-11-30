// Food as Medicine Companion - Main App
// All data client-side (localStorage). Not medical advice.

const STORAGE = { conditions: "fam_conditions", blood: "fam_blood", logs: "fam_logs", profile: "fam_profile" };

function safeParse(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

let selectedConditions = safeParse(STORAGE.conditions, []);
let bloodTests = safeParse(STORAGE.blood, []);
let foodLogs = safeParse(STORAGE.logs, []);
let profile = safeParse(STORAGE.profile, {});
let currentView = "home";
let charts = {};

function save() {
  try {
    localStorage.setItem(STORAGE.conditions, JSON.stringify(selectedConditions));
    localStorage.setItem(STORAGE.blood, JSON.stringify(bloodTests));
    localStorage.setItem(STORAGE.logs, JSON.stringify(foodLogs));
    localStorage.setItem(STORAGE.profile, JSON.stringify(profile));
  } catch (e) {}
}

function $(id) { return document.getElementById(id); }

function escapeHtml(str) {
  return String(str ?? "").replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">").replace(/"/g, """);
}

function showView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  const el = $(view);
  if (el) el.classList.remove("hidden");
  document.querySelectorAll(".bottom-nav button").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  currentView = view;
  if (view === "tracker") renderTracker();
  if (view === "blood") renderBlood();
  if (view === "profile") renderProfile();
  if (view === "conditions") renderConditions();
  if (view === "shopping") renderShopping();
  if (view === "ratios") { renderRatios(); renderInflammationAndMeals(); renderSuperfoodsLi(); }
  if (view === "home") renderHome();
}

function init() {
  document.querySelectorAll(".bottom-nav button").forEach(btn => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      if (view === "more") {
        const order = ["ratios", "shopping", "profile"];
        const idx = order.indexOf(currentView);
        showView(order[(idx + 1) % order.length]);
      } else showView(view);
    });
  });
  const nameInput = $("profile-name");
  if (nameInput) {
    nameInput.value = profile.name || "";
    nameInput.addEventListener("change", () => { profile.name = nameInput.value.trim().slice(0, 60); save(); });
  }
  renderConditions();
  showView("home");
}

function renderConditions() {
  const list = $("condition-list");
  if (!list) return;
  list.innerHTML = "";
  CONDITIONS.forEach(c => {
    const card = document.createElement("div");
    card.className = "card condition-card" + (selectedConditions.includes(c.id) ? " selected" : "");
    card.innerHTML = `<h4>${escapeHtml(c.name)}</h4><div class="muted">${escapeHtml(c.category)}</div><p style="margin-top:8px;font-size:0.9rem">${escapeHtml(c.summary)}</p>`;
    card.addEventListener("click", () => toggleCondition(c.id));
    list.appendChild(card);
  });
  renderRecommendations();
}

function toggleCondition(id) {
  const idx = selectedConditions.indexOf(id);
  if (idx >= 0) selectedConditions.splice(idx, 1); else selectedConditions.push(id);
  save();
  renderConditions();
  if (currentView === "tracker") renderTracker();
}

function renderRecommendations() {
  const out = $("recommendations");
  if (!out) return;
  if (selectedConditions.length === 0) { out.innerHTML = "<p class='muted'>Select conditions.</p>"; return; }
  let html = "<div class='warning-box'><strong>Important:</strong> Educational only. Foods do not cure disease.</div>";
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (!c) return;
    html += `<div class="card"><h3>${escapeHtml(c.name)}</h3><ul>${(c.mayHelp||[]).map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul><div class="warning-box">${escapeHtml(c.limitation)}</div></div>`;
  });
  out.innerHTML = html;
}

function getRecommendedItems() {
  const items = new Set();
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (c && c.shopping) c.shopping.forEach(s => items.add(s));
  });
  return [...items];
}

function renderTracker() {
  const recItems = getRecommendedItems();
  const rec = $("recommended-foods");
  if (rec) {
    rec.innerHTML = "";
    recItems.forEach(item => {
      const btn = document.createElement("button");
      btn.className = "btn secondary";
      btn.style.margin = "4px";
      btn.textContent = item;
      btn.addEventListener("click", () => quickLog(item));
      rec.appendChild(btn);
    });
  }
  updateTodaySummary();
  const list = $("log-list");
  if (list) list.innerHTML = foodLogs.length ? "" : "<p class='muted'>No entries yet.</p>";
}

function quickLog(name) {
  const match = FOODS.find(f => f.name.toLowerCase().includes(name.toLowerCase()));
  foodLogs.push({
    id: Date.now().toString(),
    date: new Date().toISOString().slice(0,10),
    name: match ? match.name : name,
    calories: match ? match.calories : 100,
    fiber: match ? match.fiber : 2,
    protein: match ? match.protein : 3,
    carbs: match ? match.carbs : 15
  });
  save();
  renderTracker();
}

function updateTodaySummary() {
  const today = new Date().toISOString().slice(0,10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s,l) => s + (l.calories||0), 0);
  const fib = todayLogs.reduce((s,l) => s + (l.fiber||0), 0);
  const pro = todayLogs.reduce((s,l) => s + (l.protein||0), 0);
  const progress = $("today-progress");
  if (progress) progress.innerHTML = `<div>Fiber ${fib.toFixed(1)}g · Protein ${pro.toFixed(1)}g · ${cal} kcal</div>`;
}

function renderBlood() {}
function renderHome() {}
function renderShopping() {}
function renderRatios() {}
function renderProfile() {}

function renderInflammationAndMeals() {
  const out = $("inflammation-meals");
  if (!out) return;
  let html = "";
  if (typeof INFLAMMATION !== "undefined") {
    html += `<div class="card"><h3>Foods / ingredients often linked to higher inflammation</h3><p class="muted">Educational only — individual tolerance varies.</p><ul class="summary-bullets">${INFLAMMATION.avoid.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>`;
    html += `<div class="card"><h3>Anti-inflammatory foods to include with meals</h3><ul class="summary-bullets">${INFLAMMATION.eatWithMeals.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>`;
  }
  if (typeof EASY_MEALS !== "undefined") {
    html += `<h3 style="margin:16px 0 8px">Easy meals (overlap multiple conditions)</h3>`;
    EASY_MEALS.forEach(m => {
      const relevant = selectedConditions.length === 0 || m.conditions.some(c => selectedConditions.includes(c));
      if (!relevant && selectedConditions.length > 0) return;
      html += `<div class="card"><h4>${escapeHtml(m.name)} <span class="muted">(${escapeHtml(m.time)})</span></h4><p class="muted">Fits: ${escapeHtml(m.conditions.join(", "))}</p><p><strong>Ingredients:</strong> ${escapeHtml(m.ingredients.join(", "))}</p><ol style="margin-left:18px">${m.steps.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ol></div>`;
    });
  }
  out.innerHTML = html || "<p class='muted'>Select conditions to see tailored meals.</p>";
}

function renderSuperfoodsLi() {
  const out = $("superfoods-li");
  if (!out || typeof SUPERFOODS_LI === "undefined") return;
  let html = "<div class=\"card\"><h3>Superfoods highlighted by Dr. William Li</h3><p class=\"muted\">From Eat to Beat Disease research themes. Educational only — not a treatment.</p><ul class=\"summary-bullets\">";
  SUPERFOODS_LI.forEach(f => {
    const relevant = selectedConditions.length === 0 || f.conditions.some(c => selectedConditions.includes(c));
    if (!relevant && selectedConditions.length > 0) return;
    html += `<li><strong>${escapeHtml(f.name)}</strong> — ${escapeHtml(f.benefit)}</li>`;
  });
  html += "</ul></div>";
  out.innerHTML = html;
}

document.addEventListener("DOMContentLoaded", init);