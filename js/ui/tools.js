import { session } from "../session.js?v=2.20.0";
import { t } from "../i18n.js?v=2.20.0";
import { toolkitTabs } from "./toolkit.js?v=2.20.0";
import { view_manzil } from "./manzil.js?v=2.20.0";
import { view_quran } from "./quran.js?v=2.20.0";

function view_tools() {
  return (
    this.heading(
      t("Your toolkit"),
      "Steadfast habits. Prophetic rhythm. Lasting transformation.",
    ) +
    toolkitTabs() +
    (
      {
        ramadan: () => this.ramadan(),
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
        duas: () => this.faith("duas"),
        library: () => this.library(),
      }[session.tool] || (() => this.tasbih())
    )()
  );
}
export { view_tools };
