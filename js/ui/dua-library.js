import { adhkarLibrary as library } from "../adhkar-library.js?v=2.31.2";
import { duaArtwork, duaTitle, TOPICS } from "../dua-topics.js?v=2.31.2";
import { t } from "../i18n.js?v=2.31.2";
import { playing, speakButton, stop } from "../read-aloud.js?v=2.31.2";
import { session } from "../session.js?v=2.31.2";
import { translationBlock } from "../translation-pref.js?v=2.31.2";
import { esc, toast } from "../utils.js?v=2.31.2";
import { render } from "./core.js?v=2.31.2";

const number = (n) => new Intl.NumberFormat(session.lang).format(n);
const title = (entry) => esc(duaTitle(entry, session.lang));
const labelFor = (entry) => t(entry.categoryLabel || "");

function artwork(name, className) {
  if (["mosque", "travel-dua", "food-dua", "supplication"].includes(name)) {
    return `<span class="${className} dua-art-sprite" data-art="${name}" aria-hidden="true"></span>`;
  }
  return `<img class="${className}" src="assets/guides-3d/${name}.webp" alt="" loading="lazy" decoding="async">`;
}

function subjectCard(action, id, label, art) {
  return `<button type="button" class="dua-subject" data-library-nav="${action}" data-topic="${id}">
    ${artwork(art, "dua-subject-art")}
    <span class="dua-subject-label"><span>${esc(t(label))}</span><span class="dua-next" aria-hidden="true">›</span></span>
  </button>`;
}

export function duaCards(entries, scope) {
  return `<div class="dua-picks">${entries.map((entry) => duaCard(entry, scope)).join("")}</div>`;
}

function duaCard(entry, scope) {
  const id = esc(entry.id);
  const saved = session.state.adhkarPrefs.favorites.includes(entry.id);
  const count = library.count(entry);
  const target = library.target(entry);
  const location = `<small>${esc(labelFor(entry))}</small>`;
  const source = entry.provenance?.dataset || "";
  const detail = session.lang === "ml" && entry.descriptionMl ? entry.descriptionMl : entry.description;
  const showRepetition = entry.reportedRepetition && !entry.count && !entry.needsSourceReview;
  return `<details class="dua-pick" data-library-entry="${id}" ${session.duaOpen?.[scope] === entry.id ? "open" : ""}>
    <summary>${artwork(duaArtwork(entry), "dua-pick-image")}<span class="dua-pick-label">${location}<strong>${title(entry)}</strong></span>
      ${target ? `<span class="dua-reps"><bdi>${scope === "dhikr" ? `${number(count)} / ` : ""}${number(target)}${scope === "dhikr" ? "" : "×"}</bdi></span>` : ""}
      <span class="dua-next" aria-hidden="true">›</span>
    </summary>
    <div class="dua-pick-body dua-reader">
      <div class="dua-reader-top">
        ${target && count >= target ? `<span class="dua-done">${t("Completed")} <span aria-hidden="true">✓</span></span>` : `<span class="dua-reader-place">${esc(labelFor(entry))}</span>`}
        <button class="iconbtn dua-mark" data-faith-action="dua-bookmark" data-id="${id}" aria-pressed="${saved}" aria-label="${t(saved ? "Remove bookmark" : "Bookmark")}"><span class="sr-only">${t(saved ? "Remove bookmark" : "Bookmark")}</span><svg class="icon" aria-hidden="true"><use href="#i-bookmark"></use></svg></button>
        <details class="dua-more"><summary aria-label="${t("More")}">•••</summary>
          <div class="dua-more-menu">
            <button class="linkbtn" data-dhikr-open="${id}">${t("Open counter")}</button>
            ${scope === "duas" ? `<button class="linkbtn" data-faith-action="dua-tasbih" data-id="${id}">${t("Count in Tasbih")}</button>` : ""}
            <button class="linkbtn" data-dua-reset="${id}">${t("Reset read counter")}</button>
            <button class="linkbtn" data-dua-share="${id}">${t("Share")}</button>
          </div>
        </details>
      </div>
      <p class="quote dua-arabic" lang="ar" dir="rtl">${esc(entry.text)}</p>
      ${entry.transliteration && session.lang !== "ar" ? `<p class="dua-transliteration" dir="ltr">${esc(entry.transliteration)}</p>` : ""}
      ${session.lang === "ar" ? "" : translationBlock(entry)}
      ${entry.reference ? `<p class="dua-ref">${esc(entry.reference)}</p>` : ""}
      ${(detail && !entry.needsSourceReview) || showRepetition || source ? `<details class="dua-citation"><summary>${t("Source reference")}</summary>
        ${source ? `<small>${esc(source)}</small>` : ""}
        ${detail && !entry.needsSourceReview ? `<p>${esc(detail)}</p>` : ""}
        ${showRepetition ? `<p>${esc(entry.reportedRepetition)}</p>` : ""}
      </details>` : ""}
      <div class="dua-reader-actions">
        ${speakButton(entry.id, "dua-listen").replace("<button ", `<button data-label="${esc(t("Listen"))}" `)}
        <button type="button" class="btn dua-tap" data-dua-count="${id}"><span aria-hidden="true">✓</span> <bdi>${number(count)}${target ? ` / ${number(target)}` : ""}</bdi> ${t((target || count) === 1 ? "time" : "times")}</button>
      </div>
      <div class="dua-step-row">
        <button type="button" class="linkbtn" data-dua-step="-1">‹ ${t("Previous")}</button>
        <button type="button" class="linkbtn" data-dua-step="1">${t("Next")} ›</button>
      </div>
    </div>
  </details>`;
}

