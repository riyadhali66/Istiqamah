import { pomodoro, timerText } from "../reminders.js?v=2.45.0";
// Toolkit (2.15.0): one list of tools with their line icons, used by the Daily Toolkit grid
// on Today and the Toolkit page. Ramadan is seasonal on Today: shown during Ramadan and the
// three days before it (Hijri calendar, with the user's moon-sighting adjustment).
import { esc, featureIcon } from "../utils.js?v=2.45.0";
import { session } from "../session.js?v=2.45.0";
import { t } from "../i18n.js?v=2.45.0";
import { today, offsetDay } from "../dates.js?v=2.45.0";
import { hijri } from "../faith.js?v=2.45.0";
import { art, hasArt } from "./art.js?v=2.45.0";
import { lead } from "./heading.js?v=2.45.0";
import { prayerService } from "../prayer.js?v=2.45.0";
import { routineLink } from "./routine.js?v=2.45.0";
import { tahajjudCard } from "./tahajjud-card.js?v=2.45.0";
import { manzilCard } from "./manzil.js?v=2.45.0";
import { ramadanHome } from "./ramadan.js?v=2.45.0";
import { fridaySalawatCard, faithHome } from "./faith.js?v=2.45.0";

export const TOOLS = [
  ["quran", "Quran", "book", { group: "worship", feature: 1 }],
  ["manzil", "Manzil", "shield", { group: "worship", feature: 5 }],
  ["tasbih", "Tasbih", "tasbih", { group: "worship", feature: 4 }],
  ["wudu", "Wudu & Before Prayer", "wash", { group: "worship", feature: 6 }],
  ["salah", "Salah — Form & Duas", "mat", { group: "worship", feature: 7 }],
  ["umrah", "Umrah — Sunnah Form & Duas", "kaaba", { group: "worship", feature: 8 }],
  ["hajj", "Hajj & Selected Supplications", "mina", { group: "worship", feature: 9 }],
  ["qibla", "Qibla", "compass"],
  ["prayers", "Prayer log", "prayer", { group: "worship", label: "Prayers" }],
  ["duas", "Duas", "hands", { group: "worship", feature: 2 }],
  ["calendar", "Islamic calendar", "calendar"],
  ["skills", "Skills", "skills"],
  ["hifz", "Hifz", "hifz"],
  ["fasting", "Fasting", "fasting"],
  ["wealth", "Wealth", "wealth"],
  ["library", "Online library", "library"],
  ["words", "Word log", "words"],
  ["dhikr", "Dhikr", "sprig", { group: "worship", feature: 3, hub: true }],
  ["qada", "Qada tracker", "calendar", { group: "utility", hub: true }],
  ["progress", "Habit dashboard", "trend", { group: "utility", hub: true, attrs: 'data-action="nav" data-id="progress" data-anchor="progress-qada"' }],
  ["reminders", "Smart Reminders", "bell", { group: "utility", hub: true, attrs: "data-reminders-open" }],
  ["guide", "Adab & guides", "book", { group: "utility", hub: true, attrs: 'data-faith-action="guide"' }],
  ["sources", "Sources", "library", { group: "utility", hub: true, attrs: 'data-action="nav" data-id="settings" data-anchor="sources"' }],
];
const ORGANISABLE = TOOLS.filter(([, , , meta]) => !meta?.hub);
const RAMADAN = ["ramadan", "Ramadan", "lantern"];
const KIDS = ["kids", "Kids Mode", "family"];

export function ramadanSeason(key = today()) {
  return [0, 1, 2, 3].some((n) => hijri(offsetDay(key, n))?.month === 9);
}
// Your arrangement (2.17.0): order, pinned and hidden tools and the grid density, kept on
// this device. Pinned tools come first; pinned Manzil shows as the large feature card.
// Ramadan is not part of the arrangement: it appears by itself in season.
const KEY = "istiqamah.toolkit";
export const DENSITIES = [["2x2", "2 × 2"], ["3x3", "3 × 3"], ["pills", "Compact pills"]];
export function toolPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {}
  const ids = ORGANISABLE.map(([id]) => id), clean = (a) => (Array.isArray(a) ? a.filter((x) => ids.includes(x)) : null);
  const order = clean(p.order) || [];
  return { density: DENSITIES.some(([d]) => d === p.density) ? p.density : "3x3", order: [...order, ...ids.filter((x) => !order.includes(x))], pinned: clean(p.pinned) ?? ["manzil"], hidden: clean(p.hidden) ?? [] };
}
export function saveToolPrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
export function arranged({ includeHidden = false } = {}) {
  const p = toolPrefs(), byId = Object.fromEntries(ORGANISABLE.map((x) => [x[0], x]));
  const list = [...p.order.filter((id) => p.pinned.includes(id)), ...p.order.filter((id) => !p.pinned.includes(id))].map((id) => byId[id]);
  return includeHidden ? list : list.filter(([id]) => !p.hidden.includes(id));
}
export function toolList({ dashboard = false } = {}) {
  const season = ramadanSeason();
  const list = [...(season ? [RAMADAN] : []), ...arranged({ includeHidden: !dashboard })];
  if (!dashboard && !season) list.push(RAMADAN); // always reachable on the Toolkit page (qada, Eid review)
  if (session.state.profile.kids > 0) list.push(KIDS);
  return list;
}
const svg = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

