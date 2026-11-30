// Food as Medicine Companion - Knowledge Base - data.v1.2.0.js
// v1.2.0: no data changes (version bumped with the release; see README changelog).
// Synthesized from evidence-based guidance. Foods support health; they do not cure or replace medical care.
//
// v1.1.0 CHANGES (audit):
//  - [FIX] SUPERFOODS_LI and EASY_MEALS referenced 12 condition ids (obesity, lipids, prediabetes, pcos,
//          oa, masld, depression, osteo, constipation, flu_cold, anemia, gout) that did not exist in
//          CONDITIONS. All 12 are now defined, so every reference resolves (checked by tools/check_data.v1.2.0.js).
//  - [FIX] "Blood pressure" was listed as a blood marker with no unit/range; split into Systolic/Diastolic BP.
//  - [FIX] BLOOD_MARKERS only defined 2 of the ~20 markers referenced by conditions -> no units/ranges shown.
//  - [FIX] FOODS had 3 items, so the food logger was nearly unusable; expanded to 34 with USDA-based values
//          and a `match` list that links shopping items to real nutrition data (quick-log no longer invents 100 kcal).
//  - [FIX] TEST_SCHEDULE only had a generic lipid entry; now keyed by condition with typical guideline intervals.
//  - [NEW] DATA_VERSION, FIBER_GOAL constants; all tables frozen to prevent accidental runtime mutation.

const DATA_VERSION = "1.2.0";

