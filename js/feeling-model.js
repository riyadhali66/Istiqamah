// Feeling check-in (2.8.0). Pure data: which bundled verse and which bundled dhikr to
// suggest for a feeling and its reason. Verse text comes only from data/quran.json
// (Uthmani Arabic, Abdel Haleem English) and dhikr text only from the adhkar catalog:
// this file holds references, never religious text.

export const EMOTIONS = [
  { id: "anxious", label: "Anxious / Stressed", tone: "heavy", verse: ["13:28"], dhikr: "seen-morning-17" },
  { id: "sad", label: "Sad / Heavy", tone: "heavy", verse: ["2:286"], dhikr: "seen-morning-22" },
  { id: "overwhelmed", label: "Overwhelmed / Tired", tone: "heavy", verse: ["94:5", "94:6"], dhikr: "seen-morning-22" },
  { id: "angry", label: "Angry / Frustrated", tone: "heavy", verse: ["3:159"], dhikr: "seen-morning-33" },
  { id: "grateful", label: "Grateful", tone: "light", verse: ["14:7"], dhikr: "seen-morning-34" },
  { id: "peaceful", label: "Peaceful / Content", tone: "light", verse: ["2:152"], dhikr: "seen-morning-21" },
  { id: "hope", label: "Seeking Hope", tone: "heavy", verse: ["39:53"], dhikr: "seen-morning-18" },
];

export const REASONS = [
  { id: "finances", label: "Finances / Debt", verse: ["65:3"], dhikr: "azkar-5a0feb3546279c367a2f" },
  { id: "work", label: "Work", verse: ["29:69"] },
  { id: "family", label: "Family" },
  { id: "health", label: "Health", dhikr: "seen-morning-16" },
  { id: "spiritual", label: "Spiritual", verse: ["39:53"], dhikr: "seen-morning-33" },
  { id: "lonely", label: "Lonely", verse: ["2:152"] },
  { id: "general", label: "General" },
];

export const emotionById = (id) => EMOTIONS.find((e) => e.id === id) || null;
export const reasonById = (id) => REASONS.find((r) => r.id === id) || null;

// Every verse and dhikr id this file can suggest (checked against the bundled data by tests).
export function allRefs() {
  const verses = new Set(), dhikr = new Set();
  for (const x of [...EMOTIONS, ...REASONS]) { (x.verse || []).forEach((v) => verses.add(v)); if (x.dhikr) dhikr.add(x.dhikr); }
  return { verses: [...verses], dhikr: [...dhikr] };
}

// A reason refines the suggestion only for heavy feelings: gratitude and contentment keep
// their own verse whatever the reason.
export function guidanceFor(emotionId, reasonId) {
  const e = emotionById(emotionId);
  if (!e) return null;
  const r = e.tone === "heavy" ? reasonById(reasonId) : null;
  return { emotion: e.id, reason: reasonId || null, verse: r?.verse || e.verse, dhikr: r?.dhikr || e.dhikr };
}

// "94:5" refs to verse records from data/quran.json, in order; missing refs are skipped.
export function versesFor(refs, quran = []) {
  return refs.map((ref) => {
    const [c, v] = ref.split(":").map(Number);
    return quran.find((q) => q.chapter === c && q.verse === v);
  }).filter(Boolean);
}
export function refLabel(refs) {
  const [c] = refs[0].split(":");
  const vs = refs.map((r) => r.split(":")[1]);
  return `${c}:${vs.length > 1 ? `${vs[0]}–${vs.at(-1)}` : vs[0]}`;
}

export function validFeeling(f) {
  const keys = ["emotion", "intensity", "reason", "note", "at"];
  return !!f && typeof f === "object" && !Array.isArray(f) &&
    Object.keys(f).every((k) => keys.includes(k)) &&
    !!emotionById(f.emotion) &&
    Number.isInteger(f.intensity) && f.intensity >= 0 && f.intensity <= 100 &&
    (f.reason == null || !!reasonById(f.reason)) &&
    (f.note == null || (typeof f.note === "string" && f.note.length <= 140)) &&
    typeof f.at === "string" && f.at.length <= 40 && !Number.isNaN(Date.parse(f.at));
}
