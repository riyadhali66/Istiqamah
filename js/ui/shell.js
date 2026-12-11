import { session } from "../session.js?v=2.19.0";
import { $, esc, icon } from "../utils.js?v=2.19.0";
import { t } from "../i18n.js?v=2.19.0";
import { pomodoro, timerText } from "../reminders.js?v=2.19.0";

// Floating split dock: a pill of four destinations plus a detached Toolkit button.
// The dock is built once and then only its state changes, so the active
// indicator can slide between tabs instead of being redrawn.
const PILL = [
  ["today", "home", "Today"],
  ["progress", "trend", "Progress"],
  ["reflections", "journal", "Reflections"],
  ["settings", "settings", "Settings"],
];
const button = ([id, i, label], extra = "") =>
  `<button class="navbtn ${extra}" data-action="nav" data-id="${id}" title="${t(label)}">${icon(i)}<span>${t(label)}</span></button>`;

// Quick tools: opens from the ⊞ button (origin bottom right) with the focus timer and
// shortcuts; "All tools" opens the full Toolkit.
function quickMenu() {
  const item = (attrs, ic, label) => `<button class="quick-item" role="menuitem" ${attrs}>${icon(ic)}<span>${t(label)}</span></button>`;
  return `<div class="quick-menu" id="quick-menu" role="menu" aria-label="${t("Quick tools")}" hidden><div class="quick-timer"><div><span class="eyebrow">${t("Focus timer")}</span><span id="pomodoro-time" class="timer">${timerText()}</span><small>25 min · ${t("Deep work")}</small></div><div class="row"><button class="btn secondary" data-action="timer" id="quick-timer-btn">${t(pomodoro.running ? "Pause" : "Start")}</button><button class="iconbtn" data-action="timer-reset" aria-label="${t("Reset")}">↺</button></div></div>${item('data-dash="tool" data-id="manzil"', "shield", "Manzil")}${item('data-dash="tool" data-id="tasbih"', "tasbih", "Tasbih")}${item('data-dash="tool" data-id="duas"', "hands", "Duas")}${item('data-dash="tool" data-id="qibla"', "compass", "Qibla")}${item('data-action="nav" data-id="tools"', "grid", "All tools")}</div>`;
}

// The running version comes from the boot script's file name (renamed every release), so the
// footer never goes stale; a module's own URL can lose its ?v= when served from the offline cache.
const VERSION = document.querySelector('script[src*="js/boot-"]')?.getAttribute("src").match(/boot-([\d.]+)\.js/)?.[1] || "";
// Five ascending pillars with a point of light: the sidebar mark (2.18.0).
const PILLARS = `<svg viewBox="0 0 36 36" width="34" height="34" fill="none" stroke-width="1.5" aria-hidden="true">${[[4, 23, 8], [10, 19.5, 11.5], [16, 16, 15], [22, 12.5, 18.5], [28, 9, 22]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="3.5" height="${h}" rx="1"/>`).join("")}<circle cx="29.75" cy="4.8" r="2"/></svg>`;
// "في الدنيا والآخرة • Dunya & Akhirah"; Arabic readers see the Arabic once.
const twoWorlds = (cls) => `<p class="${cls}"><span class="ar" lang="ar" dir="rtl">في الدنيا والآخرة</span>${session.lang === "ar" ? "" : `<span class="tw-dot" aria-hidden="true">•</span><span>${t("Dunya & Akhirah")}</span>`}</p>`;

function view_shell() {
  const p = session.state.profile, side = $("#sidebar");
  const key = [session.lang, p.name].join("|");
  if (side.dataset.key !== key) {
    side.dataset.key = key;
    const fab = `<button class="navbtn fab" data-dash="quick" data-id="tools" aria-haspopup="menu" aria-expanded="false" aria-controls="quick-menu" title="${t("Quick tools")}">${icon("grid")}<span>${t("Quick tools")}</span></button>`;
    side.innerHTML = `<header class="brand side-brand"><span class="side-logo" aria-hidden="true">${PILLARS}</span><div class="brand-info"><b>Istiqamah</b><small>${t("Your daily companion")}</small>${twoWorlds("two-worlds")}</div></header><nav class="dock" aria-label="${t("Your daily companion")}"><div class="dock-pill"><span class="nav-indicator" aria-hidden="true"></span>${button(PILL[0])}${button(PILL[1])}${fab}${button(PILL[2])}${button(PILL[3])}</div>${quickMenu()}</nav><div class="side-note">${icon("sprig")}<p>${t("Steadfast habits. Prophetic rhythm. Lasting transformation.")}</p>${twoWorlds("two-worlds")}</div><div class="profile"><div class="avatar" aria-hidden="true">${esc((p.name || "I").slice(0, 1).toUpperCase())}</div><div><h3>${t("Your journey, at your pace.")}</h3><small>${t("Works offline")} • ${t("Device-only")} • v${VERSION}</small></div></div>`;
  }
  side.querySelectorAll(".navbtn").forEach((b) => {
    const on = b.dataset.id === session.page || (b.classList.contains("fab") && session.page === "tools");
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  const qt = side.querySelector("#quick-timer-btn");
  if (qt) qt.textContent = t(pomodoro.running ? "Pause" : "Start");
  const time = side.querySelector("#pomodoro-time");
  if (time) time.textContent = timerText();
  const pill = side.querySelector(".dock-pill"), i = PILL.findIndex(([id]) => id === session.page);
  pill.dataset.i = String(i);
  pill.style.setProperty("--i", String(Math.max(0, i)));
}
export { view_shell };