const CONDITIONS = [
  {
    id: "cad",
    name: "Cardiovascular Disease / Coronary Artery Disease",
    category: "Cardiovascular",
    summary: "Endothelial health, lipids, and inflammation are influenced by overall dietary pattern.",
    mayHelp: ["Mediterranean-style pattern", "Vegetables, fruit, beans, lentils, oats, barley", "Nuts, seeds, olive oil, fish"],
    nutrients: ["Soluble fiber (oats, barley, beans)", "Omega-3 (salmon, sardines, walnuts, chia)", "Potassium, magnesium, folate from plants"],
    limit: ["Butter, fatty/processed meats, deep-fried foods, trans fats, sugary drinks", "Excess sodium"],
    limitation: "Supports risk reduction. Does not clear blocked arteries or replace statins, BP treatment, antiplatelets, or urgent care. Chest pain or pressure is an emergency.",
    bloodMarkers: ["LDL-C", "HDL-C", "Triglycerides", "ApoB", "hs-CRP", "A1C"],
    shopping: ["oats", "barley", "walnuts", "extra virgin olive oil", "salmon", "beans"]
  },
  {
    id: "htn",
    name: "High Blood Pressure",
    category: "Cardiovascular",
    summary: "DASH-style pattern and potassium/magnesium adequacy support blood pressure control.",
    mayHelp: ["DASH pattern: vegetables, fruit, beans, whole grains, low-fat dairy or fortified alternatives, nuts", "Cooking at home to control sodium"],
    nutrients: ["Potassium (potatoes, beans, leafy greens, fruit)", "Magnesium (nuts, seeds, whole grains)", "Calcium (yogurt, fortified drinks, tofu)"],
    limit: ["High-sodium restaurant meals, deli meats, instant noodles, canned soups, salty snacks", "Potassium salt substitutes without advice", "Alcohol"],
    limitation: "Pattern, not a replacement for prescribed BP treatment. Potassium can be unsafe with kidney disease or certain medicines (e.g. ACE inhibitors, ARBs, spironolactone).",
    // [FIX] "Blood pressure" -> two numeric markers so values can be logged and compared.
    bloodMarkers: ["Systolic BP", "Diastolic BP", "Sodium", "Potassium", "eGFR"],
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
    limitation: "ADA does not recommend herbs or micronutrient supplements (cinnamon, chromium, magnesium) specifically for glycemic benefit without another indication. Medication and monitoring remain essential; diet changes can cause lows if you take insulin or sulfonylureas.",
    bloodMarkers: ["A1C", "Fasting glucose", "Fasting insulin", "LDL-C", "Triglycerides", "eGFR"],
    shopping: ["beans", "lentils", "oats", "non-starchy vegetables", "nuts", "berries"]
  },
  // ---- [NEW v1.1.0] conditions that were already referenced elsewhere in the data but missing ----
  {
    id: "prediabetes",
    name: "Prediabetes",
    category: "Metabolic",
    summary: "In the Diabetes Prevention Program, ~7% weight loss plus 150 min/week of activity cut progression to diabetes by more than half.",
    mayHelp: ["Fiber-rich, minimally processed foods", "Protein and vegetables at each meal", "Regular physical activity"],
    nutrients: ["Fiber (beans, oats, vegetables)", "Protein (fish, yogurt, legumes, eggs)"],
    limit: ["Sugar-sweetened drinks and juice", "Refined grains and sweets", "Large portions of ultra-processed snacks"],
    limitation: "Lifestyle change lowers but does not remove risk. Yearly A1C or glucose testing is still recommended.",
    bloodMarkers: ["A1C", "Fasting glucose", "Triglycerides"],
    shopping: ["beans", "oats", "berries", "non-starchy vegetables", "nuts", "plain Greek yogurt"]
  },
  {
    id: "lipids",
    name: "High Cholesterol / Triglycerides",
    category: "Cardiovascular",
    summary: "Soluble fiber and swapping saturated for unsaturated fats lower LDL; cutting added sugar and alcohol lowers triglycerides.",
    mayHelp: ["Oats, barley, beans (soluble fiber)", "Nuts, olive oil, fatty fish in place of butter and fatty meats", "Soy foods"],
    nutrients: ["Soluble fiber 5–10 g/day", "Omega-3 fats (fish, walnuts, flax)", "Plant sterols/stanols (fortified foods, ~2 g/day)"],
    limit: ["Saturated fat (butter, fatty meats, coconut oil in large amounts)", "Trans fats", "Added sugars and alcohol (raise triglycerides)"],
    limitation: "Diet typically lowers LDL modestly and does not replace statins or other medicines when indicated. Supplements such as red yeast rice vary in content and can interact with medicines.",
    bloodMarkers: ["Total cholesterol", "LDL-C", "HDL-C", "Triglycerides", "ApoB"],
    shopping: ["oats", "barley", "beans", "walnuts", "ground flaxseed", "salmon"]
  },
  {
    id: "obesity",
    name: "Weight Management / Obesity",
    category: "Metabolic",
    summary: "Losing 5–10% of body weight improves blood pressure, glucose, and lipids; fiber and protein help with fullness.",
    mayHelp: ["Half-plate non-starchy vegetables", "Protein at each meal", "Minimally processed, high-fiber foods", "Water instead of sugary drinks"],
    nutrients: ["Fiber", "Protein (to preserve muscle during weight loss)"],
    limit: ["Sugar-sweetened beverages", "Ultra-processed snacks and fast food", "Alcohol"],
    limitation: "Medicines and bariatric surgery are evidence-based options alongside diet. Very-low-calorie diets need medical supervision.",
    bloodMarkers: ["A1C", "Fasting glucose", "Triglycerides", "HDL-C", "ALT"],
    shopping: ["non-starchy vegetables", "beans", "plain Greek yogurt", "eggs", "berries", "oats"]
  },
  {
    id: "pcos",
    name: "Polycystic Ovary Syndrome (PCOS)",
    category: "Metabolic / Hormonal",
    summary: "Insulin resistance is common in PCOS; the same fiber-rich, minimally processed pattern used for prediabetes applies.",
    mayHelp: ["Legumes, vegetables, whole grains", "Protein and healthy fats at meals", "Regular physical activity"],
    nutrients: ["Fiber", "Omega-3 fats", "Protein"],
    limit: ["Sugar-sweetened drinks", "Refined grains and sweets"],
    limitation: "Diet supports metabolic health but does not treat PCOS itself. Evidence for inositol and other supplements is mixed; discuss with your clinician.",
    bloodMarkers: ["A1C", "Fasting glucose", "Triglycerides", "HDL-C"],
    shopping: ["beans", "lentils", "salmon", "leafy greens", "berries", "nuts"]
  },
  {
    id: "masld",
    name: "Fatty Liver (MASLD)",
    category: "Liver",
    summary: "Losing 7–10% of body weight reduces liver fat and inflammation; a Mediterranean pattern is the best-studied diet.",
    mayHelp: ["Mediterranean-style pattern", "Vegetables, legumes, fish, olive oil", "Coffee (linked to lower fibrosis risk in observational studies)"],
    nutrients: ["Fiber", "Omega-3 fats", "Unsaturated fats in place of saturated"],
    limit: ["Sugar-sweetened drinks and added fructose", "Alcohol", "Ultra-processed foods"],
    limitation: "Liver scarring (fibrosis) needs medical assessment (e.g. FIB-4, elastography). Approved medicines exist for some stages.",
    bloodMarkers: ["ALT", "AST", "Platelets", "A1C", "Triglycerides"],
    shopping: ["extra virgin olive oil", "non-starchy vegetables", "beans", "walnuts", "salmon", "coffee"]
  },
  {
    id: "oa",
    name: "Osteoarthritis",
    category: "Musculoskeletal",
    summary: "Weight loss reduces load on knees and hips; an anti-inflammatory pattern may help symptoms.",
    mayHelp: ["Mediterranean-style pattern", "Fatty fish", "Vegetables and berries"],
    nutrients: ["Omega-3 fats", "Vitamin D adequacy", "Protein for muscle strength"],
    limit: ["Ultra-processed foods", "Sugar-sweetened drinks"],
    limitation: "Diet does not rebuild cartilage. Glucosamine, chondroitin, and turmeric show inconsistent benefit; turmeric can interact with blood thinners.",
    bloodMarkers: ["hs-CRP", "25-OH Vitamin D"],
    shopping: ["salmon", "extra virgin olive oil", "berries", "leafy greens", "walnuts", "ginger"]
  },
  {
    id: "osteo",
    name: "Osteoporosis / Bone Health",
    category: "Musculoskeletal",
    summary: "Adequate calcium, vitamin D, and protein support bone; food sources of calcium are preferred over supplements.",
    mayHelp: ["Dairy or calcium-fortified alternatives", "Calcium-set tofu, sardines with bones", "Leafy greens (kale, bok choy)"],
    nutrients: ["Calcium ~1,000–1,200 mg/day (age/sex dependent)", "Vitamin D 600–800 IU/day", "Protein"],
    limit: ["Excess alcohol", "Very high sodium", "Smoking (non-food, but major risk)"],
    limitation: "Does not replace prescribed bone medicines. Calcium supplements beyond need may raise kidney stone risk.",
    bloodMarkers: ["25-OH Vitamin D", "Calcium"],
    shopping: ["yogurt", "sardines", "tofu", "leafy greens", "fortified plant milk", "almonds"]
  },
  {
    id: "depression",
    name: "Depression / Mood Support",
    category: "Mental Health",
    summary: "In trials such as SMILES, a Mediterranean-style diet added to usual care improved depressive symptoms.",
    mayHelp: ["Mediterranean-style pattern", "Fatty fish", "Beans, vegetables, whole grains", "Regular meals"],
    nutrients: ["Omega-3 fats", "Folate, B12", "Vitamin D adequacy"],
    limit: ["Ultra-processed foods", "Alcohol (worsens mood and sleep)"],
    limitation: "Diet is an add-on, not a replacement for therapy or medication. If you have thoughts of harming yourself, call or text 988 (US) or your local emergency number.",
    bloodMarkers: ["Vitamin B12", "Folate", "25-OH Vitamin D", "TSH"],
    shopping: ["salmon", "beans", "leafy greens", "walnuts", "berries", "extra virgin olive oil"]
  },
  {
    id: "constipation",
    name: "Constipation",
    category: "Digestive",
    summary: "Raising fiber gradually with enough fluid helps; kiwifruit, prunes, and psyllium have trial evidence.",
    mayHelp: ["2 kiwifruit daily", "Prunes", "Oats, beans, ground flaxseed", "Plenty of water"],
    nutrients: ["Fiber 25–38 g/day (increase slowly)", "Fluids"],
    limit: ["Very low-fiber, highly processed diets"],
    limitation: "See a clinician for blood in stool, unexplained weight loss, severe pain, or a new change in bowel habits after age 45–50.",
    bloodMarkers: [],
    shopping: ["kiwi", "prunes", "oats", "beans", "ground flaxseed", "psyllium"]
  },
  {
    id: "anemia",
    name: "Iron-Deficiency Anemia",
    category: "Blood",
    summary: "Heme iron (meat, fish) is best absorbed; plant iron absorbs better with vitamin C and away from tea, coffee, and calcium.",
    mayHelp: ["Lean meat, fish, poultry", "Beans, lentils, tofu, fortified cereal with citrus or peppers", "Tea/coffee between meals rather than with them"],
    nutrients: ["Iron", "Vitamin C (to aid absorption)", "B12 and folate"],
    limit: ["Tea, coffee, or calcium supplements taken with iron-rich meals"],
    limitation: "The cause (e.g. blood loss) must be found. Do not take iron supplements without testing; excess iron is harmful.",
    bloodMarkers: ["Hemoglobin", "Ferritin", "Vitamin B12", "Folate"],
    shopping: ["lentils", "beans", "spinach", "fortified cereal", "citrus fruit", "sardines"]
  },
  {
    id: "gout",
    name: "Gout / High Uric Acid",
    category: "Metabolic",
    summary: "Limiting alcohol, sugary drinks, and organ meats lowers uric acid; low-fat dairy and coffee are associated with lower risk.",
    mayHelp: ["Low-fat dairy", "Vegetables and legumes (plant purines are not a concern)", "Water", "Cherries (observational evidence)"],
    nutrients: ["Hydration", "Vitamin C from food"],
    limit: ["Beer and spirits", "Sugar-sweetened drinks / high-fructose corn syrup", "Organ meats, large portions of red meat and some shellfish"],
    limitation: "Urate-lowering medicine is the main treatment for recurrent gout; a common target is uric acid below 6 mg/dL.",
    bloodMarkers: ["Uric acid", "eGFR"],
    shopping: ["low-fat yogurt", "cherries", "coffee", "non-starchy vegetables", "beans", "low-fat milk"]
  },
  {
    id: "flu_cold",
    name: "Flu / Common Cold (supportive care)",
    category: "Infection",
    summary: "Fluids, warm broth, rest, and easy-to-eat foods support recovery; no food cures a viral infection.",
    mayHelp: ["Fluids and warm broth", "Honey for cough (adults and children 1 year and older only)", "Soft fruit, soups, yogurt"],
    nutrients: ["Fluids and electrolytes", "Vitamin C and zinc from food"],
    limit: ["Alcohol", "Honey for infants under 1 year (botulism risk)"],
    limitation: "Flu antivirals work best when started within 48 hours, especially for high-risk people. Seek care for trouble breathing, chest pain, confusion, dehydration, or symptoms that improve then worsen.",
    bloodMarkers: [],
    shopping: ["low-sodium broth", "honey", "citrus fruit", "ginger", "garlic", "herbal tea"]
  }
];

