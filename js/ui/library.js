// Optional online library (SunnahSource). Off by default; nothing is requested
// until the user turns it on. Text comes from SunnahSource, whose translators
// are not named; every screen says so.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { render } from "./core.js?v=2.22.0";
import { SECTIONS, HADITH_BOOKS, DEFAULT_PARAMS, SS_SOURCE, filterItems } from "../sunnahsource-model.js?v=2.22.0";
import { load, configured } from "../sunnahsource.js?v=2.22.0";
import { quranMeta, loadQuranMeta } from "../faith.js?v=2.22.0";

const PAGE = 40;
export const libraryEnabled = () => session.state.settings.library?.enabled === true;
const st = () => (session.library ??= { tab: "quran", params: { ...DEFAULT_PARAMS }, results: {}, q: "", shown: PAGE });
const num = (n) => new Intl.NumberFormat(session.lang).format(n);

export function resultKey(section, params, lang) {
  const [, endpoint, , keys] = SECTIONS.find((s) => s[0] === section);
  return [endpoint, lang, ...keys.map((k) => params[k])].join("|");
}

// Starts a request (once) and re-renders the library when it settles.
export function request(section, { refresh = false } = {}) {
  const s = st(), [, endpoint, , keys] = SECTIONS.find((x) => x[0] === section);
  const params = Object.fromEntries(keys.map((k) => [k, s.params[k]]));
  const key = resultKey(section, s.params, session.lang);
  if (s.results[key]?.status === "loading") return;
  s.results[key] = { status: "loading", prev: s.results[key]?.value };
  load(endpoint, params, session.lang, { refresh })
    .then((value) => { s.results[key] = { status: "ok", value }; })
    .catch((e) => { s.results[key] = { status: "error", code: e.code || "server" }; })
    .finally(() => { if (session.page === "tools" && session.tool === "library") render(); });
}

const ERRORS = {
  not_configured: "The online library is not set up on this server yet.",
  offline: "You are offline. Saved sections still open; others need a connection.",
  timeout: "SunnahSource took too long to answer. Try again.",
  rate_limited: "Too many requests right now. Try again in a minute.",
  key_rejected: "The online library key was not accepted. The app owner needs to update it.",
  invalid: "SunnahSource sent data the app could not read.",
  bad_param: "Check the numbers you entered.",
  server: "SunnahSource is not answering right now. Try again later.",
};

function intro() {
  return `<section class="card" id="library-intro"><span class="eyebrow">${t("Optional · online")}</span><h2>${t("Online library")}</h2><p class="third-party-note"><strong>${t("Third-party content")}</strong> · ${t("This library is outside Istiqamah's bundled, licensed texts. SunnahSource does not name its translators or editions, so check important wording with a scholar or a printed source.")}</p><p>${t("Read Quran translations, tafseer, hadith, duas, stories of the Prophets and Sahaba, the Seerah, the 99 Names, the Six Kalimas and baby names from SunnahSource.")}</p><div class="notice">${t("SunnahSource does not name the translators or editions of its texts. Check anything important with a scholar or a named translation.")}</div><p class="subtle section-gap">${t("Requests go to SunnahSource through Istiqamah's server. Your personal records are never sent. SunnahSource and Cloudflare can see your network address.")}</p><button class="btn section-gap" data-library-action="enable">${t("Turn on online library")}</button></section>`;
}

function paramsForm(section) {
  const s = st(), keys = SECTIONS.find((x) => x[0] === section)[3];
  if (!keys.length) return "";
  const m = quranMeta();
  if (keys.includes("surah") && !m) loadQuranMeta().then(() => session.tool === "library" && render()).catch(() => {});
  const field = (k) => {
    if (k === "surah")
      return `<div><label for="lib-surah">${t("Surah")}</label><select id="lib-surah" data-library-param="surah">${Array.from({ length: 114 }, (_, i) => { const n = i + 1, sm = m?.surahs?.[i]; return `<option value="${n}" ${+s.params.surah === n ? "selected" : ""}>${num(n)}${sm ? ". " + esc(session.lang === "ar" || session.lang === "ur" ? sm.ar : sm.en) : ""}</option>`; }).join("")}</select></div>`;
    if (k === "book")
      return `<div><label for="lib-book">${t("Collection")}</label><input id="lib-book" list="lib-books" maxlength="60" value="${esc(s.params.book)}" data-library-param="book"><datalist id="lib-books">${HADITH_BOOKS.map((b) => `<option value="${b}">`).join("")}</datalist></div>`;
    if (k === "source")
      return `<div><label for="lib-source">${t("Tafseer source")}</label><input id="lib-source" maxlength="60" value="${esc(s.params.source)}" data-library-param="source"></div>`;
    const label = { number: "Hadith number", chapter: "Chapter" }[k];
    return `<div><label for="lib-${k}">${t(label)}</label><input id="lib-${k}" type="number" min="1" max="100000" value="${esc(s.params[k])}" data-library-param="${k}"></div>`;
  };
  const step = keys.find((k) => k === "surah" || k === "number" || k === "chapter");
  const max = step === "surah" ? 114 : 100000;
  return `<div class="formgrid lib-params">${keys.map(field).join("")}</div><div class="row wrap section-gap">${step ? `<button class="btn secondary" data-library-action="step" data-param="${step}" data-value="-1" ${+s.params[step] <= 1 ? "disabled" : ""}>‹ ${t("Previous")}</button><button class="btn secondary" data-library-action="step" data-param="${step}" data-value="1" ${+s.params[step] >= max ? "disabled" : ""}>${t("Next")} ›</button>` : ""}</div>`;
}

