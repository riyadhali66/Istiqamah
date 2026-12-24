// 2.45.0: the Tahajjud page. Tonight's time, the order of the night prayer, the three bundled duas,
// a rak'ah counter and the day's tick. The steps are short labels in our own words with the number
// of the hadith they come from; the hadith itself is never copied here, it opens on sunnah.com.
import { session } from "../session.js?v=2.45.0";
import { t } from "../i18n.js?v=2.45.0";
import { esc, icon, toast } from "../utils.js?v=2.45.0";
import { today } from "../dates.js?v=2.45.0";
import { prayerService } from "../prayer.js?v=2.45.0";
import { save, getDay, isPaused, syncTodayHabits } from "../records.js?v=2.45.0";
import { stepById, toHabit } from "../routine-model.js?v=2.45.0";
import { faith } from "../faith.js?v=2.45.0";
import { faithReminder } from "../faith-model.js?v=2.45.0";
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.45.0";
import { render, celebrate } from "./core.js?v=2.45.0";
import { lead } from "./heading.js?v=2.45.0";
import { scene } from "./art.js?v=2.45.0";
import { duaCards } from "./dua-library.js?v=2.45.0";
import { tonight, fromLine } from "./tahajjud-card.js?v=2.45.0";

const REFS = {
  b183: ["Sahih al-Bukhari 183", "bukhari:183"], b1123: ["Sahih al-Bukhari 1123", "bukhari:1123"], b1139: ["Sahih al-Bukhari 1139", "bukhari:1139"],
  b1146: ["Sahih al-Bukhari 1146", "bukhari:1146"], b1147: ["Sahih al-Bukhari 1147", "bukhari:1147"],
  m763: ["Sahih Muslim 763", "muslim:763l"], m768: ["Sahih Muslim 768", "muslim:768"], m770: ["Sahih Muslim 770", "muslim:770"],
};
export const STEPS = [ // [label, reference, what it opens here]
  ["Sleep first, then wake up for the prayer", "b1146"],
  ["Read the end of Surah Al-Imran", "b183", "quran"],
  ["Use the siwak and make wudu", "m763", "wudu"],
  ["Begin with two short rak'ahs", "m768"],
  ["Say the opening dua", "m770", "duas"],
  ["Pray two rak'ahs at a time", "b183"],
  ["Take your time in sujud", "b1123", "duas"],
  ["Finish with Witr", "b183", "duas"],
];
// The opening dua (Muslim 770), the dua in sujud (Muslim 771) and the Witr qunut (Abu Dawud 1425),
// each with a short name and the step that opens it.
const DUAS = [["reviewed-a33", "Say the opening dua", "Opening dua", "Sahih Muslim 770"], ["reviewed-a40", "Take your time in sujud", "Dua in sujud", "Sahih Muslim 771"], ["reviewed-a64", "Finish with Witr", "Witr qunut", "Sunan Abi Dawud 1425"]];
const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const ref = (id) => `<a class="tj-ref" href="https://sunnah.com/${REFS[id][1]}" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">${REFS[id][0]}</bdi></a>`;
const count = () => getDay(today()).tahajjudRakahs || 0;
const done = () => (getDay(today()).values.tahajjud || 0) >= 1;

