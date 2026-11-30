# Food as Medicine Companion

Static educational web app for exploring evidence-informed food strategies related to common conditions, tracking blood markers, logging nutrition, viewing plate ratios/recipes, and generating shopping links.

**Not medical advice.** Foods support health; they do not cure or reverse disease. Always consult a physician or registered dietitian.

## Features

- Condition selector (20+ conditions including flu/cold supportive care) with cautious recommendations drawn from major guidelines and dietary patterns
- Blood test logger with change tracking and suggested related labs
- Nutrition tracker with daily totals and Chart.js graphs (calories, fiber)
- Smart plate ratios and simple recipes
- Shopping search links (Amazon, Google Shopping, Walmart)
- All data stored locally in the browser (localStorage)

## Deploy to GitHub Pages

1. Push this folder (or its contents) to the root of your repository:  
   `https://github.com/evalrjcom/stop-illness`

2. In the repository Settings → Pages:
   - Source: Deploy from a branch
   - Branch: `main` (or `master`) / `/ (root)`
   - Save

3. The site will be available at:  
   `https://evalrjcom.github.io/stop-illness/`

No build step is required. It is a pure static site (HTML + CSS + JS). Chart.js is loaded from CDN.

## Local testing

Open `index.html` in a browser, or serve the folder with any static server:

```bash
# Python
python -m http.server 8000

# Node
npx serve .
```

## Data sources (educational synthesis)

Guidance is synthesized from publicly available materials including ADA Standards, AHA dietary guidance, NIDDK resources, NCCIH herb/tea summaries, PREDIMED/DASH frameworks, and cautious interpretations of common “superfood” discussions. Individual clinical care takes precedence.

## License

Educational use. Users are responsible for verifying information with qualified clinicians.
