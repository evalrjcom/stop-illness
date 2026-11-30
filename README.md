# Food as Medicine Companion v1.2.0

Static educational web app for exploring evidence-informed food strategies related to common conditions, tracking blood markers, logging nutrition, viewing plate ratios/recipes, and generating shopping links.

**Not medical advice.** Foods support health; they do not cure or reverse disease. Always consult a physician or registered dietitian.

## Features

- Condition selector (15 conditions including flu/cold supportive care) with cautious recommendations drawn from major guidelines and dietary patterns
- Blood test logger (25 markers with units/typical ranges) with change-vs-prior tracking, related labs, and typical testing intervals
- Nutrition tracker (34 foods, servings, back-dating, custom meals, frequent foods, delete) with daily goals and 14-day Chart.js graphs (calories, fiber)
- Smart plate ratios and simple recipes
- Shopping search links (Amazon, Google Shopping, Walmart)
- All data stored locally in the browser (localStorage), with JSON backup export/import and delete-all
- Mobile-app ready: light and dark themes follow the phone's system setting (all text WCAG AA), themed status bar, notch-safe layout, 44px touch targets, and Add to Home Screen support (manifest + icons)
- Strict Content-Security-Policy; Chart.js pinned with Subresource Integrity; works without charts if the CDN is unreachable

## Deploy to GitHub Pages

1. Push this folder (or its contents) to the root of your repository:  
   `https://github.com/evalrjcom/stop-illness`

2. In the repository Settings → Pages:
   - Source: Deploy from a branch
   - Branch: `main` (or `master`) / `/ (root)`
   - Save

3. The site will be available at:  
   `https://evalrjcom.github.io/stop-illness/`

No build step is required. It is a pure static site (HTML + CSS + JS). Chart.js 4.4.1 is loaded from jsDelivr with an SRI hash.

Asset files carry the version in their name (`js/app.v1.2.0.js`, `js/data.v1.2.0.js`, `css/style.v1.2.0.css`) so GitHub Pages visitors never get a stale cached mix. On every release, rename all three, update the references in `index.html`, and bump `APP_VERSION` / `DATA_VERSION` and this README heading together.

## Local testing

Open `index.html` in a browser, or serve the folder with any static server:

```bash
# Python
python -m http.server 8000

# Node
npx serve .
```

## Data integrity check

```bash
node tools/check_data.v1.2.0.js   # exits 1 if any condition/marker/meal reference is broken
```

## Data sources (educational synthesis)

Guidance is synthesized from publicly available materials including ADA Standards, AHA dietary guidance, NIDDK resources, NCCIH herb/tea summaries, PREDIMED/DASH frameworks, and cautious interpretations of common “superfood” discussions. Individual clinical care takes precedence.

## Changelog

### v1.2.0 (2026-11-30)
- New colour system: light theme by default and a true-dark (OLED) theme, switched automatically by `prefers-color-scheme`. Every text/background pair is at least 4.5:1 (WCAG AA).
- Fixed: white text on the old green buttons was 3.4:1 and failed AA. It is now 5.0:1.
- `color-scheme` makes native date pickers and selects match the theme. Each theme also sets its own `theme-color`, which tints the browser and status bar.
- The layout respects the notch and safe areas (`safe-area-inset-top`/`bottom`). Uses `100dvh`. Removes the tap highlight flash. Touch targets are 44px. The bottom nav is translucent. Selected condition cards are now visible on touch screens.
- Added `manifest.webmanifest`, `icon.svg` and PNG icons (180/192/512) for Add to Home Screen.
- Charts redraw in the new colours when the OS theme switches.

### v1.1.0 (2026-11-30)
- **Critical:** `escapeHtml` had a syntax error, so no JavaScript ran on the site. It also escaped nothing (XSS risk). Rewritten.
- Food and lab dropdowns were never filled, so neither form could be submitted. Both are now filled.
- The Servings and Date inputs were ignored. Dates were saved in UTC, so evening entries landed on the next day. Both fixed.
- Quick-log made up 100 kcal for every item. It now uses real food data, or stores "unknown".
- 12 condition IDs used by meals and superfoods did not exist. They are now defined, and a checker script guards against this.
- Built the features the README promised: lab change tracking, charts, shopping links, daily summary, frequent foods, custom meals, and saving the profile.
- Corrupt localStorage is now cleaned on load. Save errors are shown, not hidden. Other open tabs stay in sync.
- Added a strict CSP and SRI. Removed inline handlers and styles. Shopping links use `noopener` and `noreferrer`.
- Accessibility: condition cards are real toggle buttons, focus is visible, plus a skip link, aria-live status messages and `aria-current` on nav.
- The "More" tab no longer cycles between views. Hash routing makes the browser Back button work.

## License

Educational use. Users are responsible for verifying information with qualified clinicians.
