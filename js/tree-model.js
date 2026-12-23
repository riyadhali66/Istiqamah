// 2.36.0: My tree. Every completed prayer or habit since the seed was planted helps one tree grow
// through nine pictures. It is never compared with the calendar: a day without a deed changes
// nothing. Pure data and maths, no DOM.
export const STAGES = [
  [0, "A seed"], [3, "A sprout"], [12, "A seedling"], [30, "A small tree"], [70, "A young tree"],
  [140, "A big tree"], [230, "Birds have come"], [330, "The first fruits"], [450, "Full of fruit"],
];
export const FULL = STAGES.at(-1)[0];
export const picture = (stage) => `./assets/tree/${stage + 1}.webp`;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const count = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
// start: the day the first seed was planted. base: deeds already used by earlier trees.
export function validTree(x) {
  return !!x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).every((k) => ["start", "base", "grown"].includes(k)) &&
    typeof x.start === "string" && DAY.test(x.start) && Number.isFinite(Date.parse(x.start + "T12:00:00Z")) && count(x.base, 1e7) && count(x.grown, 1e5);
}
// Completed prayers and habits from the planting day on. Reading past days never changes them.
export function deedsSince(days, start) {
  let n = 0;
  for (const [key, d] of Object.entries(days || {})) {
    if (key < start) continue;
    for (const h of d.snapshot || []) if ((Number(d.values?.[h.id]) || 0) >= h.target) n++;
  }
  return n;
}
export function growth(deeds) {
  const n = Math.max(0, deeds);
  let stage = 0;
  STAGES.forEach(([from], i) => { if (n >= from) stage = i; });
  const from = STAGES[stage][0], to = STAGES[stage + 1]?.[0];
  return { deeds: n, stage, label: STAGES[stage][1], next: STAGES[stage + 1]?.[1] || null, share: to ? (n - from) / (to - from) : 1 };
}
