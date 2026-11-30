// Food as Medicine Companion - Main App
// All data client-side (localStorage). Not medical advice.

const STORAGE = {
  conditions: "fam_conditions",
  blood: "fam_blood",
  logs: "fam_logs",
  profile: "fam_profile"
};

function safeParse(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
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
  } catch (e) {
    console.warn("save failed", e);
  }
}

function $(id) { return document.getElementById(id); }

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

function showView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  const el = $(view);
  if (el) el.classList.remove("hidden");
  document.querySelectorAll(".bottom-nav button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  currentView = view;
  if (view === "tracker") renderTracker();
  if (view === "blood") renderBlood();
  if (view === "profile") renderProfile();
  if (view === "conditions") renderConditions();
  if (view === "shopping") renderShopping();
  if (view === "ratios") {
    renderRatios();
    renderInflammationAndMeals();
    renderSuperfoodsLi();
  }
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
      } else {
        showView(view);
      }
    });
  });

  const nameInput = $("profile-name");
  if (nameInput) {
    nameInput.value = profile.name || "";
    nameInput.addEventListener("change", () => {
      profile.name = nameInput.value.trim().slice(0, 60);
      save();
    });
  }

  // Attach form handlers that were previously inline
  const trackerForm = $("tracker-form");
  if (trackerForm) trackerForm.addEventListener("submit", addFoodLog);
  const bloodForm = $("blood-form");
  if (bloodForm) bloodForm.addEventListener("submit", addBloodTest);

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
    card.innerHTML = `
      <h4>${escapeHtml(c.name)}</h4>
      <div class="muted">${escapeHtml(c.category)}</div>
      <p style="margin-top:8px;font-size:0.9rem">${escapeHtml(c.summary)}</p>
    `;
    card.addEventListener("click", () => toggleCondition(c.id));
    list.appendChild(card);
  });
  renderRecommendations();
}

function toggleCondition(id) {
  const idx = selectedConditions.indexOf(id);
  if (idx >= 0) selectedConditions.splice(idx, 1);
  else selectedConditions.push(id);
  save();
  renderConditions();
  if (currentView === "tracker") renderTracker();
}

function renderRecommendations() {
  const out = $("recommendations");
  if (!out) return;
  if (selectedConditions.length === 0) {
    out.innerHTML = "<p class='muted'>Select one or more conditions above to see tailored food strategy.</p>";
    return;
  }
  let html = "<div class='warning-box'><strong>Important:</strong> Educational only. Foods do not cure disease. Consult a clinician.</div>";
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (!c) return;
    html += `
      <div class="card">
        <h3>${escapeHtml(c.name)}</h3>
        <ul>${(c.mayHelp || []).map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
        <div class="warning-box">${escapeHtml(c.limitation)}</div>
      </div>
    `;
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
    if (recItems.length === 0) {
      rec.innerHTML = "<p class='muted'>Select conditions to see tailored food ideas.</p>";
    } else {
      recItems.forEach(item => {
        const btn = document.createElement("button");
        btn.className = "btn secondary";
        btn.style.margin = "4px";
        btn.textContent = item;
        btn.addEventListener("click", () => quickLog(item));
        rec.appendChild(btn);
      });
    }
  }
  updateTodaySummary();
  const list = $("log-list");
  if (list) {
    list.innerHTML = "";
    const recent = [...foodLogs].slice(-10).reverse();
    if (recent.length === 0) {
      list.innerHTML = "<p class='muted'>No entries yet.</p>";
    } else {
      recent.forEach(log => {
        const div = document.createElement("div");
        div.className = "log-item";
        div.innerHTML = `<div><div>${escapeHtml(log.name)}</div><div class="muted">${escapeHtml(log.date)} · ${log.calories} kcal</div></div>`;
        const del = document.createElement("button");
        del.className = "btn secondary";
        del.textContent = "✕";
        del.addEventListener("click", () => {
          foodLogs = foodLogs.filter(l => l.id !== log.id);
          save();
          renderTracker();
        });
        div.appendChild(del);
        list.appendChild(div);
      });
    }
  }
}

function quickLog(name) {
  const match = (typeof FOODS !== "undefined") ? FOODS.find(f => f.name.toLowerCase().includes(String(name).toLowerCase())) : null;
  const entry = {
    id: Date.now().toString(),
    date: new Date().toISOString().slice(0, 10),
    name: match ? match.name : name,
    calories: match ? match.calories : 100,
    fiber: match ? match.fiber : 2,
    protein: match ? match.protein : 3,
    carbs: match ? match.carbs : 15
  };
  foodLogs.push(entry);
  save();
  renderTracker();
}

function addFoodLog(e) {
  e.preventDefault();
  const select = $("food-select");
  const qtyInput = $("food-qty");
  const dateInput = $("log-date");
  if (!select || !select.value) return;
  const idx = parseInt(select.value, 10);
  const qty = parseFloat(qtyInput ? qtyInput.value : 1) || 1;
  const date = (dateInput && dateInput.value) || new Date().toISOString().slice(0, 10);
  if (isNaN(idx) || idx < 0 || !FOODS[idx]) return;
  const base = FOODS[idx];
  foodLogs.push({
    id: Date.now().toString(),
    date,
    name: base.name,
    calories: Math.round((base.calories || 0) * qty),
    fiber: +((base.fiber || 0) * qty).toFixed(1),
    protein: +((base.protein || 0) * qty).toFixed(1),
    carbs: +((base.carbs || 0) * qty).toFixed(1)
  });
  save();
  if (e.target) e.target.reset();
  renderTracker();
}

