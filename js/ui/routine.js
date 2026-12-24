// 2.35.0: the Small Steps page: today's steps grouped by prayer, each one ticked here or
// opened in its own screen, and the optional 30-day challenge.
import { session } from "../session.js?v=2.45.0";
import { t } from "../i18n.js?v=2.45.0";
import { esc, icon, toast } from "../utils.js?v=2.45.0";
import { today, offsetDay } from "../dates.js?v=2.45.0";
import { prayerService } from "../prayer.js?v=2.45.0";
import { save, getDay, dayHabits, isPaused, logHabit, syncTodayHabits } from "../records.js?v=2.45.0";
import { render } from "./core.js?v=2.45.0";
import { lead } from "./heading.js?v=2.45.0";
import { scene } from "./art.js?v=2.45.0";
import { ROUTINE, STEPS, stepById, toHabit, lastThird, routineDefaults, challengeDay, dayShare, CHALLENGE_DAYS } from "../routine-model.js?v=2.45.0";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const routine = () => ({ ...routineDefaults(), ...session.state.settings.routine });
const write = (patch) => { session.state.settings.routine = { ...routine(), ...patch }; return save(); };
const has = (id) => session.state.habits.some((h) => h.id === id);
const missing = () => STEPS.filter((s) => !s.prayer && !s.optional && !has(s.id));
const share = (key) => dayShare(session.state.days[key], dayHabits(key), isPaused);

export function routineProgress() {
  const key = today(), d = session.state.days[key], mine = dayHabits(key).filter((h) => stepById(h.id) && !isPaused(h, d));
  return { done: mine.filter((h) => (d?.values?.[h.id] || 0) >= h.target).length, total: mine.length };
}
const dayOf = (c) => t("Day {day} of {total}").replace("{day}", nf(c.day)).replace("{total}", nf(CHALLENGE_DAYS));
const stepsText = ({ done, total }) => t("{done} of {total}").replace("{done}", nf(done)).replace("{total}", nf(total));

// The way in from Worship. On Today it appears once a challenge is running.
export function routineLink(where) {
  const c = challengeDay(routine().start, today()), running = c && !c.over;
  if (where === "today" && !running) return "";
  const note = running ? `${dayOf(c)} · ${stepsText(routineProgress())}` : t("From before Fajr until you sleep");
  return `<button class="card routine-link" data-action="tool" data-id="routine"><span class="tool-icon">${icon("today")}</span><span class="rl-text"><strong>${t("Small Steps")}</strong><small>${note}</small></span><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>`;
}

// ---- The parts of the day ----
const PHASE = { Fajr: "fajr", Sunrise: "morning", Dhuhr: "dhuhr", Asr: "asr", Maghrib: "maghrib", Isha: "isha" };
const AFTER = { fajr: "sunrise", morning: "Dhuhr", dhuhr: "Asr", asr: "Maghrib", maghrib: "Isha" };
const byName = (prayers, name) => prayers.find((p) => p.name === name)?.date;
function nightThird(prayers) {
  const before = byName(prayerService.calculate(offsetDay(today(), -1)), "Maghrib"), fajr = byName(prayers, "Fajr");
  return before && fajr ? lastThird(before, fajr) : null;
}
// The part it is now; by the clock alone while no location is set.
export function currentPart(prayers) {
  if (!prayers.length) { const h = new Date().getHours(); return h < 4 ? "night" : h < 7 ? "fajr" : h < 12 ? "morning" : h < 15 ? "dhuhr" : h < 18 ? "asr" : h < 19 ? "maghrib" : "isha"; }
  const third = nightThird(prayers), fajr = byName(prayers, "Fajr");
  if (third && Date.now() >= +third && Date.now() < +fajr) return "night";
  return PHASE[prayerService.phase()?.name] || "fajr";
}
function partTime(id, prayers) {
  const f = (d) => `<time>${esc(prayerService.format(d))}</time>`;
  const from = id === "night" ? nightThird(prayers) : id === "morning" ? prayerService.sunrise(today()) : byName(prayers, id[0].toUpperCase() + id.slice(1));
  if (!from) return "";
  if (id === "night") return t("Last third of the night from {time}").replace("{time}", f(from));
  const to = AFTER[id] === "sunrise" ? prayerService.sunrise(today()) : byName(prayers, AFTER[id]);
  return `<bdi>${f(from)}</bdi>${to ? ` – <bdi>${f(to)}</bdi>` : ""}`;
}
const isDone = (s, d, habits) => { const h = habits.find((x) => x.id === s.id); return !!h && (d.values[s.id] || 0) >= h.target; };

