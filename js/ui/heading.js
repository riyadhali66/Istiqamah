import { t } from "../i18n.js?v=2.39.0";
import { session } from "../session.js?v=2.39.0";

// Dual-tone headline: the page noun in full ink, a short phrase muted on the same line.
const MUTED = { progress: "at a glance", tools: "", reflections: "in your words", settings: "and privacy" };
function view_heading(title, sub, extra = "") {
  const muted = MUTED[session.page];
  return `<div class="page-heading"><div><h1 class="dual"><span>${title}</span>${muted ? ` <span class="muted">${t(muted)}</span>` : ""}</h1><p>${t(sub)}</p></div>${extra}</div>`;
}
// 2.39.0: the page name in small print, then a short line in two tones.
export const lead = (name, first, second, tag = "h1") => `<header class="lead"><${tag} class="lead-top">${name}</${tag}><p class="lead-line">${t(first)} <span>${t(second)}</span></p></header>`;
export { view_heading };
