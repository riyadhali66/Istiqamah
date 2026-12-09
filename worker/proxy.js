// SunnahSource proxy logic for the Istiqamah Worker (see worker/index.js). Proxies the optional
// SunnahSource online library so the API key never reaches the browser.
// The key is a Worker secret: SUNNAHSOURCE_API_KEY (Cloudflare dashboard →
// Workers → istiqamah → Settings → Variables and Secrets).

export const UPSTREAM = "https://sunnahsource.org/islamicapis/api/v1/";
export const LANGS = ["en", "ur", "ru", "ms", "id", "fr", "de", "tr", "zh-CN"];
export const ALLOWED_ORIGINS = ["https://riyadhali66.github.io", "https://localhost", "capacitor://localhost", "http://localhost"];

const int = (min, max) => (v) => /^\d{1,6}$/.test(v) && +v >= min && +v <= max;
const slug = (v) => /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(v);
const place = (v) => /^[\p{L}\p{M} .'-]{1,60}$/u.test(v);
const MODES = ["today", "month", "year", "convert"];

// name → [upstream file, required params, cache seconds]
export const ENDPOINTS = {
  hadith: ["hadith.php", { book: slug, number: int(1, 100000) }, 2592000],
  quran: ["quran.php", { surah: int(1, 114) }, 2592000],
  tafseer: ["tafseer.php", { source: slug, surah: int(1, 114) }, 2592000],
  wbw: ["wbw.php", { surah: int(1, 114) }, 2592000],
  topics: ["topics.php", {}, 2592000],
  duas: ["duas.php", {}, 2592000],
  anbiya: ["anbiya.php", {}, 2592000],
  sahaba: ["sahaba.php", {}, 2592000],
  azwaj: ["azwaj.php", {}, 2592000],
  seerat: ["seerat.php", { chapter: int(1, 1000) }, 2592000],
  "allah-names": ["allah-names.php", {}, 2592000],
  "baby-names": ["baby-names.php", {}, 2592000],
  kalimas: ["kalimas.php", {}, 2592000],
  "prayer-times": ["prayer-times.php", { city: place, country: place }, 3600],
  "hijri-calendar": ["hijri-calendar.php", { mode: (v) => MODES.includes(v) }, 3600],
};

const json = (body, status, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", ...headers } });

export function cors(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  const self = new URL(request.url).origin;
  if (origin !== self && !ALLOWED_ORIGINS.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}

export const endpointName = (url) => url.pathname.replace(/^.*\/api\/ss\//, "").replace(/\/$/, "");

// SunnahSource may issue one key per section. Keys come from Worker secrets:
// - SUNNAHSOURCE_API_KEYS: one JSON object, e.g. {"quran":"…","hadith":"…"}
//   (names as in ENDPOINTS; "default" is used for any section not listed)
// - SUNNAHSOURCE_API_KEY: a single key for every section (fallback)
export function keyFor(env, name) {
  let map = {};
  try { const m = JSON.parse(env.SUNNAHSOURCE_API_KEYS || "{}"); if (m && typeof m === "object" && !Array.isArray(m)) map = m; } catch {}
  const k = map[name] ?? map[ENDPOINTS[name]?.[0]] ?? map.default ?? env.SUNNAHSOURCE_API_KEY;
  return typeof k === "string" && k.trim() ? k.trim() : "";
}

// Builds the upstream URL from a request path like /api/ss/quran?surah=1&lang=en.
export function upstreamFor(url, key) {
  const name = endpointName(url);
  const spec = ENDPOINTS[name];
  if (!spec) return { error: "unknown_endpoint", status: 404 };
  const [file, params, ttl] = spec;
  const lang = url.searchParams.get("lang") || "en";
  if (!LANGS.includes(lang)) return { error: "bad_lang", status: 400 };
  const out = new URL(file, UPSTREAM);
  out.searchParams.set("lang", lang);
  for (const [p, ok] of Object.entries(params)) {
    const v = url.searchParams.get(p);
    if (v == null || !ok(v)) return { error: "bad_param", param: p, status: 400 };
    out.searchParams.set(p, v);
  }
  for (const p of url.searchParams.keys()) if (p !== "lang" && !(p in params)) return { error: "bad_param", param: p, status: 400 };
  const cacheKey = out.toString();
  out.searchParams.set("api_key", key);
  return { upstream: out.toString(), cacheKey, ttl };
}

export async function proxy(request, env, fetcher = fetch) {
  const headers = cors(request);
  if (headers === null) return json({ error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, headers);
  const key = keyFor(env, endpointName(new URL(request.url)));
  if (!key) return json({ error: "not_configured" }, 503, headers);
  const plan = upstreamFor(new URL(request.url), key);
  if (plan.error) return json({ error: plan.error, param: plan.param }, plan.status, headers);
  const cache = globalThis.caches?.default;
  const cacheReq = new Request(plan.cacheKey);
  const hit = cache && (await cache.match(cacheReq).catch(() => null));
  if (hit) return new Response(hit.body, { status: 200, headers: { ...Object.fromEntries(hit.headers), ...headers, "X-Cache": "HIT" } });
  let res;
  try {
    res = await fetcher(plan.upstream, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  } catch {
    return json({ error: "upstream_unreachable" }, 502, headers);
  }
  if (res.status === 429) return json({ error: "rate_limited" }, 429, headers);
  if (res.status === 401 || res.status === 403) return json({ error: "key_rejected" }, 502, headers);
  if (!res.ok) return json({ error: "upstream_error", upstreamStatus: res.status }, 502, headers);
  let text = await res.text();
  if (text.length > 8_000_000) return json({ error: "too_large" }, 502, headers);
  text = text.split(key).join("[key]"); // never echo the key back
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: "invalid_json" }, 502, headers); }
  if (body === null || typeof body !== "object") return json({ error: "invalid_json" }, 502, headers);
  const out = json(body, 200, { "Cache-Control": `public, max-age=${plan.ttl}` });
  if (cache) await cache.put(cacheReq, out.clone()).catch(() => {});
  return new Response(out.body, { status: 200, headers: { ...Object.fromEntries(out.headers), ...headers, "X-Cache": "MISS" } });
}
