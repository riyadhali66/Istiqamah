// Animated Tasbih stage (2.10.0). The Tasbih tool's counter sits on the same living scenes as
// the full-screen dhikr counter: a detailed scene for Rizq, Sleep, Morning and Forgiveness
// dhikr (moved forward by the count), a breathing ambient scene for everything else and the
// free counter. Every saved count gets a ring step, a press bounce, a floating +1, a ripple,
// a soft pop and a light vibration; reaching the target celebrates.
// The app re-renders the view after each count, so this module keeps the scene's state and
// re-attaches to the new canvas before the next paint.
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.12.0";
import { session } from "../session.js?v=2.12.0";
import { t } from "../i18n.js?v=2.12.0";
import { esc } from "../utils.js?v=2.12.0";
import { drawScene } from "./dhikr-scenes.js?v=2.12.0";
import { themeFor, tierFor, ambientFor, progressFor } from "../dhikr-model.js?v=2.12.0";
import { soundOn, setSound, pop, haptic } from "../dhikr-feedback.js?v=2.12.0";
import { celebrate, reducedMotion, render } from "./core.js?v=2.12.0";
import { storage } from "../storage.js?v=2.12.0";
import { toast } from "../utils.js?v=2.12.0";

const R = 104, RING = 2 * Math.PI * R;
const S = { n: null, key: null, shown: 0, target: 0, ring: 0, ripples: [], raf: 0, ctx: null, canvas: null, w: 0, h: 0, theme: "simple", palette: null, before: null };

// What the stage shows for the current selection (catalog entry or free counter).
export const BEADS = 12, MILESTONES = [33, 66, 100];
// Beads lit for a guided count: bead k glows once count/target reaches k/12; all 12 at the target.
export function beadsLit(n, goal) { return goal ? (n >= goal ? BEADS : Math.floor((BEADS * n) / goal)) : 0; }

export function stageInfo(entry, n, goal, guided = !!entry) {
  if (entry) {
    const pr = progressFor(n, goal);
    return { key: entry.id, guided: true, n, theme: tierFor(entry) === "detailed" ? themeFor(entry) : "simple", palette: ambientFor(entry), ring: pr.ring, scene: pr.scene, done: pr.done, round: !!pr.round, beads: goal ? beadsLit(n, goal) : Math.round(pr.ring * BEADS) };
  }
  // Free counter: open-ended, no fractional progress; a soft pulse marks 33, 66 and 100.
  return { key: guided ? "earlier" : "free", guided: false, n, theme: "simple", palette: ambientFor({ category: "general" }), ring: 0, scene: 0.5, done: false, round: MILESTONES.includes(n), beads: 0 };
}

export function stageMarkup(info, buttonHtml) {
  const from = S.key === info.key ? S.ring : info.ring; // start where the ring was, then glide
  const beads = Array.from({ length: BEADS }, (_, k) => { const a = (k / BEADS) * 2 * Math.PI, /* the ring svg is already turned -90deg */ x = 120 + 116 * Math.cos(a), y = 120 + 116 * Math.sin(a); return `<circle class="bead ${k < info.beads ? "lit" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2"/>`; }).join("");
  const prev = S.key === info.key ? S.n : null, dir = prev == null || prev === info.n ? "" : info.n > prev ? "roll-up" : "roll-down";
  S.n = info.n;
  const btn = buttonHtml.replace(/>(\d+)<\/button>$/, `><span class="count-num ${dir}">$1</span></button>`);
  return `<div class="tasbih-stage ${info.done ? "done" : ""} ${info.guided ? "guided" : "free"}" data-key="${esc(info.key)}" data-theme="${info.theme}" data-ring="${info.ring}" data-scene="${info.scene}" data-round="${info.round}" data-n="${info.n}">
<canvas class="tasbih-scene" aria-hidden="true"></canvas>
<button type="button" class="stage-sound" data-tasbih-sound aria-pressed="${soundOn()}" aria-label="${t("Tap sound")}">${soundOn() ? "♪" : "<s>♪</s>"}</button>
<div class="tasbih-ring-wrap"><svg class="tasbih-ring" viewBox="0 0 240 240" aria-hidden="true"><circle class="track" cx="120" cy="120" r="${R}"/><circle class="bar" cx="120" cy="120" r="${R}" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - from)).toFixed(1)}"/><g class="beads">${beads}</g></svg>${btn}</div></div>`;
}

