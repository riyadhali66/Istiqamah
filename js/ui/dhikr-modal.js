// Full-screen dhikr counter (2.7.0). Opens from any control with data-dhikr-open="<catalog id>".
// Counts are the same daily adhkar counts the rest of the app uses (adhkarLibrary), saved
// before any sound, vibration or animation runs.
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.9.0";
import { session } from "../session.js?v=2.9.0";
import { t } from "../i18n.js?v=2.9.0";
import { esc } from "../utils.js?v=2.9.0";
import { today } from "../dates.js?v=2.9.0";
import { render, celebrate, openDialog, reducedMotion } from "./core.js?v=2.9.0";
import { dhikrItem, progressFor, ambientFor } from "../dhikr-model.js?v=2.9.0";
import { drawScene } from "./dhikr-scenes.js?v=2.9.0";
import { speakButton } from "../read-aloud.js?v=2.9.0";
import { translationToggle } from "../translation-pref.js?v=2.9.0";

const SOUND_KEY = "istiqamah.dhikrSound";
const RING = 2 * Math.PI * 52; // circumference of the progress ring (r = 52)
let state = null; // { entry, item, key, shown, raf, ripples, video, ctx, w, h }
let audio = null;

const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
function setSound(on) { try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch {} }

// A short soft "pop", made with Web Audio so no sound file is needed.
function pop(final = false) {
  if (!soundOn()) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const now = audio.currentTime, notes = final ? [660, 880] : [520];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), at = now + i * 0.12;
      o.type = "sine"; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.55, at + 0.09);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(final ? 0.16 : 0.12, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + (final ? 0.35 : 0.1));
      o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.4);
    });
  } catch {}
}
// Light haptic: the native Haptics plugin when the app has it, otherwise the web vibration API.
function haptic(final = false) {
  try {
    const h = globalThis.Capacitor?.Plugins?.Haptics;
    if (h?.impact) return final ? h.notification?.({ type: "SUCCESS" }) ?? h.impact({ style: "MEDIUM" }) : h.impact({ style: "LIGHT" });
  } catch {}
  navigator.vibrate?.(final ? [20, 40, 20] : 15);
}

const ringOffset = (v) => (RING * (1 - v)).toFixed(2);
function goalOf(entry) { return library.target(entry); }

function markup(item, n) {
  const pr = progressFor(n, item.targetCount);
  return `${item.mediaUrl ? `<video class="dhikr-video" muted playsinline preload="auto" disablepictureinpicture aria-hidden="true"></video>` : ""}<canvas class="dhikr-scene" aria-hidden="true"></canvas><div class="dhikr-scrim" aria-hidden="true"></div>
<div class="dhikr-top"><span class="dhikr-label" id="dhikr-title">${esc(t(item.categoryLabel || "Tasbih"))}</span><div class="row">
<button class="dhikr-icon" data-dhikr="sound" aria-pressed="${soundOn()}" aria-label="${t("Tap sound")}">${soundOn() ? "♪" : "<s>♪</s>"}</button>
<button class="dhikr-icon" data-dhikr="close" aria-label="${t("Close")}">×</button></div></div>
<div class="dhikr-card ${pr.done ? "done" : ""}" data-dhikr="card" data-noswipe>
<button class="dhikr-tap" data-dhikr="tap" aria-label="${t("Count")}: ${n} / ${pr.goal}" ${pr.done ? "aria-disabled=\"true\"" : ""}>
<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="52"/><circle class="bar" cx="60" cy="60" r="52" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${ringOffset(pr.ring)}"/></svg>
<span class="dhikr-n"><bdi dir="ltr"><b>${n}</b><small>/ ${pr.goal}</small></bdi></span></button>
<div class="dhikr-text"><p class="dhikr-ar" lang="ar" dir="rtl">${esc(item.arabic)}</p>${item.transliteration ? `<p class="dhikr-tl">${esc(item.transliteration)}</p>` : ""}${item.translation ? `<p class="dhikr-tr tr" lang="en" dir="ltr">${esc(item.translation)}</p>` : `<small class="subtle tr tr-missing">${t("No English translation in the licensed source for this one.")}</small>`}${item.reference ? `<small class="source" lang="ar" dir="rtl">${esc(item.reference)}</small>` : ""}</div>
<div class="dhikr-foot"><span class="row dhikr-tools">${speakButton(item.id, "dhikr-play")}${translationToggle()}</span><span class="dhikr-status" aria-live="polite">${pr.done ? t("Target reached") : item.targetCount ? "" : t("No prescribed repetition count supplied by source.")}</span><button class="linkbtn" data-dhikr="reset">${t("Reset counter")}</button></div>
</div>`;
}

