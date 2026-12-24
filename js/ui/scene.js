// 2.37.0: the living scene on the prayer card. The mosque, the hills and the palm leaves are
// pictures; sky, sun, moon, stars and birds are drawn here and follow .dash-hero[data-sky],
// which the prayer clock keeps current. Decoration only: hidden from screen readers, and still
// when the device asks for reduced motion.
import { walkers } from "./walkers.js?v=2.44.0";
import { breeze } from "./breeze.js?v=2.44.0";

const STARS = [[12, 21, 1], [22, 20, 1], [50, 15, 1], [31, 6, 0], [38, 30, 0], [59, 34, 0], [70, 12, 0], [5, 33, 0], [44, 40, 0], [64, 24, 0], [17, 10, 0]];
const star = ([x, y, big], i) => `<i class="${big ? "big" : ""}" style="left:${x}%;top:${y}%;--d:${(i * 0.7) % 4}s"></i>`;
const bird = (cls) => `<svg class="bird ${cls}" viewBox="0 0 24 10"><path d="M1 6c4-5 8-4 11 1 3-5 7-6 11-1"/></svg>`;
export function scene() {
  queueMicrotask(breeze);
  return `<div class="hero-scene" aria-hidden="true"><div class="sc-sky"></div><div class="sc-stars">${STARS.map(star).join("")}<b class="sc-shoot"></b></div>
<div class="sc-sun"></div><svg class="sc-moon" viewBox="0 0 40 40"><defs><linearGradient id="moon-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3CB"/><stop offset="1" stop-color="#EFC979"/></linearGradient></defs><path fill="url(#moon-g)" d="M17.500 3A17.500 17.500 0 1 0 38 25.500 15.500 15.500 0 0 1 17.500 3Z"/></svg>
<div class="sc-birds">${bird("one")}${bird("two")}${bird("three")}</div>
<img class="sc-mosque" src="./assets/hero/mosque.webp" width="900" height="577" alt="" decoding="async"><span class="sc-glow"></span>${walkers()}
<img class="sc-palm" src="./assets/hero/palm.webp" width="430" height="210" alt="" decoding="async"><svg class="sc-leaf" viewBox="0 0 12 30"><path d="M6 0c5 8 6 18 0 30C0 18 1 8 6 0Z"/></svg></div>`;
}
