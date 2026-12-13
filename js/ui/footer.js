import { t } from "../i18n.js?v=2.22.0";
import { icon } from "../utils.js?v=2.22.0";

function view_footer() {
  return `<footer class="footer"><span>Istiqamah 2.22.0</span><span>${t("Steadfast habits. Prophetic rhythm. Lasting transformation.")}</span><span class="footer-sub">${t("Transform your daily life through consistent, intentional deeds.")}</span><span>${icon("lock").replace('class="icon"', 'class="icon" style="width:10px;height:10px;vertical-align:middle"')} ${t("Saved on this device")} \xB7 <button data-action="nav" data-id="settings">${t("Privacy")}</button></span></footer>`;
}
export { view_footer };
