// 2.32.0: the sun's path on the Today prayer card. Pure; the same curve as the Android card and widget
// (PrayerCardRenderer.arc): below the horizon before sunrise and after Maghrib, an arch between.
// events: [Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha] in ms.
const W = 320, TOP = 10, BASE = 46, BELOW = 12, PAD = 32;
export function sunPoint(events, at) {
  const [fajr, rise, , , set, isha] = events, time = Math.min(isha, Math.max(fajr, at));
  const x = PAD + ((W - 2 * PAD) * (time - fajr)) / (isha - fajr);
  const y = time <= rise ? BASE + (BELOW * (rise - time)) / (rise - fajr)
    : time >= set ? BASE + (BELOW * (time - set)) / (isha - set)
    : BASE - (BASE - TOP) * Math.sin((Math.PI * (time - rise)) / (set - rise));
  return [+x.toFixed(1), +y.toFixed(1)];
}
export function sunPathSvg(events, now) {
  if (events.length !== 6 || events.some((e, i) => !Number.isFinite(e) || (i && e <= events[i - 1]))) return "";
  const line = Array.from({ length: 65 }, (_, i) => sunPoint(events, events[0] + ((events[5] - events[0]) * i) / 64));
  const [sx, sy] = sunPoint(events, now);
  return `<svg class="sun-path" viewBox="0 0 ${W} 66" aria-hidden="true" data-events="${events.join(",")}">
<line class="horizon" x1="${PAD}" x2="${W - PAD}" y1="${BASE}" y2="${BASE}"/><polyline points="${line.map((p) => p.join(",")).join(" ")}"/>
${events.map((e) => { const [x, y] = sunPoint(events, e); return `<circle class="dot ${e <= now ? "past" : ""}" cx="${x}" cy="${y}" r="3.2"/>`; }).join("")}
<circle class="sun-ring" cx="${sx}" cy="${sy}" r="7.5"/><circle class="sun" cx="${sx}" cy="${sy}" r="4.8"/></svg>`;
}
// Moves the sun along without redrawing the card.
export function moveSun(svg, now = Date.now()) {
  const [x, y] = sunPoint(svg.dataset.events.split(",").map(Number), now);
  for (const c of svg.querySelectorAll(".sun,.sun-ring")) { c.setAttribute("cx", x); c.setAttribute("cy", y); }
}
