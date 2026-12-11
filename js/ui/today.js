// Today (2.9.0): a bento dashboard.
// Hero (brand, Hijri date, greeting, one location capsule, frosted stats) → Next good deed
// → Feeling → contextual cards → Daily prayers chips → habit cards → check-in →
// inspiration carousel → day plan → personalize chips. The focus timer lives in the
// quick-tools menu of the ⊞ button.
import { ramadanHome } from "./ramadan.js?v=2.19.0";
import { faithHome, prayerLog, fridaySalawatCard } from "./faith.js?v=2.19.0";
import { deedCard, reviewCard, personalizeCard } from "./growth.js?v=2.19.0";
import { feelingCard } from "./feeling.js?v=2.19.0";
import { skillNudgeCard } from "./skills.js?v=2.19.0";
import { recoveryCard } from "./recovery.js?v=2.19.0";
import { dayHabits, getDay, habitStreak, isPaused, score, streak } from "../records.js?v=2.19.0";
import { session } from "../session.js?v=2.19.0";
import { prayerService } from "../prayer.js?v=2.19.0";
import { quranService } from "../quran.js?v=2.19.0";
import { hadithService } from "../hadith.js?v=2.19.0";
import { contentService } from "../content.js?v=2.19.0";
import { engine } from "../engine.js?v=2.19.0";
import { t } from "../i18n.js?v=2.19.0";
import { esc, icon } from "../utils.js?v=2.19.0";
import { today, offsetDay } from "../dates.js?v=2.19.0";
import { hijriService } from "../hijri.js?v=2.19.0";
import { CATEGORIES, METHOD_LABELS } from "../config.js?v=2.19.0";
import { currentSchedule } from "../schedule.js?v=2.19.0";
import { rollMarkup } from "./core.js?v=2.19.0";
import { speakButton } from "../read-aloud.js?v=2.19.0";
import { dailyDhikrCard } from "./daily-dhikr.js?v=2.19.0";
import { rhythmCard } from "./rhythm.js?v=2.19.0";
import { toolkitGrid } from "./toolkit.js?v=2.19.0";
import "./inspiration.js?v=2.19.0";
import { iqamaOffsets } from "../faith-model.js?v=2.19.0";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);
const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

// The hero keeps its prayer-period class so the live tick can follow the time of day.
function skyPeriod(prayers, now = Date.now()) {
  if (!prayers.length) {
    const h = new Date(now).getHours();
    return h < 5 ? "isha" : h < 8 ? "fajr" : h < 15 ? "dhuhr" : h < 17 ? "asr" : h < 19 ? "maghrib" : "isha";
  }
  const past = prayers.filter((a) => a.date.getTime() <= now);
  return (past.at(-1)?.name || "Isha").toLowerCase();
}
function countdown(next, now = Date.now()) {
  const sec = next ? Math.max(0, Math.floor((next.date - now) / 1e3)) : 0;
  return `${nf(Math.floor(sec / 3600))}<small>${t("h")}</small> ${nf(Math.floor((sec % 3600) / 60))}<small>${t("min")}</small>`;
}

// Location and next prayer sit on the hero surface itself (not a nested card).
// Tapping opens prayer times; without a location it asks for one.
function locationCapsule(p, next, isToday) {
  if (!isToday) return `<p class="loc-capsule loc-card static">${esc(new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(session.selectedDate + "T12:00:00")))} · ${t("Editing a past day")}</p>`;
  const pin = `<svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg>`;
  if (!next) return `<button class="loc-capsule loc-card" data-dash="locate" id="loc-capsule">${pin}<span class="loc-text"><span id="loc-status" class="loc-place">${t("Set your location")}</span><small>${t("for prayer times")}</small></span></button>`;
  return `<button class="loc-capsule loc-card" data-action="prayer-times" id="loc-capsule" aria-label="${t("Prayer times")}: ${t("Next")} ${t(next.name)} ${esc(prayerService.format(next.date))}">${pin}<span class="loc-text"><span class="loc-place">${esc(p.city || p.country || "")}</span><span class="loc-next"><span id="sky-next">${t("Next")}: ${t(next.name)} ${esc(prayerService.format(next.date))}</span><span aria-hidden="true">·</span><small class="sky-count" id="sky-count" aria-live="off">${countdown(next)}</small></span></span></button>`;
}

