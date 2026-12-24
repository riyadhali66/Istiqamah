// Phase 3 (2.2.0): Qibla, prayer log and qada, hifz, Jumu'ah, Dhul-Hijjah,
// events calendar and situation duas. Religious text is never generated here:
// duas come from the bundled licensed adhkar catalog, and Jumu'ah items only
// link to their verified Sunnah.com references.
import { session } from "./session.js?v=2.45.0";
import { storage } from "./storage.js?v=2.45.0";
import { getDay, syncTodayHabits } from "./records.js?v=2.45.0";
import { today, offsetDay, dateObj } from "./dates.js?v=2.45.0";
import { hijriService } from "./hijri.js?v=2.45.0";
import { prayerService } from "./prayer.js?v=2.45.0";
import { adhkarLibrary } from "./adhkar-library.js?v=2.45.0";
import { lastThird } from "./routine-model.js?v=2.45.0";
import { icsEscape } from "./schedule.js?v=2.45.0";
import { download } from "./utils.js?v=2.45.0";
import { t } from "./i18n.js?v=2.45.0";
import {
  PRAYERS,
  SUNNAH_HABITS,
  faithDefaults,
  effectiveStatus,
  STATUSES,
  faithReminder,
  iqamaOffsets,
  newPageEntry,
  planDay,
  ratePage,
  nextNewPages,
} from "./faith-model.js?v=2.45.0";

export const faith = () => (session.state.faith ??= faithDefaults());
const save = () => storage.save();

// ---- Quran structural metadata (pages, juz, surah ranges) ----
let meta = null, metaPromise = null;
export function quranMeta() {
  return meta;
}
export function loadQuranMeta() {
  metaPromise ??= fetch(new URL("../data/quran-meta.json?v=2.45.0", import.meta.url))
    .then((r) => {
      if (!r.ok) throw Error("Quran metadata unavailable");
      return r.json();
    })
    .then((m) => (meta = m))
    .catch((e) => {
      metaPromise = null;
      throw e;
    });
  return metaPromise;
}
// Al-Kahf (surah 18) spans pages 293–304 of the Madani mushaf: 12 pages.
export const KAHF_PAGES = 12;

// ---- Hijri dates with the local moon-sighting adjustment ----
// adjustment +1: the local month starts one day after Umm al-Qura.
export function hijri(key) {
  return hijriService.get(offsetDay(key, -faith().events.adjustment));
}
const MONTH_NAME_CACHE = new Map();
export function hijriMonthName(month) {
  const k = session.lang + month;
  if (!MONTH_NAME_CACHE.has(k)) {
    let name = String(month);
    try {
      // Any Gregorian date inside the wanted Umm al-Qura month gives its name.
      for (let i = 0; i < 400; i += 12) {
        const d = new Date(Date.UTC(2026, 0, 1 + i));
        const parts = new Intl.DateTimeFormat(session.lang + "-u-ca-islamic-umalqura", { month: "long", timeZone: "UTC" }).formatToParts(d);
        const num = +new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { month: "numeric", timeZone: "UTC" }).format(d);
        if (num === month) {
          name = parts.find((p) => p.type === "month")?.value || name;
          break;
        }
      }
    } catch {}
    MONTH_NAME_CACHE.set(k, name);
  }
  return MONTH_NAME_CACHE.get(k);
}

