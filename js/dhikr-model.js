// Dhikr counter themes (2.7.0). Pure data and maths, no DOM, so it can be tested in Node.
// The dhikr text itself always comes from the bundled licensed catalog (adhkar-data.js):
// nothing here adds, translates or paraphrases any dhikr or dua.

// Tier 1 ("detailed") scenes whose timeline is scrubbed by progress, and the bundled
// catalog entries that use them. Everything else gets the tier 2 ambient background.
export const DETAILED = ["rizq", "sleep", "morning", "forgiveness"];

// Catalog ids with a fixed theme (checked before the category rules below).
const BY_ID = {
  // Before-sleep dua asking Allah to settle debt and free from poverty (Azkar DB).
  "azkar-5a0feb3546279c367a2f": "rizq",
  // Morning istighfar, 100 times (Seen Arabic).
  "seen-morning-33": "forgiveness",
};
const BY_CATEGORY = { sleep: "sleep", morning: "morning", forgiveness: "forgiveness", "tarefe-morning": "morning" };

// Video for a detailed theme (Higgsfield clips, see docs/DHIKR-MEDIA.md), scrubbed by progress.
// Empty means the built-in canvas scene is drawn instead. A video that fails to load
// also falls back to the canvas scene.
export const MEDIA = { rizq: "media/dhikr/rizq.mp4", sleep: "media/dhikr/sleep.mp4", morning: "media/dhikr/morning.mp4", forgiveness: "media/dhikr/forgiveness.mp4" };

// Calm palettes for the tier 2 ambient background, by catalog category.
export const AMBIENT = {
  evening: ["#2B2350", "#6B4B8A", "#E9C48F"],
  "after-prayer": ["#0F3B31", "#1B5A49", "#9FD6BC"],
  waking: ["#3B4A6B", "#C99A6B", "#F2D7A6"],
  general: ["#14352D", "#2E6B58", "#E9C48F"],
  default: ["#152A3A", "#2E5A6B", "#9FD6BC"],
};

export function themeFor(entry) {
  if (!entry) return "simple";
  return BY_ID[entry.id] || BY_ID[entry.base] || BY_CATEGORY[entry.category] || "simple";
}
export function tierFor(entry) {
  return DETAILED.includes(themeFor(entry)) ? "detailed" : "simple";
}
export function ambientFor(entry) {
  return AMBIENT[entry?.category] || AMBIENT[entry?.period] || AMBIENT.default;
}
export function mediaFor(entry) {
  const url = MEDIA[themeFor(entry)] || "";
  return /^media\/dhikr\/[a-z-]+\.(mp4|webm)$/.test(url) ? url : "";
}

// Entries without a prescribed count are counted in rounds of 33 unless the person set
// their own goal. Returns what the ring and the scene show.
export const ROUND = 33;
export function progressFor(count, target) {
  const n = Math.max(0, Number(count) || 0);
  if (target) return { ring: Math.min(1, n / target), scene: Math.min(1, n / target), goal: target, done: n >= target, shown: n };
  const inRound = n % ROUND;
  return { ring: n && !inRound ? 1 : inRound / ROUND, scene: Math.min(1, n / ROUND), goal: ROUND, done: false, shown: n, round: n > 0 && !inRound };
}

// Data-driven view of a catalog entry for the counter. Transliteration is only shown
// when a licensed source supplies it; the bundled sources do not, so it stays empty.
export function dhikrItem(entry, { lang = "en", target = null } = {}) {
  const theme = themeFor(entry);
  return {
    id: entry.id,
    arabic: entry.text,
    transliteration: entry.transliteration || "",
    translation: entry.en || "", // English from the licensed source, shown in every UI language
    reference: entry.reference || "",
    targetCount: target || entry.count || null,
    animationTier: DETAILED.includes(theme) ? "detailed" : "simple",
    mediaUrl: mediaFor(entry),
    theme,
    category: entry.category,
    categoryLabel: entry.categoryLabel || "",
  };
}