function hero({ s, p, prayers, next, total, completed, encouragement, d }) {
  const isToday = session.selectedDate === today();
  const ring = 2 * Math.PI * 17, prev = session.lastScore;
  const rose = prev != null && s > prev && session.lastScoreDate === session.selectedDate;
  session.lastScore = s; session.lastScoreDate = session.selectedDate;
  const greg = new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(session.selectedDate + "T12:00:00"));
  return `<section class="sky dash-hero sky-${skyPeriod(prayers)}" aria-label="${t("Today")}">
<h1 class="dual greeting"><span>${t("Assalamu Alaikum")}${p.name ? "," : ""}</span> ${p.name ? `<span class="muted">${esc(p.name)}</span>` : ""}</h1>
<div class="sky-row date-card"><span class="date-icon" aria-hidden="true"><svg class="icon"><use href="#i-calendar"/></svg></span><span class="date-text"><b class="hijri-display">${esc(hijriService.format(session.selectedDate))}</b><small>${esc(greg)}</small></span><label class="glass-pill date-pill"><span class="sr-only">${t("Choose a day")}</span><input aria-label="${t("Choose a day")}" type="date" id="day-picker" value="${session.selectedDate}" max="${today()}"></label></div>
${locationCapsule(p, next, isToday)}
${prayersCard(d, prayers, next)}
<div class="sky-stats ${rose ? "rose" : ""}">
<div class="stat-score"><div class="score-line"><svg class="score-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle class="bar" cx="20" cy="20" r="17" stroke-dasharray="${ring.toFixed(1)}" stroke-dashoffset="${(ring * (1 - s / 100)).toFixed(1)}"/></svg><b><bdi dir="ltr">${rollMarkup("score", nf(s))}%</bdi></b></div><span>${t("Today's score")}</span></div>
<div><b><bdi dir="ltr">${rollMarkup("streak", nf(streak()))}</bdi></b><span>${t("Day streak")}</span></div>
<div><b><bdi dir="ltr">${rollMarkup("done", nf(completed))}/${nf(total)}</bdi></b><span>${t("Intentions done")}</span></div>
<p class="sky-note">${t(encouragement)}</p></div></section>`;
}

// ---- Daily prayers: one card, five chips ----
function prayersCard(d, prayers, next) {
  const offs = iqamaOffsets(session.state.faith), sunrise = prayers.length ? prayerService.sunrise(session.selectedDate) : null;
  const hs = dayHabits(session.selectedDate), byName = Object.fromEntries(prayers.map((a) => [a.name, a]));
  const chips = PRAYERS.map((name) => {
    const h = hs.find((x) => x.id === "prayer-" + name);
    if (!h) return "";
    const done = (d.values[h.id] || 0) >= h.target, paused = isPaused(h, d), a = byName[name];
    const upcoming = next?.name === name && session.selectedDate === today();
    return `<button class="prayer-chip ${a ? "prayer-slot" : ""} ${done ? "done" : ""} ${upcoming ? "next" : ""}" data-action="check" data-id="${esc(h.id)}" aria-pressed="${done}" aria-label="${esc(t(h.label))}" ${paused ? "disabled" : ""}><span class="chip-tick">${icon("check")}</span><span class="chip-name">${t(name)}</span>${upcoming ? `<span class="chip-next">${t("Next")}</span>` : ""}${a ? `<time>${esc(prayerService.format(a.date))}</time><small class="chip-iqama"><span class="sr-only">${t("Iqama")} </span>${esc(prayerService.format(new Date(+a.date + offs[name] * 60000)))}</small>` : ""}</button>`;
  }).join("");
  const ids = PRAYERS.map((n) => "prayer-" + n).filter((id) => hs.some((h) => h.id === id && !isPaused(h, d)));
  const doneCount = ids.filter((id) => (d.values[id] || 0) >= 1).length;
  return `<section class="prayer-card" id="prayers-card"><div class="cardhead"><h2 class="sr-only"><span>${t("Daily")}</span> <span class="muted">${t("prayers")}</span></h2><span class="badge">${nf(doneCount)}/${nf(ids.length)} ${t("completed")}</span></div>
<div class="prayer-chips">${chips}</div>
${sunrise ? `<p class="sunrise-line"><span aria-hidden="true">☀</span> ${t("Sunrise")} <time>${esc(prayerService.format(sunrise))}</time> <span class="subtle">· ${t("Fajr time ends")}</span><span class="iqama-key"><i aria-hidden="true"></i>${t("Iqama")}</span></p>` : ""}
${prayers.length ? `<small class="subtle">${esc(session.state.profile.city || session.state.profile.country)} · ${esc(t(METHOD_LABELS[session.state.profile.method] || session.state.profile.method))} · ${esc(t(session.state.profile.madhab))}</small>` : `<small class="subtle">${t("Location is used only for local prayer calculations.")}</small>`}
${prayerLog()}</section>`;
}

