// Universal search (2.17.0): one box in the header for adhkar and duas (Arabic with or without
// harakat, translation, occasion such as "anxiety", "travel", "sleep"), Manzil surahs and verses,
// and your habits and skills. Tapping a result opens it.
// Voice input uses the browser's own speech recognition, which may send audio to its provider
// (for Chrome: Google). It is off until the person agrees once; nothing is recorded by the app.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.22.0";
import { situations } from "../faith.js?v=2.22.0";
import { translationOf } from "../translation-pref.js?v=2.22.0";
import { openDialog, render } from "./core.js?v=2.22.0";
import { loadManzil } from "./manzil.js?v=2.22.0";
import { goToHabit } from "./goto.js?v=2.22.0";

const norm = (s) => String(s || "").normalize("NFKD").replace(/[ً-ٰٟۖ-ۭـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLocaleLowerCase();
const VOICE_OK = "istiqamah.voiceSearchOk";
const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const svg = (n) => `<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let manzil = null;

// Occasion words people type, mapped to catalog categories / situations.
const OCCASIONS = { anxiety: "distress", anxious: "distress", stress: "distress", worry: "distress", sad: "distress", grief: "distress", debt: "debt", money: "debt", sleep: "sleep", bed: "sleep", night: "sleep", wake: "waking", waking: "waking", home: "home", house: "home", food: "food", eat: "food", eating: "food", travel: "travel", journey: "travel", trip: "travel" };

export function searchAll(q) {
  const n = norm(q.trim());
  if (n.length < 2) return [];
  const out = [];
  const occ = Object.entries(OCCASIONS).filter(([w]) => w.startsWith(n) || n.startsWith(w)).map(([, id]) => id);
  for (const s of situations()) if (occ.includes(s.id) || norm(t(s.title)).includes(n) || norm(s.title).includes(n)) out.push({ kind: "situation", id: s.id, title: t(s.title), sub: `${s.entries.length} ${t("duas")}`, icon: "hands" });
  for (const e of library.entries) {
    if (e.base) continue; // the At-Tarefe sets reuse catalog text; show each dhikr once
    const tr = translationOf(e)?.text || "";
    if ([e.text, e.en, tr, e.categoryLabel, t(e.categoryLabel), e.sourceCategory].some((x) => norm(x).includes(n)))
      out.push({ kind: "dhikr", id: e.id, title: t(e.categoryLabel), sub: e.text.replace(/\(\(|\)\)|[{}]/g, "").slice(0, 90), ar: true, icon: "tasbih" });
  }
  if (manzil) manzil.verses.forEach((v, i) => {
    const sur = manzil.surahs[v.s];
    if (norm(sur.en).includes(n) || norm(sur.ar).includes(n) || norm(v.ar).includes(n) || norm(v.en).includes(n) || (n === "manzil" && i === 0))
      out.push({ kind: "manzil", id: String(i), title: `${t("Manzil")} · ${sur.en} ${v.s}:${v.a}`, sub: v.en.slice(0, 90), icon: "shield" });
  });
  for (const h of session.state.habits) if (norm(h.label).includes(n) || norm(t(h.label)).includes(n)) out.push({ kind: "habit", id: h.id, title: t(h.label), sub: t(h.category), icon: "check" });
  for (const s of session.state.skills?.items || []) if (norm(s.name).includes(n)) out.push({ kind: "skill", id: s.id, title: s.name, sub: t("Skills"), icon: "skills" });
  return out;
}

const GROUP = { situation: "Duas for", dhikr: "Adhkar", manzil: "Manzil", habit: "Your habits", skill: "Your skills" };
function results(q) {
  const list = searchAll(q);
  if (q.trim().length < 2) return `<p class="subtle srch-hint">${t("Try “anxiety”, “travel”, “sleep”, a habit, or Arabic words.")}</p>`;
  if (!list.length) return `<p class="srch-empty" role="status">${t("Nothing found. Try another word.")}</p>`;
  return Object.keys(GROUP).map((k) => {
    const items = list.filter((r) => r.kind === k).slice(0, k === "dhikr" ? 8 : 5);
    return items.length ? `<h3 class="srch-group">${t(GROUP[k])}</h3><ul class="srch-list">${items.map((r) => `<li><button type="button" class="srch-item" data-srch-kind="${r.kind}" data-srch-id="${esc(r.id)}"><span class="srch-icon">${svg(r.icon)}</span><span class="srch-text"><b>${esc(r.title)}</b><small ${r.ar ? 'lang="ar" dir="rtl"' : ""}>${esc(r.sub)}</small></span></button></li>`).join("")}</ul>` : "";
  }).join("") + `<p class="sr-only" role="status">${list.length} ${t("results")}</p>`;
}

export function openSearch() {
  let d = document.querySelector("#search-sheet");
  if (!d) {
    d = Object.assign(document.createElement("dialog"), { id: "search-sheet", className: "pick-sheet search-sheet" });
    d.setAttribute("aria-label", t("Search"));
    document.body.append(d);
    d.addEventListener("input", (e) => { if (e.target.id === "global-search" && !e.isComposing) d.querySelector("#srch-results").innerHTML = results(e.target.value); });
    d.addEventListener("click", onClick);
  }
  const mic = Recognition() ? `<button type="button" class="iconbtn srch-mic" data-srch-voice aria-label="${t("Search by voice")}">${svg("mic")}</button>` : "";
  d.innerHTML = `<div class="pick-head"><span class="pick-handle" aria-hidden="true"></span><div class="srch-bar" role="search">${svg("search")}<label class="sr-only" for="global-search">${t("Search")}</label><input id="global-search" type="search" autocomplete="off" maxlength="200" placeholder="${t("Search adhkar, duas, Manzil, or habits...")}">${mic}<button type="button" class="linkbtn" data-srch-close>${t("Cancel")}</button></div></div><div class="srch-results" id="srch-results" aria-live="polite" data-noswipe>${results("")}</div>`;
  openDialog(d);
  d.querySelector("#global-search").focus();
  if (!manzil) loadManzil().then((m) => { manzil = m; const q = d.querySelector("#global-search")?.value; if (q) d.querySelector("#srch-results").innerHTML = results(q); }).catch(() => {});
}

async function go(kind, id) {
  document.querySelector("#search-sheet")?.close();
  if (kind === "dhikr") { const { openDhikr } = await import("./dhikr-modal.js?v=2.22.0"); return openDhikr(id); }
  if (kind === "situation") {
    session.page = "tools"; session.tool = "duas"; render();
    const el = document.querySelector(`#duas-${id}`) || document.querySelector("#search-duas");
    return el?.scrollIntoView({ block: "start" });
  }
  if (kind === "manzil") {
    session.page = "tools"; session.tool = "manzil"; (session.manzil ??= { i: 0 }).i = +id; render();
    return requestAnimationFrame(() => (document.querySelector(`#mv-${id}`) || document.querySelector("#manzil-root"))?.scrollIntoView({ block: "start" }));
  }
  if (kind === "habit") return goToHabit(id);
  if (kind === "skill") { session.page = "tools"; session.tool = "skills"; render(); window.scrollTo(0, 0); }
}

