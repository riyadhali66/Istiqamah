import { t } from "../i18n.js?v=2.10.0";
import { session } from "../session.js?v=2.10.0";

// Dual-tone headline: the page noun in full ink, a short phrase muted on the same line.
const MUTED = { progress: "at a glance", tools: "for your day", reflections: "in your words", settings: "and privacy" };
function view_heading(title, sub, extra = "") {
  const muted = MUTED[session.page];
  return `<div class="page-heading"><div><h1 class="dual"><span>${title}</span>${muted ? ` <span class="muted">${t(muted)}</span>` : ""}</h1><p>${t(sub)}</p></div>${extra}</div>`;
}
export { view_heading };
