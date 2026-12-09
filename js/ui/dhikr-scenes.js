// Canvas backgrounds for the dhikr counter (2.7.0).
// Tier 1 scenes take progress p (0..1) and draw that moment of the story, so every
// count moves the scene forward. Tier 2 is a calm breathing gradient with drifting
// particles. Every scene also draws the ripples left by taps.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a)); // 0..1 over the range a..b
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(c1, c2, t) {
  const a = hex(c1), b = hex(c2);
  return "#" + a.map((v, i) => Math.round(lerp(v, b[i], clamp(t))).toString(16).padStart(2, "0")).join("");
}
function rgba(c, alpha) { return `rgba(${hex(c).join(",")},${clamp(alpha)})`; }
// Stable pseudo-random numbers so stars and flowers do not jump between frames.
function rand(seed) { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function sky(ctx, w, h, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function stars(ctx, w, h, count, alpha, time, maxY = 0.6) {
  for (let i = 0; i < count; i++) {
    const x = rand(i) * w, y = rand(i + 99) * h * maxY, tw = 0.6 + 0.4 * Math.sin(time * 1.6 + i);
    ctx.fillStyle = `rgba(255,248,230,${clamp(alpha * tw)})`;
    ctx.beginPath(); ctx.arc(x, y, 0.6 + rand(i + 7) * 1.3, 0, Math.PI * 2); ctx.fill();
  }
}
// A rolling ridge line across the width, filled down to the bottom.
function ridge(ctx, w, h, base, amp, freq, phase, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, base + Math.sin(x / w * Math.PI * freq + phase) * amp + Math.sin(x / w * 13 + phase * 2) * amp * 0.15);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
}
function crescent(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.arc(x + r * 0.42, y - r * 0.18, r * 0.86, 0, Math.PI * 2, true);
  ctx.fillStyle = rgba(color, alpha); ctx.fill("evenodd");
  ctx.restore();
}
function palm(ctx, x, ground, size, color, dates = 0) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = "round";
  const topX = x + size * 0.16, topY = ground - size;
  ctx.lineWidth = size * 0.055; ctx.beginPath(); ctx.moveTo(x, ground); ctx.quadraticCurveTo(x + size * 0.02, ground - size * 0.55, topX, topY); ctx.stroke();
  const angles = [-172, -150, -128, -105, -80, -55, -32, -10];
  angles.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180, len = size * (0.5 + 0.08 * Math.sin(i * 1.7)), w = size * 0.05;
    const cx = topX + Math.cos(a) * len * 0.55, cy = topY + Math.sin(a) * len * 0.55;
    const tx = topX + Math.cos(a) * len, ty = topY + Math.sin(a) * len * 0.25 + len * 0.42;
    ctx.beginPath(); ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(cx, cy - w, tx, ty); ctx.quadraticCurveTo(cx, cy + w, topX, topY); ctx.fill();
  });
  if (dates > 0) {
    ctx.fillStyle = `rgba(214,150,60,${dates})`;
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(topX - size * 0.06 + (i % 4) * size * 0.035, topY + size * 0.06 + Math.floor(i / 4) * size * 0.04, size * 0.022, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// ---- Tier 1: Rizq — desert night, to golden sunrise over an oasis ----
function rizq(ctx, w, h, p, time) {
  sky(ctx, w, h, mix("#0B1030", "#F2A65A", seg(p, 0.15, 0.9)), mix("#1D1B3A", "#FFE3A3", seg(p, 0.1, 0.85)));
  stars(ctx, w, h, 70, 1 - seg(p, 0, 0.55), time);
  const sunY = lerp(h * 0.58, h * 0.22, seg(p, 0.2, 1));
  glow(ctx, w * 0.62, sunY, h * 0.45, "#FFD27A", seg(p, 0.2, 0.9) * 0.8);
  ctx.fillStyle = rgba("#FFE7A8", seg(p, 0.25, 0.6)); ctx.beginPath(); ctx.arc(w * 0.62, sunY, Math.min(w, h) * 0.07, 0, Math.PI * 2); ctx.fill();
  ridge(ctx, w, h, h * 0.5, h * 0.035, 1.6, 0.4, mix("#1A1626", "#D39A5B", p));
  ridge(ctx, w, h, h * 0.57, h * 0.03, 2.2, 1.8, mix("#120F1C", "#B97E45", p));
  // Oasis pool and grass appear as the dawn arrives.
  const oasis = seg(p, 0.45, 0.9);
  if (oasis > 0) {
    const cx = w * 0.46, cy = h * 0.6, rx = w * 0.22 * oasis, ry = h * 0.025 * oasis;
    ctx.fillStyle = rgba("#3AA6B9", 0.85); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * oasis})`; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(cx + Math.sin(time + i) * 8, cy, rx * (0.3 + i * 0.2), ry * 0.3, 0, 0, Math.PI); ctx.stroke(); }
    ctx.strokeStyle = mix("#3B5A2A", "#6FA34A", oasis);
    for (let i = 0; i < 26; i++) {
      const gx = cx - rx * 1.2 + rand(i + 40) * rx * 2.4, len = (6 + rand(i) * 12) * oasis;
      ctx.beginPath(); ctx.moveTo(gx, cy + ry * 0.6); ctx.lineTo(gx + Math.sin(time * 1.4 + i) * 2, cy + ry * 0.6 - len); ctx.stroke();
    }
  }
  palm(ctx, w * 0.18, h * 0.62, h * 0.24, mix("#0B0A12", "#3B5A2A", seg(p, 0.3, 1)), seg(p, 0.6, 1));
  palm(ctx, w * 0.8, h * 0.59, h * 0.16, mix("#0B0A12", "#4C6B33", seg(p, 0.4, 1)), seg(p, 0.7, 1));
}

// ---- Tier 1: Sleep — dusk, to a midnight indigo sky with a crescent moon ----
function sleep(ctx, w, h, p, time) {
  sky(ctx, w, h, mix("#C9706B", "#0C1033", seg(p, 0, 0.8)), mix("#F1A86B", "#232A63", seg(p, 0, 0.9)));
  glow(ctx, w * 0.5, h * 0.55, h * 0.6, "#FFB37A", (1 - seg(p, 0, 0.6)) * 0.5);
  stars(ctx, w, h, Math.round(20 + 90 * p), seg(p, 0.15, 0.8), time, 0.7);
  const moonY = lerp(h * 0.42, h * 0.18, seg(p, 0, 1)), r = Math.min(w, h) * 0.07;
  glow(ctx, w * 0.7, moonY, r * 4, "#F6E7B8", 0.35 * seg(p, 0.2, 1));
  crescent(ctx, w * 0.7, moonY, r, "#F6E7B8", 0.3 + 0.7 * seg(p, 0.1, 0.7));
  // Slow particles drifting upward, like settling breath.
  for (let i = 0; i < 24; i++) {
    const x = rand(i + 3) * w + Math.sin(time * 0.4 + i) * 12, y = h - ((time * (8 + rand(i) * 10) + rand(i + 5) * h) % h);
    ctx.fillStyle = `rgba(200,210,255,${0.25 * seg(p, 0.2, 1) * rand(i + 9)})`;
    ctx.beginPath(); ctx.arc(x, y, 1.5 + rand(i) * 2, 0, Math.PI * 2); ctx.fill();
  }
  ridge(ctx, w, h, h * 0.6, h * 0.03, 1.4, 0.9, mix("#5B3B5A", "#0A0C24", seg(p, 0, 0.8)));
}

// ---- Tier 1: Morning — misty pre-dawn hills, to golden morning with flowers and birds ----
function morning(ctx, w, h, p, time) {
  sky(ctx, w, h, mix("#2C3550", "#FFD98E", seg(p, 0.1, 0.9)), mix("#7D8AA3", "#FFF4D6", seg(p, 0.1, 0.9)));
  const sunY = lerp(h * 0.5, h * 0.18, seg(p, 0.15, 1));
  glow(ctx, w * 0.35, sunY, h * 0.5, "#FFC96B", seg(p, 0.15, 0.9) * 0.7);
  ctx.fillStyle = rgba("#FFF1C4", seg(p, 0.25, 0.6)); ctx.beginPath(); ctx.arc(w * 0.35, sunY, Math.min(w, h) * 0.06, 0, Math.PI * 2); ctx.fill();
  ridge(ctx, w, h, h * 0.42, h * 0.045, 1.2, 0.2, mix("#4A556E", "#8DB27A", p));
  ridge(ctx, w, h, h * 0.5, h * 0.04, 1.8, 2.1, mix("#3A445A", "#6E9F5C", p));
  ridge(ctx, w, h, h * 0.58, h * 0.035, 2.4, 4.0, mix("#2C3446", "#4F8A4A", p));
  // Mist lifts as the morning comes.
  const mist = 1 - seg(p, 0.2, 0.75);
  for (let i = 0; i < 3; i++) {
    const y = h * (0.44 + i * 0.07), g = ctx.createLinearGradient(0, y - 30, 0, y + 30);
    g.addColorStop(0, "rgba(235,240,250,0)"); g.addColorStop(0.5, `rgba(235,240,250,${0.45 * mist})`); g.addColorStop(1, "rgba(235,240,250,0)");
    ctx.fillStyle = g; ctx.fillRect(0, y - 30, w, 60);
  }
  // Flowers open across the nearest hill.
  const bloom = seg(p, 0.4, 1), colors = ["#F2D7A6", "#F6A6B2", "#FFFFFF", "#E9C48F"];
  for (let i = 0; i < Math.round(40 * bloom); i++) {
    const fx = rand(i + 11) * w, fy = h * (0.6 + rand(i + 23) * 0.36), s = 2 + rand(i + 2) * 3, sway = Math.sin(time * 1.2 + i) * 1.5;
    ctx.strokeStyle = "#3E6B3A"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx, fy + 8); ctx.lineTo(fx + sway, fy); ctx.stroke();
    ctx.fillStyle = colors[i % 4]; ctx.beginPath(); ctx.arc(fx + sway, fy, s, 0, Math.PI * 2); ctx.fill();
  }
  // Birds cross the sky in the last part of the count.
  const birds = seg(p, 0.6, 1);
  if (birds > 0) {
    ctx.strokeStyle = `rgba(40,40,50,${0.7 * birds})`; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const bx = ((time * 28 + i * 70) % (w + 120)) - 60, by = h * (0.1 + 0.04 * i) + Math.sin(time * 2 + i) * 6, flap = 4 + Math.sin(time * 9 + i) * 3;
      ctx.beginPath(); ctx.moveTo(bx - 8, by - flap); ctx.quadraticCurveTo(bx - 3, by - 1, bx, by); ctx.quadraticCurveTo(bx + 3, by - 1, bx + 8, by - flap); ctx.stroke();
    }
  }
}

// ---- Tier 1: Forgiveness — cracked earth, rain, a waterfall, greenery and a rainbow ----
function forgiveness(ctx, w, h, p, time) {
  const rain = Math.sin(Math.PI * seg(p, 0.12, 0.85));
  sky(ctx, w, h, mix(mix("#A0826A", "#4E5866", rain), "#6FB7E0", seg(p, 0.7, 1)), mix(mix("#D3B08A", "#7A8492", rain), "#D8F0FF", seg(p, 0.7, 1)));
  // Rainbow after the rain.
  const bow = seg(p, 0.75, 1);
  if (bow > 0) {
    ["#E57373", "#F6B26B", "#FFE08A", "#93C47D", "#6FA8DC", "#8E7CC3"].forEach((c, i) => {
      ctx.strokeStyle = rgba(c, 0.45 * bow); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(w * 0.45, h * 0.58, Math.min(w, h) * 0.55 - i * 7, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    });
  }
  // Clouds darken with the rain and clear afterwards.
  for (let i = 0; i < 5; i++) {
    const cx = ((i * w) / 4 + time * 6) % (w + 200) - 100, cy = h * (0.12 + rand(i) * 0.12);
    ctx.fillStyle = `rgba(${Math.round(lerp(235, 110, rain))},${Math.round(lerp(235, 118, rain))},${Math.round(lerp(240, 130, rain))},${0.35 + 0.45 * rain})`;
    for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(cx + j * 34, cy + Math.sin(j) * 10, 34 + rand(i * 4 + j) * 18, 0, Math.PI * 2); ctx.fill(); }
  }
  // Cliff with a waterfall that begins to flow.
  const fall = seg(p, 0.45, 0.8), cliffX = w * 0.74;
  ctx.fillStyle = mix("#7A5A40", "#4F5D45", p); ctx.beginPath(); ctx.moveTo(cliffX, h * 0.34); ctx.lineTo(w, h * 0.3); ctx.lineTo(w, h); ctx.lineTo(cliffX - 20, h); ctx.closePath(); ctx.fill();
  if (fall > 0) {
    const fw = 26 * fall, top = h * 0.34;
    const g = ctx.createLinearGradient(0, top, 0, h * 0.6);
    g.addColorStop(0, "rgba(190,230,255,0.9)"); g.addColorStop(1, "rgba(160,215,245,0.6)");
    ctx.fillStyle = g; ctx.fillRect(cliffX - fw, top, fw, h * 0.26 * fall);
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) { const y = top + ((time * 120 + i * 40) % (h * 0.26 * fall)); ctx.beginPath(); ctx.moveTo(cliffX - fw + 3, y); ctx.lineTo(cliffX - 3, y + 6); ctx.stroke(); }
    glow(ctx, cliffX - fw / 2, top + h * 0.26 * fall, 40, "#FFFFFF", 0.5 * fall);
  }
  // Ground: cracked and dry, turning green.
  const green = seg(p, 0.4, 1), groundY = h * 0.6;
  ctx.fillStyle = mix("#B48A5E", "#5E9A4E", green); ctx.fillRect(0, groundY, w, h - groundY);
  ctx.strokeStyle = rgba("#6B4A30", 1 - seg(p, 0.25, 0.65)); ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    let x = rand(i + 50) * w, y = groundY + 6 + rand(i + 60) * (h - groundY - 12);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (rand(i * 9 + k) - 0.5) * 50; y += (rand(i * 7 + k) - 0.5) * 18; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.strokeStyle = mix("#7FB069", "#3E7A3A", green); ctx.lineWidth = 1.5;
  for (let i = 0; i < Math.round(80 * green); i++) {
    const gx = rand(i + 200) * w, len = (6 + rand(i + 3) * 16) * green;
    ctx.beginPath(); ctx.moveTo(gx, groundY + 2); ctx.lineTo(gx + Math.sin(time * 1.3 + i) * 2, groundY + 2 - len); ctx.stroke();
  }
  // Rain streaks.
  if (rain > 0.02) {
    ctx.strokeStyle = `rgba(210,225,240,${0.55 * rain})`; ctx.lineWidth = 1.1;
    for (let i = 0; i < Math.round(140 * rain); i++) {
      const x = (rand(i) * (w + 60) + time * 40) % (w + 60) - 30, y = (rand(i + 300) * h + time * 520) % h;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke();
    }
  }
}

// ---- Tier 2: ambient breathing gradient with drifting light ----
function ambient(ctx, w, h, p, time, palette) {
  const breath = 0.5 + 0.5 * Math.sin(time * 0.9);
  sky(ctx, w, h, palette[0], palette[1]);
  glow(ctx, w * (0.3 + 0.1 * Math.sin(time * 0.2)), h * 0.35, h * (0.45 + 0.08 * breath), palette[2], 0.22 + 0.12 * breath);
  glow(ctx, w * 0.8, h * 0.75, h * 0.4, palette[2], 0.12 + 0.06 * (1 - breath));
  for (let i = 0; i < 30; i++) {
    const x = rand(i + 1) * w + Math.sin(time * 0.3 + i) * 18, y = h - ((time * (6 + rand(i) * 8) + rand(i + 2) * h) % h);
    ctx.fillStyle = rgba(palette[2], 0.15 + 0.25 * rand(i + 4));
    ctx.beginPath(); ctx.arc(x, y, 1 + rand(i + 6) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
}

const SCENES = { rizq, sleep, morning, forgiveness };

// Draw one frame. ripples: [{x, y, t0}] in CSS pixels, from taps.
export function drawScene(ctx, w, h, { theme, p, time, palette, ripples = [], skipBackground = false }) {
  ctx.clearRect(0, 0, w, h);
  if (!skipBackground) (SCENES[theme] || ((c, W, H, P, T) => ambient(c, W, H, P, T, palette)))(ctx, w, h, clamp(p), time);
  for (const r of ripples) {
    const age = time - r.t0;
    if (age < 0 || age > 1.2) continue;
    const k = age / 1.2;
    ctx.strokeStyle = `rgba(255,244,214,${0.5 * (1 - k)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, 20 + k * Math.max(w, h) * 0.35, 0, Math.PI * 2); ctx.stroke();
  }
}
export const sceneNames = Object.keys(SCENES);
