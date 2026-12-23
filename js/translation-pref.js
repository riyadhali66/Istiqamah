// Translation language for every dua and dhikr view (2.14.0; replaces the 2.8.0 show/hide link).
// A small pill: each language that the licensed sources actually provide, plus "Arabic only".
// The choice is remembered on this device (localStorage) and survives reloads and navigation.
// Translations are shown only from the licensed catalog fields; nothing is translated here.
import { session } from "./session.js?v=2.34.0";
import { t } from "./i18n.js?v=2.34.0";
import { esc } from "./utils.js?v=2.34.0";
import { adhkarLibrary } from "./adhkar-library.js?v=2.34.0";

export const LANG_KEY = "istiqamah.adhkarLang";
const LEGACY_KEY = "istiqamah.showTranslation";
const NAMES = { en: "English", ml: "മലയാളം", ur: "اردو", hi: "हिन्दी", ar: "العربية" };

// Languages with licensed translations in the bundled catalog (English always ships).
export function translationLanguages() {
  const set = new Set(["en"]);
  for (const e of adhkarLibrary.entries) for (const [l, v] of Object.entries(e.translations || {})) if (v) set.add(l);
  return [...set].filter((l) => NAMES[l] && l !== "ar");
}
export function translationLang() {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === "none" || translationLanguages().includes(v)) return v;
    if (localStorage.getItem(LEGACY_KEY) === "off") return "none"; // keep the 2.8–2.13 choice
  } catch {}
  // 2.31.2: with no saved choice, follow the app language where the sources provide it.
  return translationLanguages().includes(session.lang) ? session.lang : "en";
}
export const showTranslation = () => translationLang() !== "none";
function apply() { document.documentElement.classList.toggle("hide-tr", !showTranslation()); }

// The translation for an entry in the chosen language; English when the source has no
// translation in that language.
export function translationOf(e) {
  const l = translationLang();
  const own = l !== "none" && l !== "en" ? e?.translations?.[l] : "";
  return own ? { text: own, lang: l } : e?.en ? { text: e.en, lang: "en" } : null;
}
export function translationBlock(e, cls = "") {
  const tr = translationOf(e);
  return tr
    ? `<p class="tr ${cls}" lang="${tr.lang}" dir="${tr.lang === "ur" ? "rtl" : "ltr"}">${esc(tr.text)}</p>`
    : `<small class="tr tr-missing subtle ${cls}">${t("No English translation in the licensed source for this one.")}</small>`;
}
export function translationToggle() {
  const cur = translationLang();
  const opts = [...translationLanguages().map((l) => [l, NAMES[l]]), ["none", t("Arabic only")]];
  return `<div class="tr-pill" role="radiogroup" aria-label="${t("Translation")}">${opts.map(([v, label]) => `<button type="button" role="radio" data-tr-lang="${v}" aria-checked="${cur === v}" ${v !== "none" ? `lang="${v}"` : ""}>${esc(label)}</button>`).join("")}</div>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-tr-lang]");
  if (!b) return;
  const v = b.dataset.trLang;
  if (v === translationLang()) return;
  try { localStorage.setItem(LANG_KEY, v); } catch {}
  apply();
  for (const x of document.querySelectorAll("[data-tr-lang]")) x.setAttribute("aria-checked", String(x.dataset.trLang === v));
  // A different language changes the text itself, so redraw (open dialogs keep their own text).
  if (v !== "none") import("./ui/core.js?v=2.34.0").then((m) => m.render()).catch(() => {});
});
apply();
