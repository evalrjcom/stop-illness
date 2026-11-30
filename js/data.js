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
  "A1C": { unit: "%", optimal: "<5.7", high: "≥6.5", note: "Diabetes diagnostic threshold is 6.5%." }
};

const FOODS = [
  { name: "Rolled oats (1/2 cup dry)", calories: 150, fiber: 4, protein: 5, carbs: 27, key: "soluble fiber" },
  { name: "Black beans (1/2 cup cooked)", calories: 114, fiber: 7.5, protein: 7.5, carbs: 20, key: "fiber, protein" },
  { name: "Salmon (4 oz)", calories: 230, fiber: 0, protein: 25, carbs: 0, key: "omega-3" }
];

const RECIPES = [];
const PLATE_RATIOS = { standard: { name: "Simple Daily Plate", description: "Half vegetables, quarter protein, quarter fiber-rich carb.", visual: "½ veg | ¼ protein | ¼ fiber carb" }, fiberGoal: "25–38 g fiber/day", omegaNote: "Fatty fish 1–2×/week", sodiumNote: "<2300 mg sodium/day" };
const TEST_SCHEDULE = { default: [{ test: "Lipid panel", frequency: "Every 1–5 years", note: "Discuss with clinician" }] };

// Superfoods associated with Dr. William Li (Eat to Beat Disease) — educational only
const SUPERFOODS_LI = [
  { name: "Green tea", benefit: "Catechins (EGCG); supports metabolic and cellular health", conditions: ["cad", "t2d", "obesity", "lipids"] },
  { name: "Coffee", benefit: "Polyphenols; associated with lower risk of several chronic conditions in observational data", conditions: ["t2d", "lipids", "depression"] },
  { name: "Dark chocolate (70%+)", benefit: "Flavanols; supports vascular function", conditions: ["cad", "htn", "lipids"] },
  { name: "Blueberries", benefit: "Anthocyanins; antioxidant and vascular support", conditions: ["cad", "t2d", "oa", "depression"] },
  { name: "Strawberries", benefit: "Ellagic acid and vitamin C", conditions: ["cad", "t2d", "obesity"] },
  { name: "Walnuts", benefit: "Omega-3 ALA, polyphenols", conditions: ["cad", "lipids", "depression", "obesity"] },
  { name: "Extra virgin olive oil", benefit: "Oleocanthal and monounsaturated fats; Mediterranean pattern staple", conditions: ["cad", "htn", "t2d", "oa", "masld"] },
  { name: "Tomatoes (cooked)", benefit: "Lycopene; better absorbed with fat", conditions: ["cad"] },
  { name: "Broccoli and cruciferous vegetables", benefit: "Sulforaphane and fiber", conditions: ["cad", "t2d", "obesity", "constipation"] },
  { name: "Garlic", benefit: "Allicin and sulfur compounds", conditions: ["cad", "htn", "flu_cold"] },
  { name: "Ginger", benefit: "Gingerols; anti-inflammatory compounds", conditions: ["oa", "flu_cold"] },
  { name: "Turmeric (with black pepper/fat)", benefit: "Curcumin; studied for inflammation", conditions: ["oa", "cad"] },
  { name: "Mushrooms (shiitake, maitake, etc.)", benefit: "Beta-glucans and other bioactive compounds", conditions: ["flu_cold"] },
  { name: "Salmon and other fatty fish", benefit: "Omega-3 EPA/DHA", conditions: ["cad", "lipids", "depression", "oa"] },
  { name: "Sardines", benefit: "Omega-3, calcium (with bones), vitamin D", conditions: ["cad", "osteo", "lipids"] },
  { name: "Beans and lentils", benefit: "Fiber, plant protein, resistant starch", conditions: ["t2d", "htn", "lipids", "obesity", "constipation"] },
  { name: "Soy foods (tofu, edamame)", benefit: "Isoflavones and complete plant protein", conditions: ["cad", "t2d", "osteo"] },
  { name: "Flaxseed (ground)", benefit: "ALA and lignans", conditions: ["cad", "lipids", "pcos"] },
  { name: "Kiwi", benefit: "Vitamin C, fiber, actinidin", conditions: ["constipation"] },
  { name: "Pomegranate", benefit: "Punicalagins and ellagitannins", conditions: ["cad", "htn"] }
];

