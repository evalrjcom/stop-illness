#!/usr/bin/env node
// check_data.v1.3.1.js — referential-integrity checks for js/data.v1.3.1.js
// Usage: node tools/check_data.v1.3.1.js   (exit code 1 on any error; suitable for CI)
"use strict";
const path = require("path");
const d = require(path.join(__dirname, "..", "js", "data.v1.3.1.js"));

const errors = [];
const warn = [];
const ids = new Set();

d.CONDITIONS.forEach((c, i) => {
  ["id", "name", "category", "summary", "limitation"].forEach((k) => {
    if (typeof c[k] !== "string" || !c[k].trim()) errors.push(`CONDITIONS[${i}] missing ${k}`);
  });
  ["mayHelp", "nutrients", "limit", "bloodMarkers", "shopping"].forEach((k) => {
    if (!Array.isArray(c[k])) errors.push(`${c.id}: ${k} must be an array`);
  });
  if (ids.has(c.id)) errors.push(`duplicate condition id: ${c.id}`);
  ids.add(c.id);
  (c.bloodMarkers || []).forEach((m) => { if (!d.BLOOD_MARKERS[m]) errors.push(`${c.id}: unknown blood marker "${m}"`); });
});

const checkRefs = (label, list) => list.forEach((x) => (x.conditions || []).forEach((id) => {
  if (!ids.has(id)) errors.push(`${label} "${x.name}" references unknown condition "${id}"`);
}));
checkRefs("SUPERFOODS_LI", d.SUPERFOODS_LI);
checkRefs("EASY_MEALS", d.EASY_MEALS);
Object.keys(d.TEST_SCHEDULE).forEach((k) => { if (k !== "default" && !ids.has(k)) errors.push(`TEST_SCHEDULE key "${k}" is not a condition`); });

