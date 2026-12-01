#!/usr/bin/env python3
"""e2e.v1.3.1.py — headless Chromium end-to-end tests for Food as Medicine v1.3.1.

Runs fully offline: Open Food Facts, the USDA proxy, the camera and BarcodeDetector are mocked.
Usage:  pip install playwright && python -m playwright install --with-deps chromium
        python tests/e2e.v1.3.1.py            (exit code 1 on any failure)
"""
import datetime, http.server, json, os, re, socketserver, sys, threading
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails, passes = [], 0


def check(cond, msg):
    global passes
    print(("PASS " if cond else "FAIL ") + msg, flush=True)
    if cond:
        passes += 1
    else:
        fails.append(msg)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, "http://127.0.0.1:%d/" % httpd.server_address[1]


OFF_SEARCH = {"products": [
    {"code": "0001112223334", "product_name": "Lentil Soup", "brands": "Acme", "serving_quantity": 250, "serving_size": "1 cup (250 g)",
     "nutriments": {"energy-kcal_100g": 60, "fiber_100g": 3, "proteins_100g": 4, "carbohydrates_100g": 9, "sodium_100g": 0.32,
                    "saturated-fat_100g": 0.2, "potassium_100g": 0.2}},
    {"code": "x", "product_name": "<img src=x onerror=\"window.__xss=1\">Evil", "brands": "",
     "nutriments": {"energy-kcal_100g": "1e9", "sodium_100g": -5}},
    {"product_name": "", "nutriments": {}}]}
OFF_PRODUCT = {"status": 1, "product": {"code": "5000112548167", "product_name": "Grapefruit Juice", "brands": "Sunny",
               "nutriments": {"energy_100g": 167, "sodium_100g": 0.001, "carbohydrates_100g": 9}}}
USDA = {"foods": [{"description": "Spinach, raw", "foodNutrients": [{"nutrientNumber": "208", "value": 23}, {"nutrientNumber": "307", "value": 79},
                                                                  {"nutrientNumber": "306", "value": 558}, {"nutrientNumber": "291", "value": 2.2}]}]}

# v1.3.1: the 2nd frame is a misread (bad check digit) that must be ignored; getUserMedia is slowed to 300 ms and
# every stream is recorded so tests can prove no camera track is left running.
FAKE_DETECTOR = """
window.BarcodeDetector = class { constructor(){ this.n = 0; }
  static getSupportedFormats(){ return Promise.resolve(['ean_13','qr_code']); }
  detect(){ this.n++; return Promise.resolve(this.n === 2 ? [{rawValue:'5000112548168', format:'ean_13'}]
                                              : this.n > 2 ? [{rawValue:'5000112548167', format:'ean_13'}] : []); } };
window.__streams = [];
(() => { const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
  md.getUserMedia = (c) => new Promise(r => setTimeout(r, 300)).then(() => orig(c)).then(s => { window.__streams.push(s); return s; }); })();
window.__live = () => window.__streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length;
"""