function update(final) {
  const s = state, n = library.count(s.entry, s.key), pr = progressFor(n, s.item.targetCount), d = s.dialog;
  d.querySelector(".dhikr-n b").textContent = n;
  d.querySelector(".dhikr-tap").setAttribute("aria-label", `${t("Count")}: ${n} / ${pr.goal}`);
  d.querySelector(".bar").style.strokeDashoffset = ringOffset(pr.ring);
  d.querySelector(".dhikr-card").classList.toggle("done", pr.done);
  if (pr.done) d.querySelector(".dhikr-tap").setAttribute("aria-disabled", "true"); else d.querySelector(".dhikr-tap").removeAttribute("aria-disabled");
  d.querySelector(".dhikr-status").textContent = pr.done ? t("Target reached") : pr.round ? t("Round complete") : s.item.targetCount ? "" : t("No prescribed repetition count supplied by source.");
  s.target = pr.scene;
  if (reducedMotion()) { s.shown = s.target; frame(performance.now(), true); }
  if (final) { celebrate(d.querySelector(".dhikr-tap")); d.querySelector(".dhikr-card").classList.add("celebrate"); setTimeout(() => d.querySelector(".dhikr-card")?.classList.remove("celebrate"), 1200); }
}

function tap(ev) {
  const s = state, before = library.count(s.entry, s.key), goal = s.item.targetCount;
  if (goal && before >= goal) return;
  library.increment(s.entry, s.key); // saves first
  const n = library.count(s.entry, s.key);
  if (n === before) return; // nothing saved (for example storage is full)
  const pr = progressFor(n, goal), final = pr.done || !!pr.round;
  pop(final); haptic(final);
  const btn = s.dialog.querySelector(".dhikr-tap");
  if (!reducedMotion()) {
    btn.classList.remove("pressed"); void btn.offsetWidth; btn.classList.add("pressed");
    const r = btn.getBoundingClientRect(), plus = document.createElement("span");
    plus.className = "dhikr-plus"; plus.textContent = "+1"; plus.setAttribute("aria-hidden", "true");
    plus.style.left = `${r.left + r.width / 2}px`; plus.style.top = `${r.top}px`;
    s.dialog.append(plus); setTimeout(() => plus.remove(), 800);
    const x = ev?.clientX || r.left + r.width / 2, y = ev?.clientY || r.top + r.height / 2;
    s.ripples.push({ x, y, t0: performance.now() / 1000 }); s.ripples = s.ripples.slice(-6);
  }
  update(final);
}

function resize() {
  const s = state; if (!s) return;
  const c = s.dialog.querySelector(".dhikr-scene"), dpr = Math.min(2, window.devicePixelRatio || 1);
  s.w = c.clientWidth || innerWidth; s.h = c.clientHeight || innerHeight;
  c.width = Math.round(s.w * dpr); c.height = Math.round(s.h * dpr);
  s.ctx = c.getContext("2d"); s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  frame(performance.now(), true);
}