function itemHtml(it, section) {
  const long = it.body && it.body.length > 360 && !["quran", "tafseer", "hadith", "duas", "kalimas", "names"].includes(section);
  const body = it.body ? (long ? `<details><summary>${t("Read")}</summary><p class="lib-text">${esc(it.body)}</p></details>` : `<p class="lib-text">${esc(it.body)}</p>`) : "";
  const words = it.words.length ? `<div class="wbw" dir="rtl">${it.words.map((w) => `<span class="wbw-word"><b lang="ar">${esc(w.arabic)}</b>${w.transliteration ? `<small dir="ltr">${esc(w.transliteration)}</small>` : ""}${w.meaning ? `<small dir="auto">${esc(w.meaning)}</small>` : ""}</span>`).join("")}</div>` : "";
  const verses = it.verses.length ? `<p class="subtle">${t("Verses")}: ${it.verses.map(esc).join(", ")}</p>` : "";
  const showTitle = it.title && it.title !== it.body;
  return `<div class="list-row lib-item">${showTitle || it.number ? `<div class="cardhead"><strong dir="auto">${it.number && section !== "baby" ? `<span class="badge">${esc(it.number)}</span> ` : ""}${showTitle ? esc(it.title) : ""}</strong></div>` : ""}${it.arabic ? `<p class="quote lib-arabic" lang="ar" dir="rtl">${esc(it.arabic)}</p>` : ""}${it.transliteration && it.transliteration !== it.title ? `<p class="subtle" dir="ltr"><i>${esc(it.transliteration)}</i></p>` : ""}${words}${body}${verses}${it.meta.length ? `<span class="source" dir="auto">${it.meta.map(esc).join(" · ")}</span>` : ""}</div>`;
}

function results(section) {
  const s = st(), key = resultKey(section, s.params, session.lang), r = s.results[key];
  if (!r) { request(section); return `<div aria-busy="true"><p class="muted">${t("Fetching from SunnahSource…")}</p><div class="skeleton skel-line short"></div><div class="skeleton skel-block"></div></div>`; }
  if (r.status === "loading") return `<div aria-live="polite" aria-busy="true"><p class="muted">${t("Fetching from SunnahSource…")}</p><div class="skeleton skel-line short"></div><div class="skeleton skel-block"></div><div class="skeleton skel-line"></div><div class="skeleton skel-block"></div></div>`;
  if (r.status === "error") return `<div class="notice lib-error" role="alert">${t(ERRORS[r.code] || ERRORS.server)}</div><button class="btn secondary section-gap" data-library-action="retry">${t("Try again")}</button>`;
  const { data, fallback, stale, savedAt } = r.value;
  const list = filterItems(data.items, s.q), shown = list.slice(0, s.shown);
  const searchable = data.items.length > 12;
  return `${data.title ? `<h3 class="section-gap" dir="auto">${esc(data.title)}${data.subtitle ? ` · <span lang="ar">${esc(data.subtitle)}</span>` : ""}</h3>` : ""}${data.description ? `<p class="subtle" dir="auto">${esc(data.description)}</p>` : ""}${fallback ? `<p class="subtle">${t("Not available in your language yet; showing English.")}</p>` : ""}${stale ? `<div class="notice">${t("Showing your saved copy. It could not be refreshed.")}</div>` : ""}${data.note ? `<p class="subtle" dir="auto">${esc(data.note)}</p>` : ""}${searchable ? `<input type="search" class="section-gap" id="lib-search" placeholder="${esc(t("Search"))}" aria-label="${esc(t("Search"))}" value="${esc(s.q)}" data-library-search>` : ""}<div class="lib-list section-gap">${shown.map((it) => itemHtml(it, section)).join("") || `<p class="subtle">${t("Nothing found.")}</p>`}</div>${list.length > shown.length ? `<button class="btn secondary section-gap" data-library-action="more">${t("Show more")} (${num(list.length - shown.length)})</button>` : ""}<p class="subtle section-gap">${t("Saved for offline reading")} · ${esc(new Intl.DateTimeFormat(session.lang, { dateStyle: "medium" }).format(savedAt))} <button class="linkbtn" data-library-action="refresh">${t("Refresh")}</button></p>`;
}

function view_library() {
  if (!libraryEnabled()) return intro();
  const s = st(), section = s.tab;
  if (!configured()) return `<section class="card"><h2>${t("Online library")}</h2><div class="notice" role="alert">${t(ERRORS.not_configured)}</div><button class="linkbtn section-gap" data-library-action="disable">${t("Turn off online library")}</button></section>`;
  const label = SECTIONS.find((x) => x[0] === section)[2];
  return `<section class="card" id="library"><div class="cardhead"><h2>${t("Online library")}</h2><button class="linkbtn" data-library-action="disable">${t("Turn off")}</button></div><label for="lib-section">${t("Section")}</label><select id="lib-section" data-library-section>${SECTIONS.map(([id, , title]) => `<option value="${id}" ${id === section ? "selected" : ""}>${t(title)}</option>`).join("")}</select><h3 class="section-gap">${t(label)}</h3>${paramsForm(section)}<div id="library-results">${results(section)}</div><small class="subtle lib-source">${t("Source")}: ${esc(SS_SOURCE)} · ${t("translators not named")}</small></section>`;
}

export { view_library };
