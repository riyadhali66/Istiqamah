// Today (2.9.0): a bento dashboard.
// Hero (brand, Hijri date, greeting, one location capsule, frosted stats) → Next good deed
// → Feeling → contextual cards → Daily prayers chips → habit cards → check-in →
// inspiration carousel → day plan → personalize chips. The focus timer lives in the
// quick-tools menu of the ⊞ button.
import { ramadanHome } from "./ramadan.js?v=2.14.0";
import { faithHome, prayerLog, fridaySalawatCard } from "./faith.js?v=2.14.0";
import { deedCard, reviewCard, personalizeCard } from "./growth.js?v=2.14.0";
import { feelingCard } from "./feeling.js?v=2.14.0";
import { skillNudgeCard } from "./skills.js?v=2.14.0";
import { recoveryCard } from "./recovery.js?v=2.14.0";
import { dayHabits, getDay, habitStreak, isPaused, score, streak } from "../records.js?v=2.14.0";
import { session } from "../session.js?v=2.14.0";
import { prayerService } from "../prayer.js?v=2.14.0";
import { quranService } from "../quran.js?v=2.14.0";
import { hadithService } from "../hadith.js?v=2.14.0";
import { contentService } from "../content.js?v=2.14.0";
import { engine } from "../engine.js?v=2.14.0";
import { t } from "../i18n.js?v=2.14.0";
import { esc, icon } from "../utils.js?v=2.14.0";
import { today } from "../dates.js?v=2.14.0";
import { hijriService } from "../hijri.js?v=2.14.0";
import { CATEGORIES, METHOD_LABELS } from "../config.js?v=2.14.0";
import { currentSchedule } from "../schedule.js?v=2.14.0";
import { rollMarkup } from "./core.js?v=2.14.0";
import { speakButton } from "../read-aloud.js?v=2.14.0";
import { dailyDhikrCard } from "./daily-dhikr.js?v=2.14.0";
import { iqamaOffsets } from "../faith-model.js?v=2.14.0";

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

function locationCapsule(p, next, isToday) {
  if (!isToday) return `<p class="loc-capsule static">${esc(new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(session.selectedDate + "T12:00:00")))} · ${t("Editing a past day")}</p>`;
  if (!next) return `<button class="loc-capsule" data-dash="locate" id="loc-capsule"><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg><span id="loc-status">${t("Set your location")}</span><small>${t("for prayer times")}</small></button>`;
  return `<button class="loc-capsule" data-action="location" id="loc-capsule" aria-label="${t("Prayer times")}"><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg><span>${esc(p.city || p.country || t("Your location"))}</span><span aria-hidden="true">·</span><span id="sky-next">${t("Next")}: ${t(next.name)} ${esc(prayerService.format(next.date))}</span><small class="sky-count" id="sky-count" aria-live="off">${countdown(next)}</small></button>`;
}

