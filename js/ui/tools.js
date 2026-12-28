import { lead } from "./heading.js?v=2.46.0";
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { moreHub, toolkitTabs } from "./toolkit.js?v=2.46.0";
import { view_manzil } from "./manzil.js?v=2.46.0";
import { view_quran } from "./quran.js?v=2.46.0";

import { bookView } from "./book.js?v=2.46.0";
import { view_after_salah } from "./after-salah.js?v=2.46.0";
import { view_tahajjud } from "./tahajjud.js?v=2.46.0";
import { view_routine } from "./routine.js?v=2.46.0";

function view_tools() {
  if (["wudu", "salah", "umrah", "hajj"].includes(session.tool)) return bookView();
  if (!session.tool || session.tool === "more") return moreHub();
  if (["dhikr", "duas", "qada"].includes(session.tool)) {
    const title = { dhikr: "Dhikr", duas: "Duas", qada: "Qada tracker" }[session.tool];
    // 2.21.1: Dhikr and Duas open the Adab & best-times guide straight from their header.
    const guide = session.tool === "qada" ? "" : `<button class="btn secondary guide-pill" data-faith-action="guide" aria-haspopup="dialog"><svg class="icon" aria-hidden="true"><use href="#i-book"/></svg>${t("Guide / Adab")}</button>`;
    const back = `<button class="linkbtn" data-dash="tool" data-id="more"><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("Worship")}</button>`;
    if (session.tool === "qada") return `<div class="cardhead standalone-tool"><h1>${t(title)}</h1><div class="row tool-head-actions">${back}</div></div>` + this.faith(session.tool);
    const words = session.tool === "duas" ? ["For every moment,", "words to ask with."] : ["A few words,", "said with care."];
    return `<div class="cardhead standalone-tool lead-bar">${back}<div class="row tool-head-actions">${guide}</div></div>${lead(t(title), ...words)}` + this.faith(session.tool);
  }
  return (
    `<div class="cardhead standalone-tool"><button class="linkbtn" data-dash="tool" data-id="more"><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("Worship")}</button></div>` +
    (
      {
        ramadan: () => this.ramadan(),
        routine: () => view_routine(),
        "after-salah": () => view_after_salah(),
        tahajjud: () => view_tahajjud(),
        manzil: () => view_manzil(),
        quran: () => view_quran(),
        tasbih: () => this.tasbih(),
        skills: () => this.skills(),
        wealth: () => this.wealth(),
        fasting: () => this.fasting(),
        words: () => this.words(),
        kids: () => this.kids(),
        qibla: () => this.faith("qibla"),
        prayers: () => this.faith("prayers"),
        hifz: () => this.faith("hifz"),
        calendar: () => this.faith("calendar"),
        library: () => this.library(),
      }[session.tool] || (() => this.tasbih())
    )()
  );
}
export { view_tools };