function frame(now, once) {
  const s = state; if (!s || !s.ctx) return;
  const time = reducedMotion() ? 0 : now / 1000;
  s.shown += (s.target - s.shown) * (reducedMotion() ? 1 : 0.06); // ease the scene toward the new count
  const v = s.videoReady ? s.video : null;
  if (v) {
    const at = Math.min(v.duration - 0.05, s.shown * v.duration);
    if (Math.abs(v.currentTime - at) > 0.04 && !v.seeking) v.currentTime = at; // all-intra clips seek to any frame cheaply
  }
  drawScene(s.ctx, s.w, s.h, { theme: s.item.animationTier === "detailed" ? s.item.theme : "simple", p: s.shown, time, palette: ambientFor(s.entry), ripples: s.ripples, skipBackground: !!v });
  if (!once && !reducedMotion()) s.raf = requestAnimationFrame(frame);
}

export function openDhikr(id, key = today()) {
  const entry = library.resolve(id);
  if (!entry) return false;
  const dialog = document.querySelector("#dhikr");
  const item = dhikrItem(entry, { lang: session.lang, target: goalOf(entry) });
  const n = library.count(entry, key), pr = progressFor(n, item.targetCount);
  dialog.innerHTML = markup(item, n);
  dialog.dataset.theme = item.theme; dialog.dataset.tier = item.animationTier;
  state = { entry, item, key, dialog, shown: pr.scene, target: pr.scene, ripples: [], raf: 0, video: dialog.querySelector(".dhikr-video") };
  if (state.video) loadVideo(state, item.mediaUrl);
  openDialog(dialog);
  resize();
  if (!reducedMotion()) state.raf = requestAnimationFrame(frame);
  dialog.querySelector(".dhikr-tap").focus({ preventScroll: true });
  return true;
}

// Videos are read whole into memory (about 1 MB each) and played from a blob: URL, so
// seeking works the same from the network, the offline cache or the Android app.
// Until a clip is ready, and if it ever fails, the drawn scene shows instead.
const blobs = new Map();
async function loadVideo(s, url) {
  const v = s.video, fail = () => { if (state === s) { s.videoReady = false; s.dialog.classList.remove("has-video"); } v.remove(); };
  try {
    if (!blobs.has(url)) {
      const r = await fetch(url);
      if (!r.ok) throw Error("video " + r.status);
      blobs.set(url, URL.createObjectURL(await r.blob()));
    }
    if (state !== s) return;
    v.addEventListener("error", fail, { once: true });
    v.addEventListener("loadeddata", () => {
      if (state !== s || !v.duration) return fail();
      v.pause(); v.currentTime = Math.min(v.duration - 0.05, s.shown * v.duration);
      s.videoReady = true; s.dialog.classList.add("has-video");
      if (reducedMotion()) frame(performance.now(), true);
    }, { once: true });
    v.src = blobs.get(url);
  } catch { fail(); }
}

function closeDhikr() {
  const d = document.querySelector("#dhikr");
  if (d?.open) d.close();
}

// Wiring: one listener per document, installed once.
document.addEventListener("click", (e) => {
  const opener = e.target.closest("[data-dhikr-open]");
  if (opener) { e.preventDefault(); openDhikr(opener.dataset.dhikrOpen, opener.dataset.day || today()); return; }
  if (!state || !e.target.closest("#dhikr") || e.target.closest("[data-speak],[data-tr-toggle]")) return;
  const el = e.target.closest("[data-dhikr]");
  const what = el?.dataset.dhikr;
  if (what === "close") return closeDhikr();
  if (what === "sound") { setSound(!soundOn()); el.setAttribute("aria-pressed", soundOn()); el.innerHTML = soundOn() ? "♪" : "<s>♪</s>"; return; }
  if (what === "reset") { library.set(state.entry, 0, state.key); state.ripples = []; return update(false); }
  if (what === "tap" || (what === "card" && !e.target.closest("a,details,summary,.source"))) return tap(e);
});
document.addEventListener("close", (e) => {
  if (e.target.id !== "dhikr" || !state) return;
  cancelAnimationFrame(state.raf); state = null;
  e.target.innerHTML = "";
  render(); // refresh the lists behind with the new counts
}, true);
addEventListener("resize", () => state && resize());
