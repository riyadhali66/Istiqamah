import { lead } from "./heading.js?v=2.46.0";
import { scene } from "./art.js?v=2.46.0";
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, icon, toast } from "../utils.js?v=2.46.0";
import { today } from "../dates.js?v=2.46.0";
import { render } from "./core.js?v=2.46.0";

const LAST_KEY = "istiqamah.quranLast";
const BM_KEY = "istiqamah.quranBookmarks";
const SIZE_KEY = "istiqamah.quranSize";
const TR_KEY = "istiqamah.quranTr";
const DAILY_KEY = "istiqamah.quranDaily";

let cache = null;
let loading = null;

export function loadQuran() {
  if (cache) return Promise.resolve(cache);
  return (loading ??= Promise.all([
    fetch("data/quran/surahs.json?v=2.46.0").then((r) => r.json()),
    fetch("data/quran/juzs.json?v=2.46.0").then((r) => r.json()),
    fetch("data/quran/quran-uthmani.json?v=2.46.0").then((r) => r.json()),
    fetch("data/quran/quran-en.json?v=2.46.0").then((r) => r.json()),
  ]).then(([s, j, u, e]) => {
    // Tanzil text and metadata, Pickthall English (see tools/build-quran-data.mjs and SOURCE-NOTICES.md).
    cache = { surahs: s.surahs, juzs: j.juzs, uthmani: u.text, basmala: u.basmala, en: e.text };
    return cache;
  }).catch((error) => {
    loading = null;
    throw error;
  }));
}

const readJson = (k, fb) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fb;
  } catch {
    return fb;
  }
};
const writeJson = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

const getLast = () => readJson(LAST_KEY, { s: 1, a: 1 });
const setLast = (s, a) => writeJson(LAST_KEY, { s, a });
export const getBookmarks = () => readJson(BM_KEY, []);
const toggleBookmark = (s, a) => {
  const key = `${s}:${a}`;
  const list = getBookmarks();
  const idx = list.indexOf(key);
  if (idx >= 0) list.splice(idx, 1);
  else list.unshift(key);
  writeJson(BM_KEY, list);
  return idx < 0;
};
const getSize = () => Math.max(20, Math.min(44, Number(localStorage.getItem(SIZE_KEY)) || 28));
const getTr = () => localStorage.getItem(TR_KEY) !== "0";

function getDailyCount() {
  const d = readJson(DAILY_KEY, { date: today(), count: 0 });
  return d.date === today() ? d.count : 0;
}
function bumpDailyCount() {
  const cur = getDailyCount();
  writeJson(DAILY_KEY, { date: today(), count: cur + 1 });
}

// Tanzil's terms: name the source and link to tanzil.net so readers can follow corrections.
const credit = () => `<p class="quran-credit subtle">${t("Arabic text")}: <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Quran Text (Uthmani 1.1)</a> · ${t("English translation")}: Marmaduke Pickthall</p>`;
const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const ui = () => (session.quran ??= { view: "index", tab: "surahs", s: 1, a: 1, q: "" });

