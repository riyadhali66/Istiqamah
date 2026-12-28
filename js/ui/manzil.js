// Manzil (2.16.0; 2.16.1 standard sequence ending at An-Nas): the Manzil passages in a quiet reader.
// Text: data/manzil.json, built by tools/build-manzil.py from the Quran API at a pinned commit:
// King Fahd Quran Complex Uthmani Hafs Arabic and Marmaduke Pickthall's English (1930, public
// domain). Nothing is written, translated or edited here; verses are only shown in order.
// "Mark Manzil completed" ticks a Manzil intention for today, so it counts in the score and streak.
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, icon, featureIcon, toast } from "../utils.js?v=2.46.0";
import { today } from "../dates.js?v=2.46.0";
import { getDay, save, syncTodayHabits } from "../records.js?v=2.46.0";
import { lead } from "./heading.js?v=2.46.0";
import { scene } from "./art.js?v=2.46.0";
import { render, celebrate } from "./core.js?v=2.46.0";
import { translationToggle, showTranslation } from "../translation-pref.js?v=2.46.0";

export const HABIT = { id: "manzil", label: "Manzil", category: "Faith", target: 1, unit: "", weight: 1 };
const SIZE_KEY = "istiqamah.manzilSize", MODE_KEY = "istiqamah.manzilMode";
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const arNum = (n) => new Intl.NumberFormat("ar-EG", { useGrouping: false }).format(n);
const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);

let data = null, loading = null;
export function loadManzil() {
  if (data) return Promise.resolve(data);
  return (loading ??= fetch("data/manzil.json?v=2.46.0").then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((d) => (data = d)).catch((e) => { loading = null; throw e; }));
}
export const manzilDone = (key = today()) => (getDay(key).values?.manzil || 0) >= 1;
const ui = () => (session.manzil ??= { i: 0 });

export function setManzilDone(done) {
  const habits = session.state.habits;
  if (!habits.some((h) => h.id === HABIT.id)) { habits.push({ ...HABIT }); syncTodayHabits(); }
  const d = getDay(today());
  if (!(d.snapshot || []).some((h) => h.id === HABIT.id)) syncTodayHabits();
  d.values[HABIT.id] = done ? 1 : 0;
  return save();
}

// ---- Toolkit feature card (Today) ----
export function manzilCard() {
  const done = manzilDone();
  return `<article class="manzil-feature ${done ? "done" : ""}" id="manzil-card"><span class="manzil-icon">${featureIcon("manzil")}</span><div class="mf-text"><h3>${t("Manzil")}</h3><p>${t("Verses of protection & ruqyah")}</p></div><span class="mf-badge ${done ? "on" : ""}">${done ? `${icon("check")} ${t("Done today")}` : t("Not yet today")}</span><button class="mf-go" data-manzil="open">${t("Recite")} <span class="flip-rtl arrow" aria-hidden="true">→</span></button></article>`;
}

