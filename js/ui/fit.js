// 2.46.0: long words (Malayalam, Tamil, Turkish…) used to break and leave one letter on the next
// line. Where a word is wider than its place, the label gets a little smaller, never under 10.5 px.
const LABELS = ".tool-name, .topic-name, .dr-row > span, .mf-text p, .now-set-text h2, .quick-jump-btn > span, .orb-label";
export function fitWords(root = document) {
  const list = [...root.querySelectorAll(LABELS)];
  for (const el of list) { el.style.fontSize = ""; el.style.overflowWrap = "normal"; }
  const sizes = list.map((el) => (el.clientWidth && el.scrollWidth > el.clientWidth ? parseFloat(getComputedStyle(el).fontSize) * el.clientWidth / el.scrollWidth - 0.1 : 0));
  list.forEach((el, i) => { el.style.overflowWrap = ""; if (sizes[i]) el.style.fontSize = `${Math.max(10.5, sizes[i]).toFixed(1)}px`; });
}
