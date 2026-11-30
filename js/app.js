// Food as Medicine Companion - Main App
// All data client-side (localStorage). Not medical advice.

const STORAGE = {
  conditions: "fam_conditions",
  blood: "fam_blood",
  logs: "fam_logs",
  profile: "fam_profile"
};

let selectedConditions = JSON.parse(localStorage.getItem(STORAGE.conditions) || "[]");
let bloodTests = JSON.parse(localStorage.getItem(STORAGE.blood) || "[]");
let foodLogs = JSON.parse(localStorage.getItem(STORAGE.logs) || "[]");
let profile = JSON.parse(localStorage.getItem(STORAGE.profile) || "{}");

let currentView = "home";
let charts = {};

function save() {
  localStorage.setItem(STORAGE.conditions, JSON.stringify(selectedConditions));
  localStorage.setItem(STORAGE.blood, JSON.stringify(bloodTests));
  localStorage.setItem(STORAGE.logs, JSON.stringify(foodLogs));
  localStorage.setItem(STORAGE.profile, JSON.stringify(profile));
}

function $(id) { return document.getElementById(id); }

function showView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  const el = $(view);
  if (el) el.classList.remove("hidden");
  document.querySelectorAll(".bottom-nav button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === view || (view === "ratios" && btn.dataset.view === "more"));
  });
  currentView = view;
  if (view === "tracker") renderTracker();
  if (view === "blood") renderBlood();
  if (view === "profile") renderProfile();
  if (view === "conditions") renderConditions();
  if (view === "shopping") renderShopping();
  if (view === "ratios") renderRatios();
  if (view === "home") renderHome();
}

function init() {
  document.querySelectorAll(".bottom-nav button").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const view = btn.dataset.view;
      if (view === "more") {
        const order = ["ratios", "shopping", "profile"];
        const next = order[(order.indexOf(currentView) + 1) % order.length] || "ratios";
        showView(next);
      } else {
        showView(view);
      }
    });
  });

  const nameInput = $("profile-name");
  if (nameInput) {
    nameInput.value = profile.name || "";
    nameInput.addEventListener("change", () => {
      profile.name = nameInput.value.trim();
      save();
    });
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
    card.innerHTML = `
      <h4>${c.name}</h4>
      <div class="muted">${c.category}</div>
      <p style="margin-top:8px;font-size:0.9rem">${c.summary}</p>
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
  let html = "<div class='warning-box'><strong>Important:</strong> This is educational information only. Foods do not cure or reverse disease. Always work with your clinician or registered dietitian. Individual needs (kidney disease, medications, pregnancy, etc.) change what is safe.</div>";
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (!c) return;
    html += `
      <div class="card">
        <h3>${c.name}</h3>
        <p><strong>What may help (pattern, not a cure):</strong></p>
        <ul>${c.mayHelp.map(x => `<li>${x}</li>`).join("")}</ul>
        <p style="margin-top:10px"><strong>Key nutrients & sources:</strong></p>
        <ul>${c.nutrients.map(x => `<li>${x}</li>`).join("")}</ul>
        <p style="margin-top:10px"><strong>Limit / watch:</strong></p>
        <ul>${c.limit.map(x => `<li>${x}</li>`).join("")}</ul>
        <div class="warning-box">${c.limitation}</div>
        <p class="muted">Related labs often discussed: ${c.bloodMarkers.join(", ")}</p>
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

  // Dynamically rebuild food dropdown based on conditions
  const select = $("food-select");
  if (select) {
    const prev = select.value;
    select.innerHTML = '<option value="">Select food…</option>';
    const prioritized = [];
    const others = [];
    FOODS.forEach((f, i) => {
      const name = f.name.toLowerCase();
      const matches = recItems.some(r => name.includes(r.toLowerCase()) || r.toLowerCase().includes(name.split(" ")[0]));
      (matches ? prioritized : others).push({ f, i });
    });
    const list = selectedConditions.length > 0 ? prioritized.concat(others) : FOODS.map((f, i) => ({ f, i }));
    list.forEach(({ f, i }) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = f.name;
      select.appendChild(opt);
    });
    if (prev) select.value = prev;
  }

  // Recommended foods buttons
  const rec = $("recommended-foods");
  if (rec) {
    if (recItems.length === 0) {
      rec.innerHTML = "<p class='muted'>Select conditions to see tailored food ideas.</p>";
    } else {
      let html = "";
      recItems.forEach(item => {
        html += `<button class="btn secondary" style="margin:4px" onclick="quickLog('${item.replace(/'/g, "\\'")}')">${item}</button>`;
      });
      rec.innerHTML = html;
    }
  }

  updateTodaySummary();
  updateCharts();

  const list = $("log-list");
  list.innerHTML = "";
  const recent = [...foodLogs].slice(-15).reverse();
  if (recent.length === 0) {
    list.innerHTML = "<p class='muted'>No entries yet. Add a food above.</p>";
  } else {
    recent.forEach(log => {
      const div = document.createElement("div");
      div.className = "log-item";
      div.innerHTML = `
        <div>
          <div>${log.name}</div>
          <div class="muted">${log.date} · ${log.calories} kcal · ${log.fiber}g fiber</div>
        </div>
        <button class="btn secondary" onclick="deleteLog('${log.id}')">✕</button>
      `;
      list.appendChild(div);
    });
  }
}

