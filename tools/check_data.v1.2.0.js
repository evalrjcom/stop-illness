#!/usr/bin/env node
// check_data.v1.2.0.js — referential-integrity checks for js/data.v1.2.0.js
// Usage: node tools/check_data.v1.2.0.js   (exit code 1 on any error; suitable for CI)
"use strict";
const path = require("path");
const d = require(path.join(__dirname, "..", "js", "data.v1.2.0.js"));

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
  ["calories", "fiber", "protein", "carbs"].forEach((k) => {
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
d.CONDITIONS.forEach((c) => c.shopping.forEach((s) => { if (!matched.has(s.toLowerCase())) warn.push(`${c.id}: shopping "${s}" has no nutrition match (quick-log by name only)`); }));

warn.forEach((w) => console.log("warn:", w));
errors.forEach((e) => console.error("ERROR:", e));
console.log(`${d.CONDITIONS.length} conditions, ${d.FOODS.length} foods, ${Object.keys(d.BLOOD_MARKERS).length} markers — ${errors.length} error(s), ${warn.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
