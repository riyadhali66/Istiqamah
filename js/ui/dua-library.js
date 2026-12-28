import { adhkarLibrary as library } from "../adhkar-library.js?v=2.46.0";
import { DHIKR_SETS, duaTitle, topicLabel, TOPICS } from "../dua-topics.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { playing, speakButton, stop } from "../read-aloud.js?v=2.46.0";
import { session } from "../session.js?v=2.46.0";
import { translationBlock } from "../translation-pref.js?v=2.46.0";
import { esc, toast } from "../utils.js?v=2.46.0";
import { dhikrPeriod } from "./daily-dhikr.js?v=2.46.0";
import { countNote } from "../count-note.js?v=2.46.0";
import { dhikrLink } from "./after-salah.js?v=2.46.0";
import { render } from "./core.js?v=2.46.0";
import { scene } from "./art.js?v=2.46.0";
import { topicArt } from "./art-topics.js?v=2.46.0";

const number = (n) => new Intl.NumberFormat(session.lang).format(n);
const title = (entry) => esc(duaTitle(entry, session.lang));
const labelFor = (entry) => t(entry.categoryLabel || "");

function topicTile([id, label]) {
  return `<button type="button" class="topic-tile art-tile" data-library-nav="topic" data-topic="${id}">
    ${topicArt(id)}<span class="topic-name">${esc(t(label))}</span><small>${number(library.list(id).length)}</small>
  </button>`;
}

export function duaCards(entries, scope) {
  return `<div class="dua-picks">${entries.map((entry, i) => duaCard(entry, scope, i)).join("")}</div>`;
}

function duaCard(entry, scope, i) {
  const id = esc(entry.id);
  const saved = session.state.adhkarPrefs.favorites.includes(entry.id);
  const count = library.count(entry);
  const target = library.target(entry);
  const location = `<small>${esc(labelFor(entry))}</small>`;
  const source = entry.provenance?.dataset || "";
  const detail = session.lang === "ml" && entry.descriptionMl ? entry.descriptionMl : entry.description;
  const showRepetition = entry.reportedRepetition && !entry.count && !entry.needsSourceReview;
  return `<details class="dua-pick" data-library-entry="${id}" ${session.duaOpen?.[scope] === entry.id ? "open" : ""}>
    <summary><span class="dua-no ${count >= (target || 1) ? "done" : ""}" aria-hidden="true">${count >= (target || 1) ? '<svg class="icon"><use href="#i-check"/></svg>' : number(i + 1)}</span><span class="dua-pick-label">${location}<strong>${title(entry)}</strong></span>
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
            <button class="linkbtn" data-col-add="${id}">${t("Add to collection")}</button>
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
      ${countNote(entry)}
      <div class="dua-step-row">
        <button type="button" class="linkbtn" data-dua-step="-1">‹ ${t("Previous")}</button>
        <button type="button" class="linkbtn" data-dua-step="1">${t("Next")} ›</button>
      </div>
    </div>
  </details>`;
}

// How many readings of a set reached their count today (readings without a count need one).
export function setProgress(id) {
  const list = library.list(id), done = list.filter((e) => library.count(e) >= (library.target(e) || 1)).length;
  return { list, done, total: list.length };
}
const progressText = ({ done, total }) => t("{done} of {total}").replace("{done}", number(done)).replace("{total}", number(total));
function ring({ done, total }) {
  const r = 17, c = 2 * Math.PI * r;
  return `<svg class="set-ring ${total && done >= total ? "full" : ""}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}"/>${done ? `<circle class="bar" cx="20" cy="20" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - done / total)).toFixed(1)}"/>` : ""}${total && done >= total ? '<path d="m13.500 20.500 4.500 4.500 8.500-9.500"/>' : ""}</svg>`;
}
const startLabel = (p) => t(!p.done ? "Start" : p.done < p.total ? "Continue" : "Read again");

// The set for this time of day, large, with one button that opens the next unfinished reading.
function nowCard() {
  const id = dhikrPeriod(), p = setProgress(id);
  return `<section class="now-set art-tile" aria-labelledby="now-set-title">${scene(id === "morning" ? "morning" : "maghrib")}<span class="now-set-badge">${t("Now")}</span>
    <div class="now-set-text"><div><h2 id="now-set-title">${esc(t(topicLabel(id)))}</h2><p>${progressText(p)}</p></div>
    <button type="button" class="btn" data-set-start="${id}">${startLabel(p)}</button></div></section>`;
}

