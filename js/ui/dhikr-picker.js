// Choose dhikr (2.13.0): one bottom sheet in place of the two native dropdowns.
// Search (Arabic with or without harakat, the source's translation, category), category chips,
// and a card per dhikr: its occasion (the source's category), the prescribed count, a clean
// one-line Arabic preview and the start of the licensed translation. The preview only drops the
// book's display brackets (( )) and { } and is shortened at a word boundary; the full text is
// unchanged everywhere else. Nothing here writes, translates or paraphrases religious text.
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.22.0";
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { storage } from "../storage.js?v=2.22.0";
import { tierFor, themeFor } from "../dhikr-model.js?v=2.22.0";
import { translationOf } from "../translation-pref.js?v=2.22.0";
import { openDialog, render } from "./core.js?v=2.22.0";

const SCENES = { sleep: "Sleep", morning: "Morning", forgiveness: "Forgiveness", rizq: "Rizq" };
const num = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);

// Display-only preview: no (( )) or { } book brackets, whitespace collapsed, cut at a word.
export function previewArabic(text, max = 110) {
  const clean = String(text).replace(/\(\(|\)\)|[{}]/g, "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max), sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s،,.]+$/, "") + "…";
}

function categories() {
  return [["all", "All adhkar"], ["favorites", "Favorites"], ...new Map(library.entries.map((e) => [e.category, e.categoryLabel]))];
}

function card(e, current) {
  const scene = tierFor(e) === "detailed" ? themeFor(e) : "";
  const tr = session.lang === "ar" ? null : translationOf(e);
  const fav = session.state.adhkarPrefs.favorites.includes(e.id);
  return `<li><button type="button" class="pick-card ${e.id === current ? "current" : ""}" data-pick="${esc(e.id)}" ${e.id === current ? 'aria-current="true"' : ""}>
<span class="pick-top"><span class="pick-occasion">${esc(t(e.categoryLabel || ""))}${fav ? ' <span class="pick-fav" aria-label="' + t("Favorites") + '">★</span>' : ""}</span><span class="pick-meta">${scene ? `<span class="pick-scene scene-${scene}"><i aria-hidden="true"></i>${t(SCENES[scene])}</span>` : ""}${e.count ? `<span class="pick-count"><bdi dir="ltr">${num(e.count)}×</bdi></span>` : `<span class="pick-count open">${library.target(e) ? `${t("Your goal")} · <bdi dir="ltr">${num(library.target(e))}</bdi>` : t("Your goal")}</span>`}</span></span>
${e.category === "tarefe-night" ? `<span class="pick-when">☾ ${t("Recited after sunset")}</span>` : ""}<span class="pick-ar" lang="ar" dir="rtl">${esc(previewArabic(e.text))}</span>
${tr ? `<span class="pick-tr" lang="${tr.lang}" dir="${tr.lang === "ur" ? "rtl" : "ltr"}">${esc(tr.text)}</span>` : session.lang === "ar" ? "" : `<span class="pick-tr none">${t("Arabic only in the source")}</span>`}</button></li>`;
}

function listHtml() {
  const list = library.filtered(), current = session.state.adhkarPrefs.selected;
  return list.length ? list.map((e) => card(e, current)).join("") : `<li class="pick-empty" role="status">${t("No matching adhkar")}</li>`;
}

function chipsHtml() {
  const cat = session.state.adhkarPrefs.category;
  return categories().map(([id, label]) => `<button type="button" class="chip pick-chip" data-pick-cat="${esc(id)}" aria-pressed="${cat === id}">${t(label)}</button>`).join("");
}

function dialog() {
  let d = document.querySelector("#dhikr-picker");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "dhikr-picker";
    d.className = "pick-sheet";
    d.setAttribute("aria-labelledby", "pick-title");
    document.body.append(d);
    d.addEventListener("close", () => { d.innerHTML = ""; returnTo?.focus?.({ preventScroll: true }); returnTo = null; });
    d.addEventListener("click", onClick);
    d.addEventListener("input", onInput);
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // tap outside the sheet
  }
  return d;
}

let returnTo = null;
export function openPicker(from) {
  const d = dialog(), p = session.state.adhkarPrefs;
  returnTo = from || document.activeElement;
  d.innerHTML = `<div class="pick-head"><span class="pick-handle" aria-hidden="true"></span><div class="row between"><h2 id="pick-title">${t("Choose dhikr")}</h2><button type="button" class="iconbtn" data-pick-close aria-label="${t("Close")}">×</button></div>
<label class="sr-only" for="dhikr-search">${t("Search adhkar")}</label><input id="dhikr-search" type="search" maxlength="200" placeholder="${t("Search adhkar")}" value="${esc(p.search)}" autocomplete="off">
<div class="pick-chips" role="group" aria-label="${t("Category")}" data-noswipe>${chipsHtml()}</div></div>
<ul class="pick-list" id="pick-list" data-noswipe>${listHtml()}</ul>`;
  openDialog(d);
  const cur = d.querySelector(".pick-card.current") || d.querySelector(".pick-card");
  cur?.scrollIntoView({ block: "center" });
  (cur || d.querySelector("[data-pick-close]"))?.focus({ preventScroll: true });
}

function refresh() {
  const d = document.querySelector("#dhikr-picker");
  if (!d?.open) return;
  d.querySelector("#pick-list").innerHTML = listHtml();
  d.querySelector(".pick-chips").innerHTML = chipsHtml();
}

function onInput(e) {
  if (e.target.id !== "dhikr-search" || e.isComposing) return;
  session.state.adhkarPrefs.search = e.target.value;
  storage.save(); refresh();
  e.target.closest("dialog").querySelector("#pick-list").scrollTop = 0;
}

function onClick(e) {
  const d = e.currentTarget;
  if (e.target.closest("[data-pick-close]")) return d.close();
  const chip = e.target.closest("[data-pick-cat]");
  if (chip) {
    session.state.adhkarPrefs.category = chip.dataset.pickCat;
    storage.save(); refresh();
    d.querySelector(`[data-pick-cat="${chip.dataset.pickCat}"]`)?.focus({ preventScroll: true });
    d.querySelector("#pick-list").scrollTop = 0;
    return;
  }
  const pick = e.target.closest("[data-pick]");
  if (pick) {
    session.state.adhkarPrefs.selected = pick.dataset.pick;
    session.tasbihConfirmReset = false;
    returnTo = null;
    storage.save(); d.close(); render();
    document.querySelector("[data-tasbih-change]")?.focus({ preventScroll: true });
  }
}

document.addEventListener("click", (e) => {
  const opener = e.target.closest?.("[data-picker-open]");
  if (opener) { e.preventDefault(); openPicker(opener); }
});
