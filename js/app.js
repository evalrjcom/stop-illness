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
    console.warn("Corrupt localStorage key:", key);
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
    console.warn("localStorage write failed:", e);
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
  if (view === "ratios") renderRatios();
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

function getConditionConflicts() {
  const warnings = [];
  if (selectedConditions.includes("ckd")) {
    warnings.push("CKD selected: potassium, phosphorus, and protein needs are individualized. Discuss high-potassium foods with your clinician.");
  }
  if (selectedConditions.includes("celiac")) {
    warnings.push("Celiac selected: confirm gluten-free status of packaged foods and oats.");
  }
  if (selectedConditions.includes("gout") && selectedConditions.includes("ckd")) {
    warnings.push("Gout + CKD: purine and fluid advice may differ. Follow your clinician.");
  }
  return warnings;
}

function renderRecommendations() {
  const out = $("recommendations");
  if (!out) return;
  if (selectedConditions.length === 0) {
    out.innerHTML = "<p class='muted'>Select one or more conditions above to see tailored food strategy.</p>";
    return;
  }
  let html = "<div class='warning-box'><strong>Important:</strong> This is educational information only. Foods do not cure or reverse disease. Always work with your clinician or registered dietitian.</div>";
  const conflicts = getConditionConflicts();
  if (conflicts.length) {
    html += "<div class='warning-box'>" + conflicts.map(escapeHtml).join("<br>") + "</div>";
  }
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (!c) return;
    html += `
      <div class="card">
        <h3>${escapeHtml(c.name)}</h3>
        <p><strong>What may help (pattern, not a cure):</strong></p>
        <ul>${(c.mayHelp || []).map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
        <p style="margin-top:10px"><strong>Key nutrients & sources:</strong></p>
        <ul>${(c.nutrients || []).map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
        <p style="margin-top:10px"><strong>Limit / watch:</strong></p>
        <ul>${(c.limit || []).map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
        <div class="warning-box">${escapeHtml(c.limitation)}</div>
        <p class="muted">Related labs: ${escapeHtml((c.bloodMarkers || []).join(", "))}</p>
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

function getFrequentFoods(limit = 6) {
  const counts = {};
  foodLogs.forEach(l => {
    counts[l.name] = (counts[l.name] || 0) + 1;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);
}

function renderTracker() {
  const recItems = getRecommendedItems();
  const frequent = getFrequentFoods();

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
      opt.value = String(i);
      opt.textContent = f.name;
      select.appendChild(opt);
    });
    if (prev) select.value = prev;
  }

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

  const freqEl = $("frequent-foods");
  if (freqEl) {
    freqEl.innerHTML = "";
    if (frequent.length === 0) {
      freqEl.innerHTML = "<p class='muted'>Log a few foods to see your frequent items here.</p>";
    } else {
      frequent.forEach(name => {
        const btn = document.createElement("button");
        btn.className = "btn secondary";
        btn.style.margin = "4px";
        btn.textContent = name;
        btn.addEventListener("click", () => quickLog(name));
        freqEl.appendChild(btn);
      });
    }
  }

  const hint = $("meal-hint");
  if (hint) {
    hint.textContent = recItems.length
      ? "Suggested: " + recItems.slice(0, 5).join(", ")
      : "Select conditions for personalized ideas.";
  }

  updateTodaySummary();
  updateCharts();

  const list = $("log-list");
  if (!list) return;
  list.innerHTML = "";
  const recent = [...foodLogs].slice(-15).reverse();
  if (recent.length === 0) {
    list.innerHTML = "<p class='muted'>No entries yet.</p>";
  } else {
    recent.forEach(log => {
      const div = document.createElement("div");
      div.className = "log-item";
      div.innerHTML = `
        <div>
          <div>${escapeHtml(log.name)}</div>
          <div class="muted">${escapeHtml(log.date)} · ${log.calories} kcal · ${log.fiber}g fiber</div>
        </div>
      `;
      const del = document.createElement("button");
      del.className = "btn secondary";
      del.textContent = "✕";
      del.addEventListener("click", () => deleteLog(log.id));
      div.appendChild(del);
      list.appendChild(div);
    });
  }
}

function quickLog(name) {
  const lower = String(name).toLowerCase();
  const match = FOODS.find(f => f.name.toLowerCase().includes(lower) || lower.includes(f.name.toLowerCase().split(" ")[0]));
  const date = $("log-date")?.value || new Date().toISOString().slice(0, 10);
  const entry = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2),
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

function computePlateScore(fib, pro, cal) {
  const fibScore = Math.min(1, fib / 25);
  const proScore = Math.min(1, pro / 60);
  const score = Math.round(((fibScore * 0.5) + (proScore * 0.5)) * 100);
  return score;
}

function updateTodaySummary() {
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);
  const fib = todayLogs.reduce((s, l) => s + (Number(l.fiber) || 0), 0);
  const pro = todayLogs.reduce((s, l) => s + (Number(l.protein) || 0), 0);

  const fiberGoal = 30;
  const proteinGoal = 80;
  const calGoal = 2000;

  const fibPct = Math.min(100, Math.round((fib / fiberGoal) * 100));
  const proPct = Math.min(100, Math.round((pro / proteinGoal) * 100));
  const calPct = Math.min(100, Math.round((cal / calGoal) * 100));
  const plateScore = computePlateScore(fib, pro, cal);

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
      <div class="progress-row">
        <div class="progress-label"><span>Plate score</span><span>${plateScore}%</span></div>
        <div class="progress-bar"><div class="progress-fill ${plateScore < 50 ? "low" : "good"}" style="width:${plateScore}%"></div></div>
      </div>
    `;
  }

  const bullets = $("today-bullets");
  if (bullets) {
    const tips = [];
    if (fib < fiberGoal * 0.6) tips.push("Fiber is low — add beans, oats, berries, or vegetables.");
    if (pro < proteinGoal * 0.5) tips.push("Protein is modest — include fish, yogurt, tofu, or eggs.");
    if (plateScore < 40) tips.push("Plate score is low — aim for more vegetables and protein relative to refined carbs.");
    if (todayLogs.length === 0) tips.push("Nothing logged yet today.");
    else tips.push(`${todayLogs.length} item${todayLogs.length > 1 ? "s" : ""} logged.`);
    if (selectedConditions.includes("htn") || selectedConditions.includes("cad")) tips.push("Keep sodium modest and favor potassium-rich plants.");
    const conflicts = getConditionConflicts();
    if (conflicts.length) tips.push(conflicts[0]);
    bullets.innerHTML = tips.map(t => `<li>${escapeHtml(t)}</li>`).join("");
  }
}

