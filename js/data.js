// Food as Medicine Companion - Knowledge Base
// Synthesized from evidence-based guidance. Foods support health; they do not cure or replace medical care.

const CONDITIONS = [
  {
    id: "cad",
    name: "Cardiovascular Disease / Coronary Artery Disease",
    category: "Cardiovascular",
    summary: "Endothelial health, lipids, and inflammation are influenced by overall dietary pattern.",
    mayHelp: ["Mediterranean-style pattern", "Vegetables, fruit, beans, lentils, oats, barley", "Nuts, seeds, olive oil, fish"],
    nutrients: ["Soluble fiber (oats, barley, beans)", "Omega-3 (salmon, sardines, walnuts, chia)", "Potassium, magnesium, folate from plants"],
    limit: ["Butter, fatty/processed meats, deep-fried foods, trans fats, sugary drinks", "Excess sodium"],
    limitation: "Supports risk reduction. Does not clear blocked arteries or replace statins, BP treatment, antiplatelets, or urgent care.",
    bloodMarkers: ["LDL-C", "HDL-C", "Triglycerides", "ApoB", "hs-CRP", "A1C"],
    shopping: ["oats", "barley", "walnuts", "extra virgin olive oil", "salmon", "beans"]
  },
  {
    id: "htn",
    name: "High Blood Pressure",
    category: "Cardiovascular",
    summary: "DASH-style pattern and potassium/magnesium adequacy support blood pressure control.",
    mayHelp: ["DASH pattern: vegetables, fruit, beans, whole grains, low-fat dairy or fortified alternatives, nuts"],
    nutrients: ["Potassium (potatoes, beans, leafy greens, fruit)", "Magnesium (nuts, seeds, whole grains)", "Calcium (yogurt, fortified drinks, tofu)"],
    limit: ["High-sodium restaurant meals, deli meats, instant noodles, canned soups, salty snacks", "Potassium salt substitutes without advice"],
    limitation: "Pattern, not a replacement for prescribed BP treatment. Potassium can be unsafe with kidney disease or certain medicines.",
    bloodMarkers: ["Blood pressure", "Sodium", "Potassium", "eGFR"],
    shopping: ["leafy greens", "beans", "bananas", "potatoes", "unsalted nuts", "yogurt"]
  },
  {
    id: "t2d",
    name: "Type 2 Diabetes",
    category: "Metabolic",
    summary: "Fiber-rich whole foods and consistent carbohydrate distribution support glucose management.",
    mayHelp: ["Non-starchy vegetables, whole fruit, legumes, intact whole grains, nuts, seeds, fish, protein foods"],
    nutrients: ["Fiber (beans, oats, vegetables)", "Magnesium (nuts, seeds, greens)", "Protein adequacy"],
    limit: ["Sweetened drinks, juice, sweets, refined grains, heavily processed snacks"],
    limitation: "ADA does not recommend herbs or micronutrient supplements (cinnamon, chromium, magnesium) specifically for glycemic benefit without another indication. Medication and monitoring remain essential.",
    bloodMarkers: ["A1C", "Fasting glucose", "Fasting insulin", "Lipids"],
    shopping: ["beans", "lentils", "oats", "non-starchy vegetables", "nuts", "berries"]
  }
];

const BLOOD_MARKERS = {
  "LDL-C": { unit: "mg/dL", optimal: "<100", high: "≥160", note: "Lower targets for high-risk patients. Discuss with clinician." },
  "A1C": { unit: "%", optimal: "<5.7", high: "≥6.5", note: "Diabetes diagnostic threshold is 6.5%. Discuss with clinician." }
};

const FOODS = [
  { name: "Rolled oats (1/2 cup dry)", calories: 150, fiber: 4, protein: 5, carbs: 27, key: "soluble fiber" },
  { name: "Black beans (1/2 cup cooked)", calories: 114, fiber: 7.5, protein: 7.5, carbs: 20, key: "fiber, protein" },
  { name: "Salmon (4 oz)", calories: 230, fiber: 0, protein: 25, carbs: 0, key: "omega-3" }
];

const RECIPES = [
  {
    name: "Simple Overnight Oats",
    conditions: ["t2d", "lipids", "prediabetes"],
    ingredients: ["1/2 cup rolled oats", "1/2 cup milk", "1 tbsp chia", "Berries"],
    steps: ["Mix and refrigerate overnight.", "Top with berries."],
    ratio: "High fiber"
  }
];

const PLATE_RATIOS = {
  standard: {
    name: "Simple Daily Plate",
    description: "Half non-starchy vegetables, one-quarter protein, one-quarter high-fiber carbohydrate.",
    visual: "½ vegetables | ¼ protein | ¼ fiber-rich carb"
  },
  fiberGoal: "Aim for ~25–38 g fiber/day from food.",
  omegaNote: "Prioritize fatty fish 1–2 times/week.",
  sodiumNote: "Most adults benefit from <2300 mg sodium/day."
};

const TEST_SCHEDULE = {
  t2d: [
    { test: "A1C", frequency: "Every 3 months if not at goal; every 6 months if stable", note: "Discuss with clinician" }
  ],
  default: [
    { test: "Lipid panel", frequency: "Every 1–5 years depending on age and risk", note: "Discuss with clinician" }
  ]
};

if (typeof module !== "undefined") {
  module.exports = { CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, PLATE_RATIOS, TEST_SCHEDULE };
}