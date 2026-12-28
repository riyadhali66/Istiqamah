// 2.46.0: the after-salah guide: what comes one by one after each prayer, and where the person is.
// Every text is an entry the app already bundles; nothing is written or translated here. "n" is a
// number the hadith gives; without it the step is read once and the screen says so.
import { adhkarLibrary as library } from "./adhkar-library.js?v=2.46.0";
import { getDay } from "./records.js?v=2.46.0";
import { storage } from "./storage.js?v=2.46.0";
import { prayerService } from "./prayer.js?v=2.46.0";
import { today, offsetDay } from "./dates.js?v=2.46.0";

export const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
// The first words of a bundled text, letter for letter ("Astaghfirullah" said three times: Muslim 591).
const opening = (id, end) => { const e = library.resolve(id); return { ...e, text: e.text.slice(0, e.text.indexOf(end) + end.length) }; };
const STEPS = [
  { id: "istighfar", title: "Istighfar", ref: "Sahih Muslim 591", n: 3, entry: () => {
    const e = opening("seen-morning-33", "أَسْتَغْفِرُ اللَّهَ"), en = "I seek Allaah’s forgiveness";
    return { ...e, translations: e.en.startsWith(en) ? { en } : {}, en: e.en.startsWith(en) ? en : "", transliteration: "" };
  } },
  { id: "salam", ref: "Sahih Muslim 591", entry: "reviewed-a61", own: true },
  { id: "tahlil-1", ref: "Sahih al-Bukhari 844", entry: "azkar-126f3d0b7e37c02b699e", own: true },
  { id: "tahlil-2", ref: "Sahih Muslim 594", entry: "azkar-848b1cd6e4b54c63fa9c", own: true },
  { id: "subhanallah", title: "Tasbih", ref: "Sahih Muslim 597", n: 33, entry: "reviewed-a10" },
  { id: "alhamdulillah", title: "Tahmid", ref: "Sahih Muslim 597", n: 33, entry: "reviewed-a4" },
  { id: "allahuakbar", title: "Takbir", ref: "Sahih Muslim 597", n: 33, entry: "azkar-ff21a4a8959870146ad7", own: true },
  { id: "hundred", title: "Completes one hundred", ref: "Sahih Muslim 597", n: 1, entry: "seen-morning-28" },
  { id: "kursi", title: "Ayat al-Kursi", ref: "Bulugh al-Maram 326 (an-Nasa'i)", entry: "azkar-bd8398dcef746900559c" },
  { id: "quls", title: "The last three surahs", ref: "Sunan Abi Dawud 1523", entry: "reviewed-a12" },
  { id: "help", ref: "Sunan Abi Dawud 1522", entry: "reviewed-a63", own: true },
  { id: "fajr", ref: "Sunan Ibn Majah 925", entry: "seen-morning-27", own: true, only: "Fajr" },
];
export function stepsFor(prayer) {
  return STEPS.filter((s) => !s.only || s.only === prayer).map((s) => ({ ...s, goal: s.n || 1, entry: typeof s.entry === "function" ? s.entry() : library.resolve(s.entry) }));
}

// The prayer whose time it is now. After midnight it is still last night's Isha, on yesterday's record.
export function currentPrayer(now = Date.now()) {
  const list = prayerService.calculate(today()).filter((p) => PRAYERS.includes(p.name));
  if (!list.length) { const h = new Date(now).getHours(); return { prayer: h < 5 ? "Isha" : h < 12 ? "Fajr" : h < 15 ? "Dhuhr" : h < 18 ? "Asr" : h < 19 ? "Maghrib" : "Isha", key: h < 5 ? offsetDay(today(), -1) : today(), since: null }; }
  const last = list.filter((p) => +p.date <= now).pop();
  return last ? { prayer: last.name, key: today(), since: (now - last.date) / 6e4 } : { prayer: "Isha", key: offsetDay(today(), -1), since: null };
}
export const dayFor = (prayer, now = Date.now()) => { const c = currentPrayer(now); return prayer === c.prayer ? c.key : today(); };
export const place = (prayer, key) => ({ i: 0, n: 0, ...getDay(key).afterSalah?.[prayer] });
export const finished = (prayer, key) => place(prayer, key).i >= stepsFor(prayer).length;
export const finishedToday = (key = today()) => PRAYERS.filter((p) => finished(p, key)).length;

export function put(prayer, key, i, n) {
  const d = getDay(key), before = d.afterSalah && structuredClone(d.afterSalah);
  (d.afterSalah ??= {})[prayer] = { i, n };
  if (storage.save()) return true;
  if (before) d.afterSalah = before; else delete d.afterSalah;
  return false;
}
// One tap. The next step is saved together with the last count, so closing the app loses nothing.
export function count(prayer, key) {
  const steps = stepsFor(prayer), at = place(prayer, key), step = steps[at.i];
  if (!step) return null;
  const n = at.n + 1, done = n >= step.goal;
  if (!put(prayer, key, done ? at.i + 1 : at.i, done ? 0 : n)) return null;
  // The same readings are in the "After salah" set of Dhikr; reading them here counts there too.
  if (done && step.own && library.count(step.entry, key) < step.goal) library.set(step.entry, step.goal, key);
  return { n, goal: step.goal, done, last: done && at.i + 1 >= steps.length };
}
