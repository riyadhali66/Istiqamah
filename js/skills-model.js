// Skills coach: pure model (no DOM, no network). Plans, validation, progress
// and follow-up rules used by the offline guide, the UI and the tests.

export const SKILL_TYPES = ["language", "coding", "trading", "design", "quran", "general"];
export const LEVELS = ["new", "some", "good"];
export const MINUTES = [10, 15, 20, 30, 45, 60];

// Six milestones per kind of skill. Titles are i18n keys (UI text, not religious text).
export const TEMPLATES = {
  language: ["Learn the sounds and alphabet", "Your first 100 words", "Simple sentences about your day", "Listen 10 minutes a day", "A 5-minute conversation", "Read a short article"],
  coding: ["Set up your tools", "Learn the basics: variables, loops, functions", "Build a tiny project", "Read and change someone else's code", "Build a real project you need", "Share it and ask for feedback"],
  trading: ["Learn the market basics and terms", "Practise on a demo account", "Write your trading rules", "Keep a trade journal", "Back-test one strategy", "Review a month of results"],
  design: ["Study 10 examples you admire", "Learn the tool's basics", "Copy one design to learn", "Make your own first piece", "Get feedback and redo it", "Build a small portfolio"],
  quran: ["Learn the letters and their sounds", "Find a qualified teacher", "Read a little with your teacher every week", "Learn tajweed rules step by step", "Memorize a short surah with your teacher", "Revise what you memorized daily"],
  general: ["Decide what done looks like", "Find one good course or book", "Learn the basics", "Practise with a small project", "Get feedback", "Teach someone what you learned"],
};
// Practice hours a milestone usually takes, by level.
const HOURS = { new: 6, some: 5, good: 4 };

const KEYWORDS = {
  language: /\b(arabic|english|french|spanish|german|turkish|urdu|hindi|malayalam|chinese|japanese|korean|language|speak|ielts|toefl)\b/i,
  quran: /\b(quran|qur'an|tajweed|tajwid|hifz|memori[sz]e|recit)/i,
  coding: /\b(code|coding|program|python|javascript|java|react|flutter|web|app|mql5|mql4|sql|ai|machine learning|data)\b/i,
  trading: /\b(trad(e|ing)|forex|stocks?|crypto|invest|gold|xauusd|price action)\b/i,
  design: /\b(design|photoshop|figma|canva|illustrat|draw|video|edit|photo|ui|ux|logo)\b/i,
};
export function detectType(name) {
  const s = String(name || "");
  // Quran first: "Arabic for Quran" is a Quran goal.
  for (const t of ["quran", "language", "trading", "coding", "design"]) if (KEYWORDS[t].test(s)) return t;
  return "general";
}

const dateKey = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x + "T12:00:00Z")) && new Date(x + "T12:00:00Z").toISOString().slice(0, 10) === x;
const text = (x, n) => typeof x === "string" && x.trim().length > 0 && x.length <= n;
const sid = (x) => typeof x === "string" && /^[a-z0-9]{4,24}$/.test(x);
const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
const keys = (o, allowed) => Object.keys(o).every((k) => allowed.includes(k));

export const skillsDefaults = () => ({ items: [], ai: false });

export function validMilestone(m) {
  return obj(m) && keys(m, ["id", "title", "done", "doneOn", "key"]) && sid(m.id) && text(m.title, 120) && typeof m.done === "boolean" &&
    (m.doneOn == null || dateKey(m.doneOn)) && (m.key == null || typeof m.key === "boolean");
}
export function validSkill(s) {
  return obj(s) && keys(s, ["id", "name", "why", "type", "level", "minutes", "start", "status", "milestones", "nudged"]) &&
    sid(s.id) && text(s.name, 60) && (s.why == null || (typeof s.why === "string" && s.why.length <= 200)) &&
    SKILL_TYPES.includes(s.type) && LEVELS.includes(s.level) && MINUTES.includes(s.minutes) && dateKey(s.start) &&
    ["active", "paused", "done"].includes(s.status) && Array.isArray(s.milestones) && s.milestones.length >= 1 && s.milestones.length <= 12 &&
    s.milestones.every(validMilestone) && new Set(s.milestones.map((m) => m.id)).size === s.milestones.length &&
    (s.nudged == null || dateKey(s.nudged));
}
export function validSkills(x) {
  return obj(x) && keys(x, ["items", "ai"]) && Array.isArray(x.items) && x.items.length <= 12 && x.items.every(validSkill) &&
    new Set(x.items.map((s) => s.id)).size === x.items.length && typeof x.ai === "boolean";
}

