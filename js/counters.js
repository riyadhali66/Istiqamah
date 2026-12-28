// 2.46.0: the person's own named counters. Saved in tasbih.counters; the day's taps are in days[].tally.
import { session } from "./session.js?v=2.46.0";
import { storage } from "./storage.js?v=2.46.0";
import { getDay } from "./records.js?v=2.46.0";
import { today } from "./dates.js?v=2.46.0";
export const MAX = 30;
export const counters = () => session.state.tasbih.counters || [];
export const mineMode = () => session.state.tasbih.mode === "mine" && !session.state.adhkarPrefs.selected;
export const selectedCounter = () => counters().find((c) => c.id === session.state.tasbih.active) || counters()[0] || null;
export const activeCounter = () => (mineMode() ? selectedCounter() : null);
export const tally = (id, key = today()) => getDay(key).tally?.[id] || 0;
export const total = (id) => Object.values(session.state.days).reduce((sum, d) => sum + (d.tally?.[id] || 0), 0);
export function setTally(id, n, key = today()) {
  const d = getDay(key), before = d.tally?.[id];
  (d.tally ??= {})[id] = Math.min(1e6, Math.max(0, n));
  if (storage.save() !== false) return true;
  if (before == null) delete d.tally[id]; else d.tally[id] = before;
  return false;
}
export function saveCounter({ id, name, target }) {
  name = String(name || "").trim().slice(0, 40); target = Math.round(Number(target));
  if (!name || !(target >= 1 && target <= 10000)) return null;
  const tb = session.state.tasbih, list = (tb.counters ??= []), old = list.find((c) => c.id === id);
  if (old) Object.assign(old, { name, target });
  else {
    if (list.length >= MAX) return null;
    id = `c${Date.now().toString(36)}${list.length}`;
    list.push({ id, name, target });
  }
  tb.active = id;
  return storage.save() === false ? null : id;
}
export function removeCounter(id) {
  const tb = session.state.tasbih;
  tb.counters = counters().filter((c) => c.id !== id);
  if (tb.active === id) tb.active = tb.counters[0]?.id || "";
  return storage.save();
}
