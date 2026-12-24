// Today brings the prayer log, habits and worship shortcuts together.
import { ramadanHome } from "./ramadan.js?v=2.39.0";
import { situationCard, qadaReminder, prayerCheckIn } from "./faith.js?v=2.39.0";
import { deedCard, reviewCard, personalizeCard } from "./growth.js?v=2.39.0";
import { feelingCard } from "./feeling.js?v=2.39.0";
import { skillNudgeCard } from "./skills.js?v=2.39.0";
import { recoveryCard } from "./recovery.js?v=2.39.0";
import { dayHabits, getDay, habitStreak, isPaused, score, streak } from "../records.js?v=2.39.0";
import { session } from "../session.js?v=2.39.0";
import { prayerService } from "../prayer.js?v=2.39.0";
import { quranService } from "../quran.js?v=2.39.0";
import { hadithService } from "../hadith.js?v=2.39.0";
import { contentService } from "../content.js?v=2.39.0";
import { engine } from "../engine.js?v=2.39.0";
import { t } from "../i18n.js?v=2.39.0";
import { esc, icon } from "../utils.js?v=2.39.0";
import { today } from "../dates.js?v=2.39.0";
import { hijriService } from "../hijri.js?v=2.39.0";
import { cachedPlace, resolvePlace } from "../places.js?v=2.39.0";
import { CATEGORIES, METHOD_LABELS } from "../config.js?v=2.39.0";
import { currentSchedule } from "../schedule.js?v=2.39.0";
import { rollMarkup } from "./core.js?v=2.39.0";
import { speakButton } from "../read-aloud.js?v=2.39.0";
import { dailyDhikrCard } from "./daily-dhikr.js?v=2.39.0";
import { rhythmCard } from "./rhythm.js?v=2.39.0";
import { quickJumpRow } from "./toolkit.js?v=2.39.0";
import "./inspiration.js?v=2.39.0";
import { routineLink } from "./routine.js?v=2.39.0";
import { scene } from "./scene.js?v=2.39.0";
import { treeCard } from "./tree.js?v=2.39.0";
import { PRAYERS, iqamaOffsets } from "../faith-model.js?v=2.39.0";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);

// 2.35.1: one hero card. The live clock with the city and Hijri date; two boxes, the prayer
// whose time it is now and the next one; a bar with the time left; then the five prayers and
// "View all prayer times". The habit summary sits below it, still on the sky.
function locationButton(p, next, isToday) {
  if (!isToday) return `<p class="loc-capsule loc-card static">${t("Editing a past day")}</p>`;
  if (!next) return `<button class="loc-capsule loc-card" data-dash="locate" id="loc-capsule">${icon("pin")}<span id="loc-status" class="loc-place">${t("Set your location")}</span></button>`;
  return `<button class="loc-capsule loc-card" data-action="prayer-times" id="loc-capsule" aria-label="${t("Your location")}: ${esc(placeName(p))} · ${t("Prayer times")}">${icon("pin")}<span class="loc-place">${esc(placeName(p))}</span></button>`;
}
// 2.21.2: never raw coordinates — the user's city, else the nearest GeoNames place (offline tile),
// else "Current location" until the lookup answers.
const placeName = (p) => p.city || cachedPlace(p.lat, p.lon) || p.country || t("Current location");
function namePlaceLater(p) {
  if (p.city || p.lat == null || p.lon == null || p.lat === "" || cachedPlace(p.lat, p.lon)) return;
  resolvePlace(p.lat, p.lon).then((name) => {
    const el = document.querySelector("#loc-capsule .loc-place");
    if (name && el) { el.textContent = name; document.querySelectorAll("[data-place-label]").forEach((n) => { n.textContent = name; }); }
  });
}