export const habitId = (skill) => "skill-" + skill.id;

// Builds a new skill. `key: true` marks a template title (translated on screen);
// titles the person or the AI writes are shown as typed.
export function newSkill({ name, why = "", type, level = "new", minutes = 20 }, start, makeId) {
  const kind = SKILL_TYPES.includes(type) ? type : detectType(name);
  const skip = level === "good" ? 2 : level === "some" ? 1 : 0;
  return {
    id: makeId(), name: String(name).trim().slice(0, 60), why: String(why || "").trim().slice(0, 200), type: kind,
    level: LEVELS.includes(level) ? level : "new", minutes: MINUTES.includes(+minutes) ? +minutes : 20, start, status: "active",
    milestones: TEMPLATES[kind].map((title, i) => ({ id: makeId(), title, key: true, done: i < skip, doneOn: i < skip ? start : null })),
  };
}

export function minutesLogged(skill, days) {
  const id = habitId(skill);
  let total = 0;
  for (const d of Object.values(days || {})) total += Math.max(0, Math.min(1440, +d?.values?.[id] || 0));
  return total;
}
function practiceDays(skill, days, from, to) {
  const id = habitId(skill);
  return Object.entries(days || {}).filter(([k, d]) => k >= from && k <= to && (+d?.values?.[id] || 0) > 0).map(([k]) => k).sort();
}

export function progress(skill, days, todayKey, offsetDay) {
  const done = skill.milestones.filter((m) => m.done).length, total = skill.milestones.length;
  const minutes = minutesLogged(skill, days);
  const weekFrom = offsetDay(todayKey, -6);
  const week = practiceDays(skill, days, weekFrom, todayKey).reduce((a, k) => a + (+days[k].values[habitId(skill)] || 0), 0);
  // Streak of consecutive practice days ending today (or yesterday if today is not yet logged).
  let streak = 0, k = (+days[todayKey]?.values?.[habitId(skill)] || 0) > 0 ? todayKey : offsetDay(todayKey, -1);
  while ((+days[k]?.values?.[habitId(skill)] || 0) > 0 && streak < 3650) { streak++; k = offsetDay(k, -1); }
  const left = total - done, hoursLeft = left * HOURS[skill.level];
  const weeks = left ? Math.max(1, Math.ceil((hoursLeft * 60) / (skill.minutes * 7))) : 0;
  return { done, total, percent: Math.round((done / total) * 100), minutes, week, weekTarget: skill.minutes * 7, streak, weeks,
    current: skill.milestones.find((m) => !m.done) || null };
}

// What the guide should say today, most important first.
export function followUp(skill, days, todayKey, offsetDay) {
  if (skill.status !== "active") return null;
  const p = progress(skill, days, todayKey, offsetDay);
  if (!p.current) return { kind: "finished", progress: p };
  const id = habitId(skill);
  if (todayKey > skill.start) {
    let missed = 0;
    for (let i = 1; i <= 3; i++) { const k = offsetDay(todayKey, -i); if (k < skill.start) break; if ((+days[k]?.values?.[id] || 0) <= 0) missed++; }
    if (missed >= 3 && skill.nudged !== todayKey && (+days[todayKey]?.values?.[id] || 0) <= 0) return { kind: "behind", progress: p };
  }
  // Enough practice since the last finished milestone: suggest ticking the current one.
  const lastDone = skill.milestones.filter((m) => m.done && m.doneOn).map((m) => m.doneOn).sort().at(-1) || skill.start;
  const since = Object.entries(days || {}).filter(([k]) => k >= lastDone).reduce((a, [, d]) => a + (+d?.values?.[id] || 0), 0);
  if (since >= HOURS[skill.level] * 60 && skill.nudged !== todayKey) return { kind: "milestone", progress: p };
  if (p.done === 0 && p.minutes === 0) return { kind: "start", progress: p };
  return { kind: "steady", progress: p };
}

// Cleans AI suggestions before they are shown or saved: plain short lines only.
export function cleanLines(lines, max = 8, len = 120) {
  if (!Array.isArray(lines)) return [];
  return lines.filter((x) => typeof x === "string").map((x) => x.replace(/[<>{}\[\]`*_#]/g, "").replace(/\s+/g, " ").trim()).filter((x) => x.length >= 3).map((x) => x.slice(0, len)).slice(0, max);
}