function renderIndex(data) {
  const st = ui();
  const last = getLast();
  const lastSurah = data.surahs[last.s - 1];
  const bookmarks = getBookmarks();
  const q = (st.q || "").trim().toLowerCase();

  let listHtml = "";
  if (st.tab === "surahs") {
    const filtered = data.surahs.filter(
      (s) =>
        !q ||
        String(s.n) === q ||
        s.tname.toLowerCase().includes(q) ||
        s.ename.toLowerCase().includes(q) ||
        s.name.includes(st.q.trim()),
    );
    listHtml = `<div class="quran-grid">${filtered
      .map(
        (s) =>
          `<button class="quran-surah-card" data-quran="open" data-s="${s.n}" data-a="1"><span class="quran-num">${s.n}</span><div class="quran-meta"><strong>${esc(s.tname)}</strong><small>${t(s.type)} · ${s.ayas} ${t("Ayahs")}</small></div><span class="quran-ar-name" lang="ar" dir="rtl">${esc(s.name)}</span></button>`,
      )
      .join("")}</div>`;
  } else if (st.tab === "juz") {
    listHtml = `<div class="quran-grid">${data.juzs
      .map((j) => {
        const s = data.surahs[j.sura - 1];
        return `<button class="quran-surah-card" data-quran="open" data-s="${j.sura}" data-a="${j.aya}"><span class="quran-num">${j.n}</span><div class="quran-meta"><strong>${t("Juz")} ${j.n}</strong><small>${esc(s.tname)} · ${t("Ayah")} ${j.aya}</small></div><span class="quran-ar-name" lang="ar" dir="rtl">${esc(s.name)}</span></button>`;
      })
      .join("")}</div>`;
  } else {
    listHtml = bookmarks.length
      ? `<div class="quran-bm-list">${bookmarks
          .map((bm) => {
            const [s, a] = bm.split(":").map(Number);
            const sur = data.surahs[s - 1];
            const txt = data.uthmani[s - 1]?.[a - 1] || "";
            return `<div class="card quran-bm-item"><div class="cardhead"><div><strong>${esc(sur?.tname || "")} (${s}:${a})</strong><p class="quran-ar-preview" lang="ar" dir="rtl">${esc(txt.slice(0, 90))}${txt.length > 90 ? "…" : ""}</p></div><div class="row"><button class="btn secondary" data-quran="open" data-s="${s}" data-a="${a}">${t("Open")}</button><button class="iconbtn" data-quran="bm" data-s="${s}" data-a="${a}" aria-label="${t("Remove")}">✕</button></div></div></div>`;
          })
          .join("")}</div>`
      : `<section class="card"><p class="subtle">${t("No bookmarks yet.")}</p></section>`;
  }

  return `<div class="quran-root">
    ${lead(t("Quran"), "Open the Book,", "one ayah at a time.")}
    <section class="now-set art-tile quran-banner" aria-labelledby="quran-last">${scene("quran")}<span class="now-set-badge">${t("Continue Reading")}</span>
      <div class="now-set-text"><div><h2 id="quran-last">${esc(lastSurah.tname)} <span lang="ar" dir="rtl">${esc(lastSurah.name)}</span></h2><p>${t("Ayah")} ${last.a} · ${t(lastSurah.type)} · ${lastSurah.ayas} ${t("Ayahs")}</p></div>
        <button class="btn" data-quran="open" data-s="${last.s}" data-a="${last.a}" aria-label="${t("Continue Reading")}">${t("Open")}</button></div>
    </section>
    <div class="quran-toolbar">
      <input type="search" class="quran-search" id="quran-search" value="${esc(st.q)}" placeholder="${t("Search Surah by name or number")}" aria-label="${t("Search Surah by name or number")}" />
      <div class="tr-pill" role="tablist">
        <button class="btn ${st.tab === "surahs" ? "" : "secondary"}" data-quran="tab" data-tab="surahs" role="tab" aria-selected="${st.tab === "surahs"}">${t("Surahs")}</button>
        <button class="btn ${st.tab === "juz" ? "" : "secondary"}" data-quran="tab" data-tab="juz" role="tab" aria-selected="${st.tab === "juz"}">${t("Juz")}</button>
        <button class="btn ${st.tab === "bookmarks" ? "" : "secondary"}" data-quran="tab" data-tab="bookmarks" role="tab" aria-selected="${st.tab === "bookmarks"}">${t("Bookmarks")} (${bookmarks.length})</button>
      </div>
    </div>
    ${listHtml}
    ${credit()}
  </div>`;
}

