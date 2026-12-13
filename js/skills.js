// Skills coach: state changes, Today integration and the optional AI coach client.
import { session } from "./session.js?v=2.22.0";
import { today, offsetDay } from "./dates.js?v=2.22.0";
import { getDay, save, syncTodayHabits } from "./records.js?v=2.22.0";
import { PROXY_ORIGIN } from "./online-config.js?v=2.22.0";
import { skillsDefaults, newSkill, habitId, progress, followUp, cleanLines, MINUTES } from "./skills-model.js?v=2.22.0";

export const skills = () => session.state.skills || skillsDefaults(); // reading never writes
const forWrite = () => (session.state.skills ??= skillsDefaults());
const makeId = () => {
  const a = new Uint8Array(6); crypto.getRandomValues(a);
  return [...a].map((x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("") + Date.now().toString(36).slice(-4);
};
export const find = (id) => skills().items.find((s) => s.id === id);
export const skillProgress = (s) => progress(s, session.state.days, today(), offsetDay);
export const skillFollowUp = (s) => followUp(s, session.state.days, today(), offsetDay);

// The daily practice is an ordinary habit, so it counts in the score, the
// streak, "Next good deed" and the weekly review like everything else.
function upsertHabit(s) {
  const id = habitId(s), habits = session.state.habits, i = habits.findIndex((h) => h.id === id);
  if (s.status !== "active") { if (i >= 0) habits.splice(i, 1); }
  else {
    const h = { id, label: s.name, category: "Skills", target: s.minutes, unit: "minutes", weight: 1 };
    if (i >= 0) habits[i] = { ...habits[i], ...h }; else habits.push(h);
  }
  syncTodayHabits();
}

export function createSkill(input) {
  const st = forWrite();
  if (st.items.length >= 12) return null;
  const s = newSkill(input, today(), makeId);
  st.items.push(s);
  upsertHabit(s);
  return s;
}
export function updateSkill(id, patch) {
  const s = forWrite().items.find((x) => x.id === id);
  if (!s) return null;
  if (patch.name != null) s.name = String(patch.name).trim().slice(0, 60) || s.name;
  if (patch.why != null) s.why = String(patch.why).trim().slice(0, 200);
  if (patch.minutes != null && MINUTES.includes(+patch.minutes)) s.minutes = +patch.minutes;
  if (patch.status && ["active", "paused", "done"].includes(patch.status)) s.status = patch.status;
  upsertHabit(s);
  return s;
}
export function removeSkill(id) {
  const st = forWrite(), i = st.items.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const [s] = st.items.splice(i, 1);
  s.status = "done"; upsertHabit(s); // removes the habit; past days keep their records
  return true;
}
export function toggleMilestone(id, mid) {
  const s = find(id), m = s?.milestones.find((x) => x.id === mid);
  if (!m) return null;
  m.done = !m.done; m.doneOn = m.done ? today() : null;
  if (s.milestones.every((x) => x.done)) { s.status = "done"; upsertHabit(s); }
  else if (s.status === "done") { s.status = "active"; upsertHabit(s); }
  save();
  return m;
}
export function renameMilestone(id, mid, title) {
  const m = find(id)?.milestones.find((x) => x.id === mid), t = String(title || "").trim().slice(0, 120);
  if (!m || !t) return false;
  m.title = t; delete m.key; save(); return true;
}
export function addMilestone(id, title) {
  const s = find(id), t = String(title || "").trim().slice(0, 120);
  if (!s || !t || s.milestones.length >= 12) return false;
  s.milestones.push({ id: makeId(), title: t, done: false, doneOn: null }); save(); return true;
}
export function removeMilestone(id, mid) {
  const s = find(id);
  if (!s || s.milestones.length <= 1) return false;
  s.milestones = s.milestones.filter((m) => m.id !== mid); save(); return true;
}
// Replace the not-yet-done steps with a new plan (from the AI coach), keeping finished ones.
export function replacePlan(id, titles) {
  const s = find(id), lines = cleanLines(titles, 12 - (find(id)?.milestones.filter((m) => m.done).length || 0));
  if (!s || !lines.length) return false;
  s.milestones = [...s.milestones.filter((m) => m.done), ...lines.map((t) => ({ id: makeId(), title: t, done: false, doneOn: null }))];
  save(); return true;
}
export function logMinutes(id, add) {
  const s = find(id);
  if (!s || s.status !== "active") return false;
  const d = getDay(today()), hid = habitId(s);
  d.values[hid] = Math.min(1440, Math.max(0, (+d.values[hid] || 0) + add));
  save(); return true;
}
export function markNudged(id) { const s = find(id); if (s) { s.nudged = today(); save(); } }
export function makeSmaller(id) {
  const s = find(id); if (!s) return false;
  const i = MINUTES.indexOf(s.minutes); s.minutes = MINUTES[Math.max(0, i - 1)]; s.nudged = today(); upsertHabit(s); return true;
}
export function setAi(on) { forWrite().ai = !!on; save(); }

// Today: the most important skills follow-up, if any.
export function todayNudge() {
  for (const s of skills().items) {
    const f = skillFollowUp(s);
    if (f && ["behind", "milestone", "finished"].includes(f.kind)) return { skill: s, ...f };
  }
  return null;
}

// ---- Optional AI coach (Cloudflare Workers AI through the Istiqamah Worker) ----
export function coachBase(loc = globalThis.location, native = !!globalThis.Capacitor?.isNativePlatform?.()) {
  if (PROXY_ORIGIN) return PROXY_ORIGIN.replace(/\/$/, "") + "/api/coach";
  if (native || !loc || /github\.io$/.test(loc.hostname) || loc.protocol === "file:") return null;
  return loc.origin + "/api/coach";
}
// Only these fields leave the device: no name, no records, no "why".
export function coachPayload(s, mode, question, lang) {
  return {
    mode, lang: ["en", "ar", "ur", "ml", "hi", "bn", "id", "tr", "fr"].includes(lang) ? lang : "en",
    skill: { name: s.name, type: s.type, level: s.level, minutes: s.minutes, milestones: s.milestones.map((m) => ({ title: m.title, done: m.done })) },
    ...(mode === "ask" ? { question: String(question || "").trim().slice(0, 300) } : {}),
  };
}
export async function askCoach(s, mode, question, lang, titleOf = (m) => m.title) {
  const base = coachBase();
  if (!base) throw Object.assign(new Error("not_configured"), { code: "not_configured" });
  if (navigator.onLine === false) throw Object.assign(new Error("offline"), { code: "offline" });
  const body = coachPayload({ ...s, milestones: s.milestones.map((m) => ({ ...m, title: titleOf(m) })) }, mode, question, lang);
  let res;
  try { res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "omit", signal: AbortSignal.timeout(25000) }); }
  catch (e) { throw Object.assign(new Error("offline"), { code: e?.name === "TimeoutError" ? "timeout" : "offline" }); }
  let j = null; try { j = await res.json(); } catch {}
  if (!res.ok || !j) throw Object.assign(new Error("server"), { code: j?.error === "not_configured" ? "not_configured" : "server" });
  const steps = cleanLines(j.steps, 8), tip = typeof j.tip === "string" ? cleanLines([j.tip], 1, 240)[0] || "" : "";
  if (!steps.length) throw Object.assign(new Error("invalid"), { code: "invalid" });
  return { steps, tip };
}
