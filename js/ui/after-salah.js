// 2.46.0: the after-salah guide's screen, and its row on Today and Dhikr.
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, icon } from "../utils.js?v=2.46.0";
import { today } from "../dates.js?v=2.46.0";
import { PRAYERS, stepsFor, currentPrayer, dayFor, place, finished, finishedToday, put, count } from "../after-salah.js?v=2.46.0";
import { noteMarkup } from "../count-note.js?v=2.46.0";
import { duaTitle } from "../dua-topics.js?v=2.46.0";
import { translationBlock, translationToggle } from "../translation-pref.js?v=2.46.0";
import { speakButton } from "../read-aloud.js?v=2.46.0";
import { pop, haptic } from "../dhikr-feedback.js?v=2.46.0";
import { volumeButton } from "../volume-count.js?v=2.46.0";
import { render, celebrate, reducedMotion } from "./core.js?v=2.46.0";
import { lead } from "./heading.js?v=2.46.0";

const RING = 2 * Math.PI * 52;
const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const chosen = () => session.afterSalah || currentPrayer().prayer;
const of = (a, b) => t("{done} of {total}").replace("{done}", nf(a)).replace("{total}", nf(b));
let busy = 0;

export function view_after_salah() {
  busy = 0;
  const prayer = chosen(), key = dayFor(prayer), steps = stepsFor(prayer), at = place(prayer, key), step = steps[at.i];
  const chips = `<div class="rt-parts as-prayers" role="group" aria-label="${t("Prayers")}">${PRAYERS.map((p) => `<button type="button" class="rt-part" data-as="prayer" data-id="${p}" aria-pressed="${p === prayer}">${finished(p, dayFor(p)) ? icon("check") : ""}${t(p)}</button>`).join("")}</div>`;
  const bar = `<div class="as-bar" aria-hidden="true">${steps.map((_, i) => `<i class="${i < at.i ? "done" : i === at.i ? "on" : ""}"></i>`).join("")}</div>`;
  const body = step ? `<section class="card as-card" aria-labelledby="as-title"><div class="cardhead"><h2 id="as-title">${esc(step.title ? t(step.title) : duaTitle(step.entry, session.lang))}</h2><small id="as-step">${of(at.i + 1, steps.length)}</small></div>${bar}
<p class="quote as-ar" lang="ar" dir="rtl">${esc(step.entry.text)}</p>${step.entry.transliteration && session.lang !== "ar" ? `<p class="dua-transliteration" dir="ltr">${esc(step.entry.transliteration)}</p>` : ""}${session.lang === "ar" ? "" : translationBlock(step.entry)}
<p class="dua-ref"><bdi dir="ltr">${esc(step.ref)}</bdi></p>
<button type="button" class="as-tap" data-as="tap" aria-label="${t("Count")}: ${nf(at.n)} / ${nf(step.goal)}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="52"/><circle class="bar" cx="60" cy="60" r="52" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${(RING * (1 - at.n / step.goal)).toFixed(2)}"/></svg><span><b>${nf(at.n)}</b><small>/ ${nf(step.goal)}</small></span></button>
${step.n ? noteMarkup("hadith") : `<p class="count-note none">${t("The source gives no number")} · ${t("Read it once")}</p>`}
<div class="tasbih-utils as-utils"><button type="button" class="util" data-as="undo" ${at.n || at.i ? "" : "disabled"}><span aria-hidden="true">↶</span><small>${t("Undo")}</small></button><button type="button" class="util" data-as="skip"><span aria-hidden="true" class="flip-rtl arrow">⇥</span><small>${t("Skip")}</small></button><button type="button" class="util" data-tasbih-wake aria-pressed="false"><span aria-hidden="true">☀</span><small>${t("Screen on")}</small></button>${volumeButton()}</div>
<div class="row wrap as-more">${step.title === "Istighfar" ? "" : speakButton(step.entry.id, "dua-listen").replace("<button ", `<button data-label="${esc(t("Listen"))}" `)}${session.lang === "ar" ? "" : translationToggle()}</div></section>`
    : `<section class="card as-card as-done"><span class="as-check">${icon("check")}</span><h2>${t("Alhamdulillah — target complete")}</h2><p class="muted">${t("After {prayer}").replace("{prayer}", t(prayer))} · ${of(steps.length, steps.length)}</p><button type="button" class="btn secondary" data-as="again">${t("Start again")}</button></section>`;
  return `<div class="stack after-salah" id="after-salah-root">${lead(t("After-salah guide"), "Stay seated,", "and remember Allah.")}${chips}${body}<p class="subtle">${t("One by one, it moves on by itself. Your place is saved for each prayer.")}</p></div>`;
}

const row = (small) => `<button type="button" class="card routine-link after-salah-link" data-dash="tool" data-id="after-salah"><span class="tool-icon">${icon("tasbih")}</span><span class="rl-text"><strong>${t("After-salah guide")}</strong><small>${small}</small></span><svg class="icon flip-rtl" aria-hidden="true"><use href="#i-chevron"/></svg></button>`;
export const dhikrLink = () => row(`${of(finishedToday(), PRAYERS.length)} · ${t("One by one after each prayer")}`);
// On Today only in the hour after the adhan, until it is finished.
export function todayLink() {
  const c = currentPrayer();
  if (session.selectedDate !== today() || c.since == null || c.since > 60 || finished(c.prayer, c.key)) return "";
  return row(`${t("After {prayer}").replace("{prayer}", t(c.prayer))} · ${of(place(c.prayer, c.key).i, stepsFor(c.prayer).length)}`);
}

const focusTap = () => document.querySelector(".as-tap")?.focus({ preventScroll: true });
document.addEventListener("click", (event) => {
  if (event.target.closest?.('[data-id="after-salah"]')) { session.afterSalah = null; return; }
  const el = event.target.closest?.("[data-as]");
  if (!el || (busy && el.dataset.as === "tap")) return;
  const prayer = chosen(), key = dayFor(prayer), at = place(prayer, key), steps = stepsFor(prayer);
  switch (el.dataset.as) {
    case "prayer": session.afterSalah = el.dataset.id; render(); document.querySelector(`[data-as="prayer"][data-id="${el.dataset.id}"]`)?.focus({ preventScroll: true }); return;
    case "skip": put(prayer, key, Math.min(steps.length, at.i + 1), 0); render(); return focusTap();
    case "undo": put(prayer, key, at.n ? at.i : Math.max(0, at.i - 1), at.n ? at.n - 1 : 0); render(); return focusTap();
    case "again": put(prayer, key, 0, 0); render(); return focusTap();
  }
  const r = count(prayer, key); // saves first
  if (!r) return;
  pop(r.done); haptic(r.done);
  el.querySelector("b").textContent = nf(r.n);
  el.querySelector(".bar").style.strokeDashoffset = (RING * (1 - r.n / r.goal)).toFixed(2);
  el.setAttribute("aria-label", `${t("Count")}: ${nf(r.n)} / ${nf(r.goal)}`);
  const undo = document.querySelector('[data-as="undo"]'); if (undo) undo.disabled = false;
  if (!r.done) return;
  el.classList.add("full");
  if (r.last) celebrate(el);
  const mark = (busy = Date.now());
  setTimeout(() => { // a short pause on the full ring, then the next one
    if (busy !== mark) return;
    busy = 0;
    if (!document.querySelector("#after-salah-root")) return;
    render(); focusTap();
    document.querySelector("#as-title, .as-done h2")?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "instant" : "smooth" });
  }, 600);
});