// [FIX] Previously only LDL-C and A1C existed. Ranges are typical US adult reference values;
// individual labs and clinicians may use different cut-offs. Ranges are shown, never used to diagnose.
const BLOOD_MARKERS = {
  "LDL-C":            { unit: "mg/dL", range: "Optimal <100 · High ≥160", note: "Lower targets for high-risk patients. Discuss with clinician." },
  "HDL-C":            { unit: "mg/dL", range: "Low <40 (men) / <50 (women)", note: "Higher is generally favorable." },
  "Total cholesterol":{ unit: "mg/dL", range: "Desirable <200 · High ≥240", note: "" },
  "Triglycerides":    { unit: "mg/dL", range: "Normal <150 · High ≥200", note: "Sensitive to alcohol, sugar, and recent meals." },
  "ApoB":             { unit: "mg/dL", range: "Targets vary by risk", note: "Often more informative than LDL-C when triglycerides are high." },
  "hs-CRP":           { unit: "mg/L",  range: "Lower risk <1 · Higher risk >3", note: "Rises temporarily with any infection or injury." },
  "A1C":              { unit: "%",     range: "Normal <5.7 · Prediabetes 5.7–6.4 · Diabetes ≥6.5", note: "Diabetes diagnostic threshold is 6.5%." },
  "Fasting glucose":  { unit: "mg/dL", range: "Normal 70–99 · Prediabetes 100–125 · Diabetes ≥126", note: "" },
  "Fasting insulin":  { unit: "µIU/mL",range: "Lab-specific", note: "Not standardized; interpret with a clinician." },
  "Systolic BP":      { unit: "mmHg",  range: "Normal <120 · Stage 1 HTN 130–139 · Stage 2 ≥140", note: "Use averaged home readings." },
  "Diastolic BP":     { unit: "mmHg",  range: "Normal <80 · Stage 1 HTN 80–89 · Stage 2 ≥90", note: "" },
  "Sodium":           { unit: "mmol/L",range: "About 135–145", note: "Blood sodium does not reflect dietary salt intake." },
  "Potassium":        { unit: "mmol/L",range: "About 3.5–5.0", note: "High potassium can be dangerous with kidney disease." },
  "eGFR":             { unit: "mL/min/1.73m²", range: "≥90 normal · <60 for 3+ months suggests CKD", note: "" },
  "ALT":              { unit: "U/L",   range: "Lab-specific", note: "Can be normal even with fatty liver." },
  "AST":              { unit: "U/L",   range: "Lab-specific", note: "" },
  "Platelets":        { unit: "×10³/µL", range: "About 150–400", note: "Used with ALT/AST/age in the FIB-4 liver score." },
  "Hemoglobin":       { unit: "g/dL",  range: "About 12–15.5 (women) / 13.5–17.5 (men)", note: "" },
  "Ferritin":         { unit: "ng/mL", range: "<30 commonly suggests low iron stores", note: "Can be falsely normal during inflammation." },
  "Vitamin B12":      { unit: "pg/mL", range: "<200 low", note: "Long-term metformin use can lower B12." },
  "Folate":           { unit: "ng/mL", range: "Lab-specific", note: "" },
  "25-OH Vitamin D":  { unit: "ng/mL", range: "<20 deficient · ≥20 adequate for most", note: "" },
  "TSH":              { unit: "mIU/L", range: "About 0.4–4.0", note: "Thyroid problems can mimic low mood." },
  "Calcium":          { unit: "mg/dL", range: "About 8.5–10.2", note: "Blood calcium does not reflect bone calcium." },
  "Uric acid":        { unit: "mg/dL", range: "Gout treatment target often <6", note: "" }
};