def main():
    httpd, B = serve()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        ctx = b.new_context(timezone_id="America/Los_Angeles", viewport={"width": 400, "height": 860}, permissions=["camera"])
        external = []
        held = []  # v1.3.1: requests deliberately held open to test stale-response handling

        def route_all(r):
            u = r.request.url
            if u.startswith(B):
                return r.continue_()
            external.append(u)
            if "openfoodfacts.org/cgi/search.pl" in u:
                if "busy" in u:
                    return r.fulfill(status=503, body="")
                if "slowsoup" in u:
                    return held.append(r)
                return r.fulfill(status=200, json=OFF_SEARCH, headers={"access-control-allow-origin": "*"})
            if "openfoodfacts.org/api/v2/product/5000112548167" in u:
                return r.fulfill(status=200, json=OFF_PRODUCT, headers={"access-control-allow-origin": "*"})
            if "openfoodfacts.org/api/v2/product/" in u:  # real OFF v2 behaviour: HTTP 404 for an unknown barcode
                return r.fulfill(status=404, json={"status": 0, "status_verbose": "product not found"}, headers={"access-control-allow-origin": "*"})
            if "usda-proxy.test.workers.dev/search" in u:
                return r.fulfill(status=200, json=USDA, headers={"access-control-allow-origin": "*"})
            return r.abort()
        ctx.route("**/*", route_all)
        page = ctx.new_page()
        page.clock.install(time=datetime.datetime(2026, 12, 1, 7, 30, tzinfo=datetime.timezone.utc))  # 23:30 Nov 30 in LA
        errs = []
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: m.type == "error" and "status of 503" not in m.text and "status of 404" not in m.text and errs.append("console: " + m.text))
        page.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));"
                             "window.print=()=>{window.__printed=(window.__printed||0)+1};" + FAKE_DETECTOR)
        page.goto(B)
        page.wait_for_load_state("networkidle")

        # --- core (v1.1/1.2 regressions) ---
        check(page.evaluate("typeof Chart") == "function" and not external, "Chart.js served locally; no third-party requests on load")
        check(page.evaluate("document.querySelector('meta[http-equiv=Content-Security-Policy]').content").find("script-src 'self';") >= 0, "CSP script-src is 'self' only")
        page.click("nav button[data-view=conditions]")
        check(page.locator(".condition-card").count() == 15, "15 condition cards")
        for cid in ("cad", "t2d", "htn"):
            page.click(".condition-card[data-id=%s]" % cid)
        page.click("nav button[data-view=tracker]")
        check(page.input_value("#log-date") == "2026-11-30", "log date is local, not UTC")
        check(page.locator("#food-select option").count() == 37, "food select has 36 foods")

        # --- medicines + warnings ---
        page.goto(B + "#profile")
        page.check("#med-list input[data-med=warfarin]")
        page.check("#med-list input[data-med=statin3a4]")
        page.check("#med-list input[data-med=metformin]")
        check(page.evaluate("JSON.parse(localStorage.fam_meds)") == ["warfarin", "statin3a4", "metformin"], "medicines saved")
        page.goto(B + "#home")
        check("Warfarin" in page.inner_text("#home-meds") and page.locator("#home-meds.hidden").count() == 0, "home shows medicine & food notes")
        page.goto(B + "#tracker")
        check(page.locator("#recommended-foods button:has-text('⚠')").count() >= 1, "recommended chips flag medicine conflicts")
        idx = page.evaluate("FOODS.findIndex(f=>f.name.startsWith('Spinach'))")
        page.select_option("#food-select", str(idx))
        page.click("#tracker-form button[type=submit]")
        check("vitamin K" in page.inner_text("#status") and "Warfarin" in page.inner_text("#status"), "logging spinach warns warfarin user")
        check(page.locator("#log-list .warn-icon").count() == 1, "log entry marked ⚠")

        # --- sodium / potassium / sat fat ---
        idx = page.evaluate("FOODS.findIndex(f=>f.name.startsWith('Salmon'))")
        page.select_option("#food-select", str(idx))
        page.fill("#food-qty", "2")
        page.click("#tracker-form button[type=submit]")
        t = page.evaluate("(()=>{const l=JSON.parse(localStorage.fam_logs);return l[l.length-1]})()")
        check(t["sodium"] == 69 and t["potassium"] == 433 and t["satFat"] == 2.8 and t["servings"] == 2, "sodium/potassium/sat fat stored")
        txt = page.inner_text("#today-progress")
        check("Sodium (limit)" in txt and "264 / 1500 mg" in txt, "sodium total 2×69+126=264 vs 1500 mg (hypertension limit)")
        check("Potassium" in txt and "1705 / 3400" in txt and "Saturated fat" in txt, "potassium 839+866=1705 and sat fat rows")
        check(page.evaluate("Chart.getChart('chart-sodium').data.datasets[0].data.slice(-1)[0]") == 264, "sodium chart")
        page.fill("#meal-name", "Deli sandwich")
        page.fill("#meal-cal", "600"); page.fill("#meal-sodium", "2100"); page.fill("#meal-satfat", "9")
        page.click("#meal-form button")
        check("over your 1500 mg" in page.inner_text("#today-bullets"), "sodium over-limit bullet")

        # --- Open Food Facts search ---
        page.fill("#search-q", "lentil soup")
        page.click("#search-form button[type=submit]")
        page.wait_for_selector("#search-results .result-item")
        check(page.locator("#search-results .result-item").count() == 2, "OFF results rendered; nameless product dropped")
        check(page.evaluate("window.__xss") is None and "<img" in page.inner_text("#search-results"), "remote product name escaped (XSS blocked)")
        check("? kcal" in page.inner_text("#search-results .result-item >> nth=1"), "absurd remote values (1e9 kcal, negative sodium) rejected")
        check(page.input_value("#res-g-0") == "250", "serving size prefilled from product")
        page.fill("#res-g-0", "50")
        page.click("[data-add-result='0']")
        t = page.evaluate("(()=>{const l=JSON.parse(localStorage.fam_logs);return l[l.length-1]})()")
        check(t["name"] == "Acme Lentil Soup (50 g)" and t["calories"] == 30 and t["sodium"] == 160 and t["source"] == "off", "per-100 g scaled to 50 g (sodium g→mg)")
        page.fill("#search-q", "busy test")
        page.evaluate("document.querySelector('#search-form').requestSubmit()")
        # NB: wait on locators, not wait_for_function — the app's CSP (no 'unsafe-eval') blocks Playwright's eval polling.
        page.locator("#search-results", has_text="busy").wait_for(timeout=15000)
        check(True, "HTTP 503 → friendly 'busy' message (after client-side rate-limit wait)")
        page.fill("#search-q", "0000000000000")
        page.click("#search-form button[type=submit]")
        page.locator("#search-results", has_text="No product found").wait_for()
        check(True, "unknown barcode → not-found message")

        # --- barcode scanner (fake camera + fake BarcodeDetector) ---
        page.click("#scan-btn")
        page.wait_for_selector("#search-results .result-item", timeout=8000)
        check("Grapefruit" in page.inner_text("#search-results") and page.locator("#scanner.hidden").count() == 1, "scan → product lookup, scanner closed")
        check(page.evaluate("document.getElementById('scanner-video').srcObject") is None, "camera stream released after scan")
        check(not any("5000112548168" in u for u in external), "misread barcode (bad check digit) ignored, not looked up")
        check(page.locator("#search-results .warn-icon").count() == 1, "grapefruit flagged for statin user")
        check(page.input_value("#res-g-0") == "100", "no serving size → defaults to 100 g")
        page.click("[data-add-result='0']")
        t = page.evaluate("(()=>{const l=JSON.parse(localStorage.fam_logs);return l[l.length-1]})()")
        check(t["calories"] == 39.9, "kJ-only energy converted to kcal (167/4.184)")

        # --- USDA proxy ---
        page.goto(B + "#profile")
        page.fill("#profile-usda", "http://evil.example.com"); page.dispatch_event("#profile-usda", "change")
        check(page.evaluate("JSON.parse(localStorage.fam_profile).usdaProxy") == "", "non-workers.dev proxy rejected")
        page.fill("#profile-usda", "https://usda-proxy.test.workers.dev/"); page.dispatch_event("#profile-usda", "change")
        check(page.evaluate("JSON.parse(localStorage.fam_profile).usdaProxy") == "https://usda-proxy.test.workers.dev", "workers.dev proxy accepted (normalised)")
        page.goto(B + "#tracker")
        page.select_option("#search-source", "usda")
        page.fill("#search-q", "spinach")
        page.click("#search-form button[type=submit]")
        page.wait_for_selector("#search-results .result-item")
        check("Spinach, raw" in page.inner_text("#search-results") and "USDA" in page.inner_text("#search-results"), "USDA search via proxy")

        # --- v1.3.1 regressions: stale responses, camera races, whole-word flags, potassium ---
        page.select_option("#search-source", "off")
        page.fill("#search-q", "slowsoup")
        page.click("#search-form button[type=submit]")
        for _ in range(200):
            if held:
                break
            page.wait_for_timeout(50)
        page.fill("#search-q", "5000112548167")
        page.click("#search-form button[type=submit]")          # cache hit: renders immediately
        page.locator("#search-results", has_text="Grapefruit").wait_for()
        held.pop().fulfill(status=200, json=OFF_SEARCH, headers={"access-control-allow-origin": "*"})
        page.wait_for_timeout(300)
        check("Grapefruit" in page.inner_text("#search-results") and "Lentil" not in page.inner_text("#search-results"),
              "slow older search cannot overwrite a newer barcode result")
        page.evaluate("window.__streams.length=0; document.getElementById('search-results').innerHTML=''")
        page.dblclick("#scan-btn")
        page.wait_for_selector("#search-results .result-item", timeout=8000)  # new scan finished (results were cleared)
        page.wait_for_timeout(200)
        check(page.evaluate("window.__streams.length") == 1 and page.evaluate("window.__live()") == 0, "double-tap Scan opens one camera stream, released after scan")
        page.click("#scan-btn")
        page.click("nav button[data-view=home]")                # leave while the permission prompt is pending
        page.wait_for_timeout(700)
        check(page.evaluate("window.__live()") == 0, "leaving the screen during the camera prompt leaves no live camera")
        page.goto(B + "#tracker")
        for name, warns in (("Extra virgin olive oil", False), ("Ginger tea", False), ("Original granola", False), ("Gin and tonic", True)):
            page.fill("#meal-name", name); page.click("#meal-form button")
            st = page.inner_text("#status")
            check(("⚠" in st) == warns, "metformin user: '%s' %s" % (name, "warns (alcohol)" if warns else "no false alcohol warning"))
        page.goto(B + "#profile")
        page.check("#med-list input[data-med=acearb]")
        page.goto(B + "#tracker")
        txt = page.inner_text("#today-progress")
        check("Potassium (ask your clinician)" in txt and page.locator(".progress-fill.neutral").count() == 1, "ACE/ARB: potassium shown neutral, not as a goal")
        idx = page.evaluate("FOODS.findIndex(f=>f.name.startsWith('Black beans'))")
        page.select_option("#food-select", str(idx)); page.fill("#food-qty", "2")
        page.click("#tracker-form button[type=submit]")
        check("potassium" in page.inner_text("#status").lower() and "ACE" in page.inner_text("#status"), "potassium flag counts servings (2 × 305 mg ≥ 400 mg)")
        page.fill("#food-qty", "1")

        # --- labs: trend chart with band; med-related labs ---
        page.goto(B + "#blood")
        for v, d in (("130", "2026-06-01"), ("118", "2026-09-01"), ("96", "2026-11-01")):
            page.select_option("#blood-marker", "LDL-C"); page.fill("#blood-value", v); page.fill("#blood-date", d); page.click("#blood-form button")
        check(page.locator("canvas[data-lab-trend]").count() == 1, "LDL trend chart drawn")
        band = page.evaluate("Chart.getChart(document.querySelector('canvas[data-lab-trend]')).options.plugins.rangeBand.band")
        check(band == [0, 100], "trend chart shades typical range [0,100]")
        check("Vitamin B12" in page.inner_text("#suggested-tests"), "metformin adds B12 to related labs")

        # --- BP log ---
        page.goto(B + "#bp")
        rows = [("2026-11-24", "am", 150, 95), ("2026-11-25", "am", 136, 86), ("2026-11-25", "pm", 134, 84), ("2026-11-26", "am", 132, 82),
                ("2026-11-27", "pm", 130, 80), ("2026-11-28", "am", 128, 84)]
        for d, slot, s_, d_ in rows:
            page.fill("#bp-date", d); page.select_option("#bp-slot", slot); page.fill("#bp-sys", str(s_)); page.fill("#bp-dia", str(d_)); page.click("#bp-form button")
        summ = page.inner_text("#bp-summary")
        check("132/83" in summ and "Stage 1" in summ and "excluded" in summ, "7-day average drops first day (132/83, stage 1): " + summ.splitlines()[1] if len(summ.splitlines()) > 1 else summ)
        page.fill("#bp-date", "2026-11-30"); page.fill("#bp-sys", "80"); page.fill("#bp-dia", "90"); page.click("#bp-form button")
        check(page.evaluate("JSON.parse(localStorage.fam_bp).length") == 6, "diastolic ≥ systolic rejected")
        page.fill("#bp-sys", "185"); page.fill("#bp-dia", "100"); page.click("#bp-form button")
        check(page.locator("#bp-alert:not(.hidden)").count() == 1 and "911" in page.inner_text("#bp-alert"), "severe reading (≥180) shows urgent guidance")
        check(page.evaluate("Chart.getChart('chart-bp').data.datasets[0].data.length") == 7, "BP chart plotted")

        # --- meal plan ---
        page.goto(B + "#plan")
        plan = page.evaluate("JSON.parse(localStorage.fam_plan)")
        check(len(plan["days"]) == 7 and page.locator(".plan-day").count() == 7 and plan["days"][0]["date"] == "2026-11-30", "7-day plan from today")
        ok = all(plan["days"][i][s] != plan["days"][i + 1][s] for i in range(6) for s in ("breakfast", "lunch", "dinner"))
        ok2 = all(len({d["breakfast"], d["lunch"], d["dinner"]}) == 3 for d in plan["days"])
        check(ok and ok2, "no meal repeats on consecutive days or within a day")
        n = page.locator("#plan-shopping input").count()
        check(n >= 10, "combined shopping list (%d items)" % n)
        page.locator("#plan-shopping input").first.check()
        page.reload(); page.wait_for_load_state("networkidle")
        check(page.locator("#plan-shopping input").first.is_checked(), "shopping ticks persist")
        seed = plan["seed"]; page.click("#plan-new")
        check(page.evaluate("JSON.parse(localStorage.fam_plan).seed") != seed, "new plan reseeds")

        # --- doctor report (print → PDF, one page) ---
        page.goto(B + "#blood")
        for i, m in enumerate(["A1C", "Triglycerides", "HDL-C", "hs-CRP", "eGFR", "ALT", "TSH", "Vitamin B12", "Ferritin", "25-OH Vitamin D", "Uric acid", "Potassium", "Sodium", "Platelets"]):
            page.select_option("#blood-marker", m); page.fill("#blood-value", str(5 + i)); page.fill("#blood-date", "2026-11-%02d" % (10 + i)); page.click("#blood-form button")
        page.click("#report-btn")
        check(page.evaluate("window.__printed") == 1, "report button opens print dialog")
        rep = page.inner_text("#report")
        check("LDL-C" in rep and "96" in rep and "141/86" in rep and "Stage 2" in rep and "Warfarin" in rep, "report includes labs, BP average (141/86 incl. the 185/100 reading), medicines")
        page.emulate_media(media="print")
        check(page.evaluate("getComputedStyle(document.querySelector('nav.bottom-nav')).display") == "none", "print hides app chrome")
        pdf = page.pdf(format="Letter")
        pages = len(re.findall(rb"/Type\s*/Page[^s]", pdf))
        check(pages == 1, "doctor summary fits one Letter page with 15 lab markers (%d page)" % pages)
        page.emulate_media(media="screen")
        open(os.environ.get("REPORT_PDF", "/tmp/doctor-summary.pdf"), "wb").write(pdf)

        # --- backup round-trip incl. new data; old backup still imports ---
        page.goto(B + "#profile")
        with page.expect_download() as dl:
            page.click("#export-btn")
        data = json.load(open(dl.value.path()))
        check(data["version"] == "1.3.1" and len(data["bp"]) == 7 and data["meds"] and data["plan"], "export includes BP, medicines, plan")
        old = {"app": "food-as-medicine", "version": "1.1.0", "conditions": ["t2d"], "logs": [{"name": "Old", "date": "2026-11-01", "calories": 5}], "blood": [], "profile": {}}
        open("/tmp/old.json", "w").write(json.dumps(old))
        page.once("dialog", lambda d: d.accept())
        page.set_input_files("#import-file", "/tmp/old.json")
        page.locator("#status", has_text="Backup imported").wait_for()
        check(page.evaluate("JSON.parse(localStorage.fam_meds)") == [] and page.evaluate("JSON.parse(localStorage.fam_logs)[0].sodium") is None,
              "v1.1 backup imports (no meds; unknown sodium = null)")

        # --- corrupt storage, CSP, errors ---
        page.evaluate("localStorage.fam_bp='{bad';localStorage.fam_meds='[\"nope\",5]';localStorage.fam_plan='{\"days\":7}'")
        page.reload(); page.wait_for_load_state("networkidle")
        for v in ("bp", "plan", "profile", "tracker"):
            page.goto(B + "#" + v)
        check(page.evaluate("JSON.parse(localStorage.fam_plan).days.length") == 7, "corrupt v1.3 storage sanitised; plan regenerated")
        check(page.evaluate("window.__csp") == [], "no CSP violations: %s" % page.evaluate("window.__csp"))
        check(not errs, "no console/page errors: %s" % errs[:3])

        # --- v1.3.1: newest entries visible with >20 on one day; profile flush; midnight rollover; clear ---
        page.evaluate("localStorage.fam_logs=JSON.stringify(Array.from({length:25},(_, i)=>({name:'Item '+(i+1),date:'2026-11-30',calories:1})))")
        page.goto(B + "#tracker"); page.reload(); page.wait_for_load_state("networkidle")
        check(page.locator("#log-list .log-item").first.inner_text().startswith("Item 25"), "log list shows newest first (25 same-day entries)")
        page.goto(B + "#profile")
        page.fill("#profile-name", "Pat")
        check(page.evaluate("dispatchEvent(new Event('pagehide')), JSON.parse(localStorage.fam_profile).name") == "Pat", "profile edit flushed on pagehide (no 300 ms loss)")
        page.goto(B + "#tracker")
        page.clock.fast_forward("01:00:00")
        page.evaluate("dispatchEvent(new Event('focus'))")
        check(page.input_value("#log-date") == "2026-12-01" and "Dec 1" in page.inner_text("#today-label"), "app open past midnight rolls 'today' forward")
        page.goto(B + "#profile")
        page.fill("#profile-name", "Resurrected")
        page.once("dialog", lambda d: d.accept())
        page.click("#clear-btn")
        page.wait_for_timeout(600)
        check(page.evaluate("localStorage.fam_profile") is None, "delete-all is not undone by a pending profile save")
        check(not errs, "no console/page errors after v1.3.1 checks: %s" % errs[:3])

        # --- dark theme + live flip ---
        ctx2 = b.new_context(color_scheme="dark")
        p2 = ctx2.new_page(); p2.goto(B + "#tracker"); p2.wait_for_load_state("networkidle")
        check(p2.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(11, 15, 20)", "dark theme")
        p2.emulate_media(color_scheme="light"); p2.wait_for_timeout(150)
        check(p2.evaluate("Chart.getChart('chart-fiber').data.datasets[0].backgroundColor") == "#15803d", "charts re-theme on OS switch")
        b.close()
    httpd.shutdown()
    print("\n%d passed, %d failed" % (passes, len(fails)))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