function topicView(id, back, scope) {
  const p = setProgress(id);
  return `<section class="dua-browse-level">
    <button type="button" class="linkbtn dua-back" data-library-nav="back"><span aria-hidden="true">‹</span> ${esc(t(back))}</button>
    <div class="dua-topic-hero"><span class="topic-art">${topicArt(id)}</span><div><h2>${esc(t(topicLabel(id)))}</h2><p>${progressText(p)}</p></div>
      ${p.total ? `<button type="button" class="btn" data-set-start="${id}">${startLabel(p)}</button>` : ""}</div>
    ${duaCards(p.list, scope)}
  </section>`;
}

const openTopic = (scope) => { const id = session.duaLibraryPath?.[scope]?.topic; return id && topicLabel(id) ? id : null; };

// 2.42.0: the round buttons on top of Duas: everything, the two collections, then one section each.
export function duaSections(tab) {
  const group = tab === "library" && !openTopic("duas") ? session.duaGroup || "all" : "";
  const nav = (id, label) => `<button type="button" class="rt-part" data-library-nav="group" data-group="${id}" aria-pressed="${group === id}">${t(label)}</button>`;
  const own = (id, label) => `<button type="button" class="rt-part" data-faith-action="dua-tab" data-id="${id}" aria-pressed="${tab === id}">${t(label)}</button>`;
  queueMicrotask(() => { const row = document.querySelector("#duas-sections"), on = row?.querySelector('[aria-pressed="true"]'); if (on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2; });
  return `<div class="rt-parts" id="duas-sections" role="group" aria-label="${t("Duas")}">${nav("all", "All topics")}${own("bookmarks", "Bookmarks")}${own("rabbana", "Rabbana duas")}${TOPICS.map(({ id, label }) => nav(id, label)).join("")}</div>`;
}
// 2.33.0: Duas shows every topic on one page; 2.42.0: or one section of them.
export function libraryBrowse(scope = "duas") {
  const topic = openTopic(scope), only = TOPICS.find(({ id }) => id === session.duaGroup);
  if (topic) return topicView(topic, scope === "duas" ? "All topics" : "Dhikr", scope);
  return `<div class="dua-browse-level">${only ? "" : nowCard()}${(only ? [only] : TOPICS).map(({ id, label, children }) => `<section class="topic-group" aria-labelledby="topic-${id}">
    <h2 id="topic-${id}">${t(label)}</h2><div class="topic-grid">${children.map(topicTile).join("")}</div></section>`).join("")}</div>`;
}

// 2.33.0: Dhikr is for daily counting: the sets of the day with their progress.
export function dhikrBrowse(dailyCard = "") {
  if (openTopic("dhikr")) return libraryBrowse("dhikr");
  const now = dhikrPeriod(), sets = DHIKR_SETS.filter((id) => id !== now);
  return `<div class="dua-browse-level">${nowCard()}${dhikrLink()}
    <section class="topic-group" aria-labelledby="dhikr-sets"><h2 id="dhikr-sets">${t("Today's dhikr")}</h2><div class="set-list">${sets.map((id) => { const p = setProgress(id); return `<button type="button" class="set-row" data-library-nav="topic" data-topic="${id}">
      <span class="topic-art">${topicArt(id)}</span><span class="set-name"><strong>${esc(t(topicLabel(id)))}</strong><small>${progressText(p)}</small></span>${ring(p)}</button>`; }).join("")}
      <button type="button" class="set-row" data-dash="tool" data-id="tasbih"><span class="topic-art">${topicArt("tasbih")}</span><span class="set-name"><strong>${t("Tasbih")}</strong><small>${t("Free counter")}</small></span><span class="dua-next" aria-hidden="true">›</span></button></div></section>
    ${dailyCard}</div>`;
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
  const { libraryNav: action, topic, group } = button.dataset;
  if (action === "group") {
    session.duaGroup = group; session.duaTab = "library"; session.duaLibraryPath = { ...session.duaLibraryPath, duas: null };
    (session.duaOpen ??= {}).duas = null;
    render();
    return document.querySelector(`#duas-sections [data-group="${CSS.escape(group)}"]`)?.focus({ preventScroll: true });
  }
  session.duaLibraryPath = { ...session.duaLibraryPath, [scope]: action === "topic" ? { topic } : null };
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

// 2.33.0: Start / Continue opens the first unfinished reading of a set.
document.addEventListener("click", (event) => {
  const id = event.target.closest?.("[data-set-start]")?.dataset.setStart, scope = session.tool;
  if (!id || (scope !== "duas" && scope !== "dhikr")) return;
  const { list } = setProgress(id), first = list.find((e) => library.count(e) < (library.target(e) || 1)) || list[0];
  session.duaLibraryPath = { ...session.duaLibraryPath, [scope]: { topic: id } };
  (session.duaOpen ??= {})[scope] = first?.id || null;
  render();
});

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