function updateTodaySummary() {
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);
  const fib = todayLogs.reduce((s, l) => s + (Number(l.fiber) || 0), 0);
  const pro = todayLogs.reduce((s, l) => s + (Number(l.protein) || 0), 0);
  const progress = $("today-progress");
  if (progress) {
    progress.innerHTML = `<div>Fiber ${fib.toFixed(1)}g · Protein ${pro.toFixed(1)}g · ${cal} kcal</div>`;
  }
}

function renderBlood() {
  const list = $("blood-list");
  if (list) {
    list.innerHTML = bloodTests.length ? bloodTests.map(t => `<div class="card">${escapeHtml(t.marker)}: ${t.value} on ${escapeHtml(t.date)}</div>`).join("") : "<p class='muted'>No labs logged.</p>";
  }
}

function addBloodTest(e) {
  e.preventDefault();
  const marker = $("blood-marker").value;
  const value = $("blood-value").value;
  const date = $("blood-date").value || new Date().toISOString().slice(0, 10);
  if (!marker || !value) return;
  bloodTests.push({ marker, value: parseFloat(value), date, id: Date.now().toString() });
  save();
  e.target.reset();
  renderBlood();
}

function renderHome() {
  const el = $("home-today");
  if (!el) return;
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);
  el.innerHTML = `<div class="stat-row"><div class="stat"><strong>${cal}</strong><span>kcal today</span></div></div>`;
}

function renderShopping() {
  const out = $("shopping-list");
  if (!out) return;
  const items = getRecommendedItems();
  if (items.length === 0) {
    out.innerHTML = "<p class='muted'>Select conditions first.</p>";
    return;
  }
  out.innerHTML = items.map(item => {
    const q = encodeURIComponent(item);
    return `<div class="card"><h4>${escapeHtml(item)}</h4><a class="shopping-link" href="https://www.amazon.com/s?k=${q}" target="_blank" rel="noopener">Amazon</a></div>`;
  }).join("");
}

function renderRatios() {
  const out = $("ratios-content");
  if (!out || typeof PLATE_RATIOS === "undefined") return;
  out.innerHTML = `<div class="card"><h3>${escapeHtml(PLATE_RATIOS.standard.name)}</h3><p>${escapeHtml(PLATE_RATIOS.standard.description)}</p><p style="color:var(--accent)">${escapeHtml(PLATE_RATIOS.standard.visual)}</p></div>`;
}

function renderProfile() {
  const el = $("profile-view");
  if (!el) return;
  el.innerHTML = `<div class="card"><h3>${escapeHtml(profile.name || "Guest")}'s Profile</h3><p class="muted">Data stays in this browser.</p></div>`;
}

function renderInflammationAndMeals() {
  const out = $("inflammation-meals");
  if (!out) return;
  let html = "";
  if (typeof INFLAMMATION !== "undefined") {
    html += `<div class="card"><h3>Foods often linked to higher inflammation</h3><ul class="summary-bullets">${INFLAMMATION.avoid.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>`;
    html += `<div class="card"><h3>Anti-inflammatory foods to include with meals</h3><ul class="summary-bullets">${INFLAMMATION.eatWithMeals.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>`;
  }
  if (typeof EASY_MEALS !== "undefined") {
    html += `<h3 style="margin:16px 0 8px">Easy meals</h3>`;
    EASY_MEALS.forEach(m => {
      const relevant = selectedConditions.length === 0 || (m.conditions || []).some(c => selectedConditions.includes(c));
      if (!relevant && selectedConditions.length > 0) return;
      html += `<div class="card"><h4>${escapeHtml(m.name)}</h4><p class="muted">${escapeHtml(m.time || "")} · Fits: ${escapeHtml((m.conditions || []).join(", "))}</p><p>${escapeHtml((m.ingredients || []).join(", "))}</p></div>`;
    });
  }
  out.innerHTML = html;
}

function renderSuperfoodsLi() {
  const out = $("superfoods-li");
  if (!out || typeof SUPERFOODS_LI === "undefined") return;
  let html = "<div class=\"card\"><h3>Superfoods (Dr. William Li themes)</h3><p class=\"muted\">Educational only.</p><ul class=\"summary-bullets\">";
  SUPERFOODS_LI.forEach(f => {
    const relevant = selectedConditions.length === 0 || (f.conditions || []).some(c => selectedConditions.includes(c));
    if (!relevant && selectedConditions.length > 0) return;
    html += `<li><strong>${escapeHtml(f.name)}</strong> — ${escapeHtml(f.benefit)}</li>`;
  });
  html += "</ul></div>";
  out.innerHTML = html;
}

document.addEventListener("DOMContentLoaded", init);