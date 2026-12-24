// 2.35.0: Small Steps. The steps of one day grouped around the prayers, and an optional
// 30-day challenge. Pure data and maths, no DOM. Steps are ordinary habits, so streaks, the
// monthly map, printing and backups work with them. Names only: readings always open in the
// bundled Quran or the licensed dua library, and no reward is claimed for any step.
export const CHALLENGE_DAYS = 30;

const step = (id, label, more = {}) => ({ id, label, category: "Faith", target: 1, unit: "", ...more });
const prayer = (name) => ({ id: "prayer-" + name, label: "Pray " + name, prayer: true });

export const ROUTINE = [
  ["night", "Before Fajr", [
    step("wake-early", "Wake up before Fajr", { open: { topic: "waking" } }),
    step("tahajjud", "Tahajjud", { sunnah: true, open: { tool: "tahajjud" } }),
    step("dua-tahajjud", "Dua after Tahajjud", { hint: "Thank Allah, then ask for what you need." }),
  ]],
  ["fajr", "Fajr", [
    prayer("Fajr"),
    step("adhkar-am", "Morning adhkar", { open: { adhkar: "morning" } }),
    step("quran", "Read Quran", { target: 2, unit: "pages", open: { tool: "quran" } }),
    step("walk", "Morning walk", { category: "Health & Fitness", target: 20, unit: "minutes" }),
  ]],
  ["morning", "Morning", [
    step("sunnah-duha", "Duha prayer", { sunnah: true }),
    step("bismillah-work", "Work or study with Bismillah", { hint: "Halal earning, with a good intention." }),
  ]],
  ["dhuhr", "Dhuhr", [prayer("Dhuhr")]],
  ["asr", "Asr", [prayer("Asr"), step("adhkar-pm", "Evening adhkar", { open: { adhkar: "evening" } })]],
  ["maghrib", "Maghrib", [
    prayer("Maghrib"),
    step("surah-mulk", "Read Surah Al-Mulk", { open: { surah: 67 } }),
    step("surah-yasin", "Read Surah Ya-Sin", { open: { surah: 36 }, optional: true }),
    step("surah-waqiah", "Read Surah Al-Waqi'ah", { open: { surah: 56 }, optional: true }),
    step("family", "Family time", { category: "Family", target: 20, unit: "minutes" }),
  ]],
  ["isha", "Isha", [
    prayer("Isha"),
    step("sunnah-witr", "Witr prayer", { sunnah: true }),
    step("sleep-early", "Sleep early, with the sleep duas", { open: { topic: "sleep" } }),
  ]],
  ["day", "All day", [
    step("sunnah-rawatib", "Sunnah prayers (rawatib)", { sunnah: true }),
    step("salawat-100", "100 salawat", { target: 100, unit: "times" }),
    step("istighfar-100", "100 istighfar", { target: 100, unit: "times" }),
    step("good-deed", "Charity or a good deed"),
    step("parents", "Make your parents happy", { category: "Family" }),
  ]],
];
export const STEPS = ROUTINE.flatMap(([, , items]) => items);
export const stepById = (id) => STEPS.find((s) => s.id === id);
// Voluntary prayers stop together with the five when prayer is paused for the day.
export const PAUSED_WITH_PRAYER = new Set(STEPS.filter((s) => s.sunnah).map((s) => s.id));
export const toHabit = ({ id, label, category, target, unit }) => ({ id, label, category, target, unit, weight: 1 });

// Where a step sits in Your Daily Rhythm until the person moves it.
export const ROUTINE_ANCHORS = Object.fromEntries(ROUTINE.flatMap(([w, , items]) =>
  ["night", "day"].includes(w) ? [] : items.filter((s) => !s.prayer).map((s) => [s.id, w])));

// The last third of the night, from Maghrib to Fajr.
export function lastThird(maghrib, fajr) {
  const a = +maghrib, b = +fajr;
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? new Date(b - (b - a) / 3) : null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const noon = (key) => Date.parse(key + "T12:00:00Z");
export const routineDefaults = () => ({ start: "", goal: "", note: "" });
export function validRoutine(r) {
  return !!r && typeof r === "object" && !Array.isArray(r) &&
    Object.keys(r).every((k) => ["start", "goal", "note"].includes(k)) &&
    typeof r.start === "string" && (r.start === "" || (DAY.test(r.start) && Number.isFinite(noon(r.start)))) &&
    typeof r.goal === "string" && r.goal.length <= 200 && typeof r.note === "string" && r.note.length <= 1000;
}
// { day: 1…30, over } for today, or null when no challenge has started.
export function challengeDay(start, key) {
  if (!start) return null;
  const n = Math.round((noon(key) - noon(start)) / 864e5) + 1;
  return n < 1 ? null : { day: Math.min(n, CHALLENGE_DAYS), over: n > CHALLENGE_DAYS };
}
// One day's share of the routine steps the person had chosen on that day, 0…1.
// Paused steps are left out. null: nothing recorded.
export function dayShare(day, habits, isPaused) {
  if (!day) return null;
  const mine = habits.filter((h) => stepById(h.id) && !isPaused(h, day));
  if (!mine.length) return null;
  return mine.filter((h) => (Number(day.values?.[h.id]) || 0) >= h.target).length / mine.length;
}
