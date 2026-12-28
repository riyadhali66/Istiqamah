import { fitWords } from "./fit.js?v=2.46.0";
import { recordRoute } from "../navigation.js?v=2.46.0";
import { ramadanService } from "../ramadan.js?v=2.46.0";
import { drawRamadanChart } from "./ramadan.js?v=2.46.0";
import { $, esc, toast } from "../utils.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { CITY } from "../config.js?v=2.46.0";
import { session } from "../session.js?v=2.46.0";
import { ui, ensureView } from "./views.js?v=2.46.0";
import { drawCharts, ensureCharts } from "./charts.js?v=2.46.0";
import { updateOfflineStatus } from "../offline.js?v=2.46.0";
import { prayerService } from "../prayer.js?v=2.46.0";
import * as motion from "./motion.js?v=2.46.0";

function options(values, selected, labels = values) {
  return values
    .map(
      (v, i) =>
        `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(t(labels[i]))}</option>`,
    )
    .join("");
}
function locationFields(p, prefix) {
  return `<div class="formgrid"><div><label>${t("Country")}</label><input data-${prefix}="country" value="${esc(p.country)}" maxlength="80"></div><div><label>${t("City")}</label><input data-${prefix}="city" list="cities" value="${esc(p.city)}" maxlength="80"><datalist id="cities">${Object.keys(
    CITY,
  )
    .map((c) => `<option>${c}</option>`)
    .join(
      "",
    )}</datalist></div><div><label>${t("Latitude")}</label><input type="number" min="-90" max="90" step="any" data-${prefix}="lat" value="${esc(p.lat)}"></div><div><label>${t("Longitude")}</label><input type="number" min="-180" max="180" step="any" data-${prefix}="lon" value="${esc(p.lon)}"></div><div class="full"><label>${t("Time zone")}</label><input data-${prefix}="tz" value="${esc(p.tz)}" maxlength="80"></div></div>`;
}
function linkLabels(root = document) {
  root.querySelectorAll("input,select,textarea").forEach((el, i) => {
    let label = el.previousElementSibling;
    if (label?.tagName === "LABEL" && !label.htmlFor && !el.closest("label")) {
      if (!el.id) el.id = "field-" + (root.id || "app") + "-" + i;
      label.htmlFor = el.id;
    }
  });
}
function render() {
  if (!ui[session.page]) {
    ensureView(session.page)
      .then(render)
      .catch(() =>
        toast("Readings could not be loaded. Your records are safe."),
      );
    return;
  }
  recordRoute(render);
  for (let c of session.charts) c.destroy();
  session.charts = [];
  document.documentElement.lang = session.lang;
  document.documentElement.dir = ["ar", "ur"].includes(session.lang)
    ? "rtl"
    : "ltr";
  document.documentElement.dataset.theme = session.state.settings.theme;
  // Stagger cards in only when the page changes, never on every re-render.
  const view = session.page === "tools" ? `tools/${session.tool}` : session.page;
  const entering = render.lastPage !== view;
  const from = render.lastPage, sameDay = render.lastDay === session.selectedDate;
  render.lastPage = view; render.lastDay = session.selectedDate;
  rollFresh = entering;
  const before = motion.capture($("#main"));
  document.documentElement.dataset.page = session.page;
  document.documentElement.dataset.ramadan = String(
    ramadanService.context().active,
  );
  ui.shell();
  // 2.31.2: redrawing an open full-screen dua (count, bookmark) keeps the reading position.
  const reader = $("details.dua-pick[open]");
  const reading = reader && { id: reader.dataset.libraryEntry, top: reader.scrollTop };
  $("#main").innerHTML =
    ui.top() +
    (session.storageError
      ? `<div class="notice">${t("Saved records need recovery. They have not been overwritten.")} <button class="linkbtn" data-action="export-original">${t("Export original saved data")}</button><button class="linkbtn" data-action="nav" data-id="settings">${t("Settings")}</button></div>`
      : "") +
    ui[session.page]() +
    (session.page === "progress" ? "" : ui.footer());
  fitWords($("#main"));
  const redrawn = reading && $("details.dua-pick[open]");
  if (redrawn && redrawn.dataset.libraryEntry === reading.id) redrawn.scrollTop = reading.top;
  linkLabels($("#main"));
  // Mark only newly mounted sections. A quick second tap must not replay the entrance.
  if (entering) {
    const sections = $("#main").querySelectorAll(
      ":scope > .dash > *, :scope > .card, :scope > .grid > .stack > .card, :scope > .grid > .card, .worship-bento > li, .category-grid > .category-tile, .settings-menu, .progress-body > *"
    );
    // Pages slide along the bottom bar's order; a first load or a jump just rises.
    const way = motion.direction(from, view) * (document.documentElement.dir === "rtl" ? -1 : 1);
    sections.forEach((section, index) => {
      if (way) { section.style.setProperty("--from-x", `${way * 22}px`); section.style.setProperty("--from-y", "0px"); }
      section.style.setProperty("--delay", `${Math.min(index, 6) * 35}ms`);
      section.classList.add("view-arrival");
    });
  }
  rollNumbers($("#main"));
  rollFresh = false;
  motion.play($("#main"), before, { entering, sameDay });
  if (session.page === "progress")
    ensureCharts()
      .then(() => {
        if (session.page === "progress" && !session.charts.length) drawCharts();
      })
      .catch(() => toast("Charts could not be loaded. Your records are safe."));
  if (session.page === "tools" && session.tool === "ramadan")
    ensureCharts()
      .then(() => {
        if (session.page === "tools" && session.tool === "ramadan")
          drawRamadanChart();
      })
      .catch(() => toast("Charts could not be loaded. Your records are safe."));
  if (session.page === "settings") updateOfflineStatus();
  prayerService.tick();
}
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Rolling numbers: markup from rollMarkup() starts at the previous value and
// slides each digit column to the new one, so the direction of change is visible.
// 2.34.0: on a page just opened they roll up from zero.
const rolled = new Map();
let rollFresh = false;
function rollMarkup(key, text) {
  const value = String(text), from = rolled.get(key) ?? value;
  const cols = [...value].map((ch, i) => {
    if (!/[0-9]/.test(ch)) return `<span class="roll-static">${ch}</span>`;
    const start = rollFresh ? 0 : /[0-9]/.test(from[i] ?? "") ? from[i] : ch;
    return `<span class="roll-col" data-to="${ch}"><span style="transform:translateY(-${start * 10}%)">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></span>`;
  }).join("");
  return `<span class="roll" data-roll="${key}" aria-label="${value}"><span aria-hidden="true" style="display:inline-flex">${cols}</span></span>`;
}
function rollNumbers(root) {
  root.querySelectorAll("[data-roll]").forEach((el) => {
    rolled.set(el.dataset.roll, el.getAttribute("aria-label"));
    requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll(".roll-col").forEach((c) => {
      c.firstElementChild.style.transform = `translateY(-${c.dataset.to * 10}%)`;
    })));
  });
}