// ---- Events calendar ----
export function eventsOn(key) {
  const h = hijri(key);
  if (!h) return [];
  const out = [];
  if (h.month === 1 && h.day === 1) out.push({ id: "new-year", label: "Islamic New Year", major: true });
  if (h.month === 1 && h.day === 10) out.push({ id: "ashura", label: "Day of Ashura", major: true });
  if (h.month === 9 && h.day === 1) out.push({ id: "ramadan", label: "Ramadan begins", major: true });
  if (h.month === 10 && h.day === 1) out.push({ id: "eid-fitr", label: "Eid al-Fitr", major: true });
  if (h.month === 12 && h.day === 9) out.push({ id: "arafah", label: "Day of Arafah", major: true });
  if (h.month === 12 && h.day === 10) out.push({ id: "eid-adha", label: "Eid al-Adha", major: true });
  if (h.day === 1 && ![1, 9, 10].includes(h.month)) out.push({ id: "month", label: "New Hijri month", month: h.month });
  // White Days: not in Ramadan, and never on the 13th of Dhul-Hijjah (a day of Tashriq).
  if ([13, 14, 15].includes(h.day) && h.month !== 9 && !(h.month === 12 && h.day === 13))
    out.push({ id: "white", label: "White Days" });
  return out.map((e) => ({ ...e, key, hijri: h }));
}
export function upcomingEvents(fromKey = today(), days = 400, limit = 14) {
  const out = [];
  for (let i = 0; i < days && out.length < limit; i++) {
    const key = offsetDay(fromKey, i);
    for (const e of eventsOn(key)) {
      // List each run of White Days once, on its first day.
      if (e.id === "white" && eventsOn(offsetDay(key, -1)).some((x) => x.id === "white")) continue;
      out.push(e);
    }
  }
  return out.slice(0, limit);
}
export function exportEvents() {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Istiqamah//Islamic events//EN", "CALSCALE:GREGORIAN"];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  for (const e of upcomingEvents(today(), 400, 60)) {
    const start = e.key.replace(/-/g, ""), end = offsetDay(e.key, 1).replace(/-/g, "");
    const label = e.id === "month" ? `${t("New Hijri month")}: ${hijriMonthName(e.month)}` : t(e.label);
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + icsEscape(`${e.key}-${e.id}@istiqamah.local`),
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + end,
      "SUMMARY:" + icsEscape(label),
      "DESCRIPTION:" + icsEscape(t("Dates follow Umm al-Qura; local moon sighting may differ.")),
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  download(`istiqamah-islamic-events-${today()}.ics`, lines.join("\r\n") + "\r\n", "text/calendar");
}
export function setAdjustment(n) {
  faith().events.adjustment = Math.max(-1, Math.min(1, Math.trunc(+n) || 0));
  return save();
}

// ---- Dhul-Hijjah first ten days ----
export function dhulHijjah(key = today()) {
  const h = hijri(key);
  if (!faith().events.dhulHijjah || !h || h.month !== 12 || h.day < 1 || h.day > 10) return null;
  return { day: h.day, key, arafahTomorrow: h.day === 8, arafah: h.day === 9, eid: h.day === 10 };
}
export function setDhulHijjah(field, value) {
  const ctx = dhulHijjah(session.selectedDate);
  if (!ctx || !["fasted", "takbir"].includes(field)) return false;
  // The 10th is Eid: fasting is not tracked on that day.
  if (field === "fasted" && ctx.eid) return false;
  const d = getDay(ctx.key);
  d.dhulHijjah = { ...(d.dhulHijjah || {}), [field]: !!value };
  return save();
}

// ---- Jumu'ah (Friday) ----
// Verified references (sunnah.com). Only the reference is shown, never text.
export const JUMUAH_ITEMS = [
  { id: "ghusl", label: "Ghusl (bath) for Jumu'ah", ref: "Sahih al-Bukhari 877", url: "https://sunnah.com/bukhari:877" },
  { id: "early", label: "Go early to Jumu'ah", ref: "Sahih al-Bukhari 881", url: "https://sunnah.com/bukhari:881" },
  { id: "salawat", label: "Send many blessings (salawat) on the Prophet, peace be upon him", ref: "Sunan Abi Dawud 1047", url: "https://sunnah.com/abudawud:1047" },
  { id: "asrDua", label: "Make dua in the last hour after Asr", ref: "Sunan Abi Dawud 1048", url: "https://sunnah.com/abudawud:1048" },
];
export const KAHF_REF = { ref: "Mishkat al-Masabih 2175", url: "https://sunnah.com/mishkat:2175" };
const maghrib = (key) => prayerService.calculate(key).find((p) => p.name === "Maghrib")?.date;
// Thursday after Maghrib until Friday Maghrib. Without a location, the whole
// of Friday. Returns the Friday's date key while active.
export function jumuahFriday(now = Date.now(), key = today()) {
  if (!faith().jumuah.enabled) return null;
  const weekday = dateObj(key).getDay();
  if (weekday === 5) {
    const m = maghrib(key);
    return !m || now < +m ? key : null;
  }
  if (weekday === 4) {
    const m = maghrib(key);
    return m && now >= +m ? offsetDay(key, 1) : null;
  }
  return null;
}
// Reading never creates records; setJumuah creates them when needed.
export function jumuahRecord(friday) {
  return session.state.days[friday]?.jumuah || {};
}
export function setJumuah(friday, field, value) {
  if (dateObj(friday).getDay() !== 5) return false;
  const j = (getDay(friday).jumuah ??= {});
  if (field === "kahfPages") j.kahfPages = Math.max(0, Math.min(KAHF_PAGES, Math.trunc(+value) || 0));
  else if (JUMUAH_ITEMS.some((i) => i.id === field)) j[field] = !!value;
  else return false;
  return save();
}