function addFoodLog(e) {
  e.preventDefault();
  const idx = parseInt($("food-select").value, 10);
  const qty = parseFloat($("food-qty").value) || 1;
  const date = $("log-date").value || new Date().toISOString().slice(0, 10);
  if (isNaN(idx) || idx < 0 || idx >= FOODS.length) return;
  const base = FOODS[idx];
  if (!base) return;
  const entry = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2),
    date,
    name: base.name,
    calories: Math.round((base.calories || 0) * qty),
    fiber: +((base.fiber || 0) * qty).toFixed(1),
    protein: +((base.protein || 0) * qty).toFixed(1),
    carbs: +((base.carbs || 0) * qty).toFixed(1),
    key: base.key || ""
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
    byDate[l.date].cal += Number(l.calories) || 0;
    byDate[l.date].fiber += Number(l.fiber) || 0;
  });
  const dates = Object.keys(byDate).sort().slice(-14);
  const calData = dates.map(d => byDate[d].cal);
  const fibData = dates.map(d => byDate[d].fiber);

  const ctx1 = $("chart-calories");
  const ctx2 = $("chart-fiber");
  if (!ctx1 || !ctx2) return;
  if (typeof Chart === "undefined") {
    if (ctx1.parentElement) ctx1.parentElement.innerHTML = "<p class='muted'>Charts unavailable.</p>";
    return;
  }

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
  if (!list) return;
  list.innerHTML = "";
  if (bloodTests.length === 0) {
    list.innerHTML = "<p class='muted'>No blood test results logged yet.</p>";
  } else {
    const byMarker = {};
    bloodTests.forEach(t => {
      if (!byMarker[t.marker]) byMarker[t.marker] = [];
      byMarker[t.marker].push(t);
    });
    Object.values(byMarker).forEach(arr => arr.sort((a, b) => new Date(a.date) - new Date(b.date)));

    const sorted = [...bloodTests].sort((a, b) => new Date(b.date) - new Date(a.date));
    sorted.forEach(t => {
      const meta = BLOOD_MARKERS[t.marker] || {};
      const series = byMarker[t.marker] || [];
      const idx = series.findIndex(x => x.id === t.id);
      let change = "";
      if (idx > 0) {
        const prev = series[idx - 1];
        const diff = (Number(t.value) - Number(prev.value)).toFixed(1);
        change = ` (Δ ${diff > 0 ? "+" : ""}${diff} from ${prev.date})`;
      }
      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML = `
        <strong>${escapeHtml(t.marker)}</strong>: ${escapeHtml(t.value)} ${escapeHtml(meta.unit || "")} on ${escapeHtml(t.date)}${escapeHtml(change)}<br>
        <span class="muted">${escapeHtml(meta.note || "")} ${meta.optimal ? "Optimal: " + escapeHtml(meta.optimal) : ""} ${meta.high ? "High: " + escapeHtml(meta.high) : ""}</span>
      `;
      const del = document.createElement("button");
      del.className = "btn secondary";
      del.style.marginTop = "8px";
      del.style.fontSize = "0.8rem";
      del.textContent = "Remove";
      del.addEventListener("click", () => deleteBlood(t.id));
      div.appendChild(del);
      list.appendChild(div);
    });
  }

  const suggested = $("suggested-tests");
  if (suggested) {
    const set = new Set();
    selectedConditions.forEach(id => {
      const c = CONDITIONS.find(x => x.id === id);
      if (c) (c.bloodMarkers || []).forEach(m => set.add(m));
    });
    suggested.innerHTML = set.size
      ? `<p>Labs often discussed: <strong>${escapeHtml([...set].join(", "))}</strong>. Confirm with your clinician.</p>`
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
        html += `<li><strong>${escapeHtml(item.test)}</strong>: ${escapeHtml(item.frequency)}. ${escapeHtml(item.note || "")}</li>`;
      });
    });
    if (seen.size === 0) {
      (TEST_SCHEDULE.default || []).forEach(item => {
        html += `<li><strong>${escapeHtml(item.test)}</strong>: ${escapeHtml(item.frequency)}. ${escapeHtml(item.note || "")}</li>`;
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
  const num = parseFloat(value);
  if (!marker || !value || isNaN(num)) {
    alert("Please select a marker and enter a numeric value.");
    return;
  }
  bloodTests.push({
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2),
    marker,
    value: num,
    date
  });
  save();
  $("blood-form").reset();
  renderBlood();
}

function deleteBlood(id) {
  bloodTests = bloodTests.filter(t => t.id !== id);
  save();
  renderBlood();
}

function renderHome() {
  const el = $("home-today");
  if (!el) return;
  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = foodLogs.filter(l => l.date === today);
  const cal = todayLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);
  const fib = todayLogs.reduce((s, l) => s + (Number(l.fiber) || 0), 0);
  const pro = todayLogs.reduce((s, l) => s + (Number(l.protein) || 0), 0);
  const plate = computePlateScore(fib, pro, cal);
  el.innerHTML = `
    <div class="stat-row">
      <div class="stat"><strong>${cal}</strong><span>kcal</span></div>
      <div class="stat"><strong>${fib.toFixed(0)}g</strong><span>fiber</span></div>
      <div class="stat"><strong>${pro.toFixed(0)}g</strong><span>protein</span></div>
      <div class="stat"><strong>${plate}%</strong><span>plate</span></div>
    </div>
  `;
}

