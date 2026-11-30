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
    id: "masld",
    name: "MASLD (formerly NAFLD)",
    category: "Metabolic / Liver",
    summary: "Mediterranean-style pattern and gradual weight loss improve liver fat.",
    mayHelp: ["Mediterranean-style pattern, vegetables, legumes, whole grains, fish, unsaturated oils"],
    nutrients: ["Fiber", "Omega-3 foods for triglycerides", "Adequate protein"],
    limit: ["Sugar-sweetened beverages and excess added sugar", "Alcohol (discuss complete abstinence with clinician)"],
    limitation: "Avoid detox products and high-dose supplements that can injure the liver. Gradual weight reduction and activity help.",
    bloodMarkers: ["ALT", "AST", "A1C", "Lipids", "Ultrasound/FibroScan if ordered"],
    shopping: ["vegetables", "beans", "fish", "olive oil", "oats"]
  },
  {
    id: "ckd",
    name: "Chronic Kidney Disease (CKD)",
    category: "Kidney",
    summary: "Needs are highly individualized by stage, labs, and dialysis status.",
    mayHelp: ["Individualized plan: fresh foods, appropriate protein, lower-sodium cooking"],
    nutrients: ["Protein quantity (individualized)", "Potassium, phosphorus, calcium, vitamin D, iron, fluid — only as directed"],
    limit: ["Sodium often limited", "Potassium, phosphorus, protein, fluids only as directed", "Phosphate additives (look for “PHOS”)", "Potassium salt substitutes unless approved"],
    limitation: "A generic “healthy” diet can be unsafe in CKD. Work with a kidney dietitian.",
    bloodMarkers: ["eGFR", "Creatinine", "Potassium", "Phosphorus", "Calcium", "Hemoglobin", "Albumin"],
    shopping: ["fresh vegetables (portioned)", "lower-sodium options"]
  },
  {
    id: "osteo",
    name: "Osteoporosis / Low Bone Density",
    category: "Bone",
    summary: "Calcium-rich foods, protein, and weight-bearing activity support bone health.",
    mayHelp: ["Calcium-rich foods, fortified milk/plant beverages, yogurt, calcium-set tofu, canned salmon/sardines with bones, greens"],
    nutrients: ["Calcium", "Vitamin D (fortified foods, oily fish; sunlight variable)", "Protein", "Magnesium and vitamin K from varied foods"],
    limit: ["Smoking", "Heavy alcohol", "High-dose calcium or vitamin D without assessing need and kidney-stone risk"],
    limitation: "Food supports bone health but does not replace osteoporosis medicines when fracture risk is high.",
    bloodMarkers: ["Vitamin D (25-OH)", "Calcium", "PTH if indicated", "DEXA"],
    shopping: ["yogurt", "fortified plant milk", "canned sardines", "tofu", "leafy greens"]
  },
  {
    id: "anemia",
    name: "Iron-Deficiency Anemia",
    category: "Blood",
    summary: "Iron-rich foods and vitamin C pairing help when intake is the issue; cause must be found.",
    mayHelp: ["Lean meat, shellfish, beans, lentils, tofu, pumpkin seeds, iron-fortified cereals"],
    nutrients: ["Iron", "Vitamin C (citrus, peppers, berries) improves non-heme iron absorption", "Folate and B12 for other anemias"],
    limit: ["Tea/coffee with an iron-rich meal can reduce non-heme absorption (separate if advised)"],
    limitation: "Find the cause (blood loss, absorption, low intake). Do not self-treat unexplained anemia with iron.",
    bloodMarkers: ["Hemoglobin", "Ferritin", "Iron", "TIBC", "Transferrin saturation", "B12", "Folate"],
    shopping: ["lentils", "beans", "spinach", "citrus", "lean meat or tofu"]
  },
  {
    id: "constipation",
    name: "Constipation",
    category: "GI",
    summary: "Gradual fiber increase, fluid, and movement help most people.",
    mayHelp: ["Oats, beans, kiwi, pears, prunes, vegetables, whole grains", "Adequate fluid if not restricted", "Regular movement"],
    nutrients: ["Fiber", "Water", "Magnesium naturally in nuts, seeds, greens (supplements need advice)"],
    limit: ["Low-fiber patterns of refined grains and highly processed foods"],
    limitation: "Sudden severe pain, vomiting, blood in stool, unexplained weight loss, or new persistent constipation needs medical evaluation.",
    bloodMarkers: ["None routine; thyroid if indicated"],
    shopping: ["prunes", "kiwi", "oats", "beans", "pears"]
  },
  {
    id: "gerd",
    name: "Gastroesophageal Reflux (GERD)",
    category: "GI",
    summary: "Smaller meals, trigger identification, and not lying down after eating help many people.",
    mayHelp: ["Smaller meals", "Identify personal triggers", "Avoid lying down 2–3 hours after meals", "Weight management if relevant"],
    nutrients: ["No specific vitamin or mineral cures GERD"],
    limit: ["Common triggers: high-fat meals, chocolate, peppermint, coffee/caffeine, alcohol, tomato/citrus, spicy foods (individual)"],
    limitation: "Persistent reflux, swallowing difficulty, bleeding, or unexplained weight loss needs evaluation. Diet does not replace indicated acid-suppressing treatment.",
    bloodMarkers: ["None routine"],
    shopping: ["oatmeal", "bananas", "ginger"]
  },
  {
    id: "ibs",
    name: "Irritable Bowel Syndrome (IBS)",
    category: "GI",
    summary: "Personalized approach; soluble fiber or a time-limited low-FODMAP trial may help some.",
    mayHelp: ["Soluble fiber (oats, psyllium) for some", "Dietitian-guided, time-limited low-FODMAP trial for selected patients"],
    nutrients: ["Soluble fiber", "Maintain calcium, iron, B12 if restricting food groups"],
    limit: ["Potential triggers: onions, garlic, some wheat, certain fruits, lactose, sugar alcohols (response varies)"],
    limitation: "Do not stay on highly restrictive low-FODMAP long-term without reintroduction and dietitian support.",
    bloodMarkers: ["Celiac serology if not done", "CRP/calprotectin if IBD suspected"],
    shopping: ["oats", "psyllium", "low-FODMAP options as advised"]
  },
  {
    id: "gout",
    name: "Gout",
    category: "Joint",
    summary: "Hydration, low-fat dairy, and limiting high-purine and alcohol triggers reduce flares for many.",
    mayHelp: ["Water as appropriate", "Low-fat dairy", "Vegetables, whole grains", "DASH-style pattern", "Gradual weight loss if advised"],
    nutrients: ["No vitamin/mineral cures gout"],
    limit: ["Alcohol (especially beer/spirits)", "Sugary drinks", "Organ meats", "Large amounts of red meat", "Some seafood (sardines, anchovies, shellfish)"],
    limitation: "Diet changes may reduce flares but usually do not replace urate-lowering medicine. Avoid crash fasting or rapid weight loss.",
    bloodMarkers: ["Uric acid", "eGFR", "CBC"],
    shopping: ["low-fat dairy", "cherries", "vegetables", "water"]
  },
  {
    id: "oa",
    name: "Osteoarthritis",
    category: "Joint",
    summary: "Mediterranean-style meals and weight management reduce joint load.",
    mayHelp: ["Mediterranean-style balanced meals", "Vegetables, fruit, legumes, whole grains, fish, healthy fats", "Weight reduction if appropriate"],
    nutrients: ["Protein to preserve muscle", "Omega-3 foods", "Vitamin D and calcium when low"],
    limit: ["Miracle joint diets and unproven supplement stacks"],
    limitation: "No food regenerates worn cartilage. Exercise, physical therapy, and medical care remain central.",
    bloodMarkers: ["Vitamin D", "Inflammatory markers if needed"],
    shopping: ["fish", "olive oil", "vegetables", "berries"]
  },
  {
    id: "migraine",
    name: "Migraine",
    category: "Neurological",
    summary: "Regular meals, hydration, and trigger identification help many people.",
    mayHelp: ["Regular meals", "Consistent hydration", "Food/symptom diary", "Avoid skipping meals if that is a trigger"],
    nutrients: ["Magnesium-rich foods (pumpkin seeds, almonds, beans, spinach)", "Riboflavin (eggs, dairy, almonds, fortified grains)"],
    limit: ["Potential triggers: alcohol, processed meats/nitrates, some aged foods, caffeine changes (individual)"],
    limitation: "Some supplements have limited preventive evidence at specific doses — discuss with clinician. Sudden severe or neurologically unusual headache is urgent.",
    bloodMarkers: ["Magnesium (if checked)", "Vitamin D", "Ferritin if indicated"],
    shopping: ["pumpkin seeds", "almonds", "spinach", "eggs"]
  },
  {
    id: "pcos",
    name: "Polycystic Ovary Syndrome (PCOS)",
    category: "Endocrine",
    summary: "Sustainable balanced pattern supports metabolic health.",
    mayHelp: ["Vegetables, legumes, whole grains, protein, unsaturated fats"],
    nutrients: ["Fiber", "Adequate protein", "Vitamin D if deficient", "Iron if heavy bleeding"],
    limit: ["Frequent sugary drinks and highly refined foods", "Claims that a single supplement or “hormone-balancing” herb cures PCOS"],
    limitation: "Nutrition may improve metabolic health and symptoms. PCOS care may also require medication and endocrine support.",
    bloodMarkers: ["A1C", "Fasting insulin", "Androgens", "Vitamin D", "Lipids"],
    shopping: ["beans", "oats", "berries", "flaxseed", "vegetables"]
  },
  {
    id: "depression",
    name: "Depression (nutrition as adjunct)",
    category: "Mental Health",
    summary: "Regular varied meals and Mediterranean-style patterns are associated with better mental-health outcomes in observational data.",
    mayHelp: ["Regular, varied meals with vegetables, fruit, legumes, whole grains, nuts, fish, adequate protein"],
    nutrients: ["Omega-3 foods", "Folate (greens, beans)", "B12 (animal foods or fortified)", "Iron and vitamin D if deficient"],
    limit: ["Heavy alcohol", "Relying on ultra-processed foods as the main diet"],
    limitation: "Food is supportive, not a stand-alone treatment for clinical depression. Seek professional care. Suicidal thoughts require urgent help.",
    bloodMarkers: ["Vitamin D", "B12", "Ferritin", "TSH", "Folate"],
    shopping: ["fatty fish", "walnuts", "leafy greens", "beans", "eggs"]
  },
  {
    id: "celiac",
    name: "Celiac Disease",
    category: "GI / Autoimmune",
    summary: "Strict lifelong gluten-free diet after confirmed diagnosis is the essential treatment.",
    mayHelp: ["Naturally gluten-free: rice, corn, potatoes, quinoa, beans, fruit, vegetables, meat, fish, eggs, certified gluten-free oats"],
    nutrients: ["Iron, folate, B12, calcium, vitamin D, fiber may need assessment due to malabsorption"],
    limit: ["Wheat, barley, rye, and cross-contact", "Check sauces, supplements, packaged foods"],
    limitation: "Do not start gluten-free before diagnostic testing unless advised; it can make testing inaccurate.",
    bloodMarkers: ["tTG-IgA", "Total IgA", "Iron, B12, folate, vitamin D, bone density"],
    shopping: ["certified gluten-free oats", "quinoa", "rice", "beans"]
  },
  {
    id: "b12",
    name: "Vitamin B12 Deficiency",
    category: "Nutrient",
    summary: "Reliable B12 sources or supplementation are required; food alone is not enough for all causes.",
    mayHelp: ["Fish, meat, eggs, dairy, fortified cereals or plant milks"],
    nutrients: ["Vitamin B12", "Folate-rich foods are healthy but folate alone can mask blood abnormalities while nerve damage continues"],
    limit: ["No food-based plan alone is adequate for pernicious anemia, malabsorption, or neurologic symptoms"],
    limitation: "Confirm with testing and treat promptly. Numbness, balance problems, memory changes, or weakness need medical assessment. Injections or high-dose oral treatment may be required.",
    bloodMarkers: ["B12", "Methylmalonic acid", "Homocysteine", "CBC"],
    shopping: ["fortified plant milk", "fortified cereal", "fish", "eggs"]
  },
  {
    id: "flu_cold",
    name: "Common Cold & Flu (supportive care)",
    category: "Acute Respiratory",
    summary: "Supportive measures for comfort. These do not treat or cure viral infections.",
    mayHelp: ["Hydration (water, broths)", "Rest", "Chicken soup (some evidence for symptom relief)", "Honey for cough (adults and children >1 year)", "Vitamin C-rich foods", "Zinc-rich foods (oysters, beans, seeds, meat)"],
    nutrients: ["Vitamin C (citrus, kiwi, peppers, berries)", "Zinc from foods", "Fluids and electrolytes if needed"],
    limit: ["Alcohol", "Dehydration", "High-dose supplements without advice (especially in children or with kidney disease)"],
    limitation: "Seek medical care for high fever, difficulty breathing, chest pain, dehydration, symptoms lasting >10 days, or if you are high-risk. Antibiotics do not treat viruses. Vaccination is the primary prevention for influenza.",
    bloodMarkers: ["None routine unless complications"],
    shopping: ["citrus", "chicken broth", "honey", "ginger", "garlic", "elderberry (as food/tea, not high-dose extract)"]
  }
];