// [FIX] Expanded from 3 items. Approximate values from USDA FoodData Central; brands and preparation vary.
// `match` links CONDITIONS[].shopping terms to a food so quick-log records real nutrition.
const FOODS = [
  { name: "Rolled oats (1/2 cup dry)",            calories: 150, fiber: 4,   protein: 5,   carbs: 27, key: "soluble fiber",  match: ["oats"] },
  { name: "Pearled barley (1 cup cooked)",        calories: 193, fiber: 6,   protein: 3.6, carbs: 44, key: "beta-glucan",    match: ["barley"] },
  { name: "Brown rice (1 cup cooked)",            calories: 248, fiber: 3.2, protein: 5.5, carbs: 52, key: "whole grain",    match: [] },
  { name: "Whole-wheat bread (1 slice)",          calories: 81,  fiber: 1.9, protein: 3.9, carbs: 14, key: "whole grain",    match: [] },
  { name: "Black beans (1/2 cup cooked)",         calories: 114, fiber: 7.5, protein: 7.5, carbs: 20, key: "fiber, protein", match: ["beans"] },
  { name: "Lentils (1/2 cup cooked)",             calories: 115, fiber: 7.8, protein: 9,   carbs: 20, key: "fiber, iron",    match: ["lentils"] },
  { name: "Edamame (1/2 cup shelled)",            calories: 94,  fiber: 4,   protein: 9.2, carbs: 7,  key: "soy protein",    match: [] },
  { name: "Firm tofu, calcium-set (3 oz)",        calories: 122, fiber: 2,   protein: 14.7,carbs: 2.4,key: "calcium, protein", match: ["tofu"] },
  { name: "Salmon (4 oz cooked)",                 calories: 233, fiber: 0,   protein: 25,  carbs: 0,  key: "omega-3",        match: ["salmon"] },
  { name: "Sardines in oil, drained (1 can, 92 g)", calories: 191, fiber: 0, protein: 23,  carbs: 0,  key: "omega-3, calcium", match: ["sardines"] },
  { name: "Chicken breast (4 oz roasted)",        calories: 187, fiber: 0,   protein: 35,  carbs: 0,  key: "lean protein",   match: [] },
  { name: "Egg (1 large)",                        calories: 72,  fiber: 0,   protein: 6.3, carbs: 0.4,key: "protein",        match: ["eggs"] },
  { name: "Plain Greek yogurt, nonfat (6 oz)",    calories: 100, fiber: 0,   protein: 17,  carbs: 6,  key: "protein, calcium", match: ["plain Greek yogurt", "yogurt", "low-fat yogurt"] },
  { name: "Low-fat milk, 1% (1 cup)",             calories: 102, fiber: 0,   protein: 8,   carbs: 12, key: "calcium",        match: ["low-fat milk"] },
  { name: "Walnuts (1 oz)",                       calories: 185, fiber: 1.9, protein: 4.3, carbs: 3.9,key: "omega-3 ALA",    match: ["walnuts", "nuts", "unsalted nuts"] },
  { name: "Almonds (1 oz)",                       calories: 164, fiber: 3.5, protein: 6,   carbs: 6.1,key: "magnesium",      match: ["almonds"] },
  { name: "Ground flaxseed (1 tbsp)",             calories: 37,  fiber: 1.9, protein: 1.3, carbs: 2,  key: "ALA, lignans",   match: ["ground flaxseed"] },
  { name: "Chia seeds (1 tbsp)",                  calories: 58,  fiber: 4.1, protein: 2,   carbs: 5,  key: "fiber, ALA",     match: [] },
  { name: "Extra virgin olive oil (1 tbsp)",      calories: 119, fiber: 0,   protein: 0,   carbs: 0,  key: "MUFA",           match: ["extra virgin olive oil"] },
  { name: "Avocado (1/2 medium)",                 calories: 114, fiber: 4.6, protein: 1.3, carbs: 6,  key: "MUFA, potassium",match: [] },
  { name: "Blueberries (1 cup)",                  calories: 84,  fiber: 3.6, protein: 1.1, carbs: 21, key: "anthocyanins",   match: ["berries"] },
  { name: "Strawberries (1 cup halves)",          calories: 49,  fiber: 3,   protein: 1,   carbs: 12, key: "vitamin C",      match: [] },
  { name: "Banana (1 medium)",                    calories: 105, fiber: 3.1, protein: 1.3, carbs: 27, key: "potassium",      match: ["bananas"] },
  { name: "Apple (1 medium)",                     calories: 95,  fiber: 4.4, protein: 0.5, carbs: 25, key: "pectin",         match: [] },
  { name: "Orange (1 medium)",                    calories: 62,  fiber: 3.1, protein: 1.2, carbs: 15, key: "vitamin C",      match: ["citrus fruit"] },
  { name: "Sweet cherries (1 cup)",               calories: 87,  fiber: 2.9, protein: 1.5, carbs: 22, key: "anthocyanins",   match: ["cherries"] },
  { name: "Coffee, black (8 fl oz)",              calories: 2,   fiber: 0,   protein: 0.3, carbs: 0,  key: "polyphenols",    match: ["coffee"] },
  { name: "Honey (1 tbsp)",                       calories: 64,  fiber: 0,   protein: 0.1, carbs: 17, key: "cough soothing (age 1+)", match: ["honey"] },
  { name: "Kiwifruit (1 medium)",                 calories: 42,  fiber: 2.1, protein: 0.8, carbs: 10, key: "fiber, vitamin C", match: ["kiwi"] },
  { name: "Prunes (5 pieces)",                    calories: 114, fiber: 3.4, protein: 1,   carbs: 30, key: "sorbitol, fiber",match: ["prunes"] },
  { name: "Broccoli (1 cup cooked)",              calories: 55,  fiber: 5.1, protein: 3.7, carbs: 11, key: "sulforaphane",   match: ["non-starchy vegetables"] },
  { name: "Spinach (1 cup cooked)",               calories: 41,  fiber: 4.3, protein: 5.3, carbs: 7,  key: "folate, iron",   match: ["spinach", "leafy greens"] },
  { name: "Baked potato with skin (1 medium)",    calories: 161, fiber: 3.8, protein: 4.3, carbs: 37, key: "potassium",      match: ["potatoes"] },
  { name: "Sweet potato with skin (1 medium)",    calories: 103, fiber: 3.8, protein: 2.3, carbs: 24, key: "beta-carotene",  match: [] }
];

