// 2.34.0: calm motion. Every tap redraws the page, so values would jump; this module remembers
// what was on screen before a redraw and moves the new drawing from there. Decoration only:
// records are saved and the page is usable before any of it runs, and "reduce motion" skips it.
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const RINGS = ".score-ring .bar, .dd-ring .val, .set-ring .bar";
const BARS = ".progress-track > div, .mini-progress > span";
const DONE = ".check.done[data-id], .prayer-chip.done[data-id]";

// Which way a page slides in: along the bottom bar, or into and out of a tool.
const TABS = ["today", "tools", "progress", "settings"];
const place = (view) => {
  const [page, tool] = view.split("/"), i = TABS.indexOf(page === "reflections" ? "tools" : page);
  return i < 0 ? null : i * 10 + (tool && tool !== "more" ? 1 : 0);
};
export function direction(from, to) {
  if (!from) return 0;
  const a = place(from), b = place(to);
  return a == null || b == null ? 0 : Math.sign(b - a);
}

const offset = (el) => parseFloat(el.getAttribute("stroke-dashoffset")) || 0;
const doneIds = (root) => new Set([...root.querySelectorAll(DONE)].map((el) => el.dataset.id));
const duaDone = (root) => root.querySelector("details.dua-pick[open] .dua-done")?.closest("details").dataset.libraryEntry;
const wholeDay = (root) => root.querySelector(".intent-progress > div")?.style.width === "100%";

export function capture(root) {
  if (still()) return null;
  return {
    rings: [...root.querySelectorAll(RINGS)].map(offset),
    bars: [...root.querySelectorAll(BARS)].map((el) => el.style.width),
    done: doneIds(root), dua: duaDone(root), day: wholeDay(root),
  };
}

const seen = (el) => { const r = el.getBoundingClientRect(); return r.width + r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
const move = (el, frames, duration, delay = 0) => el.animate(frames, { duration, delay, easing: EASE, fill: "backwards" });

// A soft gold light around what was just completed.
export function glow(el) {
  if (!el || still()) return;
  el.animate([{ offset: 0.35, boxShadow: "0 0 0 3px rgba(217,164,59,.38), 0 0 26px rgba(217,164,59,.34)" }], { duration: 1100, easing: "ease-in-out" });
}
// Dash settings are inherited, so they reach the path inside <use>.
const drawTick = (svg) => svg && move(svg, [{ strokeDasharray: "30", strokeDashoffset: 30 }, { strokeDasharray: "30", strokeDashoffset: 0 }], 380, 60);

function glide(svg) {
  const suns = svg.querySelectorAll(".sun, .sun-ring"), sun = svg.querySelector(".sun");
  const x = +sun.getAttribute("cx"), y = +sun.getAttribute("cy");
  const way = svg.querySelector("polyline").getAttribute("points").split(" ").map((p) => p.split(",").map(Number)).filter((p) => p[0] < x);
  if (way.length < 3) return;
  const frames = [...way, [x, y]].map(([a, b]) => ({ transform: `translate(${(a - x).toFixed(1)}px, ${(b - y).toFixed(1)}px)` }));
  suns.forEach((el) => move(el, frames, 1200, 120));
}

export function play(root, before, { entering, sameDay }) {
  if (!before || still()) return;
  // Next frame: the caller scrolls after drawing, and only what is on screen should move.
  requestAnimationFrame(() => {
    const rings = [...root.querySelectorAll(RINGS)], bars = [...root.querySelectorAll(BARS)];
    const keepR = !entering && rings.length === before.rings.length, keepB = !entering && bars.length === before.bars.length;
    rings.forEach((el, i) => {
      const to = offset(el), from = keepR ? before.rings[i] : entering ? parseFloat(el.getAttribute("stroke-dasharray")) : to;
      if (from !== to && seen(el)) move(el, [{ strokeDashoffset: from }, { strokeDashoffset: to }], entering ? 800 : 420, entering ? 160 : 0);
    });
    bars.forEach((el, i) => {
      const to = el.style.width, from = keepB ? before.bars[i] : entering ? "0%" : to;
      if (from !== to && seen(el)) move(el, [{ width: from || "0%" }, { width: to }], entering ? 800 : 420, entering ? 160 : 0);
    });
    if (entering) {
      root.querySelectorAll(".week-bars i > span").forEach((el, i) => {
        if (seen(el)) { el.style.transformOrigin = "bottom"; move(el, [{ transform: "scaleY(0)" }, { transform: "none" }], 620, 160 + i * 45); }
      });
      const path = root.querySelector(".sun-path");
      if (path && seen(path)) glide(path);
      return;
    }
    if (sameDay) {
      const fresh = [...root.querySelectorAll(DONE)].filter((el) => !before.done.has(el.dataset.id));
      if (fresh.length <= 2) fresh.forEach((el) => { drawTick(el.querySelector(".icon")); glow(el.closest(".habit-card, .rt-item") || el); });
      if (!before.day && wholeDay(root)) glow(root.querySelector(".intent-progress"));
    }
    const dua = duaDone(root);
    if (dua && dua !== before.dua) glow(root.querySelector("details.dua-pick[open] .dua-tap"));
  });
}
