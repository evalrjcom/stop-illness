# Food as Medicine Companion v1.3.1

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
- Food search (Open Food Facts) and barcode scanning; optional USDA FoodData Central search through your own key-holding proxy (`proxy/usda-proxy-worker.v1.3.1.js`)
- Sodium, potassium and saturated-fat tracking (sodium limit drops to 1500 mg/day when high blood pressure is selected)
- Medicine–food warnings (warfarin, ACE inhibitors/ARBs, potassium-sparing diuretics, statins, felodipine/nifedipine, metformin, levothyroxine, some antibiotics, bisphosphonates, MAOIs, insulin/sulfonylureas)
- Lab trend charts with the typical range shaded, and a one-page doctor summary (Print → Save as PDF)
- Weekly meal plan with a combined, tickable shopping list
- Home blood-pressure log using the ACC/AHA 7-day averaging protocol, with urgent guidance for readings ≥180/120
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

No build step is required. It is a pure static site (HTML + CSS + JS). Chart.js 4.4.1 is bundled in `js/vendor/` (MIT licence included), so the app loads no third-party scripts.

Every deliverable carries the version in its name (`js/app.v1.3.1.js`, `js/data.v1.3.1.js`, `css/style.v1.3.1.css`, `tools/check_data.v1.3.1.js`, `proxy/usda-proxy-worker.v1.3.1.js`, `tests/e2e.v1.3.1.py`), so GitHub Pages visitors never get a stale cached mix. On every release, rename all of them, then bump the references in `index.html`, each file's header, `APP_VERSION` / `DATA_VERSION`, the page title and footer, the manifest name and this README's heading and changelog together. CI's version-consistency step fails if any of these is missed.

## Local testing

Open `index.html` in a browser, or serve the folder with any static server:

```bash
# Python
python -m http.server 8000

# Node
npx serve .
```

## Privacy

Your logs, labs, BP readings, medicines and plan never leave the browser. The only network requests are the food search words or barcode you send to Open Food Facts, and (if you configure it) to your own USDA proxy.

## Tests and CI

```bash
pip install -r tests/requirements.txt && python -m playwright install --with-deps chromium
python tests/e2e.v1.3.1.py        # 68 offline end-to-end checks (food APIs, camera and barcode are mocked)
node tests/proxy.v1.3.1.test.mjs  # 16 unit checks for the USDA proxy Worker (fetch and edge cache mocked)
```

GitHub Actions (`.github/workflows/ci.yml`) runs the syntax check, the data check, a version-consistency check and the browser suite on every push and pull request.

## Data integrity check

```bash
node tools/check_data.v1.3.1.js   # exits 1 if any condition/marker/meal reference is broken or a keyword-flag regression case fails
```

## Data sources (educational synthesis)

Guidance is synthesized from publicly available materials including ADA Standards, AHA dietary guidance, NIDDK resources, NCCIH herb/tea summaries, PREDIMED/DASH frameworks, and cautious interpretations of common “superfood” discussions. Individual clinical care takes precedence.

## Changelog

### v1.3.1 (2026-12-01)
Audit release with no new features. Medicine–food warnings are more accurate, and the race conditions and edge cases found in v1.3.0 are fixed.
- **Fewer false medicine warnings.** Food keywords matched inside other words, so "gin" fired on ginger, virgin olive oil and every "Original…" product, and "rum" fired on drumsticks. Anyone on metformin or insulin got alcohol warnings on everyday foods. Keywords now match whole words only, and phrases such as root beer, wine vinegar, no-salt-added and decaf coffee are excluded. 21 regression cases are now part of the data check.
- **Potassium safety.** For people on ACE inhibitors, ARBs or potassium-sparing diuretics, the potassium bar was a green goal that encouraged eating more. It is now neutral and labelled "ask your clinician". The potassium flag now counts servings (2 × 250 mg = 500 mg) and also checks search results by their nutrient values.
- **Barcode not found.** Open Food Facts answers an unknown barcode with HTTP 404, which the app reported as "couldn't reach the database". It now says the product was not found.
- **Search races.** A slow text search could finish after a newer barcode lookup or cached result and overwrite it. Only the newest request may update the screen now.
- **Camera.** A double tap on Scan, or leaving the screen while the permission prompt was open, could leave the camera running. Scanned barcodes must now pass the check digit, so misreads are rejected.
- **Data safety.** Profile edits made just before closing the app were lost. Delete-all could bring back the profile, and it said "deleted" even when storage failed. Exports could be cancelled in Firefox and Safari. Imports and delete-all now refresh the USDA option, and importing a backup from a newer version warns first.
- **Midnight rollover.** When the app was left open overnight, it kept yesterday as "today" for the header, date limits, the default log date and the BP 7-day window.
- **Food log.** With more than 20 entries on one day, the newest ones were hidden. The list is now newest first.
- **Network.** The 2 MB response cap is now enforced while streaming, so it also covers responses without a Content-Length.
- **Doctor summary.** Lab markers beyond the first 16 are listed by name instead of being dropped silently.
- **USDA proxy.** The API key moved from the URL to the `X-Api-Key` header. Requests from other origins get 403. A missing `ALLOWED_ORIGIN` reports "not configured". Malformed upstream responses return 502 with CORS headers instead of a bare error page.
- **CI.** The workflow finds versioned files by glob and fails on any stale version string, filename reference or file header, so a release bump cannot leave it half-updated.

### v1.3.0 (2026-12-01)
- **CI:** a GitHub Actions workflow runs JS syntax checks, the data checker, version-consistency checks and 53 offline browser tests. It also uploads the generated doctor-summary PDF.
- **Chart.js bundled locally.** CSP `script-src` is now `'self'` only, and the app loads no third-party scripts.
- **Sodium, potassium and saturated fat** for all 36 foods (USDA values), in custom meals, daily totals, goals and a 14-day sodium chart.
- **Food search and barcodes:** Open Food Facts search, barcode lookup and camera scanning (`BarcodeDetector`). Requests are rate-limited, time out after 10 s, are cancelled when a newer search starts, are capped at 2 MB and cached. All remote values are validated and escaped.
- **Optional USDA search** through a Cloudflare Worker proxy that keeps the API key secret, restricts CORS and caches responses at the edge.
- **Medicine–food warnings** for 11 medicine groups, shown on Home, when logging, in search results, on recommended chips and in the meal plan. Metformin adds B12 and levothyroxine adds TSH to the related labs.
- **Lab trend charts** with the typical range shaded, plus a one-page doctor summary to print or save as PDF.
- **Weekly meal plan:** weighted by your conditions, avoids meals that conflict with your medicines, never repeats a meal on consecutive days, and builds a combined shopping list you can tick off. Added 4 new meals.
- **Home BP log:** morning and evening readings and a 7-day average (the first day is dropped once there are 4+ days), ACC/AHA categories, urgent guidance at ≥180/120, and a chart.
- **Backups:** export and import now include medicines, BP readings and the meal plan, and v1.1/v1.2 backups still import. Storage schema is v3.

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