const BLOOD_MARKERS = {
  "LDL-C": { unit: "mg/dL", optimal: "<100", high: "≥160", note: "Lower targets for high-risk patients. Discuss with clinician." },
  "HDL-C": { unit: "mg/dL", low: "<40 (men) / <50 (women)", note: "Higher is generally better." },
  "Triglycerides": { unit: "mg/dL", optimal: "<150", high: "≥200", note: "Fasting preferred." },
  "A1C": { unit: "%", normal: "<5.7", prediabetes: "5.7–6.4", diabetes: "≥6.5", note: "Individual targets vary." },
  "Fasting glucose": { unit: "mg/dL", normal: "<100", prediabetes: "100–125", diabetes: "≥126" },
  "Vitamin D (25-OH)": { unit: "ng/mL", sufficient: "≥30", deficient: "<20", note: "Labs and targets vary." },
  "B12": { unit: "pg/mL", low: "<200–300 (varies)", note: "MMA may be more sensitive." },
  "Ferritin": { unit: "ng/mL", low: "<30 (often)", note: "Interpret with inflammation and other iron studies." },
  "Hemoglobin": { unit: "g/dL", low: "<12 (women) / <13 (men) roughly", note: "Varies by sex, age, altitude." },
  "eGFR": { unit: "mL/min/1.73m²", normal: "≥60", note: "Stage CKD with albuminuria and other factors." },
  "Potassium": { unit: "mEq/L", normal: "3.5–5.0", note: "Critical if very high or low." },
  "Uric acid": { unit: "mg/dL", high: ">6.0–6.8 often", note: "Treat to target for gout patients." },
  "ALT": { unit: "U/L", note: "Elevated suggests liver stress; not specific." },
  "hs-CRP": { unit: "mg/L", note: "Inflammation marker; interpret carefully." }
};