const matched = new Set();
d.FOODS.forEach((f, i) => {
  ["calories", "fiber", "protein", "carbs", "sodium", "potassium", "satFat"].forEach((k) => {
    if (typeof f[k] !== "number" || !(f[k] >= 0)) errors.push(`FOODS[${i}] ${f.name}: bad ${k}`);
  });
  // Sanity: Atwater energy check (4/4/9) — carbs+protein alone must not exceed stated kcal by >25%.
  if (f.protein * 4 + f.carbs * 4 > f.calories * 1.25 + 10) errors.push(`FOODS ${f.name}: macros exceed calories`);
  (f.match || []).forEach((m) => {
    const k = m.toLowerCase();
    if (matched.has(k)) errors.push(`FOODS match term "${m}" used twice`);
    matched.add(k);
  });
});
// [NEW v1.3.0] flags, meds, bands, meal slots, BP categories
const FLAGS = new Set(Object.keys(d.FLAG_LABELS));
Object.keys(d.FOOD_FLAG_KEYWORDS).forEach((k) => { if (!FLAGS.has(k)) errors.push(`FOOD_FLAG_KEYWORDS: unknown flag "${k}"`); });
d.FOODS.forEach((f) => (f.flags || []).forEach((fl) => { if (!FLAGS.has(fl)) errors.push(`FOODS ${f.name}: unknown flag "${fl}"`); }));
d.FOODS.forEach((f) => { if (f.satFat * 9 > f.calories + 5) errors.push(`FOODS ${f.name}: saturated fat exceeds calories`); });
d.EASY_MEALS.forEach((m) => {
  if (!Array.isArray(m.slot) || !m.slot.length || m.slot.some((x) => !["breakfast", "lunch", "dinner"].includes(x))) errors.push(`EASY_MEALS ${m.name}: bad slot`);
  (m.flags || []).forEach((fl) => { if (!FLAGS.has(fl)) errors.push(`EASY_MEALS ${m.name}: unknown flag "${fl}"`); });
});
["breakfast", "lunch", "dinner"].forEach((slot) => {
  const n = d.EASY_MEALS.filter((m) => m.slot.includes(slot)).length;
  if (n < 3) errors.push(`meal planner: only ${n} ${slot} meals (need >= 3 for weekly variety)`);
});
const medIds = new Set();
d.MEDICATIONS.forEach((m) => {
  if (medIds.has(m.id)) errors.push(`duplicate medication id ${m.id}`);
  medIds.add(m.id);
  if (!m.advice || !m.name) errors.push(`MEDICATIONS ${m.id}: missing name/advice`);
  (m.flags || []).forEach((fl) => { if (!FLAGS.has(fl)) errors.push(`MEDICATIONS ${m.id}: unknown flag "${fl}"`); });
  (m.labs || []).forEach((l) => { if (!d.BLOOD_MARKERS[l]) errors.push(`MEDICATIONS ${m.id}: unknown lab "${l}"`); });
});
Object.entries(d.BLOOD_MARKERS).forEach(([k, v]) => {
  if (v.band && !(Array.isArray(v.band) && v.band.length === 2 && v.band[0] < v.band[1])) errors.push(`BLOOD_MARKERS ${k}: bad band`);
});
// [NEW v1.3.1] keyword hygiene + whole-word matcher regression cases (false alarms erode trust in safety warnings)
Object.entries(d.FOOD_FLAG_KEYWORDS).forEach(([flag, list]) => list.forEach((k) => {
  if (k !== k.toLowerCase() || k !== k.trim()) errors.push(`FOOD_FLAG_KEYWORDS ${flag}: "${k}" must be lowercase/trimmed`);
}));
Object.entries(d.FOOD_FLAG_EXCLUDE).forEach(([flag, list]) => {
  if (!d.FOOD_FLAG_KEYWORDS[flag]) errors.push(`FOOD_FLAG_EXCLUDE: unknown flag "${flag}"`);
  list.forEach((p) => { if (p !== p.toLowerCase()) errors.push(`FOOD_FLAG_EXCLUDE ${flag}: "${p}" must be lowercase`); });
});
const FLAG_CASES = [
  ["Extra virgin olive oil", []], ["Ginger tea", []], ["Original oatmeal", []], ["Chicken drumsticks", []], ["Apple crumble", []],
  ["Root beer", []], ["Orchard fruit mix", []], ["Tomatoes, no salt added", []], ["Decaf coffee", []], ["Red wine vinegar", []],
  ["Gin and tonic", ["alcohol"]], ["Red wine", ["alcohol"]], ["Craft beers", ["alcohol"]], ["Sardines in oil", ["calcium"]],
  ["Baby spinach", ["vitK"]], ["Brussels sprouts", ["vitK"]], ["Pink grapefruit juice", ["grapefruit"]], ["NoSalt salt alternative", ["saltsub"]],
  ["Iced latte", ["caffeine"]], ["Pepperoni pizza", ["tyramine"]], ["Miso soup", ["soy", "tyramine"]]
];
FLAG_CASES.forEach(([name, want]) => {
  const got = d.foodKeywordFlags(name).sort().join(",");
  if (got !== want.slice().sort().join(",")) errors.push(`foodKeywordFlags("${name}") = [${got}], expected [${want}]`);
});
// BP categories must classify every integer reading exactly into at least one category, first match wins
for (let sys = 70; sys <= 250; sys += 1) for (let dia = 40; dia <= 150; dia += 1) {
  if (dia >= sys) continue;
  if (!d.BP_CATEGORIES.some((c) => c.test(sys, dia))) { errors.push(`BP_CATEGORIES: ${sys}/${dia} unclassified`); sys = 999; break; }
}

d.CONDITIONS.forEach((c) => c.shopping.forEach((s) => { if (!matched.has(s.toLowerCase())) warn.push(`${c.id}: shopping "${s}" has no nutrition match (quick-log by name only)`); }));

warn.forEach((w) => console.log("warn:", w));
errors.forEach((e) => console.error("ERROR:", e));
console.log(`${d.CONDITIONS.length} conditions, ${d.FOODS.length} foods, ${Object.keys(d.BLOOD_MARKERS).length} markers — ${errors.length} error(s), ${warn.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