function row(s, d, habits) {
  const h = habits.find((x) => x.id === s.id), name = esc(t(h?.label || s.label));
  if (!h) return "";
  const val = d.values[s.id] || 0, done = val >= h.target, paused = isPaused(h, d), counted = h.unit === "times" && h.target > 1;
  const sub = paused ? t("Paused — streak protected") : counted ? `<bdi dir="ltr">${nf(val)} / ${nf(h.target)}</bdi>` : h.target > 1 ? `${nf(h.target)} ${esc(t(h.unit))}` : s.hint ? t(s.hint) : "";
  const end = session.routineEdit && !s.prayer ? `<button class="pillbtn ghost" data-routine="remove" data-id="${s.id}" aria-label="${t("Remove")}: ${name}">${t("Remove")}</button>`
    : counted && !done && !paused ? `<span class="rt-count"><button class="pillbtn" data-routine="count" data-id="${s.id}" data-value="1" aria-label="${name}: +1">+1</button><button class="pillbtn" data-routine="count" data-id="${s.id}" data-value="10" aria-label="${name}: +10">+10</button></span>`
    : s.open ? `<button class="iconbtn rt-open" data-routine="open" data-id="${s.id}" aria-label="${t("Open")}: ${name}"><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>` : "";
  return `<li class="rt-item ${done ? "done" : ""}" data-step="${s.id}"><button class="check ${done ? "done" : ""}" data-action="check" data-id="${s.id}" aria-label="${name}" aria-pressed="${done}" ${paused ? "disabled" : ""}>${icon("check")}</button><div class="rt-name"><span>${name}</span>${sub ? `<small>${sub}</small>` : ""}</div>${end}</li>`;
}

const addPill = (s) => { const name = esc(t(s.label)); return `<li data-step="${s.id}"><button class="rt-add" data-routine="add" data-id="${s.id}" aria-label="${t("Add")}: ${name}"><span aria-hidden="true">＋</span> <span class="rt-add-name">${name}</span>${s.optional ? ` <small>${t("Optional")}</small>` : ""}</button></li>`; };

function challenge() {
  const r = routine(), c = challengeDay(r.start, today());
  const goal = `<label for="routine-goal">${t("My goal for 30 days")}</label><input id="routine-goal" data-routine-field="goal" maxlength="200" value="${esc(r.goal)}" placeholder="${t("For example: Fajr on time every day")}">`;
  if (!c) return `<section class="card" id="routine-challenge"><h2>${t("30-day challenge")}</h2><p class="muted">${t("Keep going for 30 days. If you miss a day, continue the next day; nothing resets.")}</p>${goal}<button class="btn section-gap" data-routine="start">${t("Start today")}</button></section>`;
  const cells = Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
    const key = offsetDay(r.start, i), future = key > today(), s = future ? null : share(key);
    const what = future ? t("Upcoming") : s == null ? t("No record") : `${Math.round(s * 100)}%`;
    return `<li class="${future ? "future" : s === 1 ? "full" : s ? "part" : "none"} ${key === today() ? "now" : ""}" ${key === today() ? 'aria-current="date"' : ""} style="--p:${Math.round((s || 0) * 100)}%" aria-label="${t("Day")} ${nf(i + 1)}: ${what}"><span aria-hidden="true">${s === 1 ? icon("check") : nf(i + 1)}</span></li>`;
  }).join("");
  return `<section class="card" id="routine-challenge"><div class="cardhead"><h2>${t("30-day challenge")}</h2><span class="badge">${c.over ? t("30 days complete") : dayOf(c)}</span></div>
<ol class="rt-days">${cells}</ol><p class="subtle">${t("A full circle is a day with every step done.")}</p>${goal}
<label for="routine-note" class="section-gap">${t("What changed in these 30 days?")}</label><textarea id="routine-note" data-routine-field="note" rows="3" maxlength="1000">${esc(r.note)}</textarea>
<div class="row section-gap">${c.over ? `<button class="btn" data-routine="start">${t("Start again")}</button>` : ""}<button class="linkbtn" data-routine="stop">${t("End challenge")}</button></div></section>`;
}

