// Phase 3 (2.2.0) screens. Quran/hadith/adhkar text shown here comes only from
// bundled licensed data; Jumu'ah items show verified Sunnah.com references.
import { session } from "../session.js?v=2.16.0";
import { t } from "../i18n.js?v=2.16.0";
import { esc } from "../utils.js?v=2.16.0";
import { today, offsetDay, dateObj } from "../dates.js?v=2.16.0";
import { getDay } from "../records.js?v=2.16.0";
import { render } from "./core.js?v=2.16.0";
import {
  faith,
  quranMeta,
  loadQuranMeta,
  hijri,
  hijriMonthName,
  eventsOn,
  upcomingEvents,
  dhulHijjah,
  jumuahFriday,
  jumuahRecord,
  JUMUAH_ITEMS,
  KAHF_REF,
  KAHF_PAGES,
  qadaTotals,
  hasSunnah,
  hifzPlan,
  situations,
  todayDua,
} from "../faith.js?v=2.16.0";
import {
  PRAYERS,
  SUNNAH_HABITS,
  HIGH_LATITUDE_RULES,
  effectiveStatus,
  onTimeStreak,
  qiblaBearing,
  qiblaDistance,
  juzProgress,
  juzOfPage,
  iqamaOffsets,
  faithReminder,
} from "../faith-model.js?v=2.16.0";
import { prayerService } from "../prayer.js?v=2.16.0";
import { speakButton } from "../read-aloud.js?v=2.16.0";
import { translationBlock } from "../translation-pref.js?v=2.16.0";
import { dailyDhikrCard } from "./daily-dhikr.js?v=2.16.0";
import { searchBox, registerResults } from "./dua-search-ui.js?v=2.16.0";

const check = (attrs, checked, label) =>
  `<label class="inline-check"><input type="checkbox" ${attrs} ${checked ? "checked" : ""}>${t(label)}</label>`;
const num = (n) => new Intl.NumberFormat(session.lang).format(n);
const year = (n) => new Intl.NumberFormat(session.lang, { useGrouping: false }).format(n);
const ref = (r) => `<a class="linkbtn faith-ref" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.ref)} ↗</a>`;
const hasLocation = () => session.state.profile.lat !== "" && session.state.profile.lon !== "";

// ---------------------------------------------------------------- Today
const STATUS_LABEL = { "on-time": "On time", late: "Late", missed: "Missed" };
export function prayerLog() {
  const key = session.selectedDate, d = session.state.days[key];
  if (d?.pauseFaith) return "";
  return `<details class="prayer-log" ${d?.prayerStatus && Object.keys(d.prayerStatus).length ? "open" : ""}><summary>${t("How did you pray?")}</summary>${PRAYERS.map((p) => {
    const s = effectiveStatus(d, p), streak = onTimeStreak(session.state.days, p, today(), offsetDay);
    return `<div class="prayer-log-row"><span>${t(p)}${streak > 1 ? ` <small class="badge">${streak} ${t("on time")}</small>` : ""}</span><div class="seg" role="group" aria-label="${esc(t(p))}">${Object.entries(STATUS_LABEL).map(([v, label]) => `<button class="seg-btn ${s === v ? "on " + v : ""}" data-faith-action="prayer-status" data-prayer="${p}" data-value="${v}" aria-pressed="${s === v}">${t(label)}</button>`).join("")}</div></div>`;
  }).join("")}<small class="subtle">${t("Private. Late or missed prayers are never shown to anyone.")}</small></details>`;
}

// Friday salawat banner (2.14.0): Fridays only, beside the Jumu'ah checklist. "Mark done"
// ticks the same salawat item as the checklist, so the two never disagree.
export function fridaySalawatCard() {
  const key = session.selectedDate;
  if (key !== today() || dateObj(key).getDay() !== 5 || session.state.days[key]?.pauseFaith) return "";
  const j = jumuahRecord(key), done = !!j.salawat;
  return `<section class="salawat-card ${done ? "done" : ""}" id="salawat-card" aria-labelledby="salawat-title"><div><span class="salawat-badge">${t("Jumu'ah Mubarak")}</span><h2 id="salawat-title">${t("Send blessings upon the Prophet ﷺ")}</h2><p>${t("Don't forget to send blessings upon Prophet Muhammad ﷺ today.")}</p>${ref(JUMUAH_ITEMS.find((i) => i.id === "salawat"))}</div><label class="salawat-done"><input type="checkbox" data-faith="jumuah" data-friday="${key}" data-field="salawat" ${done ? "checked" : ""}><span>${t(done ? "Done" : "Mark done")}</span></label></section>`;
}