function heroNow(isToday) {
  if (!isToday) return `<div class="hero-now"><p class="now-past">${esc(new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(session.selectedDate + "T12:00:00")))}</p></div>`;
  return `<div class="hero-now"><span class="now-clock"><span class="sr-only">${t("Current time")}</span><time id="sky-current-time">${esc(prayerService.format(new Date()))}</time></span></div>`;
}

function heroBoxes(phase, next, isToday) {
  if (!isToday) return "";
  const c = prayerService.card(phase, next);
  if (!c.start) return `<p class="next-line subtle">${t("Set your location")} ${t("for prayer times")}</p>`;
  return `<div class="now-next"><div class="nn-box now"><span class="nn-label">${t("Now")}</span><strong id="sky-current">${esc(c.now)}</strong><time id="sky-prayer-time">${esc(c.start)}</time></div>
<div class="nn-box"><span class="nn-label">${t("Next")}</span><strong id="sky-next">${esc(c.next)}</strong><time id="sky-next-time">${esc(c.nextTime)}</time></div></div>
<div class="progress-track nn-bar" aria-hidden="true"><div id="sky-bar" style="width:${c.share}"></div></div>
<p class="next-line" id="sky-left" data-text="${esc(c.left)}">${c.leftHtml}</p>`;
}

const PRAYER_ICON = { Fajr: "dawn", Dhuhr: "sun", Asr: "cloudsun", Maghrib: "dusk", Isha: "moon" };
function heroDay(prayers, next, phase, isToday) {
  if (!isToday || !next || prayers.length !== 5) return "";
  const at = Object.fromEntries(prayers.map((x) => [x.name, x.date]));
  return `<ol class="hero-times" aria-label="${t("Prayer times")}">${PRAYERS.map((n) => `<li class="hero-time ${phase.name === n ? "now" : ""}" data-name="${n}"${phase.name === n ? ' aria-current="time"' : ""}>${icon(PRAYER_ICON[n])}<span>${t(n)}</span><time>${esc(prayerService.format(at[n]))}</time></li>`).join("")}</ol>`;
}

function hero(p, prayers, next) {
  const isToday = session.selectedDate === today();
  const phase = prayerService.phase(session.selectedDate, Date.now(), prayers);
  if (next) queueMicrotask(() => namePlaceLater(p));
  queueMicrotask(() => { document.documentElement.dataset.sky = phase.name.toLowerCase(); });
  const day = new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(session.selectedDate + "T12:00:00"));
  return `<section class="sky dash-hero" data-sky="${phase.name.toLowerCase()}" aria-label="${t("Today")}">
    <header class="lead"><p class="lead-top">${esc(day)}</p><h1 class="lead-line greeting">${t("Assalamu Alaikum")}${p.name ? `, ${esc(p.name)}` : ""}</h1><p class="lead-line second">${t("One prayer at a time.")}</p></header>
    <section class="card prayer-card hero-card" id="prayers-card">
      ${scene()}
      <div class="hero-top">${heroNow(isToday)}
        <div class="hero-meta">${locationButton(p, next, isToday)}<span class="date-text">${icon("calendar")}<b>${esc(hijriService.format(session.selectedDate))}</b></span></div>
      </div>
      ${heroBoxes(phase, next, isToday)}
      ${heroDay(prayers, next, phase, isToday)}
      <button class="linkbtn hero-all" data-action="prayer-times">${icon("calendar")}<span class="ha-text">${t("View all prayer times")}</span> <span aria-hidden="true" class="flip-rtl">→</span></button>
    </section>
    ${prayerCheckIn()}
  </section>`;
}

