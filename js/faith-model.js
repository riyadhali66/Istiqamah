// Phase 3 (2.2.0) data model and pure calculations. No app imports, so the
// same functions are used by the UI, Android reminders and the tests.
export const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
export const STATUSES = ["on-time", "late", "missed"];
export const HIGH_LATITUDE_RULES = [
  "MiddleOfTheNight",
  "SeventhOfTheNight",
  "TwilightAngle",
];
export const RATINGS = ["solid", "shaky", "forgot"];
// Days until the next review for each strength level (0 = weakest).
export const INTERVALS = [1, 2, 4, 8, 16];
export const KAABA = { lat: 21.4225, lon: 39.8262 };
export const SUNNAH_HABITS = [
  ["sunnah-rawatib", "Sunnah prayers (rawatib)"],
  ["sunnah-duha", "Duha prayer"],
  ["sunnah-witr", "Witr prayer"],
];
// Minutes from the adhan to the iqama (2.14.0). Mosques differ, so every value is editable.
export const IQAMA_DEFAULTS = { Fajr: 20, Dhuhr: 15, Asr: 15, Maghrib: 5, Isha: 15 };
export const iqamaOffsets = (f) => ({ ...IQAMA_DEFAULTS, ...(f?.iqama || {}) });
export const faithReminder = (f, key) => f?.reminders?.[key] ?? faithDefaults().reminders[key];
const byPrayer = (value) => Object.fromEntries(PRAYERS.map((p) => [p, value]));

export const faithDefaults = () => ({
  highLatitude: "MiddleOfTheNight",
  qada: { owed: byPrayer(0), made: byPrayer(0), target: 0, auto: false },
  hifz: { pages: {}, newPerDay: 1, oldPerDay: 5, nextNew: 1, direction: "forward" },
  jumuah: { enabled: true },
  events: { adjustment: 0, dhulHijjah: true },
  reminders: { jumuah: true, dhulHijjah: true, salawat: true, checkin: false, sunrise: false, fasting: false, tahajjud: false },
  duas: { hidden: [] },
});

const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
const bool = (x) => typeof x === "boolean";
const int = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const dateKey = (x) =>
  typeof x === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x + "T12:00:00Z")) &&
  new Date(x + "T12:00:00Z").toISOString().slice(0, 10) === x;
const safeKeys = (x) =>
  Object.keys(x).every((k) => !["__proto__", "constructor", "prototype"].includes(k));
const perPrayer = (x, fn) =>
  obj(x) && safeKeys(x) && Object.keys(x).every((k) => PRAYERS.includes(k)) && PRAYERS.every((p) => fn(x[p]));

export function validFaith(f) {
  if (!obj(f) || !safeKeys(f)) return false;
  const q = f.qada, h = f.hifz;
  return (
    HIGH_LATITUDE_RULES.includes(f.highLatitude) &&
    obj(q) &&
    perPrayer(q.owed, (v) => int(v, 0, 1e6)) &&
    perPrayer(q.made, (v) => int(v, 0, 1e6)) &&
    PRAYERS.every((p) => q.made[p] <= q.owed[p]) &&
    int(q.target, 0, 100) &&
    bool(q.auto) &&
    obj(h) &&
    obj(h.pages) &&
    safeKeys(h.pages) &&
    Object.keys(h.pages).length <= 604 &&
    Object.entries(h.pages).every(
      ([k, p]) =>
        /^\d{1,3}$/.test(k) &&
        int(+k, 1, 604) &&
        obj(p) &&
        int(p.s, 0, INTERVALS.length - 1) &&
        dateKey(p.due) &&
        (p.last === "" || dateKey(p.last)) &&
        (p.added === "" || dateKey(p.added)),
    ) &&
    int(h.newPerDay, 0, 20) &&
    int(h.oldPerDay, 0, 604) &&
    int(h.nextNew, 1, 604) &&
    ["forward", "backward"].includes(h.direction) &&
    obj(f.jumuah) &&
    bool(f.jumuah.enabled) &&
    obj(f.events) &&
    int(f.events.adjustment, -1, 1) &&
    bool(f.events.dhulHijjah) &&
    obj(f.reminders) &&
    bool(f.reminders.jumuah) &&
    bool(f.reminders.dhulHijjah) &&
    ["salawat", "checkin", "sunrise", "fasting", "tahajjud"].every((k) => f.reminders[k] == null || bool(f.reminders[k])) &&
    (f.iqama == null || perPrayer(f.iqama, (v) => int(v, 0, 90))) &&
    obj(f.duas) &&
    Array.isArray(f.duas.hidden) &&
    f.duas.hidden.length <= 20 &&
    f.duas.hidden.every((x) => typeof x === "string" && x.length <= 80)
  );
}