// The Prayers tile names the prayer whose time it is; prayer.js keeps it current.
function prayerNow() {
  const next = prayerService.next(), card = next && prayerService.card(prayerService.phase(), next);
  return card?.start ? `${card.now} · ${card.start}` : t("Prayer times");
}
const SMALL = { quran: "114 Surahs", duas: "Situations", dhikr: "Adhkar", umrah: "Step by step", hajj: "Step by step", tasbih: "Counter", manzil: "Protection", wudu: "Step by step", salah: "Step by step" };
const SHORT = { umrah: "Umrah", hajj: "Hajj", wudu: "Wudu", salah: "Salah" };
function artTile([id, name, , meta = {}]) {
  const small = id === "prayers" ? `<small id="worship-prayer">${esc(prayerNow())}</small>` : SMALL[id] ? `<small>${t(SMALL[id])}</small>` : "";
  return `<button class="tool-tile art-tile" ${meta.attrs || `data-action="tool" data-id="${id}"`}>${art(id)}<span class="tool-name">${t(SHORT[id] || meta.label || name)}${small}</span></button>`;
}
function featureLink([id, name, ic, meta = {}]) {
  const label = meta.label || name;
  const subtitle = { prayers:"Prayer times", quran:"114 Surahs", duas:"Situations", dhikr:"Adhkar", tasbih:"Counter", manzil:"Protection" }[id];
  const attrs = meta.attrs || `data-action="tool" data-id="${id}"`;
  return `<button class="tool-tile" ${attrs}><span class="tool-icon">${featureIcon(id)}</span><span class="tool-name">${t(label)}${subtitle ? `<small>${t(subtitle)}</small>` : ""}</span></button>`;
}

export function featuresRow() {
  const items = TOOLS.filter(([, , , meta]) => meta?.feature)
    .sort((a, b) => a[3].feature - b[3].feature);
  return `<section class="card" id="home-features" aria-labelledby="features-title">
<div class="cardhead"><h2 id="features-title">${t("Features")}</h2><button class="linkbtn" data-dash="tool" data-id="more">${t("More")}</button></div>
<div class="home-feature-grid">${items.map(featureLink).join("")}</div></section>`;
}

export function quickJumpRow() {
  const ids = ["quran", "duas", "dhikr", "tasbih", "manzil", "prayers", "qibla", "wudu", "salah", "umrah", "hajj", "qada", "guide", "reminders", "sources"];
  return `<section class="quick-jump-card" aria-label="${t("Features")}"><div class="qj-head"><h2>${t("Features")}</h2><span class="qj-dots" aria-hidden="true"><i class="on"></i><i></i><i></i></span></div>
    <div class="quick-jump-row">${ids.map(id => {
      const [, name, ic, meta] = TOOLS.find(row => row[0] === id);
      const attrs = id === "qada" ? 'data-action="nav" data-id="progress" data-anchor="progress-qada"' :
        meta?.attrs || `data-dash="tool" data-id="${id}"`;
      return `<button class="quick-jump-btn" aria-label="${esc(t(meta?.label || name))}" data-feature="${id}" ${attrs}>${featureIcon(id)}<span>${t(meta?.feature >= 6 ? id[0].toUpperCase() + id.slice(1) : meta?.label || name)}</span></button>`;
    }).join("")}</div></section>`;
}