function quickLog(name) {
  const lower = name.toLowerCase();
  const match = FOODS.find(f => f.name.toLowerCase().includes(lower) || lower.includes(f.name.toLowerCase().split(" ")[0]));
  const date = $("log-date").value || new Date().toISOString().slice(0, 10);
  const entry = {
    id: Date.now().toString(),
    date,
    name: match ? match.name : name,
    calories: match ? match.calories : 100,
    fiber: match ? match.fiber : 2,
    protein: match ? match.protein : 3,
    carbs: match ? match.carbs : 15,
    key: match ? match.key : "recommended"
  };
  foodLogs.push(entry);
  save();
  renderTracker();
}

function updateTodaySummary() {
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + l.calories, 0);
  const fib = todayLogs.reduce((s, l) => s + l.fiber, 0);
  const pro = todayLogs.reduce((s, l) => s + l.protein, 0);

  const fiberGoal = 30;
  const proteinGoal = 80;
  const calGoal = 2000;

  const fibPct = Math.min(100, Math.round((fib / fiberGoal) * 100));
  const proPct = Math.min(100, Math.round((pro / proteinGoal) * 100));
  const calPct = Math.min(100, Math.round((cal / calGoal) * 100));

  const progress = $("today-progress");
  if (progress) {
    progress.innerHTML = `
      <div class="progress-row">
        <div class="progress-label"><span>Fiber</span><span>${fib.toFixed(1)} / ${fiberGoal} g</span></div>
        <div class="progress-bar"><div class="progress-fill ${fibPct < 50 ? "low" : "good"}" style="width:${fibPct}%"></div></div>
      </div>
      <div class="progress-row">
        <div class="progress-label"><span>Protein</span><span>${pro.toFixed(1)} / ${proteinGoal} g</span></div>
        <div class="progress-bar"><div class="progress-fill ${proPct < 50 ? "low" : "good"}" style="width:${proPct}%"></div></div>
      </div>
      <div class="progress-row">
        <div class="progress-label"><span>Calories</span><span>${cal} / ${calGoal}</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${calPct}%"></div></div>
      </div>
    `;
  }

  const bullets = $("today-bullets");
  if (bullets) {
    const tips = [];
    if (fib < fiberGoal * 0.6) tips.push("Fiber is low — add beans, oats, berries, or vegetables.");
    if (pro < proteinGoal * 0.5) tips.push("Protein is modest — include fish, yogurt, tofu, or eggs.");
    if (todayLogs.length === 0) tips.push("Nothing logged yet today.");
    else tips.push(`${todayLogs.length} item${todayLogs.length > 1 ? "s" : ""} logged.`);
    if (selectedConditions.includes("htn") || selectedConditions.includes("cad")) tips.push("Keep sodium modest and favor potassium-rich plants.");
    bullets.innerHTML = tips.map(t => `<li>${t}</li>`).join("");
  }
}

function addFoodLog(e) {
  e.preventDefault();
  const idx = parseInt($("food-select").value, 10);
  const qty = parseFloat($("food-qty").value) || 1;
  const date = $("log-date").value || new Date().toISOString().slice(0, 10);
  if (isNaN(idx) || idx < 0) return;
  const base = FOODS[idx];
  const entry = {
    id: Date.now().toString(),
    date,
    name: base.name,
    calories: Math.round(base.calories * qty),
    fiber: +(base.fiber * qty).toFixed(1),
    protein: +(base.protein * qty).toFixed(1),
    carbs: +(base.carbs * qty).toFixed(1),
    key: base.key
  };
  foodLogs.push(entry);
  save();
  $("tracker-form").reset();
  renderTracker();
  if (currentView === "home") renderHome();
}

function deleteLog(id) {
  foodLogs = foodLogs.filter(l => l.id !== id);
  save();
  renderTracker();
}