function hero({ s, p, prayers, next, total, completed, encouragement }) {
  const isToday = session.selectedDate === today();
  const ring = 2 * Math.PI * 17, prev = session.lastScore;
  const rose = prev != null && s > prev && session.lastScoreDate === session.selectedDate;
  session.lastScore = s; session.lastScoreDate = session.selectedDate;
  return `<section class="sky dash-hero sky-${skyPeriod(prayers)}" aria-label="${t("Today")}">
<div class="sky-row"><label class="glass-pill"><span>${esc(hijriService.format(session.selectedDate))}</span><input aria-label="${t("Today")}" type="date" id="day-picker" value="${session.selectedDate}" max="${today()}"></label></div>
<h1 class="dual"><span>${t("Assalamu alaikum")}${p.name ? "," : ""}</span> ${p.name ? `<span class="muted">${esc(p.name)}</span>` : ""}</h1>
${locationCapsule(p, next, isToday)}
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
    return `<button class="prayer-chip ${a ? "prayer-slot" : ""} ${done ? "done" : ""} ${next?.name === name && session.selectedDate === today() ? "next" : ""}" data-action="check" data-id="${esc(h.id)}" aria-pressed="${done}" aria-label="${esc(t(h.label))}" ${paused ? "disabled" : ""}><span class="chip-tick">${icon("check")}</span><span class="chip-name">${t(name)}</span>${a ? `<time>${esc(prayerService.format(a.date))}</time><small class="chip-iqama"><span class="sr-only">${t("Iqama")} </span>${esc(prayerService.format(new Date(+a.date + offs[name] * 60000)))}</small>` : ""}</button>`;
  }).join("");
  const ids = PRAYERS.map((n) => "prayer-" + n).filter((id) => hs.some((h) => h.id === id && !isPaused(h, d)));
  const doneCount = ids.filter((id) => (d.values[id] || 0) >= 1).length;
  return `<section class="card prayer-card" id="prayers-card"><div class="cardhead"><h2 class="dual"><span>${t("Daily")}</span> <span class="muted">${t("prayers")}</span></h2><span class="badge">${nf(doneCount)}/${nf(ids.length)} ${t("completed")}</span></div>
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
  return `<article class="habit habit-card ${done ? "done" : ""} ${tint}" data-habit-card="${esc(h.id)}"><div class="habit-top">${check}${streakPill}</div><div class="habit-name"><span>${esc(t(h.label))}</span>${sub}${paused ? `<small>${t("Paused — streak protected")}</small>` : ""}</div>${number}</article>`;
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

function checkinCard(d) {
  const prompts = [["well", "What went well?", "Write one small win from today…"], ["improve", "What to fix tomorrow?", "One gentle change for tomorrow…"], ["grateful", "3 things I am grateful for", "A person, a moment, a mercy…"]];
  return `<section class="card checkin-card"><div class="cardhead"><h2 class="dual"><span>${t("Check in")}</span> <span class="muted">${t("with yourself")}</span></h2></div><div class="label-like">${t("How are you feeling?")}</div><div class="mood-buttons">${["😔", "😕", "😐", "🙂", "😊"].map((m, i) => `<button data-action="mood" data-value="${i + 1}" class="${d.mood === i + 1 ? "selected" : ""}" aria-label="${t("How are you feeling?")} ${i + 1}/5" aria-pressed="${d.mood === i + 1}">${m}</button>`).join("")}</div><label for="stress">${t("Stress level")} <span id="stress-value">${d.stress || "—"}</span> / 5</label><input type="range" min="1" max="5" id="stress" value="${d.stress || 3}"><details class="fold-inline journal-fold" ${Object.values(d.journal || {}).some(Boolean) ? "open" : ""}><summary>${t("Your quiet reflection")}</summary><div class="journal-grid">${prompts.map(([k, l, ph]) => `<div><label for="journal-${k}">${t(l)}</label><textarea id="journal-${k}" data-journal="${k}" rows="3" placeholder="${t(ph)}">${esc(d.journal[k] || "")}</textarea></div>`).join("")}</div></details><small class="subtle">${icon("lock")} ${t("Saved on this device")}</small></section>`;
}

// ---- Inspiration carousel: verse, hadith, Name of Allah ----
function inspiration(verse, hadith, name) {
  const slides = [];
  if (verse) {
    const tr = verse[session.lang] && session.lang !== "ar" ? verse[session.lang] : "";
    slides.push(`<article class="card slide inspiration verse-slide" aria-roledescription="slide"><div class="cardhead"><h2 class="dual"><span>${t("Verse")}</span> <span class="muted">${t("of the day")}</span></h2><div class="row slide-actions">${speakButton(`q:${verse.chapter}:${verse.verse}`)}<button class="iconbtn" data-growth-action="share" data-kind="verse" aria-label="${t("Share")}"><svg class="icon" aria-hidden="true"><use href="#i-share"/></svg></button></div></div><div class="quran" lang="ar">${esc(verse.ar)}</div>${tr ? `<p class="tr" lang="${session.lang}">${esc(tr)}</p>` : ""}<span class="source">${verse.chapter}:${verse.verse} · ${session.lang === "ur" ? "Fateh Muhammad Jalandhry" : session.lang === "en" ? "Abdel Haleem" : "Uthmani Hafs"}</span><a class="linkbtn" href="https://quran.com/${verse.chapter}:${verse.verse}/tafsirs/en-tafisr-ibn-kathir" target="_blank" rel="noopener noreferrer">${t("Read explanation")} ↗</a></article>`);
  }
  if (hadith) {
    const own = hadith[session.lang];
    slides.push(`<article class="card slide hadith-slide" aria-roledescription="slide"><div class="cardhead"><h2 class="dual"><span>${t("Hadith")}</span> <span class="muted">${t("of the day")}</span></h2></div><div class="clamp" id="hadith-clamp"><p lang="${own ? session.lang : "ar"}" dir="${!own || ["ar", "ur"].includes(session.lang) ? "rtl" : "ltr"}" class="hadith-text ${!own || session.lang === "ar" ? "quote" : ""}">${esc(own || hadith.ar)}</p></div><button class="linkbtn clamp-toggle" data-dash="clamp" aria-controls="hadith-clamp" aria-expanded="false">${t("Read more")}</button><span class="source">Sunan Abi Dawud ${hadith.number} · ${t("Grade")}: ${esc(hadith.grades[0].grade)} · ${t("Graded by")}: ${esc(hadith.grades[0].name)}</span><a class="linkbtn" href="${hadith.url}" target="_blank" rel="noopener noreferrer">${t("Learn more")} ↗</a></article>`);
  }
  if (name) {
    slides.push(`<article class="card slide name-slide" aria-roledescription="slide"><div class="cardhead"><h2 class="dual"><span>${t("Name")}</span> <span class="muted">${t("of Allah")}</span></h2></div><p class="quote goldtext name-ar" lang="ar" dir="rtl">${esc(name.name)}</p><p class="name-meaning" dir="rtl" lang="ar">${esc(name.meaning)}</p><small class="source">${t("Meaning in Arabic, from Sa'eed al-Qahtani's explanation")}</small></article>`);
  }
  if (!slides.length) return "";
  return `<section class="carousel-wrap" aria-roledescription="carousel" aria-label="${t("Daily inspiration")}"><div class="carousel" id="inspiration-carousel" tabindex="0">${slides.join("")}</div><div class="dots" role="tablist">${slides.map((_, i) => `<button class="dot ${i ? "" : "on"}" role="tab" data-dash="slide" data-i="${i}" aria-label="${t("Slide")} ${i + 1} / ${slides.length}" aria-selected="${!i}"></button>`).join("")}</div></section>`;
}

// ---- Day plan: current block highlighted, past dimmed, future muted ----
function dayPlan() {
  const blocks = currentSchedule(session.selectedDate), isToday = session.selectedDate === today();
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  const at = (b) => { const m = /^(\d{1,2}):(\d{2})/.exec(b.time || ""); return m ? +m[1] * 60 + +m[2] : null; };
  let current = -1;
  if (isToday) blocks.forEach((b, i) => { const m = at(b); if (m != null && m <= mins) current = i; });
  const row = (b, i) => {
    const state = !isToday ? "future" : i < current ? "past" : i === current ? "now" : "future";
    return `<div class="time-block ${state}" ${state === "now" ? 'aria-current="time"' : ""}><time>${esc(b.time)}</time><i class="time-dot ${b.prayer ? "prayer" : ""}"></i><div><h3>${esc(t(b.label))}</h3><small>${esc(t(b.note || ""))}</small></div></div>`;
  };
  const start = Math.max(0, current), near = blocks.slice(start, start + 3);
  return `<section class="card rhythm-card"><div class="cardhead"><h2 class="dual"><span>${t("Your day")}</span> <span class="muted">${t("plan")}</span></h2></div><div class="timeline">${near.map((b, i) => row(b, start + i)).join("")}</div>${blocks.length > near.length ? `<details class="fold-inline"><summary>${t("Show the whole day")}</summary><div class="timeline">${blocks.map(row).join("")}</div></details>` : ""}<div class="row between"><button class="linkbtn" data-action="export-day">${t("Export calendar")}</button><button class="linkbtn" data-action="schedule">${t("Edit plan")}</button></div></section>`;
}

function view_today() {
  const d = getDay(), s = score(session.selectedDate), p = session.state.profile;
  const prayers = prayerService.calculate(session.selectedDate), next = prayerService.next();
  const hs = dayHabits(session.selectedDate), active = hs.filter((h) => !isPaused(h, d));
  const completed = active.filter((h) => (d.values[h.id] || 0) >= h.target).length;
  const encouragement = s === 0 ? "Nothing to catch up on. Just begin where you are." : s < 40 ? "A lovely start. Keep your next step small." : s < 80 ? "You made room for what matters today." : "A day of intention and care.";
  return `<div class="dash">` +
    hero({ s, p, prayers, next, total: active.length, completed, encouragement }) +
    deedCard() + feelingCard() + recoveryCard() + skillNudgeCard() + reviewCard() + ramadanHome() + fridaySalawatCard() + faithHome() +
    prayersCard(d, prayers, next) +
    habitsSection(d, hs, active.filter((h) => !h.id.startsWith("prayer-")).filter((h) => (d.values[h.id] || 0) >= h.target).length, active.filter((h) => !h.id.startsWith("prayer-")).length, p) +
    checkinCard(d) +
    dailyDhikrCard("today") + inspiration(quranService.daily(), hadithService.get(), contentService.daily("names")) +
    dayPlan() +
    personalizeCard() + `</div>`;
}
export { view_today };
