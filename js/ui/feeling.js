// Feeling check-in (2.8.0): a card on Today and a three-step sheet.
// Step 1 feeling + intensity, step 2 reason (optional), step 3 a bundled verse and a
// bundled dhikr. The check-in is saved on this device before the guidance is shown.
import { session } from "../session.js?v=2.25.1";
import { storage } from "../storage.js?v=2.25.1";
import { getDay } from "../records.js?v=2.25.1";
import { adhkarLibrary } from "../adhkar-library.js?v=2.25.1";
import { today } from "../dates.js?v=2.25.1";
import { t } from "../i18n.js?v=2.25.1";
import { $, esc } from "../utils.js?v=2.25.1";
import { render, modal } from "./core.js?v=2.25.1";
import { quranMeta, loadQuranMeta } from "../faith.js?v=2.25.1";
import { EMOTIONS, REASONS, emotionById, reasonById, guidanceFor, versesFor, refLabel } from "../feeling-model.js?v=2.25.1";
import { speakButton, stop } from "../read-aloud.js?v=2.25.1";
import { translationBlock, translationToggle } from "../translation-pref.js?v=2.25.1";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const draft = () => (session.feelingDraft ??= { step: 1, emotion: null, intensity: 50, reason: null, note: "" });

// ---- Card on Today ----
export function feelingCard() {
  const f = getDay(today()).feeling;
  const e = f && emotionById(f.emotion);
  return `<section class="card feeling-card" id="feeling-card"><span class="feel-aura" aria-hidden="true"><i></i><i></i><i></i></span><div class="feeling-row"><div><h2 class="dual"><span>${t("Feeling")}</span> <span class="muted">${t(e ? "today" : "right now?")}</span></h2>${e ? `<p class="feeling-now"><span>${esc(t(e.label))}</span> <bdi dir="ltr">${nf(f.intensity)}%</bdi></p><div class="feeling-bar" aria-hidden="true"><span style="width:${f.intensity}%"></span></div>` : `<p class="muted">${t("Check in and get a verse and a dhikr for how you feel.")}</p>`}</div><button class="btn ${e ? "secondary" : ""}" data-feeling="open">${t(e ? "Update" : "Check in")}</button></div></section>`;
}

// ---- Sheet ----
function step1(d) {
  return `<div class="feeling-step" data-step="1"><p class="label-like" id="feeling-q1">${t("How are you feeling?")}</p><div class="chips feeling-chips" role="radiogroup" aria-labelledby="feeling-q1">${EMOTIONS.map((e) => `<button type="button" role="radio" class="chip ${d.emotion === e.id ? "selected" : ""}" aria-checked="${d.emotion === e.id}" data-feeling="emotion" data-id="${e.id}">${esc(t(e.label))}</button>`).join("")}</div>
<label class="feeling-slider" for="feeling-intensity"><span>${t("How strongly?")}</span> <output id="feeling-pct" for="feeling-intensity"><bdi dir="ltr">${nf(d.intensity)}%</bdi></output></label>
<input type="range" id="feeling-intensity" min="0" max="100" step="5" value="${d.intensity}" aria-valuetext="${d.intensity}%">
<div class="row between section-gap"><span></span><button class="btn" data-feeling="next" ${d.emotion ? "" : "disabled"}>${t("Next")}</button></div></div>`;
}
function step2(d) {
  return `<div class="feeling-step" data-step="2"><p class="label-like" id="feeling-q2">${t("What is the reason?")}</p><div class="chips feeling-chips" role="radiogroup" aria-labelledby="feeling-q2">${REASONS.map((r) => `<button type="button" role="radio" class="chip ${d.reason === r.id ? "selected" : ""}" aria-checked="${d.reason === r.id}" data-feeling="reason" data-id="${r.id}">${esc(t(r.label))}</button>`).join("")}</div>
<label for="feeling-note">${t("Anything to add? (optional)")}</label><input id="feeling-note" maxlength="140" value="${esc(d.note)}" placeholder="${t("A few words, only for you")}">
<div class="row between section-gap"><button class="linkbtn" data-feeling="back">${t("Back")}</button><div class="row"><button class="btn secondary" data-feeling="skip">${t("Skip")}</button><button class="btn" data-feeling="save">${t("See guidance")}</button></div></div></div>`;
}
function surahName(c) {
  const s = quranMeta()?.surahs?.find((x) => x.n === c);
  return s ? (session.lang === "ar" ? s.ar : `Surah ${s.en}`) : `${t("Surah")} ${c}`;
}
function step3(d) {
  const g = guidanceFor(d.emotion, d.reason);
  const verses = versesFor(g.verse, window.SOURCE_DATA?.quran || []);
  const entry = adhkarLibrary.resolve(g.dhikr);
  const heavy = emotionById(d.emotion).tone === "heavy";
  const vkey = "q:" + g.verse.join(",");
  const verseHtml = verses.length ? `<article class="guide-verse"><div class="row between"><span class="eyebrow">${t("From the Quran")}</span>${speakButton(vkey)}</div><p class="quote" lang="ar" dir="rtl">${verses.map((v) => esc(v.ar)).join(" ۝ ")}</p><p class="tr" lang="en" dir="ltr">${verses.map((v) => esc(v.en)).join(" ")}</p><small class="source">${esc(surahName(verses[0].chapter))} <bdi dir="ltr">${refLabel(g.verse)}</bdi> · Abdel Haleem</small></article>` : "";
  const dhikrHtml = entry ? `<article class="guide-dhikr"><div class="row between"><span class="eyebrow">${t("A dhikr for now")}</span>${speakButton(entry.id)}</div><p class="quote" lang="ar" dir="rtl">${esc(entry.text)}</p>${translationBlock(entry)}<small class="source">${esc(t(entry.categoryLabel || ""))}${entry.count ? ` · <bdi dir="ltr">${nf(entry.count)}×</bdi>` : ""} · ${esc(entry.provenance?.dataset || "")}</small><div class="row wrap section-gap"><button class="btn" data-feeling="start" data-id="${esc(entry.id)}">${t("Start dhikr")}</button></div></article>` : "";
  const care = heavy && d.intensity >= 80 ? `<p class="feeling-care">${t("If this feeling stays heavy, talk to someone you trust or a counsellor. You don't have to carry it alone.")}</p>` : "";
  return `<div class="feeling-step feeling-guide" data-step="3"><p class="feeling-summary">${esc(t(emotionById(d.emotion).label))} · <bdi dir="ltr">${nf(d.intensity)}%</bdi>${d.reason ? ` · ${esc(t(reasonById(d.reason).label))}` : ""}</p>${verseHtml}${dhikrHtml}${care}<div class="row between section-gap">${translationToggle()}<button class="btn secondary" data-feeling="done">${t("Done")}</button></div></div>`;
}
function body() { const d = draft(); return `<div class="feeling-sheet">${[step1, step2, step3][d.step - 1](d)}</div>`; }
function paint() {
  const box = document.querySelector("#modal .feeling-sheet");
  if (box) { box.outerHTML = body(); document.querySelector("#modal .feeling-step button:not([disabled]), #modal .feeling-step input")?.focus({ preventScroll: true }); }
}