function updateCharts() {
  const byDate = {};
  foodLogs.forEach(l => {
    if (!byDate[l.date]) byDate[l.date] = { cal: 0, fiber: 0 };
    byDate[l.date].cal += l.calories;
    byDate[l.date].fiber += l.fiber;
  });
  const dates = Object.keys(byDate).sort().slice(-14);
  const calData = dates.map(d => byDate[d].cal);
  const fibData = dates.map(d => byDate[d].fiber);

  const ctx1 = $("chart-calories");
  const ctx2 = $("chart-fiber");
  if (!ctx1 || !ctx2 || typeof Chart === "undefined") return;

  if (charts.cal) charts.cal.destroy();
  if (charts.fiber) charts.fiber.destroy();

  const common = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: "#1c232d", titleColor: "#e6edf3", bodyColor: "#e6edf3" } },
    scales: {
      x: { ticks: { color: "#8b949e", maxRotation: 0 }, grid: { color: "#30363d" } },
      y: { beginAtZero: true, ticks: { color: "#8b949e" }, grid: { color: "#30363d" } }
    }
  };

  charts.fiber = new Chart(ctx2, {
    type: "bar",
    data: { labels: dates, datasets: [{ label: "Fiber (g)", data: fibData, backgroundColor: "#2ea043", borderRadius: 4 }] },
    options: common
  });

  charts.cal = new Chart(ctx1, {
    type: "line",
    data: { labels: dates, datasets: [{ label: "Calories", data: calData, borderColor: "#2ea043", tension: 0.3, fill: false, pointRadius: 2 }] },
    options: common
  });
}

function renderBlood() {
  const form = $("blood-form");
  if (!form) return;
  const markerSelect = $("blood-marker");
  if (markerSelect && markerSelect.options.length <= 1) {
    Object.keys(BLOOD_MARKERS).forEach(m => {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      markerSelect.appendChild(opt);
    });
  }

  const list = $("blood-list");
  list.innerHTML = "";
  if (bloodTests.length === 0) {
    list.innerHTML = "<p class='muted'>No blood test results logged yet.</p>";
  } else {
    const sorted = [...bloodTests].sort((a, b) => new Date(b.date) - new Date(a.date));
    sorted.forEach((t) => {
      const meta = BLOOD_MARKERS[t.marker] || {};
      const prev = sorted.find((p, idx) => idx > sorted.indexOf(t) && p.marker === t.marker);
      let change = "";
      if (prev) {
        const diff = (parseFloat(t.value) - parseFloat(prev.value)).toFixed(1);
        change = ` (Δ ${diff > 0 ? "+" : ""}${diff} from ${prev.date})`;
      }
      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML = `
        <strong>${t.marker}</strong>: ${t.value} ${meta.unit || ""} on ${t.date}${change}<br>
        <span class="muted">${meta.note || ""} ${meta.optimal ? "Optimal: " + meta.optimal : ""} ${meta.high ? "High: " + meta.high : ""}</span>
        <button class="btn secondary" style="margin-top:8px;font-size:0.8rem" onclick="deleteBlood(${bloodTests.indexOf(t)})">Remove</button>
      `;
      list.appendChild(div);
    });
  }

  const suggested = $("suggested-tests");
  if (suggested) {
    const set = new Set();
    selectedConditions.forEach(id => {
      const c = CONDITIONS.find(x => x.id === id);
      if (c) c.bloodMarkers.forEach(m => set.add(m));
    });
    suggested.innerHTML = set.size
      ? `<p>Labs often discussed for your conditions: <strong>${[...set].join(", ")}</strong>. Confirm with your clinician.</p>`
      : "<p class='muted'>Select conditions to see commonly related labs.</p>";
  }

  const sched = $("test-schedule");
  if (sched && typeof TEST_SCHEDULE !== "undefined") {
    let html = "<h3>Suggested testing schedule</h3><p class='muted'>Educational only — follow your clinician’s plan.</p><ul class='summary-bullets'>";
    const seen = new Set();
    selectedConditions.forEach(id => {
      const items = TEST_SCHEDULE[id] || [];
      items.forEach(item => {
        const key = item.test + item.frequency;
        if (seen.has(key)) return;
        seen.add(key);
        html += `<li><strong>${item.test}</strong>: ${item.frequency}. ${item.note || ""}</li>`;
      });
    });
    if (seen.size === 0) {
      (TEST_SCHEDULE.default || []).forEach(item => {
        html += `<li><strong>${item.test}</strong>: ${item.frequency}. ${item.note || ""}</li>`;
      });
    }
    html += "</ul>";
    sched.innerHTML = html;
  }
}

function addBloodTest(e) {
  e.preventDefault();
  const marker = $("blood-marker").value;
  const value = $("blood-value").value.trim();
  const date = $("blood-date").value || new Date().toISOString().slice(0, 10);
  if (!marker || !value || isNaN(parseFloat(value))) {
    alert("Please select a marker and enter a numeric value.");
    return;
  }
  bloodTests.push({ marker, value: parseFloat(value), date });
  save();
  $("blood-form").reset();
  renderBlood();
}