// ---- Prayer log and missed prayers (qada) ----
export function setPrayerStatus(key, prayer, status, { confirm = false } = {}) {
  if (!PRAYERS.includes(prayer) || ![...STATUSES, "prayed"].includes(status)) return false;
  if (session.state.days[key]?.pauseFaith) return false;
  const previousDay = session.state.days[key] && structuredClone(session.state.days[key]);
  const d = getDay(key), q = faith().qada, previousOwed = q.owed[prayer];
  d.prayerStatus ??= {};
  const next = !confirm && d.prayerStatus[prayer] === status ? null : status;
  if (next && next !== "prayed") d.prayerStatus[prayer] = next;
  else delete d.prayerStatus[prayer];
  d.values["prayer-" + prayer] = next && next !== "missed" ? 1 : 0;
  d.qadaAuto ??= {};
  if (next === "missed" && (confirm || q.auto) && !d.qadaAuto[prayer] && previousOwed < 1e6) {
    q.owed[prayer] += 1;
    d.qadaAuto[prayer] = true;
  } else if (next !== "missed" && d.qadaAuto[prayer]) {
    q.owed[prayer] = Math.max(q.made[prayer], q.owed[prayer] - 1);
    delete d.qadaAuto[prayer];
  }
  if (save()) return true;
  q.owed[prayer] = previousOwed;
  if (previousDay) session.state.days[key] = previousDay;
  else delete session.state.days[key];
  return false;
}

export function trackNotificationPrayer(data) {
  const key = today();
  if (!session.state.onboarded || data?.type !== "PRAYER_TRACK" || data.day !== key || !PRAYERS.includes(data.prayer)) return false;
  const status = effectiveStatus(session.state.days[key], data.prayer);
  if (status && status !== "missed") return true;
  return setPrayerStatus(key, data.prayer, "prayed", { confirm: true });
}

export function makeUp(prayer, delta = 1) {
  const q = faith().qada;
  if (!PRAYERS.includes(prayer)) return false;
  const next = Math.max(0, Math.min(q.owed[prayer], q.made[prayer] + delta));
  if (next === q.made[prayer]) return false;
  const d = getDay(today());
  const previousMade = q.made[prayer], previousDaily = d.qadaMade;
  d.qadaMade = Math.max(0, Math.min(1000, (d.qadaMade || 0) + (next - previousMade)));
  q.made[prayer] = next;
  if (save()) return true;
  q.made[prayer] = previousMade;
  if (previousDaily == null) delete d.qadaMade;
  else d.qadaMade = previousDaily;
  return false;
}
export function setOwed(prayer, n) {
  const q = faith().qada;
  if (!PRAYERS.includes(prayer)) return false;
  const previous = q.owed[prayer];
  q.owed[prayer] = Math.max(q.made[prayer], Math.min(1e6, Math.trunc(+n) || 0));
  if (save()) return true;
  q.owed[prayer] = previous;
  return false;
}
// Simple, transparent estimate: years × 365 days + extra days, the same
// number for each prayer. The person can adjust every number afterwards.
export function estimateOwed(years, days) {
  const n = Math.max(0, Math.min(1e6, Math.trunc((+years || 0) * 365 + (+days || 0))));
  const q = faith().qada;
  for (const p of PRAYERS) q.owed[p] = Math.max(q.made[p], n);
  return save();
}
export function qadaTotals() {
  const q = faith().qada;
  const owed = PRAYERS.reduce((s, p) => s + q.owed[p], 0), made = PRAYERS.reduce((s, p) => s + q.made[p], 0);
  return { owed, made, left: owed - made, percent: owed ? Math.round((made / owed) * 100) : 0 };
}

// ---- Optional sunnah prayers as habits ----
export function hasSunnah(id) {
  return session.state.habits.some((h) => h.id === id);
}
export function toggleSunnah(id) {
  const def = SUNNAH_HABITS.find(([hid]) => hid === id);
  if (!def) return false;
  if (hasSunnah(id)) session.state.habits = session.state.habits.filter((h) => h.id !== id);
  else session.state.habits.push({ id, label: def[1], category: "Faith", target: 1, unit: "", weight: 1 });
  syncTodayHabits();
  return true;
}

