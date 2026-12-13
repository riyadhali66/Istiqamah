// Your Daily Rhythm (2.15.0): the day grouped around the five prayers instead of clock hours.
// Each window lists the habits anchored to it (tap to open) and the plan blocks that fall in
// it. The current window glows; a window whose habits are all done gets a check.
// Anchors chosen with "+ Anchor a habit" are kept on this device.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc, icon } from "../utils.js?v=2.22.0";
import { today } from "../dates.js?v=2.22.0";
import { timezone } from "../config.js?v=2.22.0";
import { prayerService } from "../prayer.js?v=2.22.0";
import { currentSchedule } from "../schedule.js?v=2.22.0";
import { dayHabits, getDay, isPaused } from "../records.js?v=2.22.0";
import { modal, render } from "./core.js?v=2.22.0";
import "./goto.js?v=2.22.0";

export const WINDOWS = [
  ["fajr", "After Fajr"],
  ["morning", "Morning"],
  ["dhuhr", "Between Dhuhr & Asr"],
  ["asr", "After Asr"],
  ["maghrib", "After Maghrib"],
  ["isha", "After Isha"],
];
// Where habits sit unless you move them (morning adhkar after Fajr, evening adhkar after Asr,
// as in the At-Tarefe summary; reflection after Maghrib).
const DEFAULT_ANCHORS = { "adhkar-am": "fajr", quran: "fajr", "adhkar-pm": "asr", gratitude: "maghrib", water: "dhuhr" };
const KEY = "istiqamah.anchors";
export function anchors() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || "{}"); return a && typeof a === "object" ? a : {}; } catch { return {}; }
}
export function setAnchor(habitId, win) {
  const a = anchors();
  if (win && WINDOWS.some(([w]) => w === win)) a[habitId] = win; else delete a[habitId];
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
}
const anchorOf = (id) => anchors()[id] || DEFAULT_ANCHORS[id] || (id.startsWith("skill-") ? "dhuhr" : null);

const minutesOf = (date) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: session.state.profile.tz || timezone(), hour: "2-digit", minute: "2-digit", hour12: false }).format(date).split(":");
  return (+h % 24) * 60 + +m;
};
// Start minute of each window for a day (prayer times, or a plain clock without a location).
export function windowStarts(key) {
  const p = Object.fromEntries(prayerService.calculate(key).map((x) => [x.name, minutesOf(x.date)]));
  const sr = prayerService.sunrise(key);
  if (p.Fajr == null || !sr) return { fajr: 300, morning: 420, dhuhr: 720, asr: 930, maghrib: 1050, isha: 1170 };
  return { fajr: p.Fajr, morning: minutesOf(sr), dhuhr: p.Dhuhr, asr: p.Asr, maghrib: p.Maghrib, isha: p.Isha };
}
export function windowAt(mins, starts) {
  let cur = "isha";
  for (const [w] of WINDOWS) if (mins >= starts[w]) cur = w;
  return mins < starts.fajr ? "isha" : cur;
}