// 2.39.0: the day in up to three rings: prayers, Quran and the other habits.
const RINGS = [["prayers", 54], ["quran", 40], ["habits", 26]];
function dayRings({ s, active, d, encouragement }) {
  const isPrayer = (h) => h.id.startsWith("prayer-"), has = (h) => (d.values[h.id] || 0) >= h.target;
  const of = (list) => [list.filter(has).length, list.length];
  const quran = active.find((h) => h.id === "quran");
  const parts = { prayers: ["Prayers", ...of(active.filter(isPrayer)), ""],
    quran: quran ? ["Quran", d.values.quran || 0, quran.target, t(quran.unit || "pages")] : null,
    habits: ["Habits", ...of(active.filter((h) => !isPrayer(h) && h !== quran)), ""] };
  const rows = RINGS.map(([id, r]) => [id, r, parts[id]]).filter(([, , x]) => x && x[2] > 0).map(([id, r, [label, got, goal, unit]]) => ({ id, r, label, got, goal, unit, share: Math.min(1, got / goal) }));
  const prev = session.lastScore, rose = prev != null && s > prev && session.lastScoreDate === session.selectedDate;
  session.lastScore = s; session.lastScoreDate = session.selectedDate;
  const circles = rows.map(({ id, r, share }) => { const c = 2 * Math.PI * r; return `<g class="ring-${id}"><circle cx="62" cy="62" r="${r}"/>${share ? `<circle class="bar" cx="62" cy="62" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - share)).toFixed(1)}"/>` : ""}</g>`; }).join("");
  return `<button type="button" data-action="nav" data-id="progress" class="card day-rings ${rose ? "rose" : ""}"><span class="sr-only">${t("Progress")}:</span>
<span class="dr-head"><strong>${t("Today")} <bdi dir="ltr">${rollMarkup("score", nf(s))}%</bdi></strong><span class="dr-streak">${icon("flame")}<span class="sr-only">${t("Day streak")}</span><bdi dir="ltr">${rollMarkup("streak", nf(streak()))}${t("d")}</bdi></span></span>
<span class="dr-body"><svg class="dr-rings" viewBox="0 0 124 124" aria-hidden="true">${circles}</svg>
<span class="dr-list">${rows.map(({ id, label, got, goal, unit }) => `<span class="dr-row ring-${id}"><i aria-hidden="true"></i><span>${t(label)}</span><b><bdi dir="ltr">${nf(got)}/${nf(goal)}</bdi>${unit ? ` <small>${unit}</small>` : ""}</b></span>`).join("")}</span></span>
<span class="sr-only">${t(encouragement)}</span></button>`;
}

