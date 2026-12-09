// Pure helpers for the optional SunnahSource online library (no DOM, no network).

export const SS_LANGS = ["en", "ur", "ru", "ms", "id", "fr", "de", "tr", "zh-CN"];
export const SS_SOURCE = "SunnahSource (sunnahsource.org)";

// Library sections shown in the app. [id, endpoint, label, params]
export const SECTIONS = [
  ["quran", "quran", "Quran translation", ["surah"]],
  ["tafseer", "tafseer", "Tafseer", ["source", "surah"]],
  ["wbw", "wbw", "Word by word", ["surah"]],
  ["topics", "topics", "Quran topics", []],
  ["hadith", "hadith", "Hadith", ["book", "number"]],
  ["duas", "duas", "Duas & adhkar", []],
  ["anbiya", "anbiya", "Prophets", []],
  ["sahaba", "sahaba", "Sahaba", []],
  ["azwaj", "azwaj", "Mothers of the Believers", []],
  ["seerat", "seerat", "Seerah", ["chapter"]],
  ["names", "allah-names", "99 Names of Allah", []],
  ["kalimas", "kalimas", "Six Kalimas", []],
  ["baby", "baby-names", "Islamic baby names", []],
];
export const HADITH_BOOKS = ["bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah", "malik", "ahmad", "darimi", "riyadussalihin", "bulughalmaram", "adab", "shamail", "mishkat", "nawawi40", "qudsi40"];
export const DEFAULT_PARAMS = { surah: "1", source: "en-tafisr-ibn-kathir", book: "bukhari", number: "1", chapter: "1" };
// Static content changes rarely; live data (prayer times, hijri) expires sooner.
export const TTL = { "prayer-times": 3600e3, "hijri-calendar": 3600e3 };
export const STATIC_TTL = 30 * 86400e3;

const VALID = {
  surah: (v) => /^\d{1,3}$/.test(v) && +v >= 1 && +v <= 114,
  number: (v) => /^\d{1,6}$/.test(v) && +v >= 1,
  chapter: (v) => /^\d{1,4}$/.test(v) && +v >= 1,
  book: (v) => /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(v),
  source: (v) => /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(v),
  city: (v) => /^[\p{L}\p{M} .'-]{1,60}$/u.test(v),
  country: (v) => /^[\p{L}\p{M} .'-]{1,60}$/u.test(v),
  mode: (v) => ["today", "month", "year", "convert"].includes(v),
};
export const validParam = (name, value) => !!VALID[name]?.(String(value ?? ""));

// The app's UI languages map to SunnahSource languages; others fall back to English.
export function apiLang(appLang) {
  if (SS_LANGS.includes(appLang)) return { lang: appLang, fallback: false };
  return { lang: "en", fallback: appLang !== "ar" };
}

export function query(endpoint, params = {}, lang = "en") {
  const q = new URLSearchParams({ lang });
  for (const [k, v] of Object.entries(params)) {
    if (!validParam(k, v)) throw Object.assign(new Error("Invalid " + k), { code: "bad_param" });
    q.set(k, String(v));
  }
  return `${endpoint}?${q}`;
}

const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const pick = (o, keys) => { for (const k of keys) { const v = str(o?.[k]); if (v) return v; } return ""; };
const LONG = ["story", "bio", "content", "description", "text", "explanation", "tafseer", "translation", "meaning"];

function translationOf(item, lang) {
  const tr = item?.translations;
  const v = tr && typeof tr === "object" ? tr[lang] ?? tr.en : undefined;
  if (typeof v === "string") return { body: v.trim() };
  if (v && typeof v === "object") return { title: pick(v, ["title", "name"]), body: pick(v, LONG), verses: Array.isArray(v.verses) ? v.verses.filter((x) => typeof x === "string").slice(0, 60) : [] };
  return { body: pick(item, [`meaning_${lang}`, "meaning_en", "translation", "meaning"]) };
}

// Turns any SunnahSource payload into a flat, safe list for display.
export function normalize(json, lang = "en") {
  if (!json || typeof json !== "object") throw Object.assign(new Error("Invalid response"), { code: "invalid" });
  const root = Array.isArray(json) ? { items: json } : json.data && typeof json.data === "object" && !Array.isArray(json.data) ? { ...json, ...json.data } : json;
  const list = [root.items, root.ayahs, root.chapters, root.words, Array.isArray(root.data) ? root.data : null, root.names, root.hadiths].find(Array.isArray) || [];
  const verseList = list === root.ayahs; // ayahs: transliteration is a reading aid, not a title
  const items = list.filter((x) => x && typeof x === "object").slice(0, 5000).map((it, i) => {
    const tr = translationOf(it, lang);
    const ref = it.surah != null && it.ayah != null ? `${it.surah}:${it.ayah}` : it.collection ? `${str(it.collection)}${it.hadith_number != null ? " " + str(it.hadith_number) : ""}` : "";
    const words = Array.isArray(it.words) ? it.words.filter((w) => w && typeof w === "object").slice(0, 200).map((w) => ({ arabic: str(w.arabic), meaning: translationOf(w, lang).body, transliteration: str(w.transliteration) })) : [];
    return {
      key: str(it.id ?? it.number ?? it.ayah ?? it.position ?? i + 1) || String(i + 1),
      number: str(it.number ?? it.ayah ?? it.order ?? it.id ?? it.position),
      title: tr.title || pick(it, verseList ? ["name_en", "name", "title"] : ["name_en", "name", "title", "transliteration", "slug"]) || ref,
      arabic: pick(it, ["arabic", "name_ar", "text_ar"]),
      transliteration: str(it.transliteration),
      body: tr.body,
      verses: tr.verses || [],
      words,
      meta: [str(it.title) && tr.title ? str(it.title) : "", str(it.category), str(it.gender), str(it.narrator), ref && ref !== tr.title ? ref : "", str(it.reference), it.icon ? str(it.icon) : ""].filter(Boolean),
    };
  });
  if (!items.length && !str(root.title)) throw Object.assign(new Error("Empty response"), { code: "invalid" });
  const surah = root.surah && typeof root.surah === "object" ? root.surah : null;
  return {
    title: surah ? pick(surah, ["name_english", "name", "name_en"]) || str(root.title) : str(root.title),
    subtitle: surah ? pick(surah, ["name_arabic", "arabic", "name_ar"]) : "",
    description: str(root.description),
    note: str(root.note),
    items,
  };
}

export function filterItems(items, q) {
  const s = String(q || "").trim().toLowerCase();
  if (!s) return items;
  return items.filter((it) => [it.title, it.arabic, it.transliteration, it.body, ...it.meta].some((x) => x && x.toLowerCase().includes(s)));
}
