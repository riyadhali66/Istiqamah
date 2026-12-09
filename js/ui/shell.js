import { session } from "../session.js?v=2.7.0";
import { $, esc, icon } from "../utils.js?v=2.7.0";
import { t } from "../i18n.js?v=2.7.0";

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

function view_shell() {
  const p = session.state.profile, side = $("#sidebar");
  const key = [session.lang, p.name].join("|");
  if (side.dataset.key !== key) {
    side.dataset.key = key;
    side.innerHTML = `<div class="brand"><span class="brandmark">${icon("mosque")}</span><div>Istiqamah<small>${t("Your daily companion")}</small></div></div><nav class="dock" aria-label="${t("Your daily companion")}"><div class="dock-pill"><span class="nav-indicator" aria-hidden="true"></span>${PILL.map((x) => button(x)).join("")}</div>${button(["tools", "grid", "My toolkit"], "fab")}</nav><div class="side-note">${icon("leaf")}<p>${t("Small deeds. Every day. Limitless results.")}</p></div><div class="profile"><div class="avatar">${esc((p.name || "I").slice(0, 1).toUpperCase())}</div><div><h3>${esc(p.name || t("Your journey, at your pace."))}</h3><small>${t("At your own pace")}</small></div></div>`;
  }
  side.querySelectorAll(".navbtn").forEach((b) => {
    const on = b.dataset.id === session.page;
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  const pill = side.querySelector(".dock-pill"), i = PILL.findIndex(([id]) => id === session.page);
  pill.dataset.i = String(i);
  pill.style.setProperty("--i", String(Math.max(0, i)));
}
export { view_shell };
