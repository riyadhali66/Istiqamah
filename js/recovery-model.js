import { trackingStart, missEligible } from "./tracking.js?v=2.22.0";
// Recovery goal: pure rules. Looks at the last 3 days for what was missed and at
// the last 7 days for what the person keeps, then proposes one small focus,
// anchored to a habit they already do well (habit stacking).

const isSkill = (h) => h.id.startsWith("skill-");
const isPrayer = (h) => h.id.startsWith("prayer-");

export function validRecovery(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return false;
  const ok = Object.keys(r).every((k) => ["date", "habit", "target", "dismissed"].includes(k));
  const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date);
  if (r.dismissed === true) return ok && date && r.habit == null && r.target == null;
  return ok && date && typeof r.habit === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(r.habit) && Number.isFinite(r.target) && r.target > 0 && r.target <= 1e6 && r.dismissed == null;
}

function dayRows(state, k, isPaused) {
  const d = state.days[k], habits = (d?.snapshot || state.habits).filter((h) => !isSkill(h));
  return habits.filter((h) => !(d && isPaused(h, d))).map((h) => ({ h, done: (+d?.values?.[h.id] || 0) >= h.target }));
}

export function recoveryPlan(state, todayKey, offsetDay, isPaused) {
  const start = trackingStart(state, todayKey);
  const window = [1, 2, 3].map((i) => offsetDay(todayKey, -i)).filter((k) => missEligible(state, k, todayKey));
  if (!window.length) return null;
  const missed = new Map();
  for (const k of window) for (const { h, done } of dayRows(state, k, isPaused)) if (!done) {
    const m = missed.get(h.id) || { id: h.id, label: h.label, unit: h.unit || "", target: h.target, weight: h.weight || 1, prayer: isPrayer(h), days: [] };
    m.days.push(k); missed.set(h.id, m);
  }
  const yRows = dayRows(state, window[0], isPaused);
  const yRate = yRows.length ? yRows.filter((r) => r.done).length / yRows.length : 1;
  const list = [...missed.values()];
  const prayerMissed = list.some((m) => m.prayer);
  if (window[0] !== offsetDay(todayKey, -1) || (yRate >= 0.6 && !prayerMissed) || !list.length) return null;

  // What they keep: completion over the 7 days before today.
  const week = [1, 2, 3, 4, 5, 6, 7].map((i) => offsetDay(todayKey, -i)).filter((k) => k >= start && state.days[k]);
  const kept = new Map();
  for (const k of week) for (const { h, done } of dayRows(state, k, isPaused)) {
    const s = kept.get(h.id) || { id: h.id, label: h.label, done: 0, total: 0 };
    s.total++; if (done) s.done++; kept.set(h.id, s);
  }
  const strengths = [...kept.values()].filter((s) => s.total >= 3 && s.done / s.total >= 0.7).sort((a, b) => b.done / b.total - a.done / a.total || b.done - a.done).slice(0, 2);

  // Prayers are already the Next good deed and have make-up logging, so the focus
  // is the most-missed other habit; prayers still show in the missed list first.
  list.sort((a, b) => (b.prayer - a.prayer) || (b.days.length - a.days.length) || (b.weight - a.weight) || (a.target - b.target));
  const f = list.find((m) => !m.prayer) || list[0];
  const small = f.target > 1 ? Math.max(1, Math.ceil(f.target / 2)) : 1;
  const anchor = strengths.find((s) => s.id !== f.id) || null;
  return {
    days: window.length, yesterdayRate: Math.round(yRate * 100), prayerMissed,
    missed: list.slice(0, 4).map((m) => ({ id: m.id, label: m.label, count: m.days.length, prayer: m.prayer })), more: Math.max(0, list.length - 4),
    strengths, anchor, focus: { id: f.id, label: f.label, unit: f.unit, target: f.target, small, prayer: f.prayer },
  };
}
