import { session } from "../session.js?v=2.25.0";
import { t } from "../i18n.js?v=2.25.0";
import { moreHub, toolkitTabs } from "./toolkit.js?v=2.25.0";
import { view_manzil } from "./manzil.js?v=2.25.0";
import { view_quran } from "./quran.js?v=2.25.0";
import { view_pray_guide, view_hajj_umrah } from "./guides.js?v=2.25.0";

function view_tools() {
  if (!session.tool || session.tool === "more") return moreHub();
  if (["dhikr", "duas", "qada"].includes(session.tool)) {
    const title = { dhikr: "Dhikr", duas: "Duas", qada: "Qada tracker" }[session.tool];
    // 2.21.1: Dhikr and Duas open the Adab & best-times guide straight from their header.
    const guide = session.tool === "qada" ? "" : `<button class="btn secondary guide-pill" data-faith-action="guide" aria-haspopup="dialog"><svg class="icon" aria-hidden="true"><use href="#i-book"/></svg>${t("Guide / Adab")}</button>`;
    return `<div class="cardhead standalone-tool"><h1>${t(title)}</h1><div class="row tool-head-actions">${guide}<button class="linkbtn" data-dash="tool" data-id="more">← ${t("Worship")}</button></div></div>` + this.faith(session.tool);
  }
  return (
    `<div class="cardhead standalone-tool"><button class="linkbtn" data-dash="tool" data-id="more">← ${t("Worship")}</button></div>` +
    (
      {
        ramadan: () => this.ramadan(),
        manzil: () => view_manzil(),
        quran: () => view_quran(),
        "pray-guide": () => view_pray_guide(),
        "hajj-umrah": () => view_hajj_umrah(),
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