export function faithHome() {
  const isToday = session.selectedDate === today();
  let html = "";
  const friday = isToday ? jumuahFriday() : null;
  if (friday) {
    const j = jumuahRecord(friday), done = JUMUAH_ITEMS.filter((i) => j[i.id]).length + ((j.kahfPages || 0) >= KAHF_PAGES ? 1 : 0);
    html += `<section class="card jumuah-card" id="jumuah-card"><div class="cardhead"><div><span class="eyebrow">${t("Jumu'ah")}</span><h2>${t(friday === today() ? "Friday checklist" : "Jumu'ah begins tonight")}</h2></div><span class="badge">${done} / ${JUMUAH_ITEMS.length + 1}</span></div><div class="faith-kahf"><label for="kahf-pages">${t("Surah Al-Kahf")} · ${t("pages read")}</label><div class="row"><input id="kahf-pages" type="number" min="0" max="${KAHF_PAGES}" value="${j.kahfPages || 0}" data-faith="jumuah" data-friday="${friday}" data-field="kahfPages"><span class="muted">/ ${KAHF_PAGES}</span></div><div class="progress-track"><div style="width:${Math.round(((j.kahfPages || 0) / KAHF_PAGES) * 100)}%"></div></div>${ref(KAHF_REF)}</div>${JUMUAH_ITEMS.map((i) => `<div class="faith-item">${check(`data-faith="jumuah" data-friday="${friday}" data-field="${i.id}"`, j[i.id], i.label)}${ref(i)}</div>`).join("")}<small class="subtle">${t("References open on sunnah.com.")}</small></section>`;
  }
  const dh = dhulHijjah(session.selectedDate);
  if (dh) {
    const r = getDay(session.selectedDate).dhulHijjah || {};
    html += `<section class="card ramadan-card" id="dhul-hijjah-card"><span class="eyebrow">${t("Dhul-Hijjah")}</span><h2>${t("Day")} ${num(dh.day)} / ${num(10)}</h2><p>${t(dh.arafah ? "Today is the Day of Arafah." : dh.arafahTomorrow ? "Tomorrow is the Day of Arafah: consider fasting it if you are not on Hajj." : dh.eid ? "Eid al-Adha Mubarak." : "The first ten days of Dhul-Hijjah: a season for good deeds.")}</p>${dh.eid ? "" : check(`data-faith="dhul-hijjah" data-field="fasted"`, r.fasted, "Fasted today")}${check(`data-faith="dhul-hijjah" data-field="takbir"`, r.takbir, "Takbir today")}<p class="subtle">${t("Planning an udhiyah (qurbani)? Arrange it before Eid.")}</p><small class="subtle">${t("Dates follow Umm al-Qura; local moon sighting may differ.")}</small></section>`;
  }
  const dua = todayDua(session.selectedDate);
  if (dua) html += `<section class="card" id="situation-dua"><div class="cardhead"><div><span class="eyebrow">${t("A dua for you")}</span><h2>${t(dua.situation.title)}</h2></div><button class="iconbtn" data-faith-action="hide-dua" data-id="${dua.situation.id}" aria-label="${t("Hide this card")}">×</button></div>${duaBody(dua.entry)}<button class="linkbtn" data-faith-action="open-tool" data-id="duas">${t("More duas")} →</button></section>`;
  return html;
}