export function moreHub() {
  const primaryIds = ["quran", "prayers", "duas", "dhikr", "umrah", "hajj", "tasbih", "manzil", "wudu", "salah"];
  const byId = Object.fromEntries(TOOLS.map((item) => [item[0], item]));
  const primary = primaryIds.map((id) => byId[id]).filter(Boolean);
  const prefs = toolPrefs();
  const secondary = arranged({ includeHidden: true }).filter(([id]) => !primaryIds.includes(id));
  const list = secondary.filter(([id]) => !prefs.hidden.includes(id));
  const hidden = secondary.filter(([id]) => prefs.hidden.includes(id));
  const feature = prefs.density !== "pills" && prefs.pinned.includes("manzil") && !prefs.hidden.includes("manzil");

  const extras = [
    RAMADAN,
    ["reflections", "Reflections", "journal", { attrs: 'data-action="nav" data-id="reflections"' }],
    ["qada", "Qada tracker", "calendar", { attrs: 'data-action="nav" data-id="progress" data-anchor="progress-qada"' }],
    ...(session.state.profile.kids > 0 ? [KIDS] : []),
  ];
  const pill = ([id, name, ic, meta = {}]) => `<button class="tool-pill" ${meta.attrs || `data-action="tool" data-id="${id}"`}>${featureIcon(id)}<span>${t(meta.label || name)}</span></button>`;
  const tile = (item, compact = false) => {
    const [id, label, , meta] = item;
    const names = [id, label, meta?.label, t(meta?.label || label)].filter(Boolean).join(" ");
    return `<li data-feature-names="${esc(names)}">${compact ? pill(item) : hasArt(id) ? artTile(item) : featureLink(item)}</li>`;
  };
  const compact = prefs.density === "pills";
  const body = `<ul class="${compact ? "tool-pills" : "tool-grid density-" + prefs.density + " more-grid"}">${[...list, ...extras].map(item => tile(item, compact)).join("")}</ul>`;
  return `<section id="more-hub" class="stack worship-hub">${lead(t("Worship"), "Come closer,", "one good deed at a time.")}
<label for="more-search" class="sr-only">${t("Search features")}</label><input type="search" id="more-search" placeholder="${t("Search features")}" autocomplete="off">
<section class="more-group"><ul class="worship-bento">${primary.map(item => tile(item)).join("")}</ul></section>
<section class="more-group"><div data-feature-names="tahajjud qiyam night prayer ${esc(t("Tahajjud"))}">${tahajjudCard()}</div></section>
<section class="more-group"><div data-feature-names="routine habits ${esc(t("Small Steps"))}">${routineLink("worship")}</div></section>
<section class="more-group"><ul class="utility-shelf">${["guide", "reminders", "sources"].map(id => tile(byId[id])).join("")}</ul></section>
<section class="card more-group toolkit-card" id="daily-toolkit"><div class="cardhead"><h2>${t("More tools")}</h2><button class="linkbtn" data-toolkit="edit" aria-haspopup="dialog">${t("Edit")}</button></div>${feature ? manzilCard() : ""}${body}</section>
${hidden.length ? `<section class="more-group search-hidden" hidden><ul class="worship-bento">${hidden.map(item => tile(item)).join("")}</ul></section>` : ""}
<section class="card more-group"><div class="row between wrap" data-feature-names="timer ${t("Focus timer")}"><h2>${t("Focus timer")}</h2><strong id="pomodoro-time">${timerText()}</strong>
<button class="btn" data-action="timer">${t(pomodoro.running ? "Pause" : "Start")}</button><button class="linkbtn" data-action="timer-reset">${t("Reset")}</button></div></section>
<div class="worship-context">${ramadanHome()}${fridaySalawatCard()}${faithHome()}</div>
<p class="muted" id="more-empty" role="status" hidden>${t("No matching features")}</p></section>`;
}

document.addEventListener("input", (event) => {
  if (event.target.id !== "more-search") return;
  const root = event.target.closest("#more-hub");
  const query = event.target.value.trim().toLocaleLowerCase(session.lang);
  root.classList.toggle("filtering", !!query);
  root.querySelectorAll(".more-group").forEach((group) => {
    const items = [...group.querySelectorAll("[data-feature-names]")];
    for (const item of items) item.hidden = !item.dataset.featureNames.toLocaleLowerCase(session.lang).includes(query);
    group.hidden = (!query && group.classList.contains("search-hidden")) || items.every((item) => item.hidden);
  });
  root.querySelector("#more-empty").hidden = !!root.querySelector(".more-group:not([hidden])");
});