// ---- Habit cards ----
const DROPS_MAX = 12;
function habitCard(h, d) {
  const val = d.values[h.id] || 0, done = val >= h.target, paused = isPaused(h, d), st = habitStreak(h);
  const tint = done ? (h.id === "water" ? "tint-sky" : h.category === "Mental Wellbeing" ? "tint-sage" : "tint-emerald") : "";
  const check = `<button class="check ${done ? "done" : ""}" data-action="check" data-id="${esc(h.id)}" aria-label="${esc(t(h.label))}" aria-pressed="${done}" ${paused ? "disabled" : ""}>${icon("check")}</button>`;
  const streakPill = st > 0 ? `<span class="streak-pill" aria-label="${t("Day streak")}: ${st}">🔥 ${nf(st)}</span>` : "";
  const name = `<div class="habit-name"><span>${esc(t(h.label))}</span>${paused ? `<small>${t("Paused — streak protected")}</small>` : ""}</div>`;
  if (h.id === "water" && h.target <= DROPS_MAX) {
    const prev = session.waterPrev?.id === h.id ? session.waterPrev.val : null;
    session.waterPrev = null;
    const ripple = prev != null && prev < h.target && val >= h.target ? "ripple" : "";
    const drops = Array.from({ length: h.target }, (_, i) => `<span class="drop ${i < val ? "filled" : ""} ${prev != null && i >= prev && i < val ? "pour" : ""}">${icon("water")}</span>`).join("");
    return `<article class="habit habit-card wide water-card ${done ? "done" : ""} ${tint} ${ripple}" data-habit-card="${esc(h.id)}"><div class="habit-top">${check}${name}<span class="habit-count"><bdi dir="ltr">${nf(val)} / ${nf(h.target)}</bdi> ${t("glasses")}</span></div><div class="water drops" aria-hidden="true">${drops}</div><div class="habit-foot"><div class="row"><button class="pillbtn tap-btn" data-action="water" data-id="${esc(h.id)}" data-value="${Math.min(h.target, val + 1)}" aria-label="${t("Add a glass")}" ${done || paused ? "disabled" : ""}>＋ ${t("Tap")}</button>${val > 0 && !paused ? `<button class="pillbtn ghost" data-action="water" data-id="${esc(h.id)}" data-value="${val}" aria-label="${t("Remove a glass")}">−</button>` : ""}</div>${streakPill}</div></article>`;
  }
  if (h.id === "quran") {
    const pct = Math.min(100, Math.round((val / Math.max(1, h.target)) * 100));
    return `<article class="habit habit-card wide quran-card ${done ? "done" : ""} ${tint}" data-habit-card="quran"><div class="habit-top">${check}${name}<span class="page-badge">${icon("book")}<bdi dir="ltr">${nf(val)}/${nf(h.target)}</bdi> ${t(h.unit || "pages")}</span></div><div class="mini-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${h.target}" aria-valuenow="${val}" aria-label="${esc(t(h.label))}"><span style="width:${pct}%"></span></div><div class="habit-foot"><label class="num-field"><span class="sr-only">${esc(t(h.label))}</span><input type="number" min="0" max="1000000" step="1" value="${val}" data-habit="${esc(h.id)}" aria-label="${esc(t(h.label))}"></label>${streakPill}</div></article>`;
  }
  if (h.id === "gratitude") {
    return `<article class="habit habit-card wide gratitude-card ${done ? "done" : ""} ${tint}" data-habit-card="gratitude"><div class="habit-top">${check}${name}</div><div class="habit-foot"><button class="pillbtn" data-dash="reflect">${t("Tap to reflect")}</button>${streakPill}</div></article>`;
  }
  const number = h.target > 1 ? `<input type="number" min="0" max="1000000" step="${h.unit === "hours" ? ".5" : "1"}" value="${val}" data-habit="${esc(h.id)}" aria-label="${esc(t(h.label))}">` : "";
  const sub = !paused && h.target > 1 ? `<small>${t("Target")}: ${nf(h.target)} ${t(h.unit)}</small>` : "";
  // 2.15.0: every intention is a full-width row card: ring, name, progress, streak.
  const pct = h.target > 1 ? Math.min(100, Math.round((val / h.target) * 100)) : done ? 100 : 0;
  return `<article class="habit habit-card wide row-card ${done ? "done" : ""} ${tint}" data-habit-card="${esc(h.id)}"><div class="habit-top">${check}<div class="habit-name"><span>${esc(t(h.label))}</span>${sub}${paused ? `<small>${t("Paused — streak protected")}</small>` : ""}</div>${streakPill}${number ? `<label class="num-field"><span class="sr-only">${esc(t(h.label))}</span>${number}</label>` : ""}</div>${h.target > 1 ? `<div class="mini-progress" aria-hidden="true"><span style="width:${pct}%"></span></div>` : ""}</article>`;
}