function duaBody(e) {
  const source = e.provenance?.dataset || "Azkar DB";
  return `<div class="row between dua-head"><span class="badge">${esc(t(e.categoryLabel || ""))}${e.count ? ` · ${num(e.count)}×` : ""}</span>${speakButton(e.id)}</div><p class="quote" lang="ar" dir="rtl" style="font-size:21px;line-height:1.9;white-space:pre-line">${esc(e.text)}</p>${translationBlock(e)}<span class="source">${esc(source)}${e.provenance?.license ? " · " + esc(e.provenance.license) : ""}</span>${e.reference ? `<details><summary class="subtle">${t("Source reference")}</summary><p lang="ar" dir="rtl" class="subtle" style="white-space:pre-line">${esc(e.reference)}</p></details>` : ""}`;
}
const duaRow = (e) => `<div class="list-row dua-row">${duaBody(e)}<div class="row wrap"><button class="btn secondary" data-dhikr-open="${esc(e.id)}">${t("Open counter")}</button><button class="linkbtn" data-faith-action="dua-tasbih" data-id="${esc(e.id)}">${t("Count in Tasbih")} →</button></div></div>`;
registerResults("duas", {
  render: (entries) => `<section class="card">${entries.map(duaRow).join("")}</section>`,
  extra: (e) => situations().filter((s) => s.entries.some((x) => x.id === e.id)).map((s) => s.title + " " + (s.struggle || "")).join(" "),
});

// ---------------------------------------------------------------- Toolkit
function view_faith(kind) {
  return { qibla, prayers, hifz, calendar, duas }[kind]();
}