export function rhythmCard() {
  const key = session.selectedDate, isToday = key === today(), d = getDay(key), starts = windowStarts(key);
  const nowW = isToday ? windowAt(minutesOf(new Date()), starts) : null;
  const order = WINDOWS.map(([w]) => w), nowI = nowW ? order.indexOf(nowW) : -1;
  const habits = dayHabits(key).filter((h) => !h.id.startsWith("prayer-") && !isPaused(h, d));
  // Plan blocks that only repeat a habit already listed (e.g. "Read Quran") are left out.
  const habitNames = new Set(dayHabits(key).map((h) => String(h.label).toLowerCase()));
  const blocks = currentSchedule(key).filter((b) => !b.prayer && /^\d{1,2}:\d{2}/.test(b.time || "") && !habitNames.has(String(b.label).toLowerCase()));
  const at = (b) => { const [h, m] = b.time.split(":"); return +h * 60 + +m; };
  const rows = WINDOWS.map(([w, label], i) => {
    const hs = habits.filter((h) => anchorOf(h.id) === w);
    const bs = blocks.filter((b) => windowAt(at(b), starts) === w);
    if (!hs.length && !bs.length && w !== nowW) return "";
    const done = hs.length > 0 && hs.every((h) => (d.values[h.id] || 0) >= h.target);
    const state = nowI < 0 ? "future" : i < nowI ? "past" : i === nowI ? "now" : "future";
    const startTxt = (() => { const m = starts[w]; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; })();
    const items = [
      ...hs.map((h) => { const ok = (d.values[h.id] || 0) >= h.target; return `<li><button type="button" class="rhythm-item ${ok ? "done" : ""}" data-goto-habit="${esc(h.id)}"><span class="ri-tick">${ok ? icon("check") : ""}</span><span>${esc(t(h.label))}</span><svg class="icon ri-chev" aria-hidden="true"><use href="#i-chevron"/></svg></button></li>`; }),
      ...bs.map((b) => `<li class="rhythm-block"><time>${esc(b.time)}</time><span>${esc(t(b.label))}${b.note ? ` <small>${esc(t(b.note))}</small>` : ""}</span></li>`),
    ].join("");
    return `<li class="rhythm-window ${state} ${done ? "complete" : ""}" ${state === "now" ? 'aria-current="time"' : ""}><div class="rw-head"><i class="rw-dot" aria-hidden="true">${done ? icon("check") : ""}</i><h3>${t(label)}</h3><time dir="ltr">${startTxt}</time>${state === "now" ? `<span class="rw-now">${t("Now")}</span>` : ""}</div>${items ? `<ul class="rw-items">${items}</ul>` : `<p class="subtle rw-empty">${t("Nothing anchored here yet.")}</p>`}</li>`;
  }).join("");
  return `<section class="card rhythm-card daily-rhythm" id="daily-rhythm"><div class="cardhead"><h2 class="dual"><span>${t("Your Daily")}</span> <span class="muted">${t("Rhythm")}</span></h2><details class="rhythm-more"><summary class="iconbtn" aria-label="${t("More")}">⋯</summary><div class="rhythm-menu" role="menu"><button role="menuitem" data-action="export-day">${t("Export calendar")}</button><button role="menuitem" data-action="schedule">${t("Edit plan")}</button></div></details></div><p class="subtle">${t("Your habits, anchored to the prayers.")}</p><ol class="rhythm-list">${rows}</ol><button class="btn secondary anchor-btn" data-rhythm="anchor">＋ ${t("Anchor a habit")}</button></section>`;
}

function anchorSheet() {
  const key = session.selectedDate, d = getDay(key);
  const habits = dayHabits(key).filter((h) => !h.id.startsWith("prayer-") && !isPaused(h, d));
  modal("Anchor a habit", `<p class="muted">${t("Pick a habit and the prayer it follows. It moves to that part of your day.")}</p><label for="anchor-habit">${t("Habit")}</label><select id="anchor-habit">${habits.map((h) => `<option value="${esc(h.id)}">${esc(t(h.label))}</option>`).join("")}</select><label for="anchor-window">${t("When")}</label><select id="anchor-window">${WINDOWS.map(([w, l]) => `<option value="${w}">${t(l)}</option>`).join("")}</select><div class="row section-gap"><button class="btn" data-rhythm="anchor-save">${t("Save")}</button><button class="linkbtn" data-action="close-modal">${t("Cancel")}</button></div>`);
  const sel = document.querySelector("#anchor-habit"), win = document.querySelector("#anchor-window");
  const sync = () => { win.value = anchorOf(sel.value) || "dhuhr"; };
  sel?.addEventListener("change", sync); sync();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-rhythm]");
  if (!el) return;
  if (el.dataset.rhythm === "anchor") anchorSheet();
  else if (el.dataset.rhythm === "anchor-save") {
    setAnchor(document.querySelector("#anchor-habit").value, document.querySelector("#anchor-window").value);
    document.querySelector("#modal")?.close();
    render();
    document.querySelector("#daily-rhythm")?.scrollIntoView({ block: "start" });
  }
});
document.addEventListener("click", (e) => { const m = e.target.closest?.(".rhythm-menu button"); if (m) m.closest("details")?.removeAttribute("open"); });