function habitsSection(d, hs, completed, total, p) {
  const nextHabit = streak() >= 7 ? engine.next() : null;
  const rest = hs.filter((h) => !h.prayer && !h.id.startsWith("prayer-"));
  return `<section class="habits-card" id="intentions"><div class="section-head"><h2 class="dual"><span>${t("Intentions")}</span> <span class="muted">${t("for today")}</span></h2><span class="badge">${nf(completed)} / ${nf(total)} ${t("completed")}</span></div><div class="progress-track intent-progress" aria-hidden="true"><div style="width:${Math.round((completed / Math.max(1, total)) * 100)}%"></div></div>${p.gender === "Female" ? `<label class="inline-check"><input type="checkbox" id="pause-faith" ${d.pauseFaith ? "checked" : ""}>${t("Pause prayer & fasting today")}</label>` : ""}
<div class="bento">${CATEGORIES.map((cat) => {
    const habits = rest.filter((h) => h.category === cat);
    return habits.length ? `<div class="category-title"><i></i>${t(cat)}</div>${habits.map((h) => habitCard(h, d)).join("")}` : "";
  }).join("")}</div>${!hs.length ? `<div class="empty">${t("Add habit")}</div>` : ""}<div class="row between section-gap"><small>${t("No need to be perfect. Begin again.")}</small><button class="linkbtn" data-action="nav" data-id="settings">${t("Edit plan")}</button></div>${nextHabit ? `<div class="next-habit card"><h3>✧ ${t("A little progress, every day.")}</h3><p class="muted">${esc(t(nextHabit.label))}</p><button class="linkbtn" data-action="unlock">${t("Add habit")} →</button></div>` : ""}</section>`;
}

// Mood (2.15.0): five line-art orbs from heavy to grateful, same 1.5px stroke as the icons.
const MOODS = [
  ["Heavy", '<path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 14Z"/><path d="M8 17.5 7 20M12 17.5 11 20M16 17.5 15 20"/>'],
  ["Low", '<path d="M7 16a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 16Z"/>'],
  ["Steady", '<circle cx="12" cy="12" r="7.5"/><path d="M8.5 12h7"/>'],
  ["Calm", '<path d="M3 13c2.5-2.5 4.5-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/><path d="M3 17.5c2.5-2.5 4.5-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/><circle cx="12" cy="6.5" r="2"/>'],
  ["Grateful", '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>'],
];
function checkinCard(d) {
  const prompts = [["well", "What went well?", "Write one small win from today…"], ["improve", "What to fix tomorrow?", "One gentle change for tomorrow…"], ["grateful", "3 things I am grateful for", "A person, a moment, a mercy…"]];
  return `<section class="card checkin-card"><div class="cardhead"><h2 class="dual"><span>${t("Check in")}</span> <span class="muted">${t("with yourself")}</span></h2></div><div class="label-like">${t("How are you feeling?")}</div><div class="mood-orbs" role="group" aria-label="${t("How are you feeling?")}">${MOODS.map(([label, art], i) => `<button data-action="mood" data-value="${i + 1}" class="mood-orb ${d.mood === i + 1 ? "selected" : ""}" aria-label="${t(label)}" aria-pressed="${d.mood === i + 1}"><span class="orb"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${art}</svg></span><span class="orb-label">${t(label)}</span></button>`).join("")}</div><label for="stress">${t("Stress level")} <span id="stress-value">${d.stress || "—"}</span> / 5</label><input type="range" min="1" max="5" id="stress" value="${d.stress || 3}"><details class="fold-inline journal-fold" ${Object.values(d.journal || {}).some(Boolean) ? "open" : ""}><summary>${t("Your quiet reflection")}</summary><div class="journal-grid">${prompts.map(([k, l, ph]) => `<div><label for="journal-${k}">${t(l)}</label><textarea id="journal-${k}" data-journal="${k}" rows="3" placeholder="${t(ph)}">${esc(d.journal[k] || "")}</textarea></div>`).join("")}</div></details><small class="subtle">${icon("lock")} ${t("Saved on this device")}</small></section>`;
}

