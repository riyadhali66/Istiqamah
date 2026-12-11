import { session } from "../session.js?v=2.14.0";
import { t } from "../i18n.js?v=2.14.0";

function view_tools() {
  let tabs = [
    ["ramadan", "Ramadan"],
    ["tasbih", "Tasbih"],
    ["skills", "Skills"],
    ["qibla", "Qibla"],
    ["prayers", "Prayer log"],
    ["hifz", "Hifz"],
    ["calendar", "Islamic calendar"],
    ["duas", "Duas"],
    ["library", "Online library"],
    ["wealth", "Wealth"],
    ["fasting", "Fasting"],
    ["words", "Word log"],
    ...(session.state.profile.kids > 0 ? [["kids", "Kids Mode"]] : []),
  ];
  return (
    this.heading(
      t("Your toolkit"),
      "Small deeds. Every day. Limitless results.",
    ) +
    `<div class="tabs">${tabs.map(([id, title]) => `<button class="tab ${session.tool === id ? "active" : ""}" data-action="tool" data-id="${id}" aria-pressed="${session.tool === id}" ${session.tool === id ? 'aria-current="true"' : ""}>${t(title)}</button>`).join("")}</div>` +
    (
      {
        ramadan: () => this.ramadan(),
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