const RING = 2 * Math.PI * 26;
export function view_routine() {
  session.selectedDate = today(); // the steps below are always today's
  const d = getDay(today()), habits = dayHabits(today()), prayers = prayerService.calculate(today()), p = routineProgress(), left = missing();
  const added = STEPS.some((s) => !s.prayer && has(s.id)), now = currentPart(prayers);
  const part = ROUTINE.some(([id]) => id === session.routinePart) ? session.routinePart : now;
  const [, label, items] = ROUTINE.find(([id]) => id === part);
  const mine = items.filter((s) => habits.some((h) => h.id === s.id)), others = items.filter((s) => !mine.includes(s));
  const share = p.total ? p.done / p.total : 0;
  // The chosen part stays in sight in its row; the page itself does not move.
  queueMicrotask(() => { const row = document.querySelector(".rt-parts"), on = row?.querySelector('[aria-pressed="true"]'); if (on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2; });
  return `<div class="stack routine-page">${lead(t("Small Steps"), "Begin small,", "stay steady.")}
<div class="rt-parts" role="group" aria-label="${t("Parts of the day")}">${ROUTINE.map(([id, name, list]) => { const own = list.filter((s) => habits.some((h) => h.id === s.id)), full = own.length > 0 && own.every((s) => isDone(s, d, habits)); return `<button class="rt-part ${full ? "full" : ""}" data-routine="part" data-id="${id}" aria-pressed="${id === part}">${full ? `${icon("check")}<span class="sr-only">${t("Done")}:</span>` : id === now ? '<i class="now" aria-hidden="true"></i>' : ""}${t(name)}</button>`; }).join("")}</div>
<section class="rt-group" data-group="${part}"><div class="art-tile rt-scene">${scene(part)}<div class="rt-title"><h2>${t(label)}</h2><small>${partTime(part, prayers)}</small></div></div>
${mine.length ? `<div class="card rt-list"><ul>${mine.map((s) => row(s, d, habits)).join("")}</ul></div>` : ""}
${others.length ? `<div class="card rt-more"><p class="muted">${t("You can add, when you are ready")}</p><ul>${others.map(addPill).join("")}</ul></div>` : ""}</section>
<section class="card rt-head"><div class="rt-sum"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26"/>${share ? `<circle class="bar" cx="30" cy="30" r="26" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - share)).toFixed(1)}"/>` : ""}</svg><div role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}" aria-label="${t("Small Steps")}"><strong>${stepsText(p)}</strong><small>${t("Today")}</small></div></div>
<p class="muted">${t("Add only what you can keep. Every step you add counts in your daily score.")}</p>
<div class="row wrap">${left.length ? `<button class="linkbtn" data-routine="add-all">${t("Add all steps")} · ${nf(left.length)}</button>` : ""}${added ? `<button class="linkbtn" data-routine="edit" aria-pressed="${!!session.routineEdit}">${t(session.routineEdit ? "Done" : "Remove steps")}</button>` : ""}</div></section>
${challenge()}</div>`;
}

// Opens the reading that belongs to a step.
export function openStep(id) {
  const open = stepById(id)?.open;
  if (!open) return false;
  session.page = "tools";
  if (open.surah) { session.tool = "quran"; session.quran = { view: "reader", tab: "surahs", s: open.surah, a: 1, q: "" }; }
  else if (open.topic) { session.tool = "duas"; session.duaTab = "library"; session.duaLibraryPath = { ...session.duaLibraryPath, duas: { topic: open.topic } }; }
  else if (open.adhkar) { session.tool = "dhikr"; session.duaLibraryPath = { ...session.duaLibraryPath, dhikr: { topic: open.adhkar } }; }
  else session.tool = open.tool;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  return true;
}

document.addEventListener("click", (event) => {
  if (event.target.closest?.(".routine-link")) session.routinePart = null; // a fresh visit opens on the part it is now
  const el = event.target.closest?.("[data-routine]");
  if (!el || el.disabled) return;
  const { routine: action, id, value } = el.dataset;
  const add = (steps) => {
    if (session.state.habits.length + steps.length > 100) return toast("A maximum of 100 habits is supported.");
    session.state.habits.push(...steps.map(toHabit)); syncTodayHabits(); render();
  };
  if (action === "part") { session.routinePart = id; return render(); }
  if (action === "open") return openStep(id);
  if (action === "add") return has(id) || add([stepById(id)]);
  if (action === "add-all") return add(missing());
  if (action === "count") return logHabit(id, (getDay().values[id] || 0) + Number(value));
  if (action === "edit") session.routineEdit = !session.routineEdit;
  if (action === "remove") {
    session.state.habits = session.state.habits.filter((h) => h.id !== id || h.prayer);
    syncTodayHabits();
  }
  if (action === "start") write({ start: today(), note: "" });
  if (action === "stop") write({ start: "" });
  render();
});
document.addEventListener("change", (event) => {
  const field = event.target.dataset?.routineField;
  if (["goal", "note"].includes(field)) write({ [field]: event.target.value.trim().slice(0, field === "goal" ? 200 : 1000) });
});