// Celebration burst for finished deeds (peak-end), drawn from the tapped element.
function celebrate(el) {
  if (!el || reducedMotion()) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const colors = ["#E9C48F", "#9FD6BC", "#1B5A49", "#F2D7A6"];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, dot = document.createElement("span");
    dot.className = "burst-dot";
    dot.style.cssText = `left:${x - 4}px;top:${y - 4}px;background:${colors[i % 4]};--dx:${Math.round(Math.cos(a) * 56)}px;--dy:${Math.round(Math.sin(a) * 44)}px`;
    document.body.append(dot);
    setTimeout(() => dot.remove(), 800);
  }
}
// Morph: a copy of the tapped button shrinks into a round tick over the page while
// the real state has already been saved underneath (no waiting on animation).
function morphDone(el) {
  if (!el || reducedMotion()) return;
  const r = el.getBoundingClientRect(), ghost = document.createElement("div"), cs = getComputedStyle(el);
  ghost.className = "morph-ghost";
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${cs.backgroundColor};color:${cs.color}`;
  ghost.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="tick" d="m5 12 5 5 9-10"/></svg><span>${t("Done")}</span>`;
  document.body.append(ghost);
  // Anticipation: a quick press, then the pill turns emerald and the tick draws itself.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ghost.classList.add("press");
    setTimeout(() => { ghost.classList.remove("press"); ghost.classList.add("on"); ghost.style.background = "#124E37"; ghost.style.color = "#fff"; }, 110);
  }));
  setTimeout(() => celebrate(ghost), 300);
  setTimeout(() => { ghost.style.opacity = "0"; }, 700);
  setTimeout(() => ghost.remove(), 950);
}
function shake(el) {
  if (!el || reducedMotion()) return;
  el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
  setTimeout(() => el.classList.remove("shake"), 450);
}

// Dialogs grow from the control that opened them, and can be swiped down to close.
let lastPointer = null;
document.addEventListener("pointerdown", (e) => { lastPointer = { x: e.clientX, y: e.clientY }; }, true);
function originFor(dialog) {
  if (!lastPointer) return;
  requestAnimationFrame(() => {
    const r = dialog.getBoundingClientRect();
    dialog.style.setProperty("--ox", `${Math.round(lastPointer.x - r.left)}px`);
    dialog.style.setProperty("--oy", `${Math.round(lastPointer.y - r.top)}px`);
  });
}
function swipeToClose(dialog) {
  if (dialog.dataset.swipe) return;
  dialog.dataset.swipe = "1";
  let start = null;
  dialog.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || e.target.closest("input,textarea,select,button,a,[data-noswipe]") || dialog.scrollTop > 0) return;
    start = { y: e.clientY, t: performance.now() };
    dialog.classList.add("dragging");
  });
  dialog.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dy = e.clientY - start.y;
    dialog.style.transform = dy > 0 ? `translateY(${dy}px)` : `translateY(${dy / 6}px)`; // rubber band upward
  });
  const end = (e) => {
    if (!start) return;
    const dy = e.clientY - start.y, v = dy / Math.max(1, performance.now() - start.t); // px per ms
    start = null;
    dialog.classList.remove("dragging");
    dialog.classList.add("settle");
    if (dy > 120 || (dy > 24 && v > 0.5)) { dialog.style.transform = ""; dialog.close(); }
    else dialog.style.transform = "";
    setTimeout(() => dialog.classList.remove("settle"), 320);
  };
  dialog.addEventListener("pointerup", end);
  dialog.addEventListener("pointercancel", end);
}
function openDialog(dialog) {
  originFor(dialog);
  swipeToClose(dialog);
  dialog.showModal();
}

function modal(title, body) {
  $("#modal").innerHTML =
    `<div class="dialog-inner"><div class="cardhead"><h2 id="modal-title">${t(title)}</h2><button class="iconbtn" data-action="close-modal" aria-label="${t("Close")}">\xD7</button></div>${body}</div>`;
  linkLabels($("#modal"));
  openDialog($("#modal"));
}

export { options, locationFields, linkLabels, render, modal, rollMarkup, celebrate, morphDone, shake, openDialog, reducedMotion };
