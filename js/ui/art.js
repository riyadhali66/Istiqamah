// 2.39.0: fine line art for the large Worship tiles, drawn for this project. `--i` sets the order
// in which the lines glow once when the page opens.
export const line = (d, i, gold) => `<path d="${d}" style="--i:${i}"${gold ? ' class="au"' : ""}/>`;
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
export const arch = (w, top) => `M${85 - w} 170V${top + w * 0.95}C${85 - w} ${top + w * 0.45} ${85 - w * 0.35} ${top + w * 0.3} 85 ${top}C${85 + w * 0.35} ${top + w * 0.3} ${85 + w} ${top + w * 0.45} ${85 + w} ${top + w * 0.95}V170`;
export const rays = (cx, cy, r, len, n) => range(n, (k) => { const a = Math.PI * (k + 1) / (n + 1), x = Math.cos(a), y = Math.sin(a); return line(`M${(cx - x * r).toFixed(1)} ${(cy - y * r).toFixed(1)}L${(cx - x * (r + len)).toFixed(1)} ${(cy - y * (r + len)).toFixed(1)}`, k, true); });
export const bead = (k) => { const a = 2 * Math.PI * k / 22 - Math.PI / 2; return `<circle cx="${(85 + Math.cos(a) * 44).toFixed(1)}" cy="${(64 + Math.sin(a) * 44).toFixed(1)}" r="5" style="--i:${k / 3}"${k < 9 ? ' class="au"' : ""}/>`; };

