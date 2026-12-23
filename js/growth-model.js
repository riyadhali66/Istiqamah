// Phase 4 (2.3.0): settings shape, validation and pure helpers. No app imports.
// 2.33.2: no personal address in the code. Shared texts carry the address the app is open at;
// the Android app has no public address of its own, so it shares the text alone.
const here = globalThis.document?.baseURI ? new URL("./", document.baseURI) : null;
export const APP_URL = here?.protocol === "https:" && here.hostname !== "localhost" ? here.href : "";
// Steps of the setup wizard. Quick setup asks 0 (About you), 2 (Goals) and
// 7 (Pace); the others are offered later as "Personalize more".
export const QUICK_STEPS = [0, 2, 7];
export const PERSONALIZE_STEPS = [1, 3, 4, 5, 6];
export const growthDefaults = () => ({ quick: false, personalized: [], personalizeHidden: false, reviewSeen: "" });

const dateKey = (x) =>
  typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x + "T12:00:00Z")) && new Date(x + "T12:00:00Z").toISOString().slice(0, 10) === x;
export function validGrowth(g) {
  return (
    !!g &&
    typeof g === "object" &&
    !Array.isArray(g) &&
    Object.keys(g).every((k) => ["quick", "personalized", "personalizeHidden", "reviewSeen"].includes(k)) &&
    typeof g.quick === "boolean" &&
    Array.isArray(g.personalized) &&
    g.personalized.length <= PERSONALIZE_STEPS.length &&
    g.personalized.every((s) => PERSONALIZE_STEPS.includes(s)) &&
    typeof g.personalizeHidden === "boolean" &&
    (g.reviewSeen === "" || dateKey(g.reviewSeen))
  );
}

// Week summary from per-day numbers. `days` is an array of
// { score, active, habits: [{id,label,category,done,counted}] } for 7 days.
export function summarizeWeek(days, previous) {
  const active = days.filter((d) => d.active);
  const avg = (list) => (list.length ? Math.round(list.reduce((s, d) => s + d.score, 0) / list.length) : 0);
  const rates = new Map();
  for (const d of days)
    for (const h of d.habits) {
      if (!h.counted) continue;
      const r = rates.get(h.id) || { id: h.id, label: h.label, done: 0, total: 0 };
      r.total++;
      if (h.done) r.done++;
      rates.set(h.id, r);
    }
  const list = [...rates.values()].filter((r) => r.total >= 3);
  const weakest = list.sort((a, b) => a.done / a.total - b.done / b.total || a.label.localeCompare(b.label))[0] || null;
  const strongest = [...list].sort((a, b) => b.done / b.total - a.done / a.total || a.label.localeCompare(b.label))[0] || null;
  const score = avg(active), before = avg((previous || []).filter((d) => d.active));
  return {
    activeDays: active.length,
    score,
    change: previous ? score - before : 0,
    weakest: weakest && weakest.done < weakest.total ? { ...weakest, percent: Math.round((weakest.done / weakest.total) * 100) } : null,
    strongest: strongest && strongest.done ? { ...strongest, percent: Math.round((strongest.done / strongest.total) * 100) } : null,
  };
}

// Wrap text into lines that fit a width, using a measure function.
export function wrapText(text, width, measure) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? line + " " + w : w;
    if (line && measure(next) > width) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