function resize() {
  const c = S.canvas, dpr = Math.min(2, window.devicePixelRatio || 1);
  S.w = c.clientWidth || 320; S.h = c.clientHeight || 300;
  c.width = Math.round(S.w * dpr); c.height = Math.round(S.h * dpr);
  S.ctx = c.getContext("2d"); S.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function frame(now, once) {
  if (!S.ctx || !S.canvas?.isConnected) { S.raf = 0; return; }
  const still = reducedMotion();
  S.shown += (S.target - S.shown) * (still ? 1 : 0.07);
  drawScene(S.ctx, S.w, S.h, { theme: S.theme, p: S.shown, time: still ? 0 : now / 1000, palette: S.palette, ripples: S.ripples });
  if (!once && !still) S.raf = requestAnimationFrame(frame);
  else S.raf = 0;
}

// Called whenever a stage appears in the page (first render or after a count).
function mount(stage) {
  const key = stage.dataset.key, ring = +stage.dataset.ring, scene = +stage.dataset.scene;
  const sameKey = S.key === key;
  S.canvas = stage.querySelector(".tasbih-scene");
  S.theme = stage.dataset.theme; S.palette = library.resolve(key) ? ambientFor(library.resolve(key)) : ambientFor({ category: "general" });
  if (!sameKey) { S.shown = scene; S.ripples = []; }
  S.target = scene; S.key = key;
  resize();
  frame(performance.now(), true); // paint now, before the browser shows the new canvas
  const bar = stage.querySelector(".tasbih-ring .bar");
  if (bar) requestAnimationFrame(() => { bar.style.strokeDashoffset = (RING * (1 - ring)).toFixed(1); });
  S.ring = ring;
  if (!reducedMotion() && !S.raf) S.raf = requestAnimationFrame(frame);
  // Feedback only for a count that was just saved from this stage.
  const b = S.before;
  S.before = null;
  if (!b || b.key !== key) return;
  const btn = stage.querySelector(".tasbih-button"), n = parseInt(btn?.textContent, 10);
  if (!(n > b.n)) return;
  const final = stage.classList.contains("done") || stage.dataset.round === "true";
  session.tasbihTaps = (session.tasbihTaps || 0) + 1;
  if (session.tasbihTaps >= 2) document.querySelector("#tap-hint")?.remove();
  if (stage.classList.contains("free") && final) { stage.classList.add("milestone"); setTimeout(() => stage.classList.remove("milestone"), 900); }
  pop(final); haptic(final);
  if (reducedMotion()) return;
  btn.classList.add("pressed");
  const plus = document.createElement("span");
  plus.className = "tasbih-plus"; plus.textContent = "+1"; plus.setAttribute("aria-hidden", "true");
  stage.append(plus); setTimeout(() => plus.remove(), 800);
  const r = S.canvas.getBoundingClientRect();
  S.ripples.push({ x: (b.x ?? r.left + r.width / 2) - r.left, y: (b.y ?? r.top + r.height / 2) - r.top, t0: performance.now() / 1000 });
  S.ripples = S.ripples.slice(-6);
  if (final && stage.classList.contains("guided")) { celebrate(btn); stage.classList.add("celebrate"); setTimeout(() => stage.classList.remove("celebrate"), 1200); }
}

// Remember the count just before the app saves a new one.
document.addEventListener("click", (e) => {
  const sound = e.target.closest?.("[data-tasbih-sound]");
  if (sound) { setSound(!soundOn()); sound.setAttribute("aria-pressed", String(soundOn())); sound.innerHTML = soundOn() ? "♪" : "<s>♪</s>"; return; }
  const btn = e.target.closest?.('.tasbih-stage [data-action="tasbih"]');
  if (!btn || btn.disabled) return;
  const stage = btn.closest(".tasbih-stage");
  S.before = { key: stage.dataset.key, n: parseInt(btn.textContent, 10) || 0, x: e.clientX || null, y: e.clientY || null };
}, true);

new MutationObserver(() => {
  const stage = document.querySelector("#main .tasbih-stage");
  if (!stage) { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; S.ctx = null; return; }
  if (stage.querySelector(".tasbih-scene") !== S.canvas) mount(stage);
}).observe(document.documentElement, { childList: true, subtree: true });
addEventListener("resize", () => { const stage = document.querySelector("#main .tasbih-stage"); if (stage && S.canvas) { resize(); frame(performance.now(), true); } });

// ---- Screen on: Web Wake Lock, or the native KeepAwake plugin in the Android app ----
const wake = { sentinel: null, native: false };
const nativeAwake = () => globalThis.Capacitor?.isNativePlatform?.() && globalThis.IstiqamahPlugins?.KeepAwake;
export function wakeSupported() { return !!nativeAwake() || !!navigator.wakeLock?.request; }
export const wakeHeld = () => !!wake.sentinel || wake.native;
function syncWake() {
  const b = document.querySelector("[data-tasbih-wake]");
  if (!b) return;
  const on = wakeHeld(), ok = wakeSupported();
  b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on);
  b.disabled = !ok;
  b.title = ok ? "" : t("Keeping the screen on is not supported here");
  b.querySelector("small").textContent = t(ok ? "Screen on" : "Not available");
}
async function releaseWake() {
  try { if (wake.native) await nativeAwake()?.allowSleep(); } catch {}
  try { await wake.sentinel?.release(); } catch {}
  wake.sentinel = null; wake.native = false; syncWake();
}
async function requestWake() {
  try {
    if (nativeAwake()) { await nativeAwake().keepAwake(); wake.native = true; }
    else {
      wake.sentinel = await navigator.wakeLock.request("screen");
      wake.sentinel.addEventListener("release", () => { wake.sentinel = null; syncWake(); }); // the system can release it
    }
  } catch { wake.sentinel = null; wake.native = false; toast("The screen could not be kept on."); }
  syncWake();
}
document.addEventListener("visibilitychange", () => { if (document.hidden && wake.native) releaseWake(); });