// ---- Hifz ----
export function hifzPlan(key = today()) {
  return planDay(faith().hifz, key, offsetDay, meta?.pages || 604);
}
export function markPages(from, to, recent = false) {
  const h = faith().hifz, key = today();
  let a = Math.max(1, Math.min(604, Math.trunc(+from) || 0)), b = Math.max(1, Math.min(604, Math.trunc(+to) || 0));
  if (!a || !b) return false;
  if (a > b) [a, b] = [b, a];
  for (let p = a; p <= b; p++) h.pages[p] ??= newPageEntry(key, offsetDay, recent);
  return save();
}
export function unmarkPages(from, to) {
  const h = faith().hifz;
  let a = Math.trunc(+from) || 0, b = Math.trunc(+to) || 0;
  if (a > b) [a, b] = [b, a];
  for (let p = Math.max(1, a); p <= Math.min(604, b); p++) delete h.pages[p];
  return save();
}
export function learnPage(page) {
  const h = faith().hifz, key = today();
  page = Math.trunc(+page);
  if (!(page >= 1 && page <= 604) || h.pages[page]) return false;
  h.pages[page] = newPageEntry(key, offsetDay, true);
  const d = getDay(key);
  d.hifz ??= {};
  d.hifz.learned = [...new Set([...(d.hifz.learned || []), page])];
  const next = nextNewPages(h, 1)[0];
  if (next) h.nextNew = next;
  return save();
}
export function reviewPage(page, rating) {
  const h = faith().hifz, key = today();
  if (!h.pages[page]) return false;
  h.pages[page] = ratePage(h.pages[page], rating, key, offsetDay);
  const d = getDay(key);
  d.hifz ??= {};
  d.hifz.reviewed = { ...(d.hifz.reviewed || {}), [page]: rating };
  return save();
}
export function setHifzOption(field, value) {
  const h = faith().hifz;
  if (field === "direction") h.direction = value === "backward" ? "backward" : "forward";
  else if (field === "newPerDay") h.newPerDay = Math.max(0, Math.min(20, Math.trunc(+value) || 0));
  else if (field === "oldPerDay") h.oldPerDay = Math.max(0, Math.min(604, Math.trunc(+value) || 0));
  else if (field === "nextNew") h.nextNew = Math.max(1, Math.min(604, Math.trunc(+value) || 1));
  else return false;
  return save();
}

// ---- Duas for situations (licensed catalog entries only) ----
// Each id is an existing entry of the bundled catalog (Seen Arabic, MIT, or
// Azkar DB under its README reuse grant). Unmatched situations stay hidden.
const SITUATION_IDS = {
  distress: { struggle: "Stress / anxiety", title: "Distress and anxiety", ids: ["seen-morning-22", "seen-morning-17"] },
  debt: { struggle: "Money problems", title: "Debt", ids: ["azkar-5a0feb3546279c367a2f"] },
  sleep: { struggle: "Poor sleep", title: "Sleep", category: "sleep" },
  waking: { title: "Waking up", category: "waking" },
  home: { title: "Entering and leaving home", category: "home" },
  food: { title: "Eating", category: "food" },
  travel: { title: "Travel", category: "travel" },
};
export function situations() {
  return Object.entries(SITUATION_IDS)
    .map(([id, s]) => ({
      id,
      ...s,
      entries: s.ids ? s.ids.map((x) => adhkarLibrary.resolve(x)).filter(Boolean) : adhkarLibrary.list(s.category),
    }))
    .filter((s) => s.entries.length);
}
// One dua card on Today, for a struggle chosen during setup, rotating daily.
export function todayDua(key = today()) {
  const chosen = session.state.profile.struggles || [];
  const hidden = faith().duas.hidden;
  const list = situations().filter((s) => s.struggle && chosen.includes(s.struggle) && !hidden.includes(s.id));
  if (!list.length) return null;
  const n = Math.floor(Date.parse(key + "T12:00:00Z") / 864e5);
  const s = list[n % list.length];
  return { situation: s, entry: s.entries[n % s.entries.length] };
}
export function hideDua(id, hide = true) {
  const list = faith().duas.hidden;
  const i = list.indexOf(id);
  if (hide && i < 0) list.push(id);
  if (!hide && i >= 0) list.splice(i, 1);
  return save();
}

