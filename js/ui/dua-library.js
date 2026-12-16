import { adhkarLibrary as library } from "../adhkar-library.js?v=2.29.0";
import { duaArtwork, duaTitle, TOPICS } from "../dua-topics.js?v=2.29.0";
import { t } from "../i18n.js?v=2.29.0";
import { playing, speakButton, stop } from "../read-aloud.js?v=2.29.0";
import { session } from "../session.js?v=2.29.0";
import { translationBlock } from "../translation-pref.js?v=2.29.0";
import { esc } from "../utils.js?v=2.29.0";
import { render } from "./core.js?v=2.29.0";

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
    <div class="dua-pick-body">
      <p class="quote dua-arabic" lang="ar" dir="rtl">${esc(entry.text)}</p>
      ${entry.transliteration && session.lang !== "ar" ? `<p class="dua-transliteration" dir="ltr">${esc(entry.transliteration)}</p>` : ""}
      ${session.lang === "ar" ? "" : translationBlock(entry)}
      <div class="row wrap">
        <button class="btn ${scope === "dhikr" ? "" : "secondary"}" data-dhikr-open="${id}">${t("Open counter")}</button>
        ${scope === "duas" ? `<button class="linkbtn" data-faith-action="dua-tasbih" data-id="${id}">${t("Count in Tasbih")}</button>` : ""}
        ${speakButton(entry.id)}
        <button class="linkbtn" data-faith-action="dua-bookmark" data-id="${id}" aria-pressed="${saved}">${t(saved ? "Remove bookmark" : "Bookmark")}</button>
      </div>
      ${entry.reference ? `<details class="dua-citation"><summary>${t("Source reference")}</summary>
        <p>${esc(entry.reference)}</p>
        ${source ? `<small>${esc(source)}</small>` : ""}
        ${detail && !entry.needsSourceReview ? `<p>${esc(detail)}</p>` : ""}
        ${showRepetition ? `<p>${esc(entry.reportedRepetition)}</p>` : ""}
      </details>` : ""}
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