function step([label, id, opens], i) {
  const name = t(label);
  return `<li><span class="dua-no" aria-hidden="true">${nf(i + 1)}</span><div><strong>${name}</strong>${ref(id)}</div>${opens ? `<button type="button" class="iconbtn rt-open" data-tahajjud="open" data-id="${opens}" data-step="${esc(label)}" aria-label="${t("Open")}: ${esc(name)}"><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>` : ""}</li>`;
}
export function view_tahajjud() {
  const n = tonight(), fmt = (d) => esc(prayerService.format(d)), n0 = count(), ok = done(), paused = isPaused({ id: "tahajjud" }, getDay(today()));
  return `<div class="stack tahajjud-page" id="tahajjud-root">${lead(t("Tahajjud"), "While others sleep,", "stand before Allah.")}
<section class="now-set art-tile" aria-label="${t("Tonight")}">${scene("night")}<span class="now-set-badge">${t(n?.now ? "Now" : "Tonight")}</span>
<div class="now-set-text">${n ? `<div class="tj-times"><div><p>${t("Last third begins")}</p><time id="tahajjud-third">${fmt(n.third)}</time></div><div><p>${t("Fajr begins")}</p><time>${fmt(n.fajr)}</time></div></div>` : `<div><h2>${fromLine(n)}</h2></div><button type="button" class="btn" data-action="nav" data-id="settings" data-anchor="prayer-settings">${t("Settings")}</button>`}</div></section>
<section class="card tj-count"><div class="cardhead"><h2>${t("Your rak'ahs tonight")}</h2>${n0 ? `<button type="button" class="linkbtn" data-tahajjud="reset">${t("Reset")}</button>` : ""}</div>
<div class="tj-row"><output aria-live="polite" id="tahajjud-count">${nf(n0)}</output><div class="tj-add">${[2, 1].map((v) => `<button type="button" class="pillbtn" data-tahajjud="add" data-value="${v}" aria-label="${t("Your rak'ahs tonight")}: +${v}"><bdi dir="ltr">+${nf(v)}</bdi></button>`).join("")}</div></div>
${paused ? `<p class="muted">${t("Paused — streak protected")}</p>` : `<button type="button" class="btn tj-done ${ok ? "secondary" : ""}" data-tahajjud="done" aria-pressed="${ok}">${ok ? icon("check") : ""} ${t(ok ? "Prayed" : "I prayed Tahajjud")}</button>`}</section>
<section class="card tj-steps"><h2>${t("How the Prophet ﷺ prayed at night")}</h2><ol>${STEPS.map(step).join("")}</ol>
<div class="tj-note"><strong>${t("How many rak'ahs?")}</strong><p>${t("Seven, nine, eleven and thirteen are all reported. Begin with what you can keep up.")}</p><p class="tj-refs">${["b1139", "b1147", "b183"].map(ref).join(" ")}</p></div>
<p class="subtle">${t("A short guide with references only. The way of praying Witr differs between schools; follow a scholar you trust.")} ${t("References open on sunnah.com.")}</p></section>
<section class="tj-duas" id="tahajjud-duas"><h2>${t("Duas")}</h2>${duaCards(DUAS.map(([id, , name, source]) => { const e = library.resolve(id); return e && { ...e, categoryLabel: source, titles: { [session.lang]: t(name) } }; }).filter(Boolean), "tahajjud")}</section>
<section class="card"><label class="toggle-row tj-remind"><input type="checkbox" data-faith="reminder" data-field="tahajjud" ${faithReminder(faith(), "tahajjud") ? "checked" : ""}><span>${t("Remind me when the last third of the night begins")}</span></label><small class="subtle">${t("Android app only.")} ${t("Turn on Android reminders in Settings for system delivery.")}</small></section></div>`;
}

document.addEventListener("click", (event) => {
  const el = event.target.closest?.("[data-tahajjud]");
  if (!el) return;
  const { tahajjud: what, id, value } = el.dataset, d = getDay(today());
  if (what === "open") {
    if (id === "duas") { const list = document.querySelector("#tahajjud-duas"), card = [...list.querySelectorAll("details[data-library-entry]")].find((x) => x.dataset.libraryEntry === DUAS.find(([, label]) => label === el.dataset.step)?.[0]); (card || list).scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); card?.querySelector("summary").focus({ preventScroll: true }); return; }
    session.tool = id;
    if (id === "quran") session.quran = { view: "reader", tab: "surahs", s: 3, a: 190, q: "", jump: true };
    render();
    if (id !== "quran") window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  if (what === "add") d.tahajjudRakahs = Math.min(100, count() + Number(value));
  if (what === "reset") delete d.tahajjudRakahs;
  const mark = what === "done" && !done();
  if (what === "done") {
    const habits = session.state.habits;
    if (!habits.some((h) => h.id === "tahajjud")) {
      if (habits.length >= 100) return toast("A maximum of 100 habits is supported.");
      habits.push(toHabit(stepById("tahajjud")));
    }
    if (!d.snapshot.some((h) => h.id === "tahajjud")) syncTodayHabits();
    getDay(today()).values.tahajjud = mark ? 1 : 0;
  }
  if (save() === false) return;
  render();
  if (mark) { toast("May Allah accept your prayer."); celebrate(document.querySelector(".tj-done")); }
});