export const circle = (cx, cy, r, i, cls = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" style="--i:${i}"${cls ? ` class="${cls}"` : ""}/>`;
export const spokes = (cx, cy, r, len, n, gold = 0) => range(n, (k) => { const a = 2 * Math.PI * k / n - Math.PI / 2, x = Math.cos(a), y = Math.sin(a); return line(`M${(cx + x * r).toFixed(1)} ${(cy + y * r).toFixed(1)}L${(cx + x * (r + len)).toFixed(1)} ${(cy + y * (r + len)).toFixed(1)}`, k / n * 3, k < gold); });
const shield = (k) => { const w = 42 - k * 8, t = 12 + k * 7, b = 112 - k * 9; return line(`M85 ${t}C${85 + w * 0.4} ${t + 9} ${85 + w * 0.8} ${t + 11} ${85 + w} ${t + 11}V${t + 42 - k * 3}C${85 + w} ${b - 22} ${85 + w * 0.5} ${b - 7} 85 ${b}C${85 - w * 0.5} ${b - 7} ${85 - w} ${b - 22} ${85 - w} ${t + 42 - k * 3}V${t + 11}C${85 - w * 0.8} ${t + 11} ${85 - w * 0.4} ${t + 9} 85 ${t}Z`, k); };
export const drop = (k) => { const h = 74 - k * 13, w = 27 - k * 5, b = 92 - k * 3; return line(`M85 ${b - h}C${85 + w * 0.55} ${b - h * 0.62} ${85 + w} ${b - h * 0.42} ${85 + w} ${b - w}A${w} ${w} 0 01${85 - w} ${b - w}C${85 - w} ${b - h * 0.42} ${85 - w * 0.55} ${b - h * 0.62} 85 ${b - h}Z`, k); };
const heart = (k) => { const q = 1 - k * 0.2, x = (v) => (85 + v * q).toFixed(1), y = (v) => (62 + v * q).toFixed(1); return line(`M85 ${y(46)}C${x(-22)} ${y(28)} ${x(-46)} ${y(10)} ${x(-46)} ${y(-14)}C${x(-46)} ${y(-44)} ${x(-10)} ${y(-48)} 85 ${y(-22)}C${x(10)} ${y(-48)} ${x(46)} ${y(-44)} ${x(46)} ${y(-14)}C${x(46)} ${y(10)} ${x(22)} ${y(28)} 85 ${y(46)}Z`, k, k === 4); };
const bell = (k) => { const w = 30 - k * 7, t = 24 + k * 10; return line(`M${85 - w - 8 + k * 2} 90C${85 - w} 82 ${85 - w} 72 ${85 - w} 58C${85 - w} ${t + 10} ${85 - w * 0.5} ${t} 85 ${t}S${85 + w} ${t + 10} ${85 + w} 58C${85 + w} 72 ${85 + w} 82 ${85 + w + 8 - k * 2} 90Z`, k); };
export const crescent = (k) => { // where two circles cross: the outer edge, then the inner one back
  const r = 46 - k * 8, q = r * 0.8, d = r * 0.42, a = (r * r - q * q + d * d) / (2 * d), h = Math.sqrt(r * r - a * a), x = (85 + a).toFixed(1);
  return `<path d="M${x} ${(58 - h).toFixed(1)}A${r} ${r} 0 10${x} ${(58 + h).toFixed(1)}A${q.toFixed(1)} ${q.toFixed(1)} 0 11${x} ${(58 - h).toFixed(1)}Z" transform="rotate(-28 85 58)" style="--i:${k}"${k === 3 ? ' class="au"' : ""}/>`;
};

const ART = {
  quran: range(7, (k) => line(`M85 ${60 + k * 7}C70 ${50 + k * 7} 50 ${48 + k * 7} 28 ${54 + k * 7}M85 ${60 + k * 7}C100 ${50 + k * 7} 120 ${48 + k * 7} 142 ${54 + k * 7}`, k)) + line("M85 60v46", 0, true) + rays(85, 46, 10, 16, 7),
  prayers: range(7, (k) => line(`M${71 - 14 * k} 96A${14 * (k + 1)} ${14 * (k + 1)} 0 01${99 + 14 * k} 96`, k)) + line("M0 96H170", 0, true) + range(3, (k) => line(`M${22 + k * 14} ${104 + k * 7}H${148 - k * 14}`, k, true)),
  duas: range(6, (k) => line(arch(16 + k * 10, 60 - k * 9), k)) + line("M91 82a11 11 0 11-9-17 9 9 0 009 17z", 0, true),
  dhikr: range(22, bead) + line("M85 113v9M80 122h10l3 9H77z", 1, true) + range(3, (k) => `<circle cx="85" cy="64" r="${11 + k * 9}" class="far" style="--i:${k}"/>`),
  umrah: range(5, (k) => `<ellipse cx="85" cy="88" rx="${46 + k * 15}" ry="${17 + k * 6.5}" style="--i:${k}"/>`) + '<path class="solid" d="M53 42l32-11 32 11v44l-32 12-32-12z"/>' + line("M53 42l32 11 32-11M85 53v45", 0) + line("M53 53l32 11 32-11M53 59l32 11 32-11M96 94V78l9-3v16", 0, true),
  hajj: range(5, (k) => line(`M${-4 - k * 4} ${112 - k * 3}C${18 - k} ${104 - k * 9} ${40 + k * 3} ${92 - k * 11} ${62 + k * 4} ${84 - k * 10}S${100 + k * 2} ${96 - k * 9} ${122 + k} ${92 - k * 7}S${158} ${108 - k * 4} 176 ${112 - k * 3}`, k)) + line("M50 108l13-18 13 18zM63 90v18M86 108l16-23 16 23zM102 85v23M128 108l12-17 12 17zM140 91v17", 1, true) + '<circle class="au" cx="132" cy="34" r="9" style="--i:3"/>',
  tasbih: spokes(85, 62, 40, 9, 33, 12) + circle(85, 62, 32, 0) + circle(85, 62, 24, 2) + circle(85, 62, 9, 0, "au") + circle(85, 62, 16, 4),
  manzil: range(4, shield) + line("M91 66a11 11 0 11-9-17 9 9 0 009 17z", 0, true),
  wudu: range(4, drop) + range(3, (k) => `<ellipse cx="85" cy="100" rx="${24 + k * 20}" ry="${4 + k * 3.4}" class="au" style="--i:${k * 2}"/>`),
  salah: line("M45 14H125V108H45Z", 0) + line("M52 21H118V101H52Z", 2) + range(3, (k) => line(`M${60 + k * 7} 101V${58 + k * 6}C${60 + k * 7} ${44 + k * 6} 78 ${40 + k * 7} 85 ${29 + k * 9}C92 ${40 + k * 7} ${110 - k * 7} ${44 + k * 6} ${110 - k * 7} ${58 + k * 6}V101`, k, k === 0)) + range(9, (k) => line(`M${49 + k * 9} 108v7M${49 + k * 9} 14v-6`, 2, true)),
  qibla: spokes(85, 62, 44, 6, 36) + circle(85, 62, 40, 0) + circle(85, 62, 28, 4) + circle(85, 62, 16, 6) + line("M100 28L92 68 70 96 78 56ZM78 56L92 68", 0, true),
  calendar: range(5, (r) => range(7, (c) => r * 7 + c === 16 ? "" : circle(40 + c * 15, 26 + r * 19, 5, (r + c) / 2))) + line("M75 73a9 9 0 11-5-17 7 7 0 005 17z", 0, true),
  skills: range(5, (k) => line(`M85 ${22 + k * 13}L135 ${44 + k * 13} 85 ${66 + k * 13} 35 ${44 + k * 13}Z`, k)) + line("M85 44L122 58V92", 0, true) + circle(122, 97, 4, 0, "au"),
  hifz: range(6, (k) => line(`M${72 - k * 9} ${66 - k * 2}A${15 + k * 9} ${15 + k * 9} 0 01${98 + k * 9} ${66 - k * 2}`, k)) + line("M85 82C70 74 54 73 40 77V107C54 103 70 104 85 112 100 104 116 103 130 107V77C116 73 100 74 85 82ZV112", 0) + circle(85, 62, 6, 0, "au"),
  fasting: range(4, crescent) + line("M20 108H150", 0, true) + range(3, (k) => line(`M${40 + k * 14} ${115 + k * 6}H${130 - k * 14}`, k, true)),
  wealth: [[48, 4], [85, 7], [122, 5]].map(([x, n], j) => range(n, (k) => `<ellipse cx="${x}" cy="${106 - k * 11}" rx="17" ry="6"${k === n - 1 ? ' class="au"' : ""} style="--i:${k === n - 1 ? 0 : k / 2}"/>`) + line(`M${x - 17} 106V${106 - (n - 1) * 11}M${x + 17} 106V${106 - (n - 1) * 11}`, j)).join(""),
  library: [[32, 70, 12], [46, 84, 10], [58, 62, 14], [74, 78, 9], [85, 88, 13], [100, 66, 11]].map(([x, h, w], k) => line(`M${x} 108V${108 - h}H${x + w}V108M${x} ${118 - h}H${x + w}M${x + w / 2} ${126 - h}V96`, k / 2)).join("") + line("M116 106L134 36 145 39 128 108Z", 1) + line("M22 109H150", 0, true),
  words: range(5, (k) => line(`M24 ${38 + k * 15}C32 ${28 + k * 15} 38 ${48 + k * 15} 46 ${38 + k * 15}S60 ${48 + k * 15} 68 ${38 + k * 15} 82 ${48 + k * 15} 90 ${38 + k * 15}${k < 4 ? ` 104 ${48 + k * 15} 112 ${38 + k * 15}` : ""}`, k)) + line("M92 96L98 78 138 22 149 30 109 86ZM98 78L109 86M132 30L143 38", 0, true),
  ramadan: line("M85 8V20M70 34C74 24 80 22 85 20 90 22 96 24 100 34ZM66 34H104M62 100H108M68 108H102", 0, true) + range(4, (k) => line(`M${70 + k * 5} 36C${54 + k * 9} 52 ${54 + k * 9} 82 ${70 + k * 5} 98M${100 - k * 5} 36C${116 - k * 9} 52 ${116 - k * 9} 82 ${100 - k * 5} 98`, k)) + spokes(85, 66, 50, 9, 16),
  reflections: range(5, heart),
  qada: range(3, (k) => circle(85, 62, 46 - k * 9, k * 2)) + spokes(85, 62, 40, 4, 12) + line("M85 36V62L103 74", 0, true) + circle(85, 62, 3, 0, "au"),
  kids: [[56, 40, 14], [114, 44, 13], [85, 66, 10]].map(([x, y, r], j) => circle(x, y, r, j, j === 2 ? "au" : "") + range(3, (k) => line(`M${x - r * 1.5 + k * 5} 110V${y + r + 20}C${x - r * 1.5 + k * 5} ${y + r + 8 + k * 4} ${x + r * 1.5 - k * 5} ${y + r + 8 + k * 4} ${x + r * 1.5 - k * 5} ${y + r + 20}V110`, k * 2, j === 2))).join(""),
  guide: range(4, (k) => { const r = 48 - k * 10; return `<rect x="${85 - r * 0.72}" y="${62 - r * 0.72}" width="${r * 1.44}" height="${r * 1.44}" style="--i:${k}"/><rect x="${85 - r * 0.72}" y="${62 - r * 0.72}" width="${r * 1.44}" height="${r * 1.44}" transform="rotate(45 85 62)" style="--i:${k}"/>`; }) + circle(85, 62, 8, 0, "au"),
  reminders: range(3, bell) + line("M76 96A9.500 9.500 0 0094 96M85 24V16", 0, true) + range(3, (k) => line(`M${44 - k * 9} ${34 - k * 4}C${36 - k * 9} ${44 - k * 2} ${36 - k * 9} ${62 + k * 2} ${44 - k * 9} ${72 + k * 4}M${126 + k * 9} ${34 - k * 4}C${134 + k * 9} ${44 - k * 2} ${134 + k * 9} ${62 + k * 2} ${126 + k * 9} ${72 + k * 4}`, k * 2, true)),
  sources: range(4, (k) => line(`M${44 + k * 8} ${100 - k * 4 + 8}V${26 - k * 5}H${100 + k * 8}L${116 + k * 8} ${42 - k * 5}V${108 - k * 4}Z`, 3 - k)) + range(4, (k) => line(`M80 ${46 + k * 11}H${128 - (k % 2) * 12}`, k)) + circle(124, 84, 8, 0, "au"),
};
export const hasArt = (id) => id in ART;
export const frame = (inner) => `<svg class="tile-art" viewBox="0 0 170 170" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">${inner}</svg>`;
export const art = (id) => frame(ART[id]);

// 2.41.0: wide scenes for the parts of the day on Small Steps. The sun or moon stands where it
// would be; everything meets one horizon.
const HORIZON = 112;
const glow = (x, y, r, n, gap) => range(n, (k) => circle(x, y, r + k * gap, k));
const stars = (list) => list.map(([x, y, s = 3], i) => line(`M${x - s} ${y}H${x + s}M${x} ${y - s}V${y + s}`, i / 2, true)).join("");
const bigMoon = (x, y, scale) => `<g transform="translate(${x - 85 * scale} ${y - 58 * scale}) scale(${scale})">${range(4, crescent)}</g>`;
const water = (x, n) => range(n, (k) => line(`M${x - 46 + k * 9} ${HORIZON + 8 + k * 7}H${x + 46 - k * 9}`, k, true));
const SCENES = {
  night: bigMoon(177, 60, 1.05) + stars([[108, 30, 4], [96, 74], [34, 78], [250, 30], [292, 66, 4], [326, 38]]),
  fajr: glow(177, HORIZON, 26, 7, 21) + circle(177, HORIZON, 13, 0, "au") + rays(177, HORIZON, 17, 6, 9) + stars([[48, 26], [306, 32]]),
  morning: glow(112, 78, 28, 7, 20) + circle(112, 78, 15, 0, "au") + spokes(112, 78, 19, 6, 14, 14),
  dhuhr: glow(177, 54, 30, 7, 20) + circle(177, 54, 16, 0, "au") + spokes(177, 54, 21, 8, 16, 16),
  asr: glow(244, 74, 28, 7, 20) + circle(244, 74, 16, 0, "au") + range(5, (k) => line(`M${206 - k * 14} ${HORIZON}V${88 + k * 3}`, k / 2, true)),
  maghrib: glow(177, HORIZON, 44, 6, 21) + circle(177, HORIZON, 30, 0, "au") + circle(177, HORIZON, 22, 1, "au"),
  isha: range(5, (k) => line(`M${177 - 62 + k * 10} ${HORIZON}V${78 + k * 4}C${177 - 62 + k * 10} ${52 + k * 6} ${177 - 18 + k * 3} ${46 + k * 7} 177 ${26 + k * 10}C${177 + 18 - k * 3} ${46 + k * 7} ${177 + 62 - k * 10} ${52 + k * 6} ${177 + 62 - k * 10} ${78 + k * 4}V${HORIZON}`, k)) + line(`M86 ${HORIZON}V44L91 32 96 44V${HORIZON}M258 ${HORIZON}V44L263 32 268 44V${HORIZON}M84 58H98M256 58H270`, 1) + line("M181 22a7 7 0 11-6-11 5.500 5.500 0 006 11z", 0, true) + stars([[42, 40], [312, 30, 4], [332, 74]]),
  day: range(4, (k) => line(`M${36 + k * 16} ${HORIZON}A${141 - k * 16} ${96 - k * 13} 0 01${318 - k * 16} ${HORIZON}`, k)) + [0, 0.25, 0.5, 0.75, 1].map((f, i) => { const a = Math.PI * (1 - f); return circle((177 + Math.cos(a) * 141).toFixed(1), (HORIZON - Math.sin(a) * 96).toFixed(1), i === 2 ? 7 : 5, i, "au"); }).join(""),
};
export const scene = (id) => `<svg class="tile-art" viewBox="0 0 354 172" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false"><defs><clipPath id="sky-${id}"><rect x="-200" y="-60" width="760" height="${HORIZON + 60}"/></clipPath></defs><g clip-path="url(#sky-${id})">${SCENES[id]}</g>${line(`M-200 ${HORIZON}H560`, 0, true)}${["fajr", "maghrib"].includes(id) ? water(177, 4) : ""}</svg>`;
