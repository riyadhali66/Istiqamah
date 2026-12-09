// Animated Tasbih stage (2.10.0). The Tasbih tool's counter sits on the same living scenes as
// the full-screen dhikr counter: a detailed scene for Rizq, Sleep, Morning and Forgiveness
// dhikr (moved forward by the count), a breathing ambient scene for everything else and the
// free counter. Every saved count gets a ring step, a press bounce, a floating +1, a ripple,
// a soft pop and a light vibration; reaching the target celebrates.
// The app re-renders the view after each count, so this module keeps the scene's state and
// re-attaches to the new canvas before the next paint.
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.11.0";
import { session } from "../session.js?v=2.11.0";
import { t } from "../i18n.js?v=2.11.0";
import { esc } from "../utils.js?v=2.11.0";
import { drawScene } from "./dhikr-scenes.js?v=2.11.0";
import { themeFor, tierFor, ambientFor, progressFor } from "../dhikr-model.js?v=2.11.0";
import { soundOn, setSound, pop, haptic } from "../dhikr-feedback.js?v=2.11.0";
import { celebrate, reducedMotion } from "./core.js?v=2.11.0";

const R = 104, RING = 2 * Math.PI * R;
const S = { key: null, shown: 0, target: 0, ring: 0, ripples: [], raf: 0, ctx: null, canvas: null, w: 0, h: 0, theme: "simple", palette: null, before: null };

// What the stage shows for the current selection (catalog entry or free counter).
export function stageInfo(entry, n, goal) {
  if (entry) {
    const pr = progressFor(n, goal);
    return { key: entry.id, theme: tierFor(entry) === "detailed" ? themeFor(entry) : "simple", palette: ambientFor(entry), ring: pr.ring, scene: pr.scene, done: pr.done, round: !!pr.round };
  }
  const g = goal || 33, inRound = n % g;
  return { key: "free", theme: "simple", palette: ambientFor({ category: "general" }), ring: n && !inRound ? 1 : inRound / g, scene: Math.min(1, inRound / g), done: false, round: n > 0 && !inRound };
}

export function stageMarkup(info, buttonHtml) {
  const from = S.key === info.key ? S.ring : info.ring; // start where the ring was, then glide
  return `<div class="tasbih-stage ${info.done ? "done" : ""}" data-key="${esc(info.key)}" data-theme="${info.theme}" data-ring="${info.ring}" data-scene="${info.scene}" data-round="${info.round}">
<canvas class="tasbih-scene" aria-hidden="true"></canvas>
<button type="button" class="stage-sound" data-tasbih-sound aria-pressed="${soundOn()}" aria-label="${t("Tap sound")}">${soundOn() ? "♪" : "<s>♪</s>"}</button>
<div class="tasbih-ring-wrap"><svg class="tasbih-ring" viewBox="0 0 240 240" aria-hidden="true"><circle class="track" cx="120" cy="120" r="${R}"/><circle class="bar" cx="120" cy="120" r="${R}" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - from)).toFixed(1)}"/></svg>${buttonHtml}</div></div>`;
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
  pop(final); haptic(final);
  if (reducedMotion()) return;
  btn.classList.add("pressed");
  const plus = document.createElement("span");
  plus.className = "tasbih-plus"; plus.textContent = "+1"; plus.setAttribute("aria-hidden", "true");
  stage.append(plus); setTimeout(() => plus.remove(), 800);
  const r = S.canvas.getBoundingClientRect();
  S.ripples.push({ x: (b.x ?? r.left + r.width / 2) - r.left, y: (b.y ?? r.top + r.height / 2) - r.top, t0: performance.now() / 1000 });
  S.ripples = S.ripples.slice(-6);
  if (final) { celebrate(btn); stage.classList.add("celebrate"); setTimeout(() => stage.classList.remove("celebrate"), 1200); }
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
