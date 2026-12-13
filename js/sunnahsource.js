// Optional SunnahSource online library client. Requests go to the Istiqamah
// Worker (/api/ss/...), which adds the API key; the browser never sees it.
import { PROXY_ORIGIN } from "./online-config.js?v=2.22.0";
import { query, normalize, apiLang, TTL, STATIC_TTL } from "./sunnahsource-model.js?v=2.22.0";

const CACHE = "sunnahsource-v1"; // not "istiqamah-*": app updates must not delete it
const memory = new Map();
const inflight = new Map();

export function proxyBase(loc = globalThis.location, native = !!globalThis.Capacitor?.isNativePlatform?.()) {
  if (PROXY_ORIGIN) return PROXY_ORIGIN.replace(/\/$/, "") + "/api/ss/";
  if (native || !loc || /github\.io$/.test(loc.hostname) || loc.protocol === "file:") return null;
  return loc.origin + "/api/ss/";
}
export const configured = () => !!proxyBase();

const fail = (code, extra) => Object.assign(new Error(code), { code, ...extra });

async function cached(q) {
  if (memory.has(q)) return memory.get(q);
  try {
    const res = await (await caches.open(CACHE)).match("https://sunnahsource.cache/" + q);
    if (!res) return null;
    const entry = { at: +res.headers.get("x-saved") || 0, json: await res.json() };
    memory.set(q, entry);
    return entry;
  } catch { return null; }
}
async function store(q, json) {
  const entry = { at: Date.now(), json };
  memory.set(q, entry);
  try { await (await caches.open(CACHE)).put("https://sunnahsource.cache/" + q, new Response(JSON.stringify(json), { headers: { "content-type": "application/json", "x-saved": String(entry.at) } })); } catch {}
}

async function network(q) {
  const base = proxyBase();
  if (!base) throw fail("not_configured");
  if (navigator.onLine === false) throw fail("offline");
  let res;
  try { res = await fetch(base + q, { headers: { Accept: "application/json" }, credentials: "omit", signal: AbortSignal.timeout(15000) }); }
  catch (e) { throw fail(e?.name === "TimeoutError" ? "timeout" : "offline"); }
  let body = null;
  try { body = await res.json(); } catch { if (res.ok) throw fail("invalid"); }
  if (!res.ok) throw fail({ not_configured: "not_configured", rate_limited: "rate_limited", key_rejected: "key_rejected", origin_not_allowed: "not_configured" }[body?.error] || "server");
  return body;
}

// Fetches one endpoint. Returns { data, lang, fallback, stale, savedAt }.
export async function load(endpoint, params = {}, appLang = "en", { refresh = false } = {}) {
  const { lang, fallback } = apiLang(appLang);
  const q = query(endpoint, params, lang);
  const ttl = TTL[endpoint] || STATIC_TTL;
  const hit = await cached(q);
  if (hit && !refresh && Date.now() - hit.at < ttl) return { data: normalize(hit.json, lang), lang, fallback, stale: false, savedAt: hit.at };
  if (inflight.has(q)) return inflight.get(q);
  const p = (async () => {
    try {
      const json = await network(q);
      const data = normalize(json, lang); // validate before caching
      await store(q, json);
      return { data, lang, fallback, stale: false, savedAt: Date.now() };
    } catch (e) {
      if (hit) return { data: normalize(hit.json, lang), lang, fallback, stale: true, savedAt: hit.at, error: e.code || "server" };
      throw e.code ? e : fail("invalid");
    } finally { inflight.delete(q); }
  })();
  inflight.set(q, p);
  return p;
}

export async function clearCache() { memory.clear(); try { await caches.delete(CACHE); } catch {} }

// Typed helpers for all 15 endpoints.
export const sunnahSource = {
  hadith: (book, number, l) => load("hadith", { book, number }, l),
  quran: (surah, l) => load("quran", { surah }, l),
  tafseer: (source, surah, l) => load("tafseer", { source, surah }, l),
  wordByWord: (surah, l) => load("wbw", { surah }, l),
  topics: (l) => load("topics", {}, l),
  duas: (l) => load("duas", {}, l),
  anbiya: (l) => load("anbiya", {}, l),
  sahaba: (l) => load("sahaba", {}, l),
  azwaj: (l) => load("azwaj", {}, l),
  seerat: (chapter, l) => load("seerat", { chapter }, l),
  allahNames: (l) => load("allah-names", {}, l),
  babyNames: (l) => load("baby-names", {}, l),
  kalimas: (l) => load("kalimas", {}, l),
  prayerTimes: (city, country, l) => load("prayer-times", { city, country }, l),
  hijriCalendar: (mode, l) => load("hijri-calendar", { mode }, l),
};
