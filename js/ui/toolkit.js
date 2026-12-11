// Toolkit (2.15.0): one list of tools with their line icons, used by the Daily Toolkit grid
// on Today and the Toolkit page. Ramadan is seasonal on Today: shown during Ramadan and the
// three days before it (Hijri calendar, with the user's moon-sighting adjustment).
import { session } from "../session.js?v=2.16.1";
import { t } from "../i18n.js?v=2.16.1";
import { today, offsetDay } from "../dates.js?v=2.16.1";
import { hijri } from "../faith.js?v=2.16.1";
import { manzilCard } from "./manzil.js?v=2.16.1";

export const TOOLS = [
  ["manzil", "Manzil", "shield"],
  ["tasbih", "Tasbih", "tasbih"],
  ["qibla", "Qibla", "compass"],
  ["prayers", "Prayer log", "prayer"],
  ["duas", "Duas", "hands"],
  ["calendar", "Islamic calendar", "calendar"],
  ["skills", "Skills", "skills"],
  ["hifz", "Hifz", "hifz"],
  ["fasting", "Fasting", "fasting"],
  ["wealth", "Wealth", "wealth"],
  ["library", "Online library", "library"],
  ["words", "Word log", "words"],
];
const RAMADAN = ["ramadan", "Ramadan", "lantern"];
const KIDS = ["kids", "Kids Mode", "family"];

export function ramadanSeason(key = today()) {
  return [0, 1, 2, 3].some((n) => hijri(offsetDay(key, n))?.month === 9);
}
export function toolList({ dashboard = false } = {}) {
  const season = ramadanSeason();
  const list = [...(season ? [RAMADAN] : []), ...TOOLS];
  if (!dashboard && !season) list.push(RAMADAN); // always reachable on the Toolkit page (qada, Eid review)
  if (session.state.profile.kids > 0) list.push(KIDS);
  return list;
}
const svg = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

export function toolkitGrid() {
  return `<section class="card toolkit-card" id="daily-toolkit" aria-labelledby="toolkit-title"><div class="cardhead"><h2 class="dual" id="toolkit-title"><span>${t("Daily")}</span> <span class="muted">${t("toolkit")}</span></h2><button class="linkbtn" data-action="nav" data-id="tools">${t("All tools")}</button></div>${manzilCard()}<div class="tool-grid">${toolList({ dashboard: true }).filter(([id]) => id !== "manzil").map(([id, label, ic]) => `<button class="tool-tile ${id === "ramadan" ? "seasonal" : ""}" data-dash="tool" data-id="${id}"><span class="tool-icon">${svg(ic)}</span><span class="tool-name">${t(label)}</span></button>`).join("")}</div></section>`;
}
export function toolkitTabs() {
  return `<div class="tool-grid tool-tabs" role="navigation" aria-label="${t("Your toolkit")}">${toolList().map(([id, label, ic]) => `<button class="tool-tile ${session.tool === id ? "active" : ""}" data-action="tool" data-id="${id}" aria-pressed="${session.tool === id}" ${session.tool === id ? 'aria-current="true"' : ""}><span class="tool-icon">${svg(ic)}</span><span class="tool-name">${t(label)}</span></button>`).join("")}</div>`;
}