const FOODS = [
  { name: "Rolled oats (1/2 cup dry)", calories: 150, fiber: 4, protein: 5, carbs: 27, key: "beta-glucan" },
  { name: "Black beans (1/2 cup cooked)", calories: 110, fiber: 7, protein: 7, carbs: 20, key: "fiber, plant protein" },
  { name: "Salmon (4 oz)", calories: 230, fiber: 0, protein: 25, carbs: 0, key: "EPA/DHA" },
  { name: "Walnuts (1 oz)", calories: 185, fiber: 2, protein: 4, carbs: 4, key: "ALA, polyphenols" },
  { name: "Spinach (2 cups raw)", calories: 14, fiber: 1, protein: 2, carbs: 2, key: "folate, nitrates, K" },
  { name: "Blueberries (1 cup)", calories: 85, fiber: 4, protein: 1, carbs: 21, key: "anthocyanins" },
  { name: "Extra virgin olive oil (1 tbsp)", calories: 120, fiber: 0, protein: 0, carbs: 0, key: "monounsaturated + polyphenols" },
  { name: "Greek yogurt plain (1 cup)", calories: 150, fiber: 0, protein: 20, carbs: 8, key: "protein, calcium" },
  { name: "Broccoli (1 cup cooked)", calories: 55, fiber: 5, protein: 4, carbs: 11, key: "glucosinolates, C" },
  { name: "Avocado (1/2)", calories: 120, fiber: 5, protein: 1, carbs: 6, key: "monounsaturated, potassium" },
  { name: "Lentils (1/2 cup cooked)", calories: 115, fiber: 8, protein: 9, carbs: 20, key: "fiber, folate, iron" },
  { name: "Almonds (1 oz)", calories: 164, fiber: 3.5, protein: 6, carbs: 6, key: "vitamin E, magnesium" },
  { name: "Chia seeds (1 tbsp)", calories: 60, fiber: 5, protein: 2, carbs: 5, key: "ALA, fiber" },
  { name: "Ground flaxseed (1 tbsp)", calories: 37, fiber: 2, protein: 1, carbs: 2, key: "ALA, lignans" },
  { name: "Sweet potato (1 medium)", calories: 103, fiber: 4, protein: 2, carbs: 24, key: "beta-carotene, fiber" },
  { name: "Chicken broth / soup (1 cup)", calories: 15, fiber: 0, protein: 1, carbs: 1, key: "hydration, comfort" },
  { name: "Kiwi (1 medium)", calories: 42, fiber: 2, protein: 1, carbs: 10, key: "vitamin C, fiber" },
  { name: "Pumpkin seeds (1 oz)", calories: 158, fiber: 2, protein: 9, carbs: 3, key: "magnesium, zinc" }
];

