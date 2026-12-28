// 2.46.0: checks for saved after-salah places, own counters and collections. Pure, so storage can use them while loading.
const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], MAX = 30;
export const validAfterSalah = (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.entries(v).every(([k, x]) =>
  PRAYERS.includes(k) && x && typeof x === "object" && Number.isInteger(x.i) && x.i >= 0 && x.i <= 50 && Number.isInteger(x.n) && x.n >= 0 && x.n <= 1000);
const isId = (v) => typeof v === "string" && /^[a-z0-9]{2,40}$/.test(v);
export const validCounters = (t) => (t.counters == null || (Array.isArray(t.counters) && t.counters.length <= MAX && t.counters.every((c) =>
  c && isId(c.id) && typeof c.name === "string" && c.name.length >= 1 && c.name.length <= 40 && Number.isInteger(c.target) && c.target >= 1 && c.target <= 10000)))
  && (t.active == null || t.active === "" || isId(t.active)) && (t.mode == null || ["free", "mine"].includes(t.mode));
export const validTally = (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length <= 500 && Object.entries(v).every(([k, n]) => isId(k) && Number.isInteger(n) && n >= 0 && n <= 1e6);
export const validCollections = (v) => v == null || (Array.isArray(v) && v.length <= MAX && v.every((c) => c && typeof c.id === "string" && /^[a-z0-9]{2,40}$/.test(c.id)
  && typeof c.name === "string" && c.name.length >= 1 && c.name.length <= 40 && Array.isArray(c.ids) && c.ids.length <= 300 && c.ids.every((x) => typeof x === "string" && x.length <= 80)));