export function openFeeling() {
  const f = getDay(today()).feeling;
  session.feelingDraft = { step: 1, emotion: f?.emotion || null, intensity: f?.intensity ?? 50, reason: null, note: "" };
  modal("Feeling", body());
  $("#modal").classList.add("feeling-modal");
  if (!quranMeta()) loadQuranMeta().catch(() => {});
}

function save(withReason) {
  const d = draft(), day = getDay(today());
  const before = day.feeling;
  day.feeling = { emotion: d.emotion, intensity: Math.round(d.intensity), reason: withReason ? d.reason : null, note: withReason && d.note.trim() ? d.note.trim().slice(0, 140) : null, at: new Date().toISOString() };
  if (storage.save() === false) { if (before) day.feeling = before; else delete day.feeling; return false; }
  if (!withReason) { d.reason = null; d.note = ""; }
  return true;
}

document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-feeling]");
  if (!el) return;
  const d = draft(), what = el.dataset.feeling;
  if (what === "open") return openFeeling();
  if (what === "emotion") { d.emotion = el.dataset.id; return paint(); }
  if (what === "reason") { d.reason = d.reason === el.dataset.id ? null : el.dataset.id; return paint(); }
  if (what === "next" && d.emotion) { d.step = 2; return paint(); }
  if (what === "back") { d.step = 1; return paint(); }
  if (what === "skip" || what === "save") { if (save(what === "save")) { d.step = 3; paint(); } return; }
  if (what === "start") { const id = el.dataset.id; stop(); $("#modal").close(); render(); return startDhikr(id); }
  if (what === "done") { $("#modal").close(); render(); }
});
function startDhikr(id) {
  const b = document.createElement("button"); b.hidden = true; b.dataset.dhikrOpen = id; document.body.append(b); b.click(); b.remove();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "feeling-intensity") {
    const d = draft(); d.intensity = Number(e.target.value);
    e.target.setAttribute("aria-valuetext", d.intensity + "%");
    const out = document.querySelector("#feeling-pct bdi"); if (out) out.textContent = nf(d.intensity) + "%";
  } else if (e.target.id === "feeling-note") draft().note = e.target.value;
});
document.addEventListener("close", (e) => { if (e.target.id === "modal") e.target.classList.remove("feeling-modal"); }, true);

export function feelingHistory(keys) {
  const rows = keys.slice().reverse().map(key => {
    const f = session.state.days[key]?.feeling;
    const emotion = f && emotionById(f.emotion);
    return emotion ? `<li><time datetime="${key}">${key}</time> · ${esc(t(emotion.label))} · ${nf(f.intensity)}%</li>` : "";
  }).join("");
  return rows ? `<details class="card"><summary>${t("Feeling history")} · ${session.month}</summary><ul>${rows}</ul></details>` : "";
}