export function toolkitGrid() {
  const p = toolPrefs(), list = toolList({ dashboard: true });
  const feature = p.density !== "pills" && p.pinned.includes("manzil") && list.some(([id]) => id === "manzil");
  const tiles = list.filter(([id]) => !(feature && id === "manzil"));
  const body = p.density === "pills"
    ? `<div class="tool-pills" role="list">${tiles.map(([id, label, ic]) => `<button role="listitem" class="tool-pill ${id === "ramadan" ? "seasonal" : ""}" data-dash="tool" data-id="${id}">${featureIcon(id)}<span>${t(label)}</span></button>`).join("")}</div>`
    : `<div class="tool-grid density-${p.density}">${tiles.map(([id, label, ic]) => `<button class="tool-tile ${id === "ramadan" ? "seasonal" : ""} ${p.pinned.includes(id) ? "pinned" : ""}" data-dash="tool" data-id="${id}"><span class="tool-icon">${featureIcon(id)}</span><span class="tool-name">${t(label)}</span></button>`).join("")}</div>`;
  return `<section class="card toolkit-card" id="daily-toolkit" aria-labelledby="toolkit-title"><div class="cardhead"><h2 class="dual" id="toolkit-title"><span>${t("Daily")}</span> <span class="muted">${t("toolkit")}</span></h2><div class="row"><button class="linkbtn" data-toolkit="edit" aria-haspopup="dialog">${t("Edit")}</button><button class="linkbtn" data-action="nav" data-id="tools">${t("All tools")}</button></div></div>${feature ? manzilCard() : ""}${body}${list.length ? "" : `<p class="muted">${t("All tools are hidden. Tap Edit to show some again.")}</p>`}</section>`;
}
export function toolkitTabs() {
  return `<div class="tool-grid tool-tabs" role="navigation" aria-label="${t("Your toolkit")}">${toolList().map(([id, label, ic]) => `<button class="tool-tile ${session.tool === id ? "active" : ""}" data-action="tool" data-id="${id}" aria-pressed="${session.tool === id}" ${session.tool === id ? 'aria-current="true"' : ""}><span class="tool-icon">${featureIcon(id)}</span><span class="tool-name">${t(label)}</span></button>`).join("")}</div>`;
}