// Optional Phase 3 fields on a day record.
export function validFaithDay(d) {
  if (d.prayerStatus != null && !perPrayerPartial(d.prayerStatus, (v) => STATUSES.includes(v))) return false;
  if (d.qadaAuto != null && !perPrayerPartial(d.qadaAuto, bool)) return false;
  if (d.qadaMade != null && !int(d.qadaMade, 0, 1000)) return false;
  if (d.tahajjudRakahs != null && !int(d.tahajjudRakahs, 0, 100)) return false;
  if (d.jumuah != null) {
    const j = d.jumuah;
    if (!obj(j) || !safeKeys(j) || !Object.keys(j).every((k) => ["ghusl", "early", "salawat", "asrDua", "kahfPages"].includes(k))) return false;
    if (!["ghusl", "early", "salawat", "asrDua"].every((k) => j[k] == null || bool(j[k]))) return false;
    if (j.kahfPages != null && !int(j.kahfPages, 0, 12)) return false;
  }
  if (d.dhulHijjah != null) {
    const x = d.dhulHijjah;
    if (!obj(x) || !safeKeys(x) || !Object.keys(x).every((k) => ["fasted", "takbir"].includes(k)) || !Object.values(x).every(bool)) return false;
  }
  if (d.hifz != null) {
    const x = d.hifz;
    if (!obj(x) || !safeKeys(x) || !Object.keys(x).every((k) => ["reviewed", "learned"].includes(k))) return false;
    if (x.reviewed != null && !(obj(x.reviewed) && safeKeys(x.reviewed) && Object.keys(x.reviewed).length <= 604 && Object.entries(x.reviewed).every(([k, v]) => /^\d{1,3}$/.test(k) && int(+k, 1, 604) && RATINGS.includes(v)))) return false;
    if (x.learned != null && !(Array.isArray(x.learned) && x.learned.length <= 604 && x.learned.every((p) => int(p, 1, 604)))) return false;
  }
  return true;
}
function perPrayerPartial(x, fn) {
  return obj(x) && safeKeys(x) && Object.entries(x).every(([k, v]) => PRAYERS.includes(k) && fn(v));
}