// ---- Mode, reading card, reset confirmation ----
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-tasbih-mode],[data-tasbih-change],[data-tasbih-expand],[data-tasbih-askreset],[data-tasbih-cancel],[data-tasbih-wake],[data-action='tasbih-reset'],[data-action='tasbih-undo']");
  if (!el) return;
  const p = session.state.adhkarPrefs;
  if (el.dataset.tasbihMode) {
    const want = el.dataset.tasbihMode === "dhikr";
    if (want === !!p.selected) return;
    const id = want ? (library.resolve(localStorage.getItem("istiqamah.tasbihGuided") || "")?.id || library.filtered()[0]?.id || library.entries[0].id) : "";
    p.selected = id; session.tasbihConfirmReset = false;
    if (storage.save() === false) return;
    render(); document.querySelector(`[data-tasbih-mode="${el.dataset.tasbihMode}"]`)?.focus({ preventScroll: true });
  } else if (el.hasAttribute("data-tasbih-change")) {
    const pick = document.querySelector("#tasbih-picker"), sel = document.querySelector("#tasbih-adhkar");
    pick?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }); sel?.focus({ preventScroll: true });
  } else if (el.hasAttribute("data-tasbih-expand")) {
    session.tasbihOpen = !session.tasbihOpen; // no re-render: count and reading position stay put
    document.querySelector("#reading-more").hidden = !session.tasbihOpen;
    el.setAttribute("aria-expanded", String(session.tasbihOpen)); el.textContent = t(session.tasbihOpen ? "Show less" : "Show all");
    document.querySelector("#tasbih-reading")?.classList.toggle("open", session.tasbihOpen);
  } else if (el.hasAttribute("data-tasbih-askreset")) {
    session.tasbihConfirmReset = true; render(); document.querySelector("[data-tasbih-cancel]")?.focus({ preventScroll: true });
  } else if (el.hasAttribute("data-tasbih-cancel")) {
    session.tasbihConfirmReset = false; render(); document.querySelector("[data-tasbih-askreset]")?.focus({ preventScroll: true });
  } else if (el.hasAttribute("data-tasbih-wake")) {
    wakeHeld() ? releaseWake() : requestWake();
  } else if (el.dataset.action === "tasbih-reset") session.tasbihConfirmReset = false;
}, true);

new MutationObserver(() => {
  const btn = document.querySelector("[data-tasbih-wake]");
  if (!btn && wakeHeld()) releaseWake(); // left the Tasbih screen
  else if (btn && (btn.getAttribute("aria-pressed") === "true") !== wakeHeld() || (btn && btn.disabled !== !wakeSupported())) syncWake();
}).observe(document.documentElement, { childList: true, subtree: true });