const RECIPES = []; // Kept for backward compatibility; recipes live in EASY_MEALS.

const FIBER_GOAL = { min: 25, max: 38 }; // g/day, Dietary Guidelines range by age/sex

const PLATE_RATIOS = {
  standard: { name: "Simple Daily Plate", description: "Half vegetables, quarter protein, quarter fiber-rich carb.", visual: "½ veg | ¼ protein | ¼ fiber carb" },
  fiberGoal: "25–38 g fiber/day",
  omegaNote: "Fatty fish 1–2×/week",
  sodiumNote: "<2300 mg sodium/day"
};

// [FIX] Was a single generic entry. Typical guideline intervals; your clinician sets the actual schedule.
const TEST_SCHEDULE = {
  default: [
    { test: "Blood pressure", frequency: "At least yearly (every 3–5 years if 18–39 with normal BP and low risk)", note: "USPSTF" },
    { test: "Lipid panel", frequency: "Every 4–6 years if low risk", note: "More often if elevated or treated (AHA)" },
    { test: "A1C or fasting glucose", frequency: "Every 3 years from age 35, or earlier with risk factors", note: "ADA / USPSTF" }
  ],
  t2d: [
    { test: "A1C", frequency: "Every 3 months if not at goal or therapy changed; about twice yearly if stable", note: "ADA" },
    { test: "Kidney: eGFR + urine albumin (UACR)", frequency: "At least yearly", note: "ADA" },
    { test: "Lipid panel", frequency: "Yearly or as directed", note: "" }
  ],
  prediabetes: [{ test: "A1C or fasting glucose", frequency: "Yearly", note: "ADA" }],
  lipids: [{ test: "Lipid panel", frequency: "4–12 weeks after starting/changing therapy, then every 3–12 months", note: "ACC/AHA" }],
  cad: [{ test: "Lipid panel", frequency: "4–12 weeks after starting/changing therapy, then every 3–12 months", note: "ACC/AHA" }],
  htn: [{ test: "Sodium, potassium, creatinine/eGFR", frequency: "At baseline and after medication changes", note: "Home BP log between visits" }],
  masld: [{ test: "FIB-4 (ALT, AST, platelets, age)", frequency: "Every 1–3 years depending on risk", note: "AASLD" }],
  anemia: [{ test: "CBC and ferritin", frequency: "Recheck about 4–8 weeks after starting treatment", note: "" }],
  gout: [{ test: "Uric acid", frequency: "Every few weeks while adjusting medicine, then about every 6 months", note: "ACR" }],
  osteo: [{ test: "Bone density (DXA)", frequency: "About every 2 years on treatment", note: "Not a blood test" }]
};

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
  { name: "Turmeric (with black pepper/fat)", benefit: "Curcumin; studied for inflammation (may interact with blood thinners)", conditions: ["oa", "cad"] },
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
    steps: ["Season salmon. Bake at 400°F for 12–15 min (to 145°F internal).", "Sauté or roast greens with olive oil."],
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
    steps: ["Stir-fry protein and vegetables over medium-high heat (chicken to 165°F).", "Season with garlic, ginger, and a small amount of sauce."],
    time: "20 min"
  },
  {
    // [NEW] supportive-care meal for flu_cold, previously no meal matched that condition
    name: "Ginger-Garlic Chicken or Bean Broth",
    conditions: ["flu_cold", "anemia"],
    ingredients: ["4 cups low-sodium broth", "Shredded chicken or 1 cup white beans", "2 cloves garlic, sliced ginger", "Spinach, carrot"],
    steps: ["Simmer broth with garlic and ginger 10 min.", "Add protein and vegetables; heat through."],
    time: "20 min"
  }
];

// [NEW] Deep-freeze reference tables so render code cannot mutate shared data by accident.
(function deepFreeze(objs) {
  function freeze(o) {
    if (o && typeof o === "object" && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) { freeze(o[k]); });
    }
    return o;
  }
  objs.forEach(freeze);
})([CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, FIBER_GOAL, PLATE_RATIOS, TEST_SCHEDULE, SUPERFOODS_LI, INFLAMMATION, EASY_MEALS]);

if (typeof module !== "undefined" && module.exports) {
  module.exports = { DATA_VERSION, CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, FIBER_GOAL, PLATE_RATIOS, TEST_SCHEDULE, INFLAMMATION, EASY_MEALS, SUPERFOODS_LI };
}