// ---- Reader ----
function header(d) {
  const total = d.verses.length, i = Math.min(ui().i, total - 1), done = manzilDone();
  const mode = pref(MODE_KEY, "scroll");
  return `${lead(t("Manzil"), "Guard your day", "with the words of Allah.")}<section class="now-set art-tile manzil-top">${scene("manzil")}${done ? `<span class="now-set-badge">${icon("check")} ${t("Done today")}</span>` : ""}<div class="now-set-text"><div><h2>${t("Verses of protection & ruqyah")}</h2><p>${nf(total)} ${t("verses")} · ${t("14 surahs, ending with An-Nas")}</p></div></div></section><section class="card manzil-head">
<div class="manzil-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${i + 1}" aria-label="${t("Verse")} ${i + 1} / ${total}"><span style="width:${(((i + 1) / total) * 100).toFixed(2)}%"></span></div><p class="manzil-count" id="manzil-count" aria-live="polite">${t("Verse")} <bdi dir="ltr">${nf(i + 1)}</bdi> ${t("of")} <bdi dir="ltr">${nf(total)}</bdi></p>
<div class="manzil-controls"><div class="tr-pill" role="radiogroup" aria-label="${t("Reading mode")}">${[["scroll", "Scroll"], ["step", "One by one"]].map(([v, l]) => `<button type="button" role="radio" data-manzil="mode" data-value="${v}" aria-checked="${mode === v}">${t(l)}</button>`).join("")}</div><div class="manzil-size" role="group" aria-label="${t("Text size")}"><button class="iconbtn" data-manzil="size" data-value="-2" aria-label="${t("Smaller text")}">A−</button><button class="iconbtn" data-manzil="size" data-value="2" aria-label="${t("Larger text")}">A+</button></div>${translationToggle()}</div>
<p class="subtle manzil-note">${t("Transliteration is not shown: no licensed transliteration is bundled.")}</p></section>`;
}
const heading = (d, v) => `<h3 class="manzil-surah"><span lang="ar" dir="rtl">${esc(d.surahs[v.s].ar)}</span><small>${esc(d.surahs[v.s].en)} · ${v.part === "addendum" ? t("Addendum") : t("Surah")} ${nf(v.s)}</small></h3>${v.a === 1 && v.s !== 1 && v.s !== 9 ? `<p class="manzil-basmala" lang="ar" dir="rtl">${esc(d.basmala)}</p>` : ""}`;
const verse = (v, i) => `<article class="manzil-verse" data-mi="${i}" id="mv-${i}"><p class="manzil-ar" lang="ar" dir="rtl">${esc(v.ar)} <span class="ayah-no">﴿${arNum(v.a)}﴾</span></p><p class="tr manzil-en" lang="en" dir="ltr"><span class="ref">${nf(v.s)}:${nf(v.a)}</span> ${esc(v.en)}</p></article>`;

function body(d) {
  const mode = pref(MODE_KEY, "scroll"), total = d.verses.length;
  if (mode === "step") {
    const i = Math.min(ui().i, total - 1), v = d.verses[i], prev = d.verses[i - 1];
    const newPassage = !prev || prev.s !== v.s || prev.a !== v.a - 1;
    return `<section class="card manzil-step" id="manzil-step" tabindex="0" aria-label="${t("Verse")} ${i + 1} / ${total}">${newPassage ? heading(d, v) : `<p class="subtle manzil-cont">${esc(d.surahs[v.s].en)}</p>`}${verse(v, i)}<div class="row between manzil-nav"><button class="btn secondary" data-manzil="step" data-value="-1" ${i === 0 ? "disabled" : ""}><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("Previous")}</button>${i === total - 1 ? doneButton() : `<button class="btn" data-manzil="step" data-value="1">${t("Next")} <span class="flip-rtl arrow" aria-hidden="true">→</span></button>`}</div></section>`;
  }
  let html = "", prev = null;
  d.verses.forEach((v, i) => {
    if (!prev || prev.s !== v.s || prev.a !== v.a - 1 || prev.part !== v.part) html += `${prev ? "</section>" : ""}${v.part === "addendum" && prev?.part !== "addendum" ? `<h2 class="section-title manzil-addendum">${t("Addendum")}: ${t("verses of reliance & protection")}</h2>` : ""}<section class="card manzil-passage">${heading(d, v)}`;
    html += verse(v, i); prev = v;
  });
  return `<div class="manzil-scroll" id="manzil-scroll">${html}</section></div><div class="manzil-end card">${doneButton()}</div>`;
}
function doneButton() {
  const done = manzilDone();
  return `<button class="btn ${done ? "secondary" : ""} manzil-done" data-manzil="done" aria-pressed="${done}">${done ? `${icon("check")} ${t("Manzil completed today")}` : t("Mark Manzil completed")}</button>`;
}