// ---- Daily inspiration: verse, hadith, Name of Allah (stacked cards) ----
function inspiration(verse, hadith, name) {
  const slides = [];
  if (verse) {
    const tr = verse[session.lang] && session.lang !== "ar" ? verse[session.lang] : "";
    slides.push(`<article class="card insp-card inspiration verse-slide"><div class="cardhead"><h2 class="dual"><span>${t("Verse")}</span> <span class="muted">${t("of the day")}</span></h2><div class="row slide-actions">${speakButton(`q:${verse.chapter}:${verse.verse}`)}<button class="iconbtn" data-growth-action="share" data-kind="verse" aria-label="${t("Share")}"><svg class="icon" aria-hidden="true"><use href="#i-share"/></svg></button><button class="iconbtn insp-open" data-insp-open="verse" aria-label="${t("Open")}: ${t("Verse of the day")}"><svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg></button></div></div><div class="clamp" id="verse-clamp"><div class="quran" lang="ar">${esc(verse.ar)}</div>${tr ? `<p class="tr" lang="${session.lang}">${esc(tr)}</p>` : ""}</div><button class="linkbtn clamp-toggle" data-dash="clamp" aria-controls="verse-clamp" aria-expanded="false">${t("Read more")}</button><span class="source">${verse.chapter}:${verse.verse} · ${session.lang === "ur" ? "Fateh Muhammad Jalandhry" : session.lang === "en" ? "Abdel Haleem" : "Uthmani Hafs"}</span><a class="linkbtn" href="https://quran.com/${verse.chapter}:${verse.verse}/tafsirs/en-tafisr-ibn-kathir" target="_blank" rel="noopener noreferrer">${t("Read explanation")} ↗</a></article>`);
  }
  if (hadith) {
    const own = hadith[session.lang];
    slides.push(`<article class="card insp-card hadith-slide"><div class="cardhead"><h2 class="dual"><span>${t("Hadith")}</span> <span class="muted">${t("of the day")}</span></h2><button class="iconbtn insp-open" data-insp-open="hadith" aria-label="${t("Open")}: ${t("Hadith of the day")}"><svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg></button></div><div class="clamp" id="hadith-clamp"><p lang="${own ? session.lang : "ar"}" dir="${!own || ["ar", "ur"].includes(session.lang) ? "rtl" : "ltr"}" class="hadith-text ${!own || session.lang === "ar" ? "quote" : ""}">${esc(own || hadith.ar)}</p></div><button class="linkbtn clamp-toggle" data-dash="clamp" aria-controls="hadith-clamp" aria-expanded="false">${t("Read more")}</button><span class="source">Sunan Abi Dawud ${hadith.number} · ${t("Grade")}: ${esc(hadith.grades[0].grade)} · ${t("Graded by")}: ${esc(hadith.grades[0].name)}</span><a class="linkbtn" href="${hadith.url}" target="_blank" rel="noopener noreferrer">${t("Learn more")} ↗</a></article>`);
  }
  if (name) {
    slides.push(`<article class="card insp-card name-slide"><div class="cardhead"><h2 class="dual"><span>${t("Name")}</span> <span class="muted">${t("of Allah")}</span></h2><button class="iconbtn insp-open" data-insp-open="name" aria-label="${t("Open")}: ${t("Name of Allah")}"><svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg></button></div><p class="quote goldtext name-ar" lang="ar" dir="rtl">${esc(name.name)}</p><p class="name-meaning" dir="rtl" lang="ar">${esc(name.meaning)}</p><small class="source">${t("Meaning in Arabic, from Sa'eed al-Qahtani's explanation")}</small></article>`);
  }
  return slides;
}