// ---- Android reminders (slots 30..39 are reserved for Phase 3) ----
export function faithProviders({ timeOnDate }) {
  return [
    (key) => {
      const f = faith(), out = [];
      if (f.reminders.jumuah && f.jumuah.enabled && dateObj(key).getDay() === 4) {
        const m = maghrib(key);
        out.push({ slot: 30, title: "Jumu'ah begins tonight: Surah Al-Kahf", date: m ? new Date(+m + 20 * 60000) : timeOnDate(key, "19:30") });
      }
      if (faithReminder(f, "salawat") && dateObj(key).getDay() === 5) {
        // Friday morning: 30 minutes after sunrise (8:00 without a location).
        const sr = prayerService.sunrise(key);
        out.push({ slot: 34, title: "Jumu'ah Mubarak", body: t("Don't forget to send blessings upon Prophet Muhammad ﷺ today."), date: sr ? new Date(+sr + 30 * 60000) : timeOnDate(key, "08:00") });
      }
      if (faithReminder(f, "checkin")) {
        // "Did you pray?" 20 minutes after the iqama, so nobody is asked while still praying.
        const offs = iqamaOffsets(f);
        for (const [i, name] of PRAYERS.entries()) {
          const iq = prayerService.iqama(key, name, offs);
          if (iq) out.push({ slot: 40 + i, title: `${t("Prayer completed?")} · ${t(name)}`, body: t("Tap to mark this prayer as prayed."), date: new Date(+iq + 20 * 60000) });
        }
      }
      if (faithReminder(f, "sunrise")) {
        const sr = prayerService.sunrise(key);
        if (sr) out.push({ slot: 45, title: "Fajr time is ending soon", body: `${t("Sunrise is at")} ${prayerService.format(sr)}`, date: new Date(+sr - 15 * 60000) });
      }
      if (faithReminder(f, "tahajjud")) { // 2.45.0: the last third of the night that ends at this day's Fajr
        const fajr = prayerService.calculate(key).find((p) => p.name === "Fajr")?.date, third = lastThird(maghrib(offsetDay(key, -1)), fajr);
        if (third) out.push({ slot: 46, title: "Time for Tahajjud", body: `${t("Fajr begins")}: ${prayerService.format(fajr)}`, date: third });
      }
      if (faithReminder(f, "fasting")) {
        // Sunnah fasts (2.17.0): the evening before Monday and Thursday, and before the
        // White Days (13th–15th of each Hijri month), 20 minutes after Maghrib.
        const m = maghrib(key), at = m ? new Date(+m + 20 * 60000) : timeOnDate(key, "19:30"), dow = dateObj(key).getDay();
        if (dow === 0 || dow === 3) out.push({ slot: 35, title: dow === 0 ? "Tomorrow is Monday: a sunnah fast" : "Tomorrow is Thursday: a sunnah fast", body: t("Intend tonight and take suhoor before Fajr if you can."), date: at });
        const h = hijri(key);
        if (h?.day === 12) out.push({ slot: 36, title: "The White Days begin tomorrow", body: t("Fasting the 13th, 14th and 15th is a sunnah."), date: at });
      }
      if (f.reminders.jumuah && f.jumuah.enabled && dateObj(key).getDay() === 5) {
        const asr = prayerService.calculate(key).find((p) => p.name === "Asr")?.date;
        if (asr) out.push({ slot: 31, title: "The last hour of Friday: make dua", date: new Date(+asr + 15 * 60000) });
      }
      const h = hijri(key);
      if (f.reminders.dhulHijjah && f.events.dhulHijjah && h?.month === 12) {
        if (h.day === 1) out.push({ slot: 32, title: "The first ten days of Dhul-Hijjah have begun", date: timeOnDate(key, "08:00") });
        if (h.day === 8) {
          const m = maghrib(key);
          out.push({ slot: 33, title: "Tomorrow is the Day of Arafah", date: m ? new Date(+m + 20 * 60000) : timeOnDate(key, "19:30") });
        }
      }
      return out;
    },
  ];
}
export function setReminder(field, value) {
  if (!["jumuah", "dhulHijjah", "salawat", "checkin", "sunrise", "fasting", "tahajjud"].includes(field)) return false;
  faith().reminders[field] = !!value;
  return save();
}
export function setIqama(prayer, value) {
  const n = Number(value);
  if (!PRAYERS.includes(prayer) || !Number.isInteger(n) || n < 0 || n > 90) return false;
  const f = faith();
  f.iqama = { ...iqamaOffsets(f), [prayer]: n };
  return save();
}
export function setOption(path, value) {
  const f = faith();
  if (path === "jumuah.enabled") f.jumuah.enabled = !!value;
  else if (path === "events.dhulHijjah") f.events.dhulHijjah = !!value;
  else if (path === "qada.auto") f.qada.auto = !!value;
  else if (path === "qada.target") f.qada.target = Math.max(0, Math.min(100, Math.trunc(+value) || 0));
  else if (path === "highLatitude") {
    if (!["MiddleOfTheNight", "SeventhOfTheNight", "TwilightAngle"].includes(value)) return false;
    f.highLatitude = value;
  } else return false;
  return save();
}
