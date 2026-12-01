// usda-proxy-worker.v1.3.1.js — Cloudflare Worker that lets the Food as Medicine app search USDA
// FoodData Central without exposing your API key in the browser.
//
// Deploy (free tier is plenty):
//   1. Get a free key: https://fdc.nal.usda.gov/api-key-signup
//   2. npm i -g wrangler && wrangler login
//   3. wrangler init usda-proxy  (choose "Hello World" Worker), replace src/index.js with this file
//   4. wrangler secret put USDA_API_KEY                    (paste the key)
//   5. In wrangler.toml add:  [vars]  ALLOWED_ORIGIN = "https://evalrjcom.github.io"
//   6. wrangler deploy  -> copy the https://<name>.<you>.workers.dev URL into the app's Profile screen
//   7. Optional: add a Cloudflare rate-limiting rule (e.g. 30 req/min per IP) on the worker route.
//
// v1.3.1 (audit):
//   [SEC]    API key sent in the X-Api-Key header, not the URL (URLs end up in logs and error messages).
//   [SEC]    Requests from a browser Origin other than ALLOWED_ORIGIN get 403 (was a 200 with a "null" CORS header,
//            so the quota was still spent). Non-browser clients send no Origin; use step 7's rate limit for those.
//   [FIX]    Missing ALLOWED_ORIGIN now fails loudly (500 "not configured") instead of silently blocking the app.
//   [ROBUST] Non-JSON or oversized upstream bodies return 502 with CORS headers (an uncaught throw returned a
//            Cloudflare error page without them, which the browser reported as a CORS failure).
//
// Security: GET-only; one fixed upstream path; query length capped; only the needed fields are returned;
// CORS restricted to ALLOWED_ORIGIN; API key never leaves the Worker; upstream timeout; responses edge-cached.

const UPSTREAM = "https://api.nal.usda.gov/fdc/v1/foods/search";
const NUTRIENTS = new Set(["203", "205", "208", "291", "306", "307", "606", "957", "958"]);
const MAX_Q = 80;
const TIMEOUT_MS = 8000;
const CACHE_TTL = 86400; // 1 day
const MAX_UPSTREAM_BYTES = 4 * 1024 * 1024;

function cors(origin, allowed) {
  return {
    "Access-Control-Allow-Origin": origin === allowed ? allowed : "null",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600", ...headers }
  });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "";
    const h = cors(origin, allowed);
    if (!env.USDA_API_KEY || !allowed) return json({ error: "not configured" }, 500, h);
    if (origin && origin !== allowed) return json({ error: "origin not allowed" }, 403, h);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (request.method !== "GET") return json({ error: "method" }, 405, h);

    const url = new URL(request.url);
    if (url.pathname.replace(/\/+$/, "") !== "/search") return json({ error: "not found" }, 404, h);
    const q = (url.searchParams.get("q") || "").trim();
    if (q.length < 2 || q.length > MAX_Q || /[\u0000-\u001f]/.test(q)) return json({ error: "bad query" }, 400, h);

    // Edge cache keyed on the normalised query only (never on the API key).
    const cacheKey = new Request("https://cache.local/search?q=" + encodeURIComponent(q.toLowerCase()));
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return new Response(hit.body, { status: 200, headers: { ...Object.fromEntries(hit.headers), ...h } });

    const up = new URL(UPSTREAM);
    up.searchParams.set("query", q);
    up.searchParams.set("pageSize", "12");
    up.searchParams.set("dataType", "Foundation,SR Legacy,Branded");

    let res, data;
    try {
      res = await fetch(up.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "application/json", "X-Api-Key": env.USDA_API_KEY } });
    } catch (e) {
      return json({ error: "upstream timeout" }, 504, h);
    }
    if (res.status === 429) return json({ error: "busy" }, 503, h);
    if (!res.ok) return json({ error: "upstream " + res.status }, 502, h);
    try {
      const len = Number(res.headers.get("content-length"));
      if (len > MAX_UPSTREAM_BYTES) throw new Error("too large");
      const text = await res.text();
      if (text.length > MAX_UPSTREAM_BYTES) throw new Error("too large");
      data = JSON.parse(text);
    } catch (e) {
      return json({ error: "bad upstream response" }, 502, h);
    }
    if (!data || typeof data !== "object") return json({ error: "bad upstream response" }, 502, h);
    const foods = (Array.isArray(data.foods) ? data.foods : []).slice(0, 12).map((f) => ({
      description: String(f.description || "").slice(0, 120),
      brandOwner: f.brandOwner ? String(f.brandOwner).slice(0, 60) : undefined,
      gtinUpc: f.gtinUpc ? String(f.gtinUpc).slice(0, 14) : undefined,
      servingSize: typeof f.servingSize === "number" ? f.servingSize : undefined,
      servingSizeUnit: f.servingSizeUnit ? String(f.servingSizeUnit).slice(0, 8) : undefined,
      foodNutrients: (Array.isArray(f.foodNutrients) ? f.foodNutrients : [])
        .filter((n) => NUTRIENTS.has(String(n.nutrientNumber)))
        .map((n) => ({ nutrientNumber: String(n.nutrientNumber), value: n.value }))
    }));
    const out = json({ foods }, 200, {});
    ctx.waitUntil(cache.put(cacheKey, new Response(out.clone().body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + CACHE_TTL } })));
    return new Response(out.body, { status: 200, headers: { ...Object.fromEntries(out.headers), ...h } });
  }
};