// ---- "Organise your menu" sheet ----
function rowHtml([id, label, ic], p) {
  const pin = p.pinned.includes(id), hide = p.hidden.includes(id);
  return `<li class="org-row ${hide ? "is-hidden" : ""}" data-org="${id}"><button type="button" class="org-handle" data-org-drag aria-label="${t("Drag to reorder")}: ${t(label)}" aria-describedby="org-keys">⋮⋮</button><span class="tool-icon">${featureIcon(id)}</span><span class="org-name">${t(label)}</span><button type="button" class="org-toggle ${pin ? "on" : ""}" data-org-pin aria-pressed="${pin}" aria-label="${t("Pin")}: ${t(label)}" title="${t(pin ? "Pinned" : "Pin")}">${svg("pin")}</button><button type="button" class="org-toggle ${hide ? "on" : ""}" data-org-hide aria-pressed="${hide}" aria-label="${t("Hide")}: ${t(label)}" title="${t(hide ? "Hidden" : "Hide")}">${svg(hide ? "eye-off" : "eye")}</button></li>`;
}
let draft = null;
function sheetHtml() {
  const byId = Object.fromEntries(ORGANISABLE.map((x) => [x[0], x]));
  return `<div class="pick-head"><span class="pick-handle" aria-hidden="true"></span><div class="row between"><h2 id="org-title">${t("Organise your menu")}</h2><button type="button" class="iconbtn" data-org-close aria-label="${t("Close")}">×</button></div><p class="muted">${t("Choose a layout, then drag, pin or hide tools.")}</p><div class="tr-pill org-density" role="radiogroup" aria-label="${t("Layout")}">${DENSITIES.map(([v, l]) => `<button type="button" role="radio" data-org-density="${v}" aria-checked="${draft.density === v}">${t(l)}</button>`).join("")}</div></div>
<p class="sr-only" id="org-keys">${t("Use the arrow keys to move up or down.")}</p><ol class="org-list" id="org-list" data-noswipe>${draft.order.map((id) => rowHtml(byId[id], draft)).join("")}</ol>
<p class="subtle org-note">☾ ${t("Ramadan shows by itself during Ramadan and the 3 days before it.")}</p>
<div class="rem-actions"><button class="btn" data-org-save>${t("Save")}</button><button class="linkbtn" data-org-reset>${t("Reset to default")}</button></div>`;
}
function redraw(d, focusSel) { d.innerHTML = sheetHtml(); if (focusSel) d.querySelector(focusSel)?.focus(); }
export async function openOrganiser() {
  const { openDialog } = await import("./core.js?v=2.45.0");
  draft = toolPrefs();
  let d = document.querySelector("#organise-sheet");
  if (!d) {
    d = Object.assign(document.createElement("dialog"), { id: "organise-sheet", className: "pick-sheet organise-sheet" });
    d.setAttribute("aria-labelledby", "org-title");
    document.body.append(d);
    d.addEventListener("click", onSheetClick);
    d.addEventListener("pointerdown", onDragStart);
    d.addEventListener("keydown", (e) => { // ↑ ↓ on a handle moves that tool
      const h = e.target.closest?.("[data-org-drag]"); if (!h || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault(); const id = h.closest("[data-org]").dataset.org; move(id, e.key === "ArrowUp" ? -1 : 1); redraw(d, `[data-org="${id}"] [data-org-drag]`);
    });
  }
  redraw(d);
  openDialog(d);
}
function move(id, delta) {
  const i = draft.order.indexOf(id), j = i + delta;
  if (i < 0 || j < 0 || j >= draft.order.length) return;
  [draft.order[i], draft.order[j]] = [draft.order[j], draft.order[i]];
}
async function onSheetClick(e) {
  const d = e.currentTarget, row = e.target.closest?.("[data-org]"), id = row?.dataset.org;
  if (e.target === d || e.target.closest("[data-org-close]")) return d.close();
  const den = e.target.closest("[data-org-density]");
  if (den) { draft.density = den.dataset.orgDensity; return redraw(d, `[data-org-density="${draft.density}"]`); }
  const flip = (arr) => (draft[arr] = draft[arr].includes(id) ? draft[arr].filter((x) => x !== id) : [...draft[arr], id]);
  if (e.target.closest("[data-org-pin]") && id) { flip("pinned"); return redraw(d, `[data-org="${id}"] [data-org-pin]`); }
  if (e.target.closest("[data-org-hide]") && id) { flip("hidden"); return redraw(d, `[data-org="${id}"] [data-org-hide]`); }
  if (e.target.closest("[data-org-reset]")) { draft = { density: "3x3", order: ORGANISABLE.map(([x]) => x), pinned: ["manzil"], hidden: [] }; return redraw(d); }
  if (e.target.closest("[data-org-save]")) {
    saveToolPrefs(draft); d.close();
    const { render } = await import("./core.js?v=2.45.0");
    render(); document.querySelector("#daily-toolkit")?.scrollIntoView({ block: "start" });
  }
}
// Drag to reorder by the ⋮⋮ handle (mouse, pen or touch); with the keyboard, focus a handle and press ↑ or ↓.
function onDragStart(e) {
  const handle = e.target.closest?.("[data-org-drag]");
  if (!handle) return;
  e.preventDefault();
  const row = handle.closest(".org-row"), list = row.parentElement;
  row.classList.add("dragging");
  // Listen on the document: moving the row in the DOM would drop pointer capture.
  const onMove = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    ev.preventDefault();
    const rows = [...list.children].filter((r) => r !== row);
    const after = rows.find((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    if (after !== row.nextElementSibling) list.insertBefore(row, after || null);
  };
  const onUp = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerup", onUp); document.removeEventListener("pointercancel", onUp);
    row.classList.remove("dragging");
    draft.order = [...list.children].map((r) => r.dataset.org);
  };
  document.addEventListener("pointermove", onMove, { passive: false }); document.addEventListener("pointerup", onUp); document.addEventListener("pointercancel", onUp);
}
document.addEventListener("click", (e) => { if (e.target.closest?.('[data-toolkit="edit"]')) openOrganiser(); });
// Long-press on the toolkit opens the organiser too.
let press = null;
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest?.("#daily-toolkit .tool-grid, #daily-toolkit .tool-pills")) return;
  const x = e.clientX, y = e.clientY;
  press = { x, y, timer: setTimeout(() => { press = null; window.__toolkitLongPress = true; openOrganiser(); }, 550) };
});
const cancelPress = (e) => { if (press && (e.type !== "pointermove" || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10)) { clearTimeout(press.timer); press = null; } };
for (const ev of ["pointerup", "pointercancel", "pointermove"]) document.addEventListener(ev, cancelPress);
// After a long-press, swallow the click that would open the tool under the finger.
window.addEventListener("click", (e) => { if (window.__toolkitLongPress) { window.__toolkitLongPress = false; if (e.target.closest?.("#daily-toolkit")) { e.preventDefault(); e.stopPropagation(); } } }, true);

// 2.37.0: three dots show which part of the Features row is on screen.
document.addEventListener("scroll", (event) => {
  const row = event.target;
  if (!row.classList?.contains("quick-jump-row")) return;
  const max = row.scrollWidth - row.clientWidth, at = max > 0 ? Math.round((Math.abs(row.scrollLeft) / max) * 2) : 0;
  row.closest(".quick-jump-card").querySelectorAll(".qj-dots i").forEach((dot, i) => dot.classList.toggle("on", i === at));
}, { capture: true, passive: true });