const RECIPES = [
  {
    name: "Simple Overnight Oats",
    conditions: ["t2d", "lipids", "prediabetes", "constipation", "cad"],
    ingredients: ["1/2 cup rolled oats", "1/2 cup milk or fortified plant milk", "1 tbsp chia or ground flax", "Handful of berries", "Optional: nuts"],
    steps: ["Mix oats, milk, and seeds. Refrigerate overnight.", "Top with berries and nuts in the morning."],
    ratio: "High fiber, moderate protein, controlled carb"
  },
  {
    name: "Mediterranean Bean Salad",
    conditions: ["cad", "htn", "t2d", "obesity", "pcos"],
    ingredients: ["1 can beans (rinsed)", "Chopped cucumber, tomato, red onion", "Olive oil + lemon", "Herbs (parsley, oregano)", "Optional: feta or olives (watch sodium)"],
    steps: ["Combine beans and vegetables.", "Dress with olive oil and lemon. Season."],
    ratio: "High fiber + plant protein + unsaturated fat"
  },
  {
    name: "Baked Salmon with Greens",
    conditions: ["cad", "depression", "oa", "lipids"],
    ingredients: ["4 oz salmon", "2 cups leafy greens or broccoli", "1 tbsp olive oil", "Lemon, garlic, herbs"],
    steps: ["Season salmon. Bake at 400°F ~12–15 min.", "Sauté or roast greens with olive oil and garlic."],
    ratio: "Omega-3 + vegetables + healthy fat"
  },
  {
    name: "Comforting Vegetable Soup",
    conditions: ["flu_cold", "constipation", "obesity", "htn"],
    ingredients: ["Onion, garlic, carrots, celery", "Leafy greens or cabbage", "Beans or lentils", "Low-sodium broth", "Herbs"],
    steps: ["Sauté aromatics. Add vegetables and broth. Simmer.", "Add beans near the end. Season carefully."],
    ratio: "High volume, high fiber, lower calorie density"
  },
  {
    name: "Berry Yogurt Bowl",
    conditions: ["t2d", "osteoporosis", "gout", "prediabetes"],
    ingredients: ["Plain Greek yogurt or fortified alternative", "Mixed berries", "1 tbsp ground flax or chia", "Optional: cinnamon"],
    steps: ["Spoon yogurt into a bowl. Top with berries and seeds."],
    ratio: "Protein + polyphenols + fiber"
  }
];

const PLATE_RATIOS = {
  standard: {
    name: "Simple Daily Plate",
    description: "Half non-starchy vegetables, one-quarter protein, one-quarter high-fiber carbohydrate, plus a modest amount of unsaturated fat.",
    visual: "½ vegetables | ¼ protein | ¼ fiber-rich carb + small healthy fat"
  },
  fiberGoal: "Aim for ~25–38 g fiber/day from food (gradual increase).",
  omegaNote: "Prioritize fatty fish 1–2 times/week or plant ALA sources. High-dose supplements are separate from food.",
  sodiumNote: "Most adults benefit from <2300 mg sodium/day; lower if advised for blood pressure or kidney disease."
};

// Export for use in app
if (typeof module !== "undefined") {
  module.exports = { CONDITIONS, BLOOD_MARKERS, FOODS, RECIPES, PLATE_RATIOS };
}