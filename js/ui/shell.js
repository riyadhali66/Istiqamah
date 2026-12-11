import { session } from "../session.js?v=2.16.0";
import { $, esc, icon } from "../utils.js?v=2.16.0";
import { t } from "../i18n.js?v=2.16.0";
import { pomodoro, timerText } from "../reminders.js?v=2.16.0";

// Floating split dock: a pill of four destinations plus a detached Toolkit button.
// The dock is built once and then only its state changes, so the active
// indicator can slide between tabs instead of being redrawn.
const PILL = [
  ["today", "home", "Today"],
  ["progress", "chart", "Progress"],
  ["reflections", "book", "Reflections"],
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

function view_shell() {
  const p = session.state.profile, side = $("#sidebar");
  const key = [session.lang, p.name].join("|");
  if (side.dataset.key !== key) {
    side.dataset.key = key;
    side.innerHTML = `<div class="brand"><span class="brandmark logo-mark"><img src="brand-mark.png" alt="" width="40" height="40" decoding="async"></span><div>Istiqamah<small>${t("Your daily companion")}</small></div></div><nav class="dock" aria-label="${t("Your daily companion")}"><div class="dock-pill"><span class="nav-indicator" aria-hidden="true"></span>${PILL.map((x) => button(x)).join("")}</div><button class="navbtn fab" data-dash="quick" data-id="tools" aria-haspopup="menu" aria-expanded="false" aria-controls="quick-menu" title="${t("Quick tools")}">${icon("grid")}<span>${t("Quick tools")}</span></button></nav>${quickMenu()}<div class="side-note">${icon("leaf")}<p>${t("Steadfast habits. Prophetic rhythm. Lasting transformation.")}</p></div><div class="profile"><div class="avatar">${esc((p.name || "I").slice(0, 1).toUpperCase())}</div><div><h3>${esc(p.name || t("Your journey, at your pace."))}</h3><small>${t("At your own pace")}</small></div></div>`;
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