// ---- Daily prayers: one card, five chips ----
export function prayerChecks() {
  const d = getDay(), prayers = prayerService.calculate(session.selectedDate);
  const next = prayerService.next(), current = session.selectedDate === today() ? prayerService.phase().name : null;
  const head = `<label class="day-choice">${t("Choose a day")}<input type="date" id="day-picker" value="${session.selectedDate}" max="${today()}"></label>`;
  const offs = iqamaOffsets(session.state.faith), sunrise = prayers.length ? prayerService.sunrise(session.selectedDate) : null;
  const hs = dayHabits(session.selectedDate), byName = Object.fromEntries(prayers.map((a) => [a.name, a]));
  const chips = PRAYERS.map((name) => {
    const h = hs.find((x) => x.id === "prayer-" + name);
    const id = "prayer-" + name;
    const done = (d.values[id] || 0) >= (h?.target || 1);
    const paused = !h || isPaused(h, d), a = byName[name];
    return `<button class="prayer-chip ${a ? "prayer-slot" : ""} ${done ? "done" : ""} ${next?.name === name && session.selectedDate === today() ? "next" : ""} ${current === name ? "now" : ""}" ${current === name ? 'aria-current="time"' : ""} data-action="check" data-id="${id}" aria-pressed="${done}" aria-label="${esc(t(h?.label || name))}" ${paused ? "disabled" : ""}><span class="chip-tick">${icon("check")}</span><span class="chip-name">${t(name)}</span>${a ? `<time>${esc(prayerService.format(a.date))}</time><small class="chip-iqama"><span class="sr-only">${t("Iqama")} </span>${esc(prayerService.format(new Date(+a.date + offs[name] * 60000)))}</small>` : ""}</button>`;
  }).join("");
  const ids = PRAYERS.map((n) => "prayer-" + n).filter((id) => hs.some((h) => h.id === id && !isPaused(h, d)));
  const doneCount = ids.filter((id) => (d.values[id] || 0) >= 1).length;
  return `<section class="card prayer-checks" id="prayer-checks">${head}<div class="cardhead"><h2 class="dual"><span>${t("Daily")}</span> <span class="muted">${t("prayers")}</span></h2><span class="badge">${nf(doneCount)}/${nf(PRAYERS.length)} ${t("completed")}</span></div>
<div class="prayer-chips">${chips}</div>
${sunrise ? `<p class="sunrise-line"><span aria-hidden="true">☀</span> ${t("Sunrise")} <time>${esc(prayerService.format(sunrise))}</time> <span class="subtle">· ${t("Fajr time ends")}</span><span class="iqama-key"><i aria-hidden="true"></i>${t("Iqama")}</span></p>` : ""}
${prayers.length ? `<small class="subtle">${esc([session.state.profile.lat != null && session.state.profile.lat !== "" ? placeName(session.state.profile) : "", t(METHOD_LABELS[session.state.profile.method] || session.state.profile.method), t(session.state.profile.madhab)].filter(Boolean).join(" · "))}</small>` : `<small class="subtle">${t("Location is used only for local prayer calculations.")}</small>`}
</section>`;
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
    const steps = `<div class="reading-steps">${[[-1,"−"],[1,"+"],[1,"+1 Page"],[5,"+5 Pages"],[10,"+10 Pages"],[20,"+1 Juz"]].map(([n,label]) =>
    `<button class="pillbtn" data-action="read-pages" data-value="${n}" ${paused || (n < 0 && !val) ? "disabled" : ""}>${t(label)}</button>`).join("")}</div>`;

    const pct = Math.min(100, Math.round((val / Math.max(1, h.target)) * 100));
    return `<article class="habit habit-card wide quran-card ${done ? "done" : ""} ${tint}" data-habit-card="quran"><div class="habit-top">${check}${name}<span class="page-badge">${icon("book")}<bdi dir="ltr">${nf(val)}/${nf(h.target)}</bdi> ${t(h.unit || "pages")}</span></div><div class="mini-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${h.target}" aria-valuenow="${val}" aria-label="${esc(t(h.label))}"><span style="width:${pct}%"></span></div><div class="habit-foot">${steps}<label class="num-field"><span class="sr-only">${esc(t(h.label))}</span><input type="number" min="0" max="1000000" step="1" value="${val}" data-habit="${esc(h.id)}" aria-label="${esc(t(h.label))}"></label>${streakPill}</div></article>`;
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
  }).join("")}</div>${!hs.length ? `<div class="empty">${t("Add habit")}</div>` : ""}<div class="row between section-gap"><small>${t("No need to be perfect. Begin again.")}</small><button class="linkbtn" data-action="edit-plan">${t("Edit plan")}</button></div>${nextHabit ? `<div class="next-habit card"><h3>✧ ${t("A little progress, every day.")}</h3><p class="muted">${esc(t(nextHabit.label))}</p><button class="linkbtn" data-action="unlock">${t("Add habit")} →</button></div>` : ""}</section>`;
}

// Mood (2.15.0): five line-art orbs from heavy to grateful, same 1.5px stroke as the icons.
const MOODS = [
  ["Heavy", '<path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 14Z"/><path d="M8 17.5 7 20M12 17.5 11 20M16 17.5 15 20"/>'],
  ["Low", '<path d="M7 16a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 16Z"/>'],
  ["Steady", '<circle cx="12" cy="12" r="7.5"/><path d="M8.5 12h7"/>'],
  ["Calm", '<path d="M3 13c2.5-2.5 4.5-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/><path d="M3 17.5c2.5-2.5 4.5-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/><circle cx="12" cy="6.5" r="2"/>'],
  ["Grateful", '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>'],
];
function checkinCard(d, feeling, history) {
  const prompts = [["well", "What went well?", "Write one small win from today…"], ["improve", "What to fix tomorrow?", "One gentle change for tomorrow…"], ["grateful", "3 things I am grateful for", "A person, a moment, a mercy…"]];
  return `<section class="card checkin-card progress-group"><h2>${t("Wellbeing & reflection")}</h2>${feeling}<div class="mood-orbs" role="group" aria-label="${t("How are you feeling?")}">${MOODS.map(([label, art], i) => `<button data-action="mood" data-value="${i + 1}" class="mood-orb ${d.mood === i + 1 ? "selected" : ""}" aria-label="${t(label)}" aria-pressed="${d.mood === i + 1}"><span class="orb"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${art}</svg></span><span class="orb-label">${t(label)}</span></button>`).join("")}</div><div class="stress-row"><label for="stress">${t("Stress level")} <span id="stress-value">${d.stress || "—"}</span> / 5</label><input type="range" min="1" max="5" id="stress" value="${d.stress || 3}"></div><details class="fold-inline journal-fold"><summary>${t("Your quiet reflection")}</summary><div class="journal-grid">${prompts.map(([k, l, ph]) => `<div><label for="journal-${k}">${t(l)}</label><textarea id="journal-${k}" data-journal="${k}" rows="3" placeholder="${t(ph)}">${esc(d.journal[k] || "")}</textarea></div>`).join("")}</div><small class="subtle">${icon("lock")} ${t("Saved on this device")}</small></details>${history}</section>`;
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
  if (!slides.length) return "";
  // 2.15.0: three compact cards stacked in the feed (no carousel, nothing bleeds off-screen).
  return `<section class="insp-stack" aria-label="${t("Daily inspiration")}">${slides.join("")}</section>`;
}

function view_today() {
  const d = getDay(), s = score(session.selectedDate), p = session.state.profile;
  const prayers = prayerService.calculate(session.selectedDate), next = prayerService.next();
  const hs = dayHabits(session.selectedDate), active = hs.filter((h) => !isPaused(h, d));
  const encouragement = s === 0 ? "Nothing to catch up on. Just begin where you are." : s < 40 ? "A lovely start. Keep your next step small." : s < 80 ? "You made room for what matters today." : "A day of intention and care.";
  const choices = active.filter(h => !h.prayer && !h.id.startsWith("prayer-"));
  const nextHabit = choices.find(h => (d.values[h.id] || 0) < h.target);
  const action = nextHabit ? `<button class="quick-check" data-action="check" data-id="${esc(nextHabit.id)}">
    <span>${esc(t(nextHabit.label))}</span><strong>${t("Mark done")} ✓</strong></button>`
    : `<span>${t("Daily intentions")} ${choices.length ? "✓" : ""}</span>`;
  return `<div class="dash">
    ${hero(p, prayers, next)}
    ${quickJumpRow()}
    ${dayRings({ s, active, d, encouragement })}
    <div class="daily-actions">
      ${routineLink("today")}
      <section class="card quick-intentions" aria-label="${t("Daily intentions")}">
        ${action}<button class="linkbtn" data-action="nav" data-id="progress" data-anchor="intentions">${t("All")} <span class="flip-rtl">→</span></button>
      </section>
      ${qadaReminder() || `<button class="card daily-link" data-action="nav" data-id="progress" data-anchor="progress-qada">${icon("calendar")}${t("Log missed prayer/fast")}<span class="flip-rtl">→</span></button>`}
      <button class="card daily-link" data-feeling="open">${icon("heart")}${t("How is your heart today?")}<span class="flip-rtl">→</span></button>
      ${situationCard(true)}
    </div>
    ${treeCard()}</div>`;
}
export { view_today, habitsSection, checkinCard, inspiration };
