// Recovery goal: state for today's goal (stored in settings.recovery).
import { session } from "./session.js?v=2.22.0";
import { today, offsetDay } from "./dates.js?v=2.22.0";
import { getDay, isPaused, save } from "./records.js?v=2.22.0";
import { recoveryPlan } from "./recovery-model.js?v=2.22.0";

export const plan = () => recoveryPlan(session.state, today(), offsetDay, isPaused);
export function goal() {
  const r = session.state.settings.recovery;
  return r && r.date === today() ? r : null;
}
export function setGoal(habit, target) { session.state.settings.recovery = { date: today(), habit, target }; save(); }
export function dismiss() { session.state.settings.recovery = { date: today(), dismissed: true }; save(); }
export function goalDone(r = goal()) { return !!r && !r.dismissed && (+getDay(today()).values[r.habit] || 0) >= r.target; }
export function completeGoal() {
  const r = goal(); if (!r || r.dismissed) return false;
  const d = getDay(today());
  d.values[r.habit] = Math.max(+d.values[r.habit] || 0, r.target);
  save(); return true;
}
