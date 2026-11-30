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
  },
  {
    id: "prediabetes",
    name: "Prediabetes / Insulin Resistance",
    category: "Metabolic",
    summary: "High-fiber meals and weight management can delay or prevent progression for many people.",
    mayHelp: ["High-fiber meals, beans, vegetables, whole fruit, oats, barley, nuts, unsweetened beverages"],
    nutrients: ["Fiber", "Magnesium from legumes, nuts, seeds, greens"],
    limit: ["Sugar-sweetened drinks, frequent refined snacks, oversized ultra-processed portions"],
    limitation: "No single food reverses insulin resistance. Lifestyle changes help many people.",
    bloodMarkers: ["A1C", "Fasting glucose", "OGTT if indicated"],
    shopping: ["oats", "beans", "berries", "nuts", "vegetables"]
  },
  {
    id: "obesity",
    name: "Obesity / Excess Weight",
    category: "Metabolic",
    summary: "High-satiety, nutrient-dense meals support sustainable habits.",
    mayHelp: ["Meals built around vegetables, fruit, legumes, lean protein, whole grains, high-satiety fiber"],
    nutrients: ["Protein (fish, eggs, yogurt, tofu, beans)", "Fiber", "Adequate iron, B12, calcium, vitamin D during weight loss"],
    limit: ["Routine sugary beverages, energy-dense ultra-processed snacks, frequent oversized portions", "Crash diets and unregulated supplements"],
    limitation: "Weight is influenced by biology, medicines, sleep, and environment. Discuss behavioral treatment, medication, or surgery with a clinician when appropriate.",
    bloodMarkers: ["A1C", "Lipids", "TSH if indicated", "Vitamin D", "B12"],
    shopping: ["vegetables", "beans", "Greek yogurt", "fish", "oats"]
  },
  {
    id: "lipids",
    name: "High LDL Cholesterol / Dyslipidemia",
    category: "Cardiovascular",
    summary: "Soluble fiber and unsaturated fats improve lipid profiles for many people.",
    mayHelp: ["Oats, barley, beans, lentils, apples, citrus, nuts, seeds, plant oils"],
    nutrients: ["Soluble/viscous fiber", "Plant sterols (nuts, seeds, legumes, fortified foods)", "Omega-3-rich fish for triglycerides"],
    limit: ["Fatty/processed meats, butter, high-fat dairy, pastries, partially hydrogenated oils", "Refined carbohydrates and sugary drinks if triglycerides are high"],
    limitation: "Food can improve lipid levels. Familial or high-risk cholesterol often requires medication.",
    bloodMarkers: ["LDL-C", "HDL-C", "Triglycerides", "ApoB", "Lp(a) if indicated"],
    shopping: ["oats", "barley", "psyllium", "walnuts", "olive oil", "beans"]
  },
  {
    id: "flu_cold",
    name: "Common Cold & Flu (supportive care)",
    category: "Acute Respiratory",
    summary: "Supportive measures for comfort. These do not treat or cure viral infections.",
    mayHelp: ["Hydration (water, broths)", "Rest", "Chicken soup", "Honey for cough (adults and children >1 year)", "Vitamin C-rich foods"],
    nutrients: ["Vitamin C (citrus, kiwi, peppers, berries)", "Zinc from foods", "Fluids"],
    limit: ["Alcohol", "Dehydration", "High-dose supplements without advice"],
    limitation: "Seek medical care for high fever, difficulty breathing, or if high-risk. Antibiotics do not treat viruses.",
    bloodMarkers: ["None routine unless complications"],
    shopping: ["citrus", "chicken broth", "honey", "ginger", "garlic"]
  }
];

const BLOOD_MARKERS = {
  "LDL-C": { unit: "mg/dL", optimal: "<100", high: "≥160", note: "Lower targets for high-risk patients. Discuss with clinician." },
  "HDL-C": { unit: "mg/dL", low: "<40 (men) / <50 (women)", note: "Higher is generally better." },
  "Triglycerides": { unit: "mg/dL", optimal: "<150", high: "≥200", note: "Fasting preferred for accuracy." },
  "A1C": { unit: "%", optimal: "<5.7", high: "≥6.5", note: "Diabetes diagnostic threshold is 6.5%." },
  "Fasting glucose": { unit: "mg/dL", optimal: "<100", high: "≥126", note: "Discuss with clinician." },
  "TSH": { unit: "mIU/L", note: "Reference ranges vary; discuss with clinician." }
};