function listen(d) {
  const R = Recognition();
  if (!R) return;
  let ok = false; try { ok = localStorage.getItem(VOICE_OK) === "1"; } catch {}
  if (!ok) {
    if (!confirmVoice(d)) return;
  }
  const rec = new R(), btn = d.querySelector("[data-srch-voice]");
  rec.lang = { en: "en-US", ar: "ar-SA", ur: "ur-PK", ml: "ml-IN", hi: "hi-IN" }[session.lang] || "en-US";
  rec.interimResults = true; rec.maxAlternatives = 1;
  btn.classList.add("listening"); btn.setAttribute("aria-pressed", "true");
  rec.onresult = (ev) => { const text = [...ev.results].map((r) => r[0].transcript).join(" "); const input = d.querySelector("#global-search"); input.value = text; d.querySelector("#srch-results").innerHTML = results(text); };
  rec.onend = rec.onerror = () => { btn.classList.remove("listening"); btn.setAttribute("aria-pressed", "false"); };
  try { rec.start(); } catch { rec.onend(); }
}
// Asked once, inside the sheet (no browser dialog): what voice search sends and to whom.
function confirmVoice(d) {
  if (d.querySelector(".voice-consent")) return false;
  d.querySelector(".pick-head").insertAdjacentHTML("beforeend", `<div class="voice-consent" role="alertdialog" aria-labelledby="vc-title"><p id="vc-title">${t("Voice search uses your browser's speech service, which may send your voice to its provider (for example Google). Istiqamah does not keep it.")}</p><div class="row"><button class="btn" data-voice-ok>${t("Use voice search")}</button><button class="linkbtn" data-voice-no>${t("Not now")}</button></div></div>`);
  d.querySelector("[data-voice-ok]").focus();
  return false;
}

function onClick(e) {
  const d = e.currentTarget;
  if (e.target === d || e.target.closest("[data-srch-close]")) return d.close();
  const item = e.target.closest("[data-srch-kind]");
  if (item) return go(item.dataset.srchKind, item.dataset.srchId);
  if (e.target.closest("[data-srch-voice]")) return listen(d);
  if (e.target.closest("[data-voice-ok]")) { try { localStorage.setItem(VOICE_OK, "1"); } catch {} d.querySelector(".voice-consent")?.remove(); return listen(d); }
  if (e.target.closest("[data-voice-no]")) { d.querySelector(".voice-consent")?.remove(); d.querySelector("#global-search").focus(); }
}

document.addEventListener("click", (e) => { if (e.target.closest?.("[data-search-open]")) { e.preventDefault(); openSearch(); } });
document.addEventListener("keydown", (e) => { if (e.key === "/" && !e.target.closest?.("input, textarea, select, [contenteditable]") && !document.querySelector("dialog[open]")) { e.preventDefault(); openSearch(); } });
