import { t } from "../i18n.js?v=2.22.0";
import { session } from "../session.js?v=2.22.0";
import { icon } from "../utils.js?v=2.22.0";
import "./reminder-sheet.js?v=2.22.0";
import "./search.js?v=2.22.0";

function view_top() {
  return `<header class="topbar"><div class="breadcrumb"><span class="muted">${t("Your daily companion")}</span><span>\uFF0F</span><span>${t({ today: "Today", progress: "Progress", tools: "Worship", reflections: "Reflections", settings: "Settings" }[session.page])}</span></div><button type="button" class="brand mobile-brand home-link" data-action="nav" data-id="today" aria-label="Istiqamah, ${t("Today")}"><span class="brandmark logo-mark"><img src="brand-mark.png" alt="" width="40" height="40" decoding="async"></span>Istiqamah</button><div class="top-actions"><button type="button" class="search-pill" data-search-open aria-haspopup="dialog" aria-label="${t("Search adhkar, duas, Manzil, or habits...")}">${icon("search")}<span>${t("Search")}</span></button><span class="today-label eyebrow">${t("One small step, a little closer.")}</span><button class="iconbtn" data-action="theme" aria-label="${t("Theme")}">${icon(session.state.settings.theme === "dark" ? "sun" : "moon")}</button><button class="iconbtn" data-reminders-open aria-haspopup="dialog" aria-label="${t("Choose your reminders")}">${icon("bell")}</button></div></header>`;
}
export { view_top };
