import { earlierProgress } from "./tasbih.js?v=2.13.0";
import { t } from "../i18n.js?v=2.13.0";
import { session } from "../session.js?v=2.13.0";
import { adhkarService } from "../adhkar.js?v=2.13.0";
import { getDay } from "../records.js?v=2.13.0";
import { $, esc, icon } from "../utils.js?v=2.13.0";
import { modal, render } from "./core.js?v=2.13.0";
import { speakButton } from "../read-aloud.js?v=2.13.0";
import { translationBlock } from "../translation-pref.js?v=2.13.0";
import { searchBox, searchEmpty } from "./dua-search-ui.js?v=2.13.0";

// Personal writing (2.11.0): the same day record as Today's "Your quiet reflection".
const PROMPTS = [["well", "What went well?", "Write one small win from today…"], ["improve", "What to fix tomorrow?", "One gentle change for tomorrow…"], ["grateful", "3 things I am grateful for", "A person, a moment, a mercy…"]];
const dayLabel = (k) => new Intl.DateTimeFormat(session.lang === "ar" ? "ar-EG" : session.lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(k + "T12:00:00"));
function writingCard() {
  const j = getDay().journal || {}, written = PROMPTS.filter(([k]) => (j[k] || "").trim());
  return `<section class="card writing-card" id="your-writing" aria-labelledby="writing-heading"><div class="cardhead"><h2 class="dual" id="writing-heading"><span>${t("Your writing")}</span> <span class="muted">${esc(dayLabel(session.selectedDate))}</span></h2></div>${written.length ? `<dl class="writing-list">${written.map(([k, l]) => `<div><dt>${t(l)}</dt><dd>${esc(j[k])}</dd></div>`).join("")}</dl>` : `<p class="muted">${t("Nothing written for this day yet. A few honest words are enough.")}</p>`}<button class="btn" data-reflect-write>${icon("pen")} ${t(written.length ? "Edit your reflection" : "Write a reflection")}</button></section>`;
}
export function openReflectionEditor() {
  const j = getDay().journal || {};
  modal("Your quiet reflection", `<p class="muted">${esc(dayLabel(session.selectedDate))}</p><div class="journal-grid">${PROMPTS.map(([k, l, ph]) => `<div><label for="rj-${k}">${t(l)}</label><textarea id="rj-${k}" data-journal="${k}" rows="3" maxlength="5000" placeholder="${t(ph)}">${esc(j[k] || "")}</textarea></div>`).join("")}</div><div class="row between section-gap"><small class="subtle">${icon("lock")} ${t("Saved on this device")}</small><button class="btn" data-action="close-modal">${t("Done")}</button></div>`);
  $("#modal").classList.add("sheet-modal", "reflect-editor");
  setTimeout(() => $("#rj-well")?.focus({ preventScroll: true }), 220);
}
document.addEventListener("click", (e) => { if (e.target.closest?.("[data-reflect-write]")) openReflectionEditor(); });
document.addEventListener("close", (e) => { if (e.target.id === "modal" && e.target.classList.contains("reflect-editor")) { e.target.classList.remove("reflect-editor"); if (session.page === "reflections") render(); } }, true);

function view_reflections() {
  const earlier = earlierProgress(session.selectedDate);
  return (
    this.heading(t("Reflections"), "Your quiet reflection") +
    writingCard() +
    `<h2 class="section-title dual" id="adhkar-heading"><span>${t("Adhkar")}</span> <span class="muted">${t("morning and evening")}</span></h2><div class="tabs"><button class="tab ${session.adhkarTab === "morning" ? "active" : ""}" data-action="adhkar-tab" data-id="morning">${t("Morning adhkar")}</button><button class="tab ${session.adhkarTab === "evening" ? "active" : ""}" data-action="adhkar-tab" data-id="evening">${t("Evening adhkar")}</button></div>${searchBox("adhkar")}<section class="card" id="adhkar-list">${!adhkarService.list(session.adhkarTab).length ? `<p>${t("Download optional adhkar in Settings. Your saved counts are kept.")}</p><button class="btn secondary" data-action="nav" data-id="settings">${t("Settings")}</button>` : ""}${adhkarService
      .list(session.adhkarTab)
      .map((a, i) => {
        let val = adhkarService.count(session.adhkarTab, i);
        return `<article class="adhkar-item" data-search-id="${esc(a.id)}"><div class="row between adhkar-head"><span class="badge">${esc(t(a.categoryLabel || ""))}</span>${speakButton(a.id)}</div><p lang="ar" dir="rtl" class="quote">${esc(a.text)}</p>${translationBlock(a)}<span class="source" lang="ar">${esc(a.reference)}</span><details><summary>${t("Learn more")}</summary><p lang="ar" dir="rtl" style="font-family:Amiri;font-size:20px">${esc(a.description)}</p></details><div class="row between"><button class="btn ${val >= a.count ? "secondary" : ""}" data-dhikr-open="${esc(a.id)}" data-day="${session.selectedDate}" aria-label="${t("Open counter")}: ${val} / ${a.count}">${val >= a.count ? icon("check") : icon("plus")} ${val} / ${a.count}</button><button class="linkbtn" data-action="dhikr-reset" data-index="${i}">${t("Reset counter")}</button></div></article>`;
      })
      .join("")}${searchEmpty()}</section><small class="subtle">Seen Arabic · MIT</small>${earlier}`
  );
}
export { view_reflections };