export function view_manzil() {
  if (!data) {
    loadManzil().then(() => session.tool === "manzil" && render()).catch(() => { const el = document.querySelector("#manzil-root"); if (el) el.innerHTML = `<p class="muted">${t("Manzil could not be loaded. Check your connection once; afterwards it works offline.")}</p><button class="btn secondary" data-manzil="retry">${t("Try again")}</button>`; });
    return `<div id="manzil-root" class="manzil-root"><section class="card"><p class="muted">${t("Loading…")}</p></section></div>`;
  }
  queueMicrotask(watchScroll);
  // Opened from the Today card or Quick tools: bring the reader into view.
  if (session.manzilJump) { session.manzilJump = false; queueMicrotask(() => document.querySelector("#manzil-root")?.scrollIntoView({ block: "start" })); }
  return `<div id="manzil-root" class="manzil-root" style="--manzil-size:${+pref(SIZE_KEY, 28)}px">${header(data)}${body(data)}</div>`;
}

// Continuous scroll: the counter follows the verse at the top of the screen.
let observer = null;
function watchScroll() {
  observer?.disconnect(); observer = null;
  const root = document.querySelector("#manzil-scroll");
  if (!root || !("IntersectionObserver" in window)) return;
  observer = new IntersectionObserver((entries) => {
    const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (top) updateCount(+top.target.dataset.mi);
  }, { rootMargin: "-20% 0px -70% 0px" });
  root.querySelectorAll(".manzil-verse").forEach((el) => observer.observe(el));
}
function updateCount(i) {
  ui().i = i;
  const total = data.verses.length, c = document.querySelector("#manzil-count"), bar = document.querySelector(".manzil-progress");
  if (c) c.innerHTML = `${t("Verse")} <bdi dir="ltr">${nf(i + 1)}</bdi> ${t("of")} <bdi dir="ltr">${nf(total)}</bdi>`;
  if (bar) { bar.setAttribute("aria-valuenow", i + 1); bar.firstElementChild.style.width = `${(((i + 1) / total) * 100).toFixed(2)}%`; }
}
function step(delta) {
  const total = data.verses.length;
  ui().i = Math.max(0, Math.min(total - 1, ui().i + delta));
  render();
  document.querySelector("#manzil-step")?.focus({ preventScroll: true });
}

document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-manzil]");
  if (!el) return;
  const { manzil: what, value } = el.dataset;
  if (what === "retry") return render();
  if (what === "open") { session.page = "tools"; session.tool = "manzil"; session.manzilJump = true; return render(); }
  if (!data) return;
  if (what === "mode") { setPref(MODE_KEY, value); if (value === "scroll") queueMicrotask(() => document.querySelector(`#mv-${ui().i}`)?.scrollIntoView({ block: "start" })); return render(); }
  if (what === "size") { const n = Math.max(20, Math.min(44, +pref(SIZE_KEY, 28) + +value)); setPref(SIZE_KEY, n); document.querySelector("#manzil-root")?.style.setProperty("--manzil-size", n + "px"); return; }
  if (what === "step") return step(+value);
  if (what === "done") {
    const now = !manzilDone();
    if (setManzilDone(now) === false) return;
    render();
    if (now) { toast("Manzil completed. May Allah protect you."); celebrate(document.querySelector(".manzil-done")); }
  }
});
document.addEventListener("keydown", (e) => {
  if (!e.target.closest?.("#manzil-step")) return;
  const rtl = document.documentElement.dir === "rtl";
  if (e.key === "ArrowRight") { e.preventDefault(); step(rtl ? -1 : 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); step(rtl ? 1 : -1); }
});
// Swipe in step mode (touch): left = next in LTR, mirrored in RTL.
let sx = null;
document.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && e.target.closest?.("#manzil-step") && !e.target.closest("button")) sx = e.clientX; });
document.addEventListener("pointerup", (e) => {
  if (sx == null) return;
  const dx = e.clientX - sx; sx = null;
  if (Math.abs(dx) < 60) return;
  const rtl = document.documentElement.dir === "rtl";
  step((dx < 0) !== rtl ? 1 : -1);
});
export { showTranslation };