function qibla() {
  const p = session.state.profile;
  if (!hasLocation())
    return `<section class="card" id="qibla-setup"><h2>${t("Qibla")}</h2><p>${t("Qibla needs your location. Your coordinates are used only on this device to calculate the direction to the Kaaba in Makkah; they are never sent anywhere.")}</p><button class="btn" data-action="location" data-return="qibla">${t("Set your location")}</button></section>`;
  const bearing = qiblaBearing(+p.lat, +p.lon), km = Math.round(qiblaDistance(+p.lat, +p.lon));
  const ticks = Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="12" x2="100" y2="${i % 3 ? 20 : 26}" transform="rotate(${i * 30} 100 100)"/>`).join("");
  return `<div class="grid"><section class="card center" id="qibla-card"><div class="cardhead"><h2>${t("Qibla")}</h2><span class="badge" id="qibla-bearing" data-bearing="${bearing.toFixed(2)}">${bearing.toFixed(1)}° ${t("from North")}</span></div><svg id="qibla-dial" class="qibla-dial" viewBox="0 0 200 200" role="img" aria-label="${esc(t("Qibla direction"))}: ${bearing.toFixed(0)}° ${esc(t("from North"))}"><g id="qibla-rose"><circle cx="100" cy="100" r="92" class="dial-ring"/><g class="dial-ticks">${ticks}</g><text x="100" y="40" text-anchor="middle" class="dial-n">N</text><g transform="rotate(${bearing.toFixed(2)} 100 100)"><line x1="100" y1="100" x2="100" y2="30" class="qibla-arrow"/><polygon points="100,22 92,38 108,38" class="qibla-head"/><rect x="93" y="12" width="14" height="10" rx="2" class="qibla-kaaba"/></g><circle cx="100" cy="100" r="5" class="dial-hub"/></g></svg><p id="qibla-status" class="muted" aria-live="polite">${t("Hold your phone flat. The arrow points to the Kaaba when North is at the top.")}</p><button class="btn" data-faith-action="compass">${t("Start live compass")}</button><p class="subtle">${num(km)} km · ${esc(p.city || p.country || `${(+p.lat).toFixed(2)}, ${(+p.lon).toFixed(2)}`)}</p></section><section class="card"><h2>${t("Calibration tips")}</h2><p>${t("Move your phone in a figure-of-eight a few times, away from metal, magnets and electronics.")}</p><p>${t("If no sensor is available, use the bearing above with any compass.")}</p><small class="subtle">${t("Calculated on your device from your saved location. No network is used.")}</small></section></div>`;
}

// Adhan, iqama and sunrise for today, with the editable iqama offsets and the two
// prayer reminders added in 2.14.0 (Android only; the web app cannot wake itself up).
function prayerTimesCard(f) {
  const key = today(), list = prayerService.calculate(key), offs = iqamaOffsets(f), sr = prayerService.sunrise(key), fmt = (d) => esc(prayerService.format(d));
  const rows = list.map((p) => `<tr><th scope="row">${t(p.name)}</th><td><time>${fmt(p.date)}</time></td><td><time>${fmt(new Date(+p.date + offs[p.name] * 60000))}</time></td><td><label class="sr-only" for="iqama-${p.name}">${t("Minutes after the adhan")} · ${t(p.name)}</label><input id="iqama-${p.name}" class="iqama-input" type="number" inputmode="numeric" min="0" max="90" value="${offs[p.name]}" data-faith="iqama" data-prayer="${p.name}"></td></tr>${p.name === "Fajr" && sr ? `<tr class="sunrise-row"><th scope="row">☀ ${t("Sunrise")}</th><td colspan="3"><time>${fmt(sr)}</time> <span class="subtle">· ${t("Fajr time ends")}</span></td></tr>` : ""}`).join("");
  return `<section class="card" id="prayer-times-card"><h2>${t("Prayer times")}</h2>${list.length ? `<div class="table-wrap"><table class="prayer-times"><thead><tr><th scope="col">${t("Prayer")}</th><th scope="col">${t("Adhan")}</th><th scope="col">${t("Iqama")}</th><th scope="col">${t("Minutes after the adhan")}</th></tr></thead><tbody>${rows}</tbody></table></div><small class="subtle">${t("Set the iqama to match your mosque.")}</small>` : `<p class="muted">${t("Add your city in Settings to see prayer times.")}</p>`}
<h3 class="section-gap">${t("Prayer reminders")}</h3>${check('data-faith="reminder" data-field="checkin"', faithReminder(f, "checkin"), "Ask if I prayed, 20 minutes after the iqama")}${check('data-faith="reminder" data-field="sunrise"', faithReminder(f, "sunrise"), "Warn me 15 minutes before sunrise")}${check('data-faith="reminder" data-field="salawat"', faithReminder(f, "salawat"), "Friday salawat reminder in the morning")}<small class="subtle">${t("These are Android reminders. Turn on Android reminders in Settings to receive them.")}</small></section>`;
}

function prayers() {
  const f = faith(), q = f.qada, tot = qadaTotals(), d = session.state.days[today()] || {};
  const week = Array.from({ length: 7 }, (_, i) => offsetDay(today(), i - 6));
  const mark = { "on-time": "●", late: "◐", missed: "○", prayed: "●" };
  return `<div class="grid"><div class="stack"><section class="card"><div class="cardhead"><h2>${t("On-time streaks")}</h2></div><div class="heat-wrap"><table class="heatmap prayer-week"><thead><tr><th>${t("Prayer")}</th>${week.map((k) => `<th scope="col">${dateObj(k).getDate()}</th>`).join("")}<th>${t("Streak")}</th></tr></thead><tbody>${PRAYERS.map((p) => `<tr><th scope="row">${t(p)}</th>${week.map((k) => { const s = effectiveStatus(session.state.days[k], p); return `<td class="pl ${s || ""}" title="${esc(t(STATUS_LABEL[s] || (s ? "Prayed" : "Not logged")))}">${s ? mark[s] : "·"}</td>`; }).join("")}<td><b>${onTimeStreak(session.state.days, p, today(), offsetDay)}</b></td></tr>`).join("")}</tbody></table></div><small class="subtle">● ${t("On time")} · ◐ ${t("Late")} · ○ ${t("Missed")}</small></section><section class="card"><h2>${t("Sunnah prayers")}</h2><p class="muted">${t("Add optional sunnah prayers to your daily intentions.")}</p>${SUNNAH_HABITS.map(([id, label]) => check(`data-faith-action="sunnah" data-id="${id}"`, hasSunnah(id), label)).join("")}</section><section class="card"><h2>${t("High-latitude rule")}</h2><p class="muted">${t("Far north or south, Fajr and Isha may not occur at their usual angle in summer. Choose how they are estimated.")}</p><select data-faith="option" data-field="highLatitude" aria-label="${t("High-latitude rule")}">${HIGH_LATITUDE_RULES.map((r) => `<option value="${r}" ${f.highLatitude === r ? "selected" : ""}>${t({ MiddleOfTheNight: "Middle of the night (default)", SeventhOfTheNight: "Seventh of the night", TwilightAngle: "Twilight angle" }[r])}</option>`).join("")}</select><small class="subtle">${t("Android reminders use the same rule.")}</small></section>${prayerTimesCard(f)}</div><section class="card" id="qada-card"><div class="cardhead"><div><span class="eyebrow">${t("Private")}</span><h2>${t("Missed prayers (qada)")}</h2></div><span class="badge">${tot.owed ? `${tot.percent}%` : t("Nothing owed")}</span></div><p class="muted">${t("Every prayer you make up brings you closer. Only you can see this.")}</p>${tot.owed ? `<div class="progress-track"><div style="width:${tot.percent}%"></div></div>` : ""}<p class="subtle">${tot.owed ? `${num(tot.made)} / ${num(tot.owed)} ${t("made up")} · ${num(tot.left)} ${t("left")}` : t("No make-up prayers recorded. If you owe any, add them below; only you can see this.")}${q.target ? ` · ${t("Today")}: ${num(d.qadaMade || 0)} / ${num(q.target)}` : ""}</p>${PRAYERS.map((p) => `<div class="list-row qada-row"><div class="qada-head"><strong>${t(p)}</strong><span>${num(q.made[p])} / ${num(q.owed[p])}</span></div><div class="row wrap section-gap"><label class="sr-only" for="owed-${p}">${t("Owed")} ${t(p)}</label><input id="owed-${p}" type="number" min="${q.made[p]}" max="1000000" value="${q.owed[p]}" data-faith="owed" data-prayer="${p}" style="max-width:110px"><button class="btn secondary" data-faith-action="make-up" data-prayer="${p}" ${q.made[p] >= q.owed[p] ? "disabled" : ""}>+1 ${t("made up")}</button><button class="iconbtn" data-faith-action="make-up-undo" data-prayer="${p}" aria-label="${t("Undo")} ${t(p)}" ${q.made[p] ? "" : "disabled"}>↺</button></div></div>`).join("")}<details class="section-gap"><summary>${t("Estimate from years")}</summary><p class="subtle">${t("Sets the same number for each prayer: years × 365 + extra days. You can adjust each number afterwards.")}</p><div class="formgrid"><div><label for="qada-years">${t("Years")}</label><input id="qada-years" type="number" min="0" max="100" value="0"></div><div><label for="qada-days">${t("Extra days")}</label><input id="qada-days" type="number" min="0" max="36500" value="0"></div></div><button class="btn secondary section-gap" data-faith-action="qada-estimate">${t("Apply estimate")}</button></details><div class="formgrid section-gap"><div><label for="qada-target">${t("Daily make-up target")}</label><input id="qada-target" type="number" min="0" max="100" value="${q.target}" data-faith="option" data-field="qada.target"></div></div>${check(`data-faith="option" data-field="qada.auto"`, q.auto, "Add missed prayers from my prayer log")}<small class="subtle">${t("Ask a scholar about your own situation.")}</small></section></div>`;
}

function hifz() {
  const m = quranMeta();
  if (!m) {
    loadQuranMeta().then(() => session.page === "tools" && session.tool === "hifz" && render()).catch(() => {});
    return `<section class="card"><h2>${t("Quran memorization")}</h2><p class="muted">${t("Loading…")}</p></section>`;
  }
  const h = faith().hifz, plan = hifzPlan(), reviewed = getDay(today()).hifz?.reviewed || {}, learned = getDay(today()).hifz?.learned || [];
  const surahOf = (p) => m.surahs.find((s) => p >= s.start && p <= s.end);
  const label = (p) => { const s = surahOf(p); return `${t("Page")} ${num(p)}${s ? ` · <span lang="ar">${esc(s.ar)}</span>` : ""} · ${t("Juz")} ${num(juzOfPage(p, m.juzStart))}`; };
  const rate = (p) => `<div class="seg" role="group" aria-label="${esc(t("Page"))} ${p}">${["solid", "shaky", "forgot"].map((r) => `<button class="seg-btn ${reviewed[p] === r ? "on " + r : ""}" data-faith-action="hifz-rate" data-page="${p}" data-value="${r}" aria-pressed="${reviewed[p] === r}">${t({ solid: "Solid", shaky: "Shaky", forgot: "Forgot" }[r])}</button>`).join("")}</div>`;
  const list = (pages, body, empty) => pages.length ? pages.map((p) => `<div class="list-row hifz-row"><span>${label(p)}</span>${body(p)}</div>`).join("") : `<p class="subtle">${t(empty)}</p>`;
  const memorized = Object.keys(h.pages).length;
  const juz = juzProgress(h, m.juzStart, m.pages);
  return `<div class="grid"><div class="stack"><section class="card" id="hifz-plan"><div class="cardhead"><h2>${t("Today's memorization")}</h2><span class="badge">${num(memorized)} / ${num(m.pages)} ${t("pages")}</span></div><h3>${t("New lesson (sabaq)")}</h3>${list(plan.sabaq, (p) => learned.includes(p) ? `<span class="badge">✓</span>` : `<button class="btn secondary" data-faith-action="hifz-learn" data-page="${p}">${t("Memorized")}</button>`, "Set how many new pages per day below.")}<h3 class="section-gap">${t("Recent revision (sabqi)")}</h3>${list(plan.sabqi, rate, "Pages you learn this week appear here.")}<h3 class="section-gap">${t("Old revision (manzil)")}</h3>${list(plan.manzil, rate, "All revision is up to date.")}<small class="subtle">${t("Weak pages come back sooner; solid pages wait longer.")}</small></section><section class="card"><h2>${t("Juz overview")}</h2><div class="juz-grid">${juz.map((j) => `<div class="juz-cell" style="--pct:${j.percent}%" title="${t("Juz")} ${j.juz}: ${j.done}/${j.count}"><b>${num(j.juz)}</b><small>${j.percent}%</small></div>`).join("")}</div></section></div><div class="stack"><section class="card"><h2>${t("Add memorized pages")}</h2><div class="formgrid"><div><label for="hifz-surah">${t("Surah")}</label><select id="hifz-surah"><option value="">—</option>${m.surahs.map((s) => `<option value="${s.start}-${s.end}">${s.n}. ${esc(session.lang === "ar" || session.lang === "ur" ? s.ar : s.en)}</option>`).join("")}</select></div><div><label for="hifz-juz">${t("Juz")}</label><select id="hifz-juz"><option value="">—</option>${juz.map((j, i) => { const a = m.juzStart[i], b = i < 29 ? m.juzStart[i + 1] - 1 : m.pages; return `<option value="${a}-${b}">${t("Juz")} ${j.juz}</option>`; }).join("")}</select></div><div><label for="hifz-from">${t("From page")}</label><input id="hifz-from" type="number" min="1" max="${m.pages}"></div><div><label for="hifz-to">${t("To page")}</label><input id="hifz-to" type="number" min="1" max="${m.pages}"></div></div>${check('id="hifz-recent"', false, "I memorized these this week")}<div class="row wrap section-gap"><button class="btn" data-faith-action="hifz-add">${t("Add pages")}</button><button class="btn secondary" data-faith-action="hifz-remove">${t("Remove pages")}</button></div></section><section class="card"><h2>${t("Memorization plan")}</h2><div class="formgrid"><div><label for="hifz-new">${t("New pages per day")}</label><input id="hifz-new" type="number" min="0" max="20" value="${h.newPerDay}" data-faith="hifz" data-field="newPerDay"></div><div><label for="hifz-old">${t("Revision pages per day")}</label><input id="hifz-old" type="number" min="0" max="604" value="${h.oldPerDay}" data-faith="hifz" data-field="oldPerDay"></div><div><label for="hifz-next">${t("Next new page")}</label><input id="hifz-next" type="number" min="1" max="${m.pages}" value="${h.nextNew}" data-faith="hifz" data-field="nextNew"></div><div><label for="hifz-dir">${t("Direction")}</label><select id="hifz-dir" data-faith="hifz" data-field="direction"><option value="forward" ${h.direction === "forward" ? "selected" : ""}>${t("From Al-Fatiha forward")}</option><option value="backward" ${h.direction === "backward" ? "selected" : ""}>${t("From Juz 30 backward")}</option></select></div></div><small class="subtle">${t("Page and juz boundaries: Madani mushaf (604 pages), quran-api metadata.")}</small></section></div></div>`;
}

function calendar() {
  const f = faith();
  session.calMonth ??= today().slice(0, 7);
  const [y, mo] = session.calMonth.split("-").map(Number);
  const first = `${session.calMonth}-01`, daysIn = new Date(y, mo, 0).getDate(), lead = (dateObj(first).getDay() + 6) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(session.lang, { weekday: "short" }).format(new Date(2024, 0, 1 + i)));
  const cells = [...Array(lead).fill(""), ...Array.from({ length: daysIn }, (_, i) => `${session.calMonth}-${String(i + 1).padStart(2, "0")}`)];
  const monthLabel = new Intl.DateTimeFormat(session.lang, { month: "long", year: "numeric" }).format(dateObj(first));
  const evLabel = (e) => (e.id === "month" ? `${t("New Hijri month")}: ${hijriMonthName(e.month)}` : t(e.label));
  return `<div class="grid"><section class="card" id="islamic-calendar"><div class="cardhead"><button class="iconbtn" data-faith-action="cal-month" data-value="-1" aria-label="${t("Previous month")}">‹</button><h2>${esc(monthLabel)}</h2><button class="iconbtn" data-faith-action="cal-month" data-value="1" aria-label="${t("Next month")}">›</button></div><div class="cal-grid" role="grid">${weekdays.map((w) => `<div class="cal-head" role="columnheader">${esc(w)}</div>`).join("")}${cells.map((k) => { if (!k) return `<div class="cal-cell empty"></div>`; const h = hijri(k), ev = eventsOn(k), major = ev.some((e) => e.major); return `<div class="cal-cell ${k === today() ? "today" : ""} ${major ? "major" : ev.length ? "minor" : ""}" role="gridcell" title="${esc(ev.map(evLabel).join(", "))}"><b>${dateObj(k).getDate()}</b><small>${h ? num(h.day) : ""}</small>${major ? `<i>${esc(evLabel(ev.find((e) => e.major)))}</i>` : ""}</div>`; }).join("")}</div><small class="subtle">${t("Dates follow Umm al-Qura; local moon sighting may differ.")}</small></section><div class="stack"><section class="card"><div class="cardhead"><h2>${t("Upcoming")}</h2><button class="linkbtn" data-faith-action="export-events">${t("Add to calendar")}</button></div>${upcomingEvents().map((e) => `<div class="list-row event-row ${e.major ? "major" : ""}"><strong>${esc(evLabel(e))}</strong><span class="subtle">${esc(new Intl.DateTimeFormat(session.lang, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(dateObj(e.key)))} · ${num(e.hijri.day)} ${esc(hijriMonthName(e.hijri.month))} ${year(e.hijri.year)}</span></div>`).join("")}</section><section class="card"><h2>${t("Local moon sighting")}</h2><label for="hijri-adjust">${t("Adjust Hijri dates")}</label><select id="hijri-adjust" data-faith="adjust">${[-1, 0, 1].map((n) => `<option value="${n}" ${f.events.adjustment === n ? "selected" : ""}>${t(n === 0 ? "Umm al-Qura (no change)" : n < 0 ? "One day earlier" : "One day later")}</option>`).join("")}</select><small class="subtle">${t("Applies to the calendar, Jumu'ah and Dhul-Hijjah cards. Ramadan keeps its own setting.")}</small></section><section class="card"><h2>${t("Seasons and reminders")}</h2>${check(`data-faith="option" data-field="jumuah.enabled"`, f.jumuah.enabled, "Jumu'ah checklist from Thursday evening")}${check(`data-faith="option" data-field="events.dhulHijjah"`, f.events.dhulHijjah, "Dhul-Hijjah ten days card")}${check(`data-faith="reminder" data-field="jumuah"`, f.reminders.jumuah, "Android reminders for Jumu'ah")}${check(`data-faith="reminder" data-field="dhulHijjah"`, f.reminders.dhulHijjah, "Android reminders for Dhul-Hijjah")}</section></div></div>`;
}

function duas() {
  const hidden = faith().duas.hidden, chosen = session.state.profile.struggles || [];
  return `<div class="stack">${dailyDhikrCard("duas")}${searchBox("duas")}<div id="duas-results" hidden></div><div class="stack" id="duas-browse">${situations().map((s) => `<section class="card" id="duas-${s.id}"><div class="cardhead"><h2>${t(s.title)}</h2>${s.struggle ? check(`data-faith="dua-show" data-id="${s.id}"`, chosen.includes(s.struggle) && !hidden.includes(s.id), "Show on Today") : ""}</div>${s.entries.map(duaRow).join("")}</section>`).join("")}</div><small class="subtle">${t("Only duas from the bundled, licensed collections are shown. Situations without a licensed source are left out.")}</small></div>`;
}

export { view_faith };
