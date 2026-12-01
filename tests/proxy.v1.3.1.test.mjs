// proxy.v1.3.1.test.mjs — unit tests for proxy/usda-proxy-worker.v1.3.1.js (no network, no Cloudflare account).
// Usage: node tests/proxy.v1.3.1.test.mjs   (exit code 1 on any failure; run by CI)
import worker from "../proxy/usda-proxy-worker.v1.3.1.js";

const ORIGIN = "https://evalrjcom.github.io";
const ENV = { USDA_API_KEY: "SECRET-KEY", ALLOWED_ORIGIN: ORIGIN };
let fails = 0, passes = 0, upstream = [];
const check = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); cond ? passes++ : fails++; };

// Minimal stand-ins for the Workers runtime.
const store = new Map();
globalThis.caches = { default: { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => { store.set(r.url, res); } } };
let reply = () => new Response(JSON.stringify({ foods: [{ description: "Spinach, raw", foodNutrients: [{ nutrientNumber: 208, value: 23 }, { nutrientNumber: 999, value: 1 }] }] }), { status: 200 });
globalThis.fetch = async (url, init) => { upstream.push({ url: String(url), headers: init.headers }); return reply(); };
const ctx = { waitUntil: (p) => p };
const call = (path, { origin = ORIGIN, method = "GET", env = ENV } = {}) =>
  worker.fetch(new Request("https://p.example.workers.dev" + path, { method, headers: origin ? { Origin: origin } : {} }), env, ctx);

let r = await call("/search?q=spinach");
let body = await r.json();
check(r.status === 200 && body.foods[0].description === "Spinach, raw", "search returns trimmed foods");
check(body.foods[0].foodNutrients.length === 1, "only whitelisted nutrient numbers are passed through");
check(r.headers.get("access-control-allow-origin") === ORIGIN, "CORS allows the configured origin");
check(!upstream[0].url.includes("SECRET-KEY") && upstream[0].headers["X-Api-Key"] === "SECRET-KEY", "API key sent in X-Api-Key header, never in the URL");

await call("/search?q=SPINACH");
check(upstream.length === 1, "second (case-insensitive) query served from edge cache");

r = await call("/search?q=kale", { origin: "https://evil.example" });
check(r.status === 403 && upstream.length === 1, "foreign Origin rejected with 403 before spending quota");
r = await call("/search?q=kale", { origin: "" });
check(r.status === 200, "no Origin (non-browser client) still allowed; rate-limit rule covers it");

r = await call("/search?q=kale", { env: { USDA_API_KEY: "k" } });
check(r.status === 500 && (await r.json()).error === "not configured", "missing ALLOWED_ORIGIN fails loudly");
check((await call("/search?q=k")).status === 400, "query shorter than 2 chars rejected");
check((await call("/search?q=" + "a".repeat(81))).status === 400, "query longer than 80 chars rejected");
check((await call("/other?q=kale")).status === 404, "unknown path 404");
check((await call("/search?q=kale", { method: "POST" })).status === 405, "POST rejected");
check((await call("/search?q=kale", { method: "OPTIONS" })).status === 204, "CORS preflight answered");

reply = () => new Response("<html>gateway error</html>", { status: 200 });
r = await call("/search?q=broccoli");
check(r.status === 502 && r.headers.get("access-control-allow-origin") === ORIGIN, "non-JSON upstream -> 502 with CORS headers (was an uncaught throw)");
reply = () => new Response("{}", { status: 429 });
check((await call("/search?q=carrot")).status === 503, "upstream 429 mapped to 503 'busy'");
reply = () => { throw new Error("timeout"); };
check((await call("/search?q=beet")).status === 504, "upstream timeout -> 504");

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
