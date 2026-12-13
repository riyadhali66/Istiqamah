import { session } from "../session.js?v=2.25.1";
import { t } from "../i18n.js?v=2.25.1";
import { esc, icon } from "../utils.js?v=2.25.1";
import { WUDU_STEPS, SALAH_STEPS, FARD_RAKAH_SUMMARY, SALAH_DUAS } from "../data/pray-guide.js?v=2.25.1";
import { UMRAH_STEPS, HAJJ_DAYS, HAJJ_DUAS } from "../data/hajj-umrah.js?v=2.25.1";
import { render } from "./core.js?v=2.25.1";

const CHECK_KEY = "istiqamah.guideChecks.v1";
const packs = new Map();
let pendingLang = null;

function loadChecks() {
  try {
    const raw = JSON.parse(localStorage.getItem(CHECK_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}
function saveChecks(map) {
  try {
    localStorage.setItem(CHECK_KEY, JSON.stringify(map));
  } catch {}
}

function ensurePack(lang) {
  const code = ["en", "ar", "ur", "ml", "hi", "ta", "bn", "id", "tr"].includes(lang) ? lang : "en";
  if (packs.has(code)) return packs.get(code);
  if (pendingLang !== code) {
    pendingLang = code;
    fetch(new URL(`../../data/guides/${code}.json?v=2.25.1`, import.meta.url))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Guide pack unavailable"))))
      .then((json) => {
        packs.set(code, json);
        if (pendingLang === code) pendingLang = null;
        if (session.page === "tools" && ["pray-guide", "hajj-umrah"].includes(session.tool)) render();
      })
      .catch(() => {
        if (pendingLang === code) pendingLang = null;
        if (code !== "en") ensurePack("en");
      });
  }
  return packs.get("en") || null;
}

// Preload English fallback silently on first guide open
ensurePack("en");

function copy(pack, id) {
  const entry = pack?.[id] || packs.get("en")?.[id] || {};
  return {
    title: entry.title || id,
    body: entry.body || "",
    tip: entry.tip || "",
    meaning: entry.meaning || "",
  };
}

function stepCard(item, pack, checks, badgeLabel) {
  const c = copy(pack, item.id);
  const done = !!checks[item.id];
  return `<article class="card guide-step ${done ? "done" : ""}" data-guide-step="${esc(item.id)}">
    <div class="guide-step-head">
      <button type="button" class="check ${done ? "done" : ""}" data-guide-check="${esc(item.id)}" aria-pressed="${done}" aria-label="${esc(c.title)}">${icon("check")}</button>
      <div class="guide-step-titles">
        <span class="guide-badge">${esc(badgeLabel)}</span>
        <h3>${esc(c.title)}</h3>
      </div>
    </div>
    ${item.svg ? `<figure class="guide-illus"><img src="${esc(item.svg)}?v=2.25.1" alt="${esc(c.title)}" width="240" height="160"></figure>` : ""}
    ${c.body ? `<p class="guide-body">${esc(c.body)}</p>` : ""}
    ${c.tip ? `<p class="guide-tip subtle">${esc(c.tip)}</p>` : ""}
    ${item.ar ? `<div class="guide-dua-box"><p class="quote" lang="ar" dir="rtl">${esc(item.ar)}</p>${item.translit ? `<p class="guide-translit subtle">${esc(item.translit)}</p>` : ""}</div>` : ""}
  </article>`;
}

function duaCard(item, pack) {
  const c = copy(pack, item.id);
  return `<article class="card guide-dua-card" data-guide-dua="${esc(item.id)}">
    <h3>${esc(c.title)}</h3>
    <p class="quote" lang="ar" dir="rtl">${esc(item.ar)}</p>
    ${item.translit ? `<p class="guide-translit subtle">${esc(item.translit)}</p>` : ""}
    ${c.meaning ? `<p class="guide-meaning">${esc(c.meaning)}</p>` : ""}
  </article>`;
}

function progressBar(items, checks, groupKey) {
  const done = items.filter((x) => checks[x.id]).length;
  const pct = Math.round((done / Math.max(1, items.length)) * 100);
  return `<div class="card guide-progress-card">
    <div class="row between wrap">
      <span class="badge">${done} / ${items.length} ${t("completed")}</span>
      ${done > 0 ? `<button type="button" class="linkbtn" data-guide-reset="${esc(groupKey)}">${t("Reset checklist")}</button>` : ""}
    </div>
    <div class="progress-track" aria-hidden="true"><div style="width:${pct}%"></div></div>
  </div>`;
}

function fardRakahTable() {
  const recLabel = (code) => ({ loud: t("Loud"), silent: t("Silent"), loud2: t("First 2 loud") }[code] || code);
  return `<section class="card guide-rakah-card" id="fard-rakah-summary">
    <h2>${t("Daily Fard Rak'ah")}</h2>
    <div class="table-wrap"><table class="guide-rakah-table">
      <thead><tr>
        <th>${t("Prayer")}</th>
        <th>${t("Sunnah before")}</th>
        <th>${t("Fard")}</th>
        <th>${t("Sunnah after")}</th>
        <th>${t("Recitation")}</th>
      </tr></thead>
      <tbody>${FARD_RAKAH_SUMMARY.map((r) => `<tr>
        <td><strong>${t(r.id)}</strong></td>
        <td>${r.sunnahBefore || "—"}</td>
        <td><strong>${r.fard}</strong></td>
        <td>${r.sunnahAfter || "—"}</td>
        <td>${esc(recLabel(r.recitation))}</td>
      </tr>`).join("")}</tbody>
    </table></div>
  </section>`;
}

export function view_pray_guide() {
  const tab = session.prayGuideTab || "wudu";
  const pack = ensurePack(session.lang);
  const checks = loadChecks();
  const tabs = [
    ["wudu", t("Wudu")],
    ["salah", t("Salah")],
    ["duas", t("Supplications")],
  ];
  let body = "";
  if (tab === "wudu") {
    body = progressBar(WUDU_STEPS, checks, "wudu") +
      `<div class="stack guide-list">${WUDU_STEPS.map((s) => stepCard(s, pack, checks, `${t("Step")} ${s.num}`)).join("")}</div>`;
  } else if (tab === "salah") {
    body = progressBar(SALAH_STEPS, checks, "salah") +
      `<div class="stack guide-list">${SALAH_STEPS.map((s) => stepCard(s, pack, checks, `${t("Step")} ${s.num}`)).join("")}</div>` +
      fardRakahTable();
  } else {
    body = `<div class="stack guide-list">${SALAH_DUAS.map((d) => duaCard(d, pack)).join("")}</div>`;
  }
  return `<section id="pray-guide-view" class="stack guide-view">
    <div class="guide-header"><h1>${t("How to Pray")}</h1><p class="subtle">${t("Wudu & Salah")}</p></div>
    <div class="guide-tabs" role="tablist" aria-label="${t("How to Pray")}">${tabs.map(([id, label]) =>
      `<button type="button" role="tab" class="guide-tab ${tab === id ? "active" : ""}" aria-selected="${tab === id}" data-guide-tab="pray" data-value="${id}">${esc(label)}</button>`
    ).join("")}</div>
    ${body}
  </section>`;
}

export function view_hajj_umrah() {
  const tab = session.hajjGuideTab || "umrah";
  const pack = ensurePack(session.lang);
  const checks = loadChecks();
  const tabs = [
    ["umrah", t("Umrah")],
    ["hajj", t("Hajj")],
    ["duas", t("Supplications")],
  ];
  let body = "";
  if (tab === "umrah") {
    body = progressBar(UMRAH_STEPS, checks, "umrah") +
      `<div class="stack guide-list">${UMRAH_STEPS.map((s) => stepCard(s, pack, checks, `${t("Step")} ${s.num}`)).join("")}</div>`;
  } else if (tab === "hajj") {
    body = progressBar(HAJJ_DAYS, checks, "hajj") +
      `<div class="stack guide-list">${HAJJ_DAYS.map((d) => stepCard(d, pack, checks, d.day === "Final" ? t("Tawaf al-Wada") : `${t("Day")} ${d.day} ${t("Dhul Hijjah")}`)).join("")}</div>`;
  } else {
    body = `<div class="stack guide-list">${HAJJ_DUAS.map((d) => duaCard(d, pack)).join("")}</div>`;
  }
  return `<section id="hajj-umrah-view" class="stack guide-view">
    <div class="guide-header"><h1>${t("Hajj & Umrah")}</h1><p class="subtle">${t("Pilgrimage")}</p></div>
    <div class="guide-tabs" role="tablist" aria-label="${t("Hajj & Umrah")}">${tabs.map(([id, label]) =>
      `<button type="button" role="tab" class="guide-tab ${tab === id ? "active" : ""}" aria-selected="${tab === id}" data-guide-tab="hajj" data-value="${id}">${esc(label)}</button>`
    ).join("")}</div>
    ${body}
  </section>`;
}

document.addEventListener("click", (e) => {
  const tabBtn = e.target.closest?.("[data-guide-tab]");
  if (tabBtn) {
    if (tabBtn.dataset.guideTab === "pray") session.prayGuideTab = tabBtn.dataset.value;
    else session.hajjGuideTab = tabBtn.dataset.value;
    render();
    return;
  }
  const chk = e.target.closest?.("[data-guide-check]");
  if (chk) {
    const checks = loadChecks();
    const id = chk.dataset.guideCheck;
    checks[id] = !checks[id];
    saveChecks(checks);
    render();
    return;
  }
  const reset = e.target.closest?.("[data-guide-reset]");
  if (reset) {
    const checks = loadChecks();
    const groups = { wudu: WUDU_STEPS, salah: SALAH_STEPS, umrah: UMRAH_STEPS, hajj: HAJJ_DAYS };
    for (const item of groups[reset.dataset.guideReset] || []) delete checks[item.id];
    saveChecks(checks);
    render();
  }
});