function renderShopping() {
  const out = $("shopping-list");
  if (!out) return;
  if (selectedConditions.length === 0) {
    out.innerHTML = "<p class='muted'>Select conditions first to generate a shopping list.</p>";
    return;
  }
  const items = new Set();
  selectedConditions.forEach(id => {
    const c = CONDITIONS.find(x => x.id === id);
    if (c && c.shopping) c.shopping.forEach(s => items.add(s));
  });
  ["extra virgin olive oil", "oats", "beans", "leafy greens", "berries", "nuts"].forEach(s => items.add(s));

  let html = "<div class='warning-box'>Links open search results. Prices vary.</div><div class='grid'>";
  [...items].forEach(item => {
    const q = encodeURIComponent(item);
    html += `
      <div class="card">
        <h4>${escapeHtml(item)}</h4>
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
      <h3>${escapeHtml(PLATE_RATIOS.standard.name)}</h3>
      <p>${escapeHtml(PLATE_RATIOS.standard.description)}</p>
      <p style="margin-top:8px;font-size:1.1rem;color:var(--accent)">${escapeHtml(PLATE_RATIOS.standard.visual)}</p>
      <p class="muted" style="margin-top:8px">${escapeHtml(PLATE_RATIOS.fiberGoal)}</p>
      <p class="muted">${escapeHtml(PLATE_RATIOS.omegaNote)}</p>
      <p class="muted">${escapeHtml(PLATE_RATIOS.sodiumNote)}</p>
    </div>
    <h3 style="margin:16px 0 8px">Sample recipes</h3>
  `;
  RECIPES.forEach(r => {
    const relevant = selectedConditions.length === 0 || (r.conditions || []).some(c => selectedConditions.includes(c));
    if (!relevant && selectedConditions.length > 0) return;
    html += `
      <div class="card">
        <h4>${escapeHtml(r.name)}</h4>
        <p class="muted">${escapeHtml(r.ratio)}</p>
        <p><strong>Ingredients:</strong> ${escapeHtml((r.ingredients || []).join(", "))}</p>
        <ol style="margin-left:18px;margin-top:6px">${(r.steps || []).map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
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
      <h3>${escapeHtml(name)}'s Nutrition Profile</h3>
      <p class="muted">All data stays in your browser. Clearing browser data removes it.</p>
      <div class="stat-row" style="margin-top:16px">
        <div class="stat"><strong>${selectedConditions.length}</strong><span>conditions</span></div>
        <div class="stat"><strong>${bloodTests.length}</strong><span>labs</span></div>
        <div class="stat"><strong>${foodLogs.length}</strong><span>logs</span></div>
      </div>
    </div>
  `;
  const exp = document.createElement("button");
  exp.className = "btn secondary";
  exp.style.marginTop = "16px";
  exp.textContent = "Export data (JSON)";
  exp.addEventListener("click", exportData);
  el.querySelector(".card").appendChild(exp);

  const clr = document.createElement("button");
  clr.className = "btn secondary";
  clr.style.marginTop = "8px";
  clr.textContent = "Clear all local data";
  clr.addEventListener("click", clearAll);
  el.querySelector(".card").appendChild(clr);
}

function exportData() {
  const data = { selectedConditions, bloodTests, foodLogs, profile, exported: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "food-as-medicine-profile.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function clearAll() {
  if (confirm("Clear all local data? This cannot be undone.")) {
    selectedConditions = [];
    bloodTests = [];
    foodLogs = [];
    profile = {};
    try { localStorage.clear(); } catch {}
    location.reload();
  }
}

document.addEventListener("DOMContentLoaded", init);