const FOODS = [
  { name: "Rolled oats (1/2 cup dry)", calories: 150, fiber: 4, protein: 5, carbs: 27, key: "soluble fiber" },
  { name: "Black beans (1/2 cup cooked)", calories: 114, fiber: 7.5, protein: 7.5, carbs: 20, key: "fiber, protein" },
  { name: "Lentils (1/2 cup cooked)", calories: 115, fiber: 8, protein: 9, carbs: 20, key: "fiber, folate" },
  { name: "Salmon (4 oz)", calories: 230, fiber: 0, protein: 25, carbs: 0, key: "omega-3" },
  { name: "Walnuts (1 oz)", calories: 185, fiber: 2, protein: 4, carbs: 4, key: "ALA" },
  { name: "Spinach (2 cups raw)", calories: 14, fiber: 1, protein: 2, carbs: 2, key: "folate, nitrates" },
  { name: "Blueberries (1 cup)", calories: 85, fiber: 4, protein: 1, carbs: 21, key: "anthocyanins" },
  { name: "Extra virgin olive oil (1 tbsp)", calories: 120, fiber: 0, protein: 0, carbs: 0, key: "monounsaturated" },
  { name: "Greek yogurt plain (1 cup)", calories: 150, fiber: 0, protein: 20, carbs: 8, key: "protein, calcium" },
  { name: "Broccoli (1 cup cooked)", calories: 55, fiber: 5, protein: 4, carbs: 11, key: "fiber, C" },
  { name: "Avocado (1/2)", calories: 120, fiber: 5, protein: 1, carbs: 6, key: "monounsaturated, potassium" },
  { name: "Almonds (1 oz)", calories: 164, fiber: 3.5, protein: 6, carbs: 6, key: "vitamin E, magnesium" },
  { name: "Chia seeds (1 tbsp)", calories: 60, fiber: 5, protein: 2, carbs: 5, key: "ALA, fiber" },
  { name: "Sweet potato (1 medium)", calories: 103, fiber: 4, protein: 2, carbs: 24, key: "beta-carotene, fiber" },
  { name: "Banana (1 medium)", calories: 105, fiber: 3, protein: 1, carbs: 27, key: "potassium" },
  { name: "Apple (1 medium)", calories: 95, fiber: 4, protein: 0, carbs: 25, key: "fiber" }
];

const RECIPES = [
  {
    name: "Simple Overnight Oats",
    conditions: ["t2d", "lipids", "prediabetes", "cad"],
    ingredients: ["1/2 cup rolled oats", "1/2 cup milk or fortified plant milk", "1 tbsp chia or ground flax", "Handful of berries"],
    steps: ["Mix oats, milk, and seeds. Refrigerate overnight.", "Top with berries and nuts in the morning."],
    ratio: "High fiber, moderate protein"
  },
  {
    name: "Mediterranean Bean Salad",
    conditions: ["cad", "htn", "t2d", "obesity"],
    ingredients: ["1 can beans (rinsed)", "Chopped cucumber, tomato, red onion", "Olive oil + lemon", "Herbs"],
    steps: ["Combine beans and vegetables.", "Dress with olive oil and lemon."],
    ratio: "High fiber + plant protein"
  }
];

const PLATE_RATIOS = {
  standard: {
    name: "Simple Daily Plate",
    description: "Half non-starchy vegetables, one-quarter protein, one-quarter high-fiber carbohydrate, plus a modest amount of unsaturated fat.",
    visual: "½ vegetables | ¼ protein | ¼ fiber-rich carb + small healthy fat"
  },
  fiberGoal: "Aim for ~25–38 g fiber/day from food (gradual increase).",
  omegaNote: "Prioritize fatty fish 1–2 times/week or plant ALA sources.",
  sodiumNote: "Most adults benefit from <2300 mg sodium/day; lower if advised."
};

const TEST_SCHEDULE = {
  t2d: [
    { test: "A1C", frequency: "Every 3 months if not at goal; every 6 months if stable", note: "Discuss with clinician" },
    { test: "Lipid panel", frequency: "At diagnosis, then periodically", note: "More often if on therapy" }
  ],
  htn: [
    { test: "Basic metabolic panel", frequency: "At least annually", note: "More often on certain meds" }
  ],
  lipids: [
    { test: "Lipid panel", frequency: "Every 4–12 weeks after starting or changing therapy, then periodically", note: "Individualized" }
  ],
  default: [
    { test: "Lipid panel", frequency: "Every 1–5 years depending on age and risk", note: "Discuss with clinician" },
    { test: "A1C or glucose", frequency: "Every 1–3 years if at risk", note: "Individualized" }
  ]
};

if (typeof module !== "undefined") {
  module.exports = { CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, PLATE_RATIOS, TEST_SCHEDULE };
}