// Initial great-circle bearing from a point to the Kaaba, in degrees from
// true north, clockwise, 0 <= result < 360.
export function qiblaBearing(lat, lon) {
  const rad = Math.PI / 180;
  const φ1 = lat * rad, φ2 = KAABA.lat * rad, Δλ = (KAABA.lon - lon) * rad;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
// Great-circle distance in kilometres.
export function qiblaDistance(lat, lon) {
  const rad = Math.PI / 180, R = 6371.0088;
  const dφ = (KAABA.lat - lat) * rad, dλ = (KAABA.lon - lon) * rad;
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(lat * rad) * Math.cos(KAABA.lat * rad) * Math.sin(dλ / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
// Device heading (degrees from north) → how far to turn the arrow.
export function turnAngle(bearing, heading) {
  return ((bearing - heading) % 360 + 360) % 360;
}

// ---- Hifz (Quran memorization) scheduling ----
export function juzOfPage(page, juzStart) {
  let juz = 1;
  for (let i = 0; i < juzStart.length; i++) if (page >= juzStart[i]) juz = i + 1;
  return juz;
}
export function juzPages(juz, juzStart, totalPages = 604) {
  const start = juzStart[juz - 1], end = juz < juzStart.length ? juzStart[juz] - 1 : totalPages;
  return { start, end, count: end - start + 1 };
}
export function juzProgress(hifz, juzStart, totalPages = 604) {
  return juzStart.map((_, i) => {
    const { start, end, count } = juzPages(i + 1, juzStart, totalPages);
    let done = 0;
    for (let p = start; p <= end; p++) if (hifz.pages[p]) done++;
    return { juz: i + 1, done, count, percent: Math.round((done / count) * 100) };
  });
}
// Next pages to learn, walking from nextNew in the chosen direction and
// skipping pages already memorized.
export function nextNewPages(hifz, count, totalPages = 604) {
  const out = [], step = hifz.direction === "backward" ? -1 : 1;
  for (let p = hifz.nextNew, n = 0; out.length < count && n < totalPages; n++, p += step) {
    if (p < 1 || p > totalPages) break;
    if (!hifz.pages[p]) out.push(p);
  }
  return out;
}
// The day's plan: new lesson (sabaq), recent revision (sabqi: learned in the
// last 7 days, before today) and old revision (manzil: due pages, weakest and
// most overdue first, up to oldPerDay).
export function planDay(hifz, todayKey, offsetDay, totalPages = 604) {
  const weekAgo = offsetDay(todayKey, -7);
  const entries = Object.entries(hifz.pages).map(([k, p]) => ({ page: +k, ...p }));
  const recent = (p) => p.added && p.added > weekAgo && p.added < todayKey;
  const sabqi = entries.filter(recent).map((p) => p.page).sort((a, b) => a - b);
  const manzil = entries
    .filter((p) => !recent(p) && p.added !== todayKey && p.due <= todayKey)
    .sort((a, b) => a.due.localeCompare(b.due) || a.s - b.s || a.page - b.page)
    .slice(0, hifz.oldPerDay)
    .map((p) => p.page);
  return { sabaq: nextNewPages(hifz, hifz.newPerDay, totalPages), sabqi, manzil };
}
export function ratePage(entry, rating, todayKey, offsetDay) {
  if (!RATINGS.includes(rating)) throw Error("Unknown rating");
  const s = rating === "solid" ? Math.min(INTERVALS.length - 1, entry.s + 1) : rating === "shaky" ? Math.max(0, entry.s - 1) : 0;
  return { ...entry, s, last: todayKey, due: offsetDay(todayKey, INTERVALS[s]) };
}
export function newPageEntry(todayKey, offsetDay, recent = true) {
  return { s: 0, last: recent ? todayKey : "", added: recent ? todayKey : "", due: recent ? offsetDay(todayKey, INTERVALS[0]) : todayKey };
}

// ---- Prayer status and streaks ----
// What a prayer slot shows: on-time / late from the status when the prayer is
// logged as prayed; "prayed" when it was ticked without a status.
export function effectiveStatus(d, prayer) {
  const prayed = (Number(d?.values?.["prayer-" + prayer]) || 0) >= 1;
  const status = d?.prayerStatus?.[prayer];
  if (prayed) return status === "on-time" || status === "late" ? status : "prayed";
  return status === "missed" ? "missed" : null;
}
export function onTimeStreak(days, prayer, todayKey, offsetDay) {
  let key = todayKey, n = 0;
  const on = (d) => effectiveStatus(d, prayer) === "on-time";
  if (!on(days[key])) key = offsetDay(key, -1);
  for (let i = 0; i < 1500; i++, key = offsetDay(key, -1)) {
    const d = days[key];
    if (!d) break;
    if (d.pauseFaith) continue;
    if (on(d)) n++;
    else break;
  }
  return n;
}