// One warm card: Quran, Hadith and Adhkar share a pill switcher. The Name of Allah
// stays with the verse so nothing that was on Today disappears.
function dailyReminder(verse, hadith, name) {
  const slides = inspiration(verse, hadith, name);
  const tab = session.reminderTab || "quran";
  const tabs = [["quran", "Quran"], ["hadith", "Hadith"], ["adhkar", "Adhkar"]];
  const byKind = Object.fromEntries(slides.map((html) => {
    const kind = html.includes("verse-slide") ? "quran" : html.includes("hadith-slide") ? "hadith" : "name";
    return [kind, html];
  }));
  const panel = (id, html) => `<div class="reminder-panel" role="tabpanel" id="reminder-panel-${id}" data-reminder-panel="${id}" ${tab === id ? "" : "hidden"}>${html}</div>`;
  return `<section class="card daily-reminder" id="daily-reminder" aria-labelledby="reminder-title"><h2 id="reminder-title">${t("Daily reminder")}</h2><div class="reminder-switch" role="tablist" aria-label="${t("Daily reminder")}">${tabs.map(([id, label]) => `<button type="button" class="reminder-tab" role="tab" id="reminder-tab-${id}" data-dash="reminder" data-id="${id}" aria-selected="${tab === id}" aria-controls="reminder-panel-${id}" tabindex="${tab === id ? "0" : "-1"}">${t(label)}</button>`).join("")}</div><div class="insp-stack">${panel("quran", `${byKind.quran || ""}${byKind.name || ""}`)}${panel("hadith", byKind.hadith || "")}${panel("adhkar", dailyDhikrCard("today"))}</div></section>`;
}

function weekStrip() {
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const key = offsetDay(today(), -i);
    const s = score(key);
    const wd = new Intl.DateTimeFormat(session.lang, { weekday: "narrow" }).format(new Date(key + "T12:00:00"));
    cells.push(`<div class="week-day${key === today() ? " is-today" : ""}" title="${s}%"><span class="week-bar" style="--fill:${s}%"></span><span class="week-name">${esc(wd)}</span></div>`);
  }
  return `<section class="card week-strip" id="this-week" aria-label="${t("This week")}"><div class="section-head"><h2>${t("This week")}</h2></div><div class="week-days" role="img" aria-label="${t("This week")}">${cells.join("")}</div></section>`;
}

function view_today() {
  const d = getDay(), s = score(session.selectedDate), p = session.state.profile;
  const prayers = prayerService.calculate(session.selectedDate), next = prayerService.next();
  const hs = dayHabits(session.selectedDate), active = hs.filter((h) => !isPaused(h, d));
  const completed = active.filter((h) => (d.values[h.id] || 0) >= h.target).length;
  const intentionsDone = active.filter((h) => !h.id.startsWith("prayer-")).filter((h) => (d.values[h.id] || 0) >= h.target).length;
  const intentionsTotal = active.filter((h) => !h.id.startsWith("prayer-")).length;
  const encouragement = s === 0 ? "Nothing to catch up on. Just begin where you are." : s < 40 ? "A lovely start. Keep your next step small." : s < 80 ? "You made room for what matters today." : "A day of intention and care.";
  return `<div class="dash">` +
    hero({ s, p, prayers, next, total: active.length, completed, encouragement, d }) +
    `<div class="today-columns"><div class="today-main">` +
    habitsSection(d, hs, intentionsDone, intentionsTotal, p) +
    `</div><div class="today-side">` +
    dailyReminder(quranService.daily(), hadithService.get(), contentService.daily("names")) +
    weekStrip() +
    `</div></div><div class="today-rest">` +
    deedCard() + feelingCard() + recoveryCard() + skillNudgeCard() + reviewCard() + ramadanHome() + fridaySalawatCard() + faithHome() +
    toolkitGrid() +
    checkinCard(d) +
    rhythmCard() +
    personalizeCard() +
    `</div></div>`;
}
export { view_today };
