import { earlierProgress } from "./tasbih.js?v=2.10.0";
import { t } from "../i18n.js?v=2.10.0";
import { session } from "../session.js?v=2.10.0";
import { adhkarService } from "../adhkar.js?v=2.10.0";
import { getDay } from "../records.js?v=2.10.0";
import { esc, icon } from "../utils.js?v=2.10.0";
import { speakButton } from "../read-aloud.js?v=2.10.0";
import { translationBlock } from "../translation-pref.js?v=2.10.0";
import { searchBox, searchEmpty } from "./dua-search-ui.js?v=2.10.0";

function view_reflections() {
  const earlier = earlierProgress(session.selectedDate);
  return (
    this.heading(t("Reflections"), "Your quiet reflection") +
    `<div class="tabs"><button class="tab ${session.adhkarTab === "morning" ? "active" : ""}" data-action="adhkar-tab" data-id="morning">${t("Morning adhkar")}</button><button class="tab ${session.adhkarTab === "evening" ? "active" : ""}" data-action="adhkar-tab" data-id="evening">${t("Evening adhkar")}</button></div>${searchBox("adhkar")}<section class="card" id="adhkar-list">${!adhkarService.list(session.adhkarTab).length ? `<p>${t("Download optional adhkar in Settings. Your saved counts are kept.")}</p><button class="btn secondary" data-action="nav" data-id="settings">${t("Settings")}</button>` : ""}${adhkarService
      .list(session.adhkarTab)
      .map((a, i) => {
        let val = adhkarService.count(session.adhkarTab, i);
        return `<article class="adhkar-item" data-search-id="${esc(a.id)}"><div class="row between adhkar-head"><span class="badge">${esc(t(a.categoryLabel || ""))}</span>${speakButton(a.id)}</div><p lang="ar" dir="rtl" class="quote">${esc(a.text)}</p>${translationBlock(a)}<span class="source" lang="ar">${esc(a.reference)}</span><details><summary>${t("Learn more")}</summary><p lang="ar" dir="rtl" style="font-family:Amiri;font-size:20px">${esc(a.description)}</p></details><div class="row between"><button class="btn ${val >= a.count ? "secondary" : ""}" data-dhikr-open="${esc(a.id)}" data-day="${session.selectedDate}" aria-label="${t("Open counter")}: ${val} / ${a.count}">${val >= a.count ? icon("check") : icon("plus")} ${val} / ${a.count}</button><button class="linkbtn" data-action="dhikr-reset" data-index="${i}">${t("Reset counter")}</button></div></article>`;
      })
      .join("")}${searchEmpty()}</section><small class="subtle">Seen Arabic · MIT</small>${earlier}`
  );
}
export { view_reflections };