export function libraryBrowse(scope) {
  const path = session.duaLibraryPath?.[scope];
  const category = TOPICS.find(({ id }) => id === path?.category);
  const topic = category?.children.find(([id]) => id === path?.topic);
  if (!category) {
    return `<section class="dua-browse-level">
      <h2>${t("Categories")}</h2>
      <div class="dua-subjects">${TOPICS.map(({ id, label, art }) => subjectCard("category", id, label, art)).join("")}</div>
    </section>`;
  }
  const label = topic?.[1] || category.label;
  const back = topic ? category.label : "Categories";
  return `<section class="dua-browse-level">
    <button type="button" class="linkbtn dua-back" data-library-nav="back"><span aria-hidden="true">‹</span> ${esc(t(back))}</button>
    ${topic ? `<div class="dua-topic-hero">${artwork(topic[2], "dua-topic-image")}<h2>${esc(t(label))}</h2></div>
      ${duaCards(library.list(topic[0]), scope)}`
    : `<h2>${esc(t(label))}</h2><div class="dua-subjects">${category.children.map(([id, child, art]) => subjectCard("topic", id, child, art)).join("")}</div>`}
  </section>`;
}

export function libraryKeywords(entry) {
  const contexts = entry.contexts || [];
  return TOPICS.flatMap(({ label, children }) => children.filter(([id]) => contexts.includes(id))
    .map(([, child]) => `${label} ${t(label)} ${child} ${t(child)}`)).join(" ");
}

document.addEventListener("click", (event) => {
  const button = event.target.closest?.("[data-library-nav]");
  const scope = session.tool;
  if (!button || (scope !== "duas" && scope !== "dhikr")) return;
  const paths = session.duaLibraryPath || {};
  const path = paths[scope] || {};
  const { libraryNav: action, topic } = button.dataset;
  let next = path.topic ? { category: path.category } : null;
  if (action === "category") next = { category: topic };
  if (action === "topic") next = { category: path.category, topic };
  session.duaLibraryPath = { ...paths, [scope]: next };
  (session.duaOpen ??= {})[scope] = null;
  render();
  const primary = document.querySelector(".dua-browse-level h2");
  primary?.setAttribute("tabindex", "-1");
  primary?.focus({ preventScroll: true });
  primary?.scrollIntoView({ block: "nearest" });
});

document.addEventListener("toggle", (event) => {
  const details = event.target;
  if (!details.matches?.("details[data-library-entry]") || !details.isConnected) return;
  const scope = session.tool;
  const selection = session.duaOpen ??= {};
  if (details.open) selection[scope] = details.dataset.libraryEntry;
  else {
    if (selection[scope] === details.dataset.libraryEntry) selection[scope] = null;
    if (playing() === details.dataset.libraryEntry) stop();
  }
}, true);

// 2.31.0: dua reader actions: tap to count, reset, share, previous / next.
document.addEventListener("click", async (event) => {
  const el = event.target.closest?.("[data-dua-count],[data-dua-reset],[data-dua-share],[data-dua-step]");
  if (!el) return;
  const card = el.closest("details[data-library-entry]");
  if (el.dataset.duaStep) {
    const list = [...card.parentElement.querySelectorAll(":scope > details[data-library-entry]")];
    const next = list[list.indexOf(card) + Number(el.dataset.duaStep)];
    if (!next) return;
    card.open = false; next.open = true;
    next.scrollIntoView({ block: "start" });
    return;
  }
  const entry = library.resolve(el.dataset.duaCount || el.dataset.duaReset || el.dataset.duaShare);
  if (!entry) return;
  if (el.dataset.duaCount) { library.set(entry, library.count(entry) + 1); return render(); }
  if (el.dataset.duaReset) { library.set(entry, 0); return render(); }
  const text = [duaTitle(entry, session.lang), entry.text, entry.en, entry.reference].filter(Boolean).join("\n\n");
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast(t("Copied")); }
  } catch { /* share sheet dismissed */ }
});

// 2.31.1: Escape closes the full-screen dua, like Back.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
  const open = document.querySelector("details.dua-pick[open]");
  if (open) { open.open = false; event.preventDefault(); }
});
