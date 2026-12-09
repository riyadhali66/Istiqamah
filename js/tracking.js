// Tracking dates (2.11.0). One local-date rule for Today's recovery goal and the Progress map,
// so neither judges days before someone started using the app.
// - trackingStart: the local date of setup (settings.startedOn), or for profiles made before
//   2.11.0 the earliest day on record.
// - The setup day itself is partial (setup can happen at 23:58), so it never counts as missed.
export const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function trackingStart(state, todayKey) {
  const s = state?.settings?.startedOn;
  if (typeof s === "string" && DATE.test(s) && s <= todayKey) return s;
  const keys = Object.keys(state?.days || {}).filter((k) => DATE.test(k)).sort();
  return keys[0] && keys[0] <= todayKey ? keys[0] : todayKey;
}

// "upcoming" (after today) · "before" (before tracking started) · "no-record" (eligible, nothing
// saved that day) · "recorded" (a saved day; a habit at 0 on it is a recorded zero).
export function dayStatus(state, key, todayKey) {
  if (key > todayKey) return "upcoming";
  if (key < trackingStart(state, todayKey)) return "before";
  const d = state?.days?.[key];
  return d && Object.keys(d.values || {}).length ? "recorded" : "no-record";
}

// Days that may be listed as missed: complete tracked days strictly between setup and today.
export function missEligible(state, key, todayKey) {
  return key < todayKey && key > trackingStart(state, todayKey);
}
