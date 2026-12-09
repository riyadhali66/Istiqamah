// Show/hide translation (2.8.0). One remembered preference for every dua and dhikr view.
// Translations are shown only from the licensed catalog fields; nothing is translated here.
import { session } from "./session.js?v=2.10.0";
import { t } from "./i18n.js?v=2.10.0";
import { esc } from "./utils.js?v=2.10.0";

const KEY = "istiqamah.showTranslation";
export function showTranslation() { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } }
function apply() { document.documentElement.classList.toggle("hide-tr", !showTranslation()); }

// The translation for an entry: the reader's language when the source has it, otherwise
// the English the source ships.
export function translationOf(e) {
  const own = session.lang !== "en" && session.lang !== "ar" ? e?.translations?.[session.lang] : "";
  return own ? { text: own, lang: session.lang } : e?.en ? { text: e.en, lang: "en" } : null;
}
export function translationBlock(e, cls = "") {
  const tr = translationOf(e);
  return tr
    ? `<p class="tr ${cls}" lang="${tr.lang}" dir="${tr.lang === "ur" ? "rtl" : "ltr"}">${esc(tr.text)}</p>`
    : `<small class="tr tr-missing subtle ${cls}">${t("No English translation in the licensed source for this one.")}</small>`;
}
export function translationToggle() {
  const on = showTranslation();
  return `<button type="button" class="linkbtn tr-toggle" data-tr-toggle aria-pressed="${on}">${t(on ? "Hide translation" : "Show translation")}</button>`;
}

document.addEventListener("click", (e) => {
  if (!e.target.closest?.("[data-tr-toggle]")) return;
  try { localStorage.setItem(KEY, showTranslation() ? "off" : "on"); } catch {}
  apply();
  const on = showTranslation();
  for (const b of document.querySelectorAll("[data-tr-toggle]")) { b.setAttribute("aria-pressed", String(on)); b.textContent = t(on ? "Hide translation" : "Show translation"); }
});
apply();