function deleteBlood(index) {
  bloodTests.splice(index, 1);
  save();
  renderBlood();
}

function renderHome() {
  const el = $("home-today");
  if (!el) return;
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + l.calories, 0);
  const fib = todayLogs.reduce((s, l) => s + l.fiber, 0);
  const pro = todayLogs.reduce((s, l) => s + l.protein, 0);
  el.innerHTML = `
    <div class="stat-row">
      <div class="stat"><strong>${cal}</strong><span>kcal</span></div>
      <div class="stat"><strong>${fib.toFixed(0)}g</strong><span>fiber</span></div>
      <div class="stat"><strong>${pro.toFixed(0)}g</strong><span>protein</span></div>
    </div>
  `;
}

function renderShopping() {
  const out = $("shopping-list");
  if (!out) return;
  if (selectedConditions.length === 0) {
    out.innerHTML = "<p class='muted'>Select conditions first to generate a shopping list of relevant foods.</p>";
    return;
  }
  const items = new Set();
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (c && c.shopping) c.shopping.forEach(s => items.add(s));
  });
  ["extra virgin olive oil", "oats", "beans", "leafy greens", "berries", "nuts"].forEach(s => items.add(s));

  let html = "<div class='warning-box'>Links open search results. Prices and availability vary.</div>";
  html += "<div class='grid'>";
  [...items].forEach(item => {
    const q = encodeURIComponent(item);
    html += `
      <div class="card">
        <h4>${item}</h4>
        <a class="shopping-link" href="https://www.amazon.com/s?k=${q}" target="_blank" rel="noopener">Amazon</a>
        <a class="shopping-link" href="https://www.google.com/search?tbm=shop&q=${q}" target="_blank" rel="noopener">Google Shopping</a>
        <a class="shopping-link" href="https://www.walmart.com/search?q=${q}" target="_blank" rel="noopener">Walmart</a>
      </div>
    `;
  });
  html += "</div>";
  out.innerHTML = html;
}

function renderRatios() {
  const out = $("ratios-content");
  if (!out) return;
  let html = `
    <div class="card">
      <h3>${PLATE_RATIOS.standard.name}</h3>
      <p>${PLATE_RATIOS.standard.description}</p>
      <p style="margin-top:8px;font-size:1.1rem;color:var(--accent)">${PLATE_RATIOS.standard.visual}</p>
      <p class="muted" style="margin-top:8px">${PLATE_RATIOS.fiberGoal}</p>
      <p class="muted">${PLATE_RATIOS.omegaNote}</p>
      <p class="muted">${PLATE_RATIOS.sodiumNote}</p>
    </div>
    <h3 style="margin:16px 0 8px">Sample recipes</h3>
  `;
  RECIPES.forEach(r => {
    const relevant = selectedConditions.length === 0 || r.conditions.some(c => selectedConditions.includes(c));
    if (!relevant && selectedConditions.length > 0) return;
    html += `
      <div class="card">
        <h4>${r.name}</h4>
        <p class="muted">${r.ratio}</p>
        <p><strong>Ingredients:</strong> ${r.ingredients.join(", ")}</p>
        <ol style="margin-left:18px;margin-top:6px">${r.steps.map(s => `<li>${s}</li>`).join("")}</ol>
      </div>
    `;
  });
  out.innerHTML = html;
}

function renderProfile() {
  const el = $("profile-view");
  if (!el) return;
  const name = profile.name || "Guest";
  el.innerHTML = `
    <div class="card">
      <h3>${name}'s Nutrition Profile</h3>
      <p class="muted">All data stays in your browser (localStorage). Clearing browser data removes it.</p>
      <div class="stat-row" style="margin-top:16px">
        <div class="stat"><strong>${selectedConditions.length}</strong><span>conditions</span></div>
        <div class="stat"><strong>${bloodTests.length}</strong><span>labs</span></div>
        <div class="stat"><strong>${foodLogs.length}</strong><span>logs</span></div>
      </div>
      <button class="btn secondary" style="margin-top:16px" onclick="exportData()">Export data (JSON)</button>
      <button class="btn secondary" style="margin-top:8px" onclick="clearAll()">Clear all local data</button>
    </div>
  `;
}

function exportData() {
  const data = { selectedConditions, bloodTests, foodLogs, profile, exported: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "food-as-medicine-profile.json";
  a.click();
}

function clearAll() {
  if (confirm("Clear all local data? This cannot be undone.")) {
    selectedConditions = [];
    bloodTests = [];
    foodLogs = [];
    profile = {};
    localStorage.clear();
    location.reload();
  }
}

document.addEventListener("DOMContentLoaded", init);