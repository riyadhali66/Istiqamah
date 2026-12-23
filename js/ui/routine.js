// 2.35.0: the Full Muslim day page: today's steps grouped by prayer, each one ticked here or
// opened in its own screen, and the optional 30-day challenge.
import { session } from "../session.js?v=2.35.0";
import { t } from "../i18n.js?v=2.35.0";
import { esc, icon, toast } from "../utils.js?v=2.35.0";
import { today, offsetDay } from "../dates.js?v=2.35.0";
import { prayerService } from "../prayer.js?v=2.35.0";
import { save, getDay, dayHabits, isPaused, logHabit, syncTodayHabits } from "../records.js?v=2.35.0";
import { render } from "./core.js?v=2.35.0";
import { ROUTINE, STEPS, stepById, toHabit, lastThird, routineDefaults, challengeDay, dayShare, CHALLENGE_DAYS } from "../routine-model.js?v=2.35.0";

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
  return `<button class="card routine-link" data-action="tool" data-id="routine"><span class="tool-icon">${icon("today")}</span><span class="rl-text"><strong>${t("Full Muslim day")}</strong><small>${note}</small></span><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>`;
}

function groupTime(id, prayers) {
  const at = (name) => prayers.find((p) => p.name === name)?.date;
  if (id === "night") {
    const before = prayerService.calculate(offsetDay(today(), -1)).find((p) => p.name === "Maghrib")?.date;
    const third = before && at("Fajr") && lastThird(before, at("Fajr"));
    return third ? `<small>${t("Last third of the night from {time}").replace("{time}", `<time>${esc(prayerService.format(third))}</time>`)}</small>` : "";
  }
  const date = at(id[0].toUpperCase() + id.slice(1));
  return date ? `<time>${esc(prayerService.format(date))}</time>` : "";
}

function row(s, d, habits) {
  const h = habits.find((x) => x.id === s.id), name = esc(t(h?.label || s.label));
  if (!h) return `<li class="rt-item off" data-step="${s.id}"><div class="rt-name"><span>${name}</span>${s.optional ? `<small>${t("Optional")}</small>` : ""}</div><button class="pillbtn" data-routine="add" data-id="${s.id}" aria-label="${t("Add")}: ${name}">＋ ${t("Add")}</button></li>`;
  const val = d.values[s.id] || 0, done = val >= h.target, paused = isPaused(h, d), counted = h.unit === "times" && h.target > 1;
  const sub = paused ? t("Paused — streak protected") : counted ? `<bdi dir="ltr">${nf(val)} / ${nf(h.target)}</bdi>` : h.target > 1 ? `${nf(h.target)} ${esc(t(h.unit))}` : s.hint ? t(s.hint) : "";
  const end = session.routineEdit && !s.prayer ? `<button class="pillbtn ghost" data-routine="remove" data-id="${s.id}" aria-label="${t("Remove")}: ${name}">${t("Remove")}</button>`
    : counted && !done && !paused ? `<span class="rt-count"><button class="pillbtn" data-routine="count" data-id="${s.id}" data-value="1" aria-label="${name}: +1">+1</button><button class="pillbtn" data-routine="count" data-id="${s.id}" data-value="10" aria-label="${name}: +10">+10</button></span>`
    : s.open ? `<button class="iconbtn rt-open" data-routine="open" data-id="${s.id}" aria-label="${t("Open")}: ${name}"><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>` : "";
  return `<li class="rt-item ${done ? "done" : ""}" data-step="${s.id}"><button class="check ${done ? "done" : ""}" data-action="check" data-id="${s.id}" aria-label="${name}" aria-pressed="${done}" ${paused ? "disabled" : ""}>${icon("check")}</button><div class="rt-name"><span>${name}</span>${sub ? `<small>${sub}</small>` : ""}</div>${end}</li>`;
}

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

export function view_routine() {
  session.selectedDate = today(); // the steps below are always today's
  const d = getDay(today()), habits = dayHabits(today()), prayers = prayerService.calculate(today()), p = routineProgress(), left = missing();
  const added = STEPS.some((s) => !s.prayer && has(s.id));
  return `<div class="stack routine-page"><section class="card rt-head"><div class="cardhead"><h1>${t("Full Muslim day")}</h1><span class="badge">${stepsText(p)}</span></div>
<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}" aria-label="${t("Full Muslim day")}"><div style="width:${Math.round((100 * p.done) / Math.max(1, p.total))}%"></div></div>
<p class="muted">${t("Add only what you can keep. Every step you add counts in your daily score.")}</p>
<div class="row wrap">${left.length ? `<button class="btn" data-routine="add-all">${t("Add all steps")} · ${nf(left.length)}</button>` : ""}${added ? `<button class="linkbtn" data-routine="edit" aria-pressed="${!!session.routineEdit}">${t(session.routineEdit ? "Done" : "Remove steps")}</button>` : ""}</div></section>
${ROUTINE.map(([id, label, items]) => `<section class="card rt-group" data-group="${id}"><div class="rt-title"><h2>${t(label)}</h2>${groupTime(id, prayers)}</div><ul>${items.map((s) => row(s, d, habits)).join("")}</ul></section>`).join("")}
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
  const el = event.target.closest?.("[data-routine]");
  if (!el || el.disabled) return;
  const { routine: action, id, value } = el.dataset;
  const add = (steps) => {
    if (session.state.habits.length + steps.length > 100) return toast("A maximum of 100 habits is supported.");
    session.state.habits.push(...steps.map(toHabit)); syncTodayHabits(); render();
  };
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