const INFLAMMATION = {
  avoid: [
    "Ultra-processed snacks and ready meals",
    "Sugar-sweetened beverages",
    "Trans fats and partially hydrogenated oils",
    "Deep-fried foods",
    "Processed meats (sausage, bacon, deli meats)",
    "Excessive alcohol",
    "Refined carbohydrates in large amounts"
  ],
  eatWithMeals: [
    "Fatty fish or plant omega-3 sources",
    "Colorful vegetables and berries",
    "Extra virgin olive oil",
    "Nuts or seeds",
    "Beans, lentils, or other legumes",
    "Herbs and spices (turmeric, ginger, garlic, herbs)"
  ]
};

const EASY_MEALS = [
  {
    name: "Overnight Oats with Berries",
    conditions: ["t2d", "prediabetes", "lipids", "cad", "obesity", "pcos", "constipation"],
    ingredients: ["½ cup rolled oats", "½ cup milk or fortified plant milk", "1 tbsp chia or flax", "Handful of berries", "Optional cinnamon"],
    steps: ["Mix oats, milk, and seeds. Refrigerate overnight.", "Top with berries in the morning."],
    time: "5 min prep"
  },
  {
    name: "Bean and Vegetable Bowl",
    conditions: ["t2d", "htn", "cad", "obesity", "lipids", "pcos", "constipation", "masld"],
    ingredients: ["1 cup cooked beans or lentils", "2 cups mixed vegetables", "1 tbsp olive oil", "Lemon, herbs, garlic"],
    steps: ["Warm beans and vegetables.", "Dress with olive oil, lemon, and herbs."],
    time: "15 min"
  },
  {
    name: "Baked Salmon with Greens",
    conditions: ["cad", "lipids", "depression", "oa", "htn", "obesity"],
    ingredients: ["4 oz salmon", "2 cups leafy greens or broccoli", "1 tbsp olive oil", "Lemon, garlic, herbs"],
    steps: ["Season salmon. Bake at 400°F for 12–15 min.", "Sauté or roast greens with olive oil."],
    time: "20 min"
  },
  {
    name: "Greek Yogurt Berry Bowl",
    conditions: ["t2d", "obesity", "osteo", "gout", "constipation"],
    ingredients: ["1 cup plain Greek yogurt", "Handful of berries", "1 tbsp nuts or seeds", "Optional cinnamon"],
    steps: ["Combine yogurt and toppings."],
    time: "3 min"
  },
  {
    name: "Lentil Soup",
    conditions: ["t2d", "htn", "anemia", "constipation", "obesity", "pcos", "cad"],
    ingredients: ["1 cup dry lentils", "Onion, carrot, celery (optional)", "Garlic, herbs, low-sodium broth", "Olive oil"],
    steps: ["Sauté aromatics in olive oil.", "Add lentils and broth. Simmer until soft."],
    time: "40 min"
  },
  {
    name: "Avocado and Egg on Whole Grain",
    conditions: ["htn", "lipids", "depression", "obesity", "cad"],
    ingredients: ["1–2 eggs", "½ avocado", "1 slice whole-grain or gluten-free bread", "Spinach or tomato"],
    steps: ["Cook eggs. Mash avocado on toast. Add vegetables."],
    time: "10 min"
  },
  {
    name: "Vegetable Stir-fry with Tofu or Chicken",
    conditions: ["t2d", "obesity", "htn", "pcos", "oa", "masld"],
    ingredients: ["Firm tofu or chicken", "Mixed non-starchy vegetables", "Garlic, ginger, low-sodium soy or coconut aminos", "Olive or sesame oil"],
    steps: ["Stir-fry protein and vegetables over medium-high heat.", "Season with garlic, ginger, and a small amount of sauce."],
    time: "20 min"
  }
];

if (typeof module !== "undefined") {
  module.exports = { CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, PLATE_RATIOS, TEST_SCHEDULE, INFLAMMATION, EASY_MEALS, SUPERFOODS_LI };
}