function renderReader(data) {
  const st = ui();
  const sIdx = Math.max(0, Math.min(113, st.s - 1));
  const surah = data.surahs[sIdx];
  const ayahs = data.uthmani[sIdx];
  const enAyahs = data.en[sIdx];
  const showTr = getTr();
  const size = getSize();
  const bookmarks = new Set(getBookmarks());
  const last = getLast();
  const showBismillah = surah.n !== 1 && surah.n !== 9;

  const versesHtml = ayahs
    .map((raw, idx) => {
      const aNum = idx + 1;
      const text = raw;
      const isBm = bookmarks.has(`${surah.n}:${aNum}`);
      const isLast = last.s === surah.n && last.a === aNum;
      return `<article class="quran-ayah ${isLast ? "is-last" : ""}" id="qa-${surah.n}-${aNum}">
        <p class="quran-ar-text" lang="ar" dir="rtl">${esc(text)} <span class="quran-ayah-end" aria-label="${t("Ayah")} ${aNum}">﴿${toArabicDigits(aNum)}﴾</span></p>
        ${showTr ? `<p class="quran-en-text">${aNum}. ${esc(enAyahs[idx] || "")}</p>` : ""}
        <div class="quran-ayah-actions">
          <button class="btn secondary quran-act" data-quran="bm" data-s="${surah.n}" data-a="${aNum}" aria-pressed="${isBm}">${isBm ? "★" : "☆"} ${t("Bookmarks")}</button>
          <button class="btn secondary quran-act" data-quran="last" data-s="${surah.n}" data-a="${aNum}" aria-pressed="${isLast}">${icon("check")} ${t("Mark as Read")}</button>
        </div>
      </article>`;
    })
    .join("");

  return `<div class="quran-root" style="--quran-size:${size}px">
    <section class="card quran-reader-head">
      <div class="quran-reader-top">
        <button class="btn secondary" data-quran="back"><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("Surahs")}</button>
        <div class="quran-reader-title">
          <h2>${surah.n}. ${esc(surah.tname)} <span lang="ar" dir="rtl">${esc(surah.name)}</span></h2>
          <p class="subtle">${t(surah.type)} · ${surah.ayas} ${t("Ayahs")}</p>
        </div>
      </div>
      <div class="quran-controls" role="group" aria-label="${t("Font Size")}">
        <button class="btn secondary" data-quran="size" data-v="-2" aria-label="${t("Font Size")} −">A−</button>
        <button class="btn secondary" data-quran="size" data-v="2" aria-label="${t("Font Size")} +">A+</button>
        <button class="btn ${showTr ? "" : "secondary"}" data-quran="tr" aria-pressed="${showTr}">${t("Translation")}</button>
      </div>
      ${showBismillah ? `<p class="quran-bismillah" lang="ar" dir="rtl">${esc(data.basmala)}</p>` : ""}
    </section>
    <section class="card quran-reader-body">${versesHtml}</section>
    <div class="quran-nav-bottom">
      ${surah.n > 1 ? `<button class="btn secondary" data-quran="open" data-s="${surah.n - 1}" data-a="1"><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("Previous Surah")}</button>` : "<span></span>"}
      ${surah.n < 114 ? `<button class="btn" data-quran="open" data-s="${surah.n + 1}" data-a="1">${t("Next Surah")} <span class="flip-rtl arrow" aria-hidden="true">→</span></button>` : "<span></span>"}
    </div>
    ${credit()}
  </div>`;
}

export function view_quran() {
  if (!cache) {
    loadQuran().then(() => session.tool === "quran" && render());
    return `<div class="quran-root"><section class="card"><p class="subtle">${t("Loading...")}</p></section></div>`;
  }
  const st = ui();
  if (st.jump) {
    const target = `#qa-${st.s}-${st.a}`;
    st.jump = false;
    queueMicrotask(() => document.querySelector(target)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }
  return st.view === "reader" ? renderReader(cache) : renderIndex(cache);
}

document.addEventListener("input", (e) => {
  if (e.target.id === "quran-search") {
    ui().q = e.target.value;
    render();
    const el = document.querySelector("#quran-search");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }
});

document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-quran]");
  if (!el) return;
  const act = el.dataset.quran;
  const st = ui();
  if (act === "tab") {
    st.tab = el.dataset.tab;
    render();
  } else if (act === "open") {
    st.view = "reader";
    st.s = Number(el.dataset.s) || 1;
    st.a = Number(el.dataset.a) || 1;
    st.jump = st.a > 1;
    setLast(st.s, st.a);
    render();
  } else if (act === "back") {
    st.view = "index";
    render();
  } else if (act === "size") {
    const next = Math.max(20, Math.min(44, getSize() + Number(el.dataset.v)));
    try { localStorage.setItem(SIZE_KEY, String(next)); } catch {}
    render();
  } else if (act === "tr") {
    try { localStorage.setItem(TR_KEY, getTr() ? "0" : "1"); } catch {}
    render();
  } else if (act === "bm") {
    const added = toggleBookmark(Number(el.dataset.s), Number(el.dataset.a));
    toast(t(added ? "Bookmarks" : "Remove"));
    render();
  } else if (act === "last") {
    setLast(Number(el.dataset.s), Number(el.dataset.a));
    bumpDailyCount();
    toast(t("Mark as Read"));
    render();
  }
});
