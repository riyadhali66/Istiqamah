// 2.44.0: people walking to the masjid on the prayer card, and home again after the prayer.
// Small figures without faces, drawn over the picture: the steps and the lit door are at 565, 512
// in its 900 x 577 space. prayerService.masjid() says when; .dash-hero[data-masjid] shows them.
const PERIOD = 22; // seconds, the same as walk-in in app.css
const feet = (c) => `<ellipse class="wk-f" cx="-3.6" cy="-2" rx="3.4" ry="2.300" fill="${c}"/><ellipse class="wk-f two" cx="3.6" cy="-2" rx="3.4" ry="2.300" fill="${c}"/>`;
const robe = (c, shade) => `<path fill="${c}" d="M-7.500-45Q0-50 7.500-45L11-5Q0-1.500-11-5Z"/><path fill="none" stroke="${shade}" stroke-width="1.300" d="M1-43Q2.500-22 1.500-4"/><path class="wk-a" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" d="M-7.500-42L-11-23"/><path class="wk-a two" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" d="M7.500-42L11-23"/>`;
const cap = (skin, c) => `<circle cy="-54" r="6" fill="${skin}"/><path fill="${c}" d="M-6.200-55A6.200 6.200 0 0 1 6.200-55Z"/>`;
const scarf = (skin, c) => `<circle cy="-54" r="5.500" fill="${skin}"/><path fill="${c}" d="M-6.500-54A6.500 6.800 0 0 1 6.500-54L9.500-40Q0-36-9.500-40Z"/>`;
const man = (skin, c, shade, hat, head = cap) => feet("#5B3E28") + robe(c, shade) + head(skin, hat);
const woman = (c, shade, veil) => feet("#3A2C33") + `<path fill="${c}" d="M-8-44Q0-50 8-44L13-4Q0-.5-13-4Z"/><path fill="none" stroke="${shade}" stroke-width="1.300" d="M-1-38Q-3-20-2-4"/><path fill="${veil}" d="M-6.800-53A6.800 7.200 0 0 1 6.800-53L10-34Q0-29-10-34Z"/>`;
const child = (inner, x) => `<g transform="translate(${x} 0) scale(.62)">${inner}</g>`;

const PEOPLE = [ // [figure, start of the walk in seconds, sideways and down from the path, place when still]
  [man("#8A5A3C", "#F6F1E3", "#D9CFB6", "#FFFFFF"), 0, 0, 0, [385, 545, 1.15]],
  [man("#A9764F", "#F2EBDA", "#D3C7AB", "#FBF8EF", scarf) + child(man("#A9764F", "#DCE7DC", "#B4C6B7", "#FFFFFF"), 21), 3.600, 8, 5, [450, 548, 1.1]],
  [woman("#7A5C74", "#5E4459", "#E2CDB4"), 8.100, 4, 2, [505, 534, 1]],
  [man("#6F452C", "#D8C29A", "#B69D70", "#F7F1E1"), 11.600, 12, 5, null],
  [man("#8A5A3C", "#E9EEE6", "#BFCBBE", "#F6F1E3") + '<path stroke="#C89B5A" stroke-width="2" stroke-linecap="round" d="M14-24V-2"/>', 15.200, 0, 1, [552, 518, 0.86]],
  [woman("#3F6B66", "#2E514D", "#F0E4CF") + child(woman("#C98F7A", "#A9705D", "#F6EBDD"), 22), 18.600, 10, 4, null],
];
export function walkers() {
  const now = (Date.now() / 1000) % PERIOD; // a redraw of the card must not send everybody back
  return `<svg class="sc-people" viewBox="0 0 900 577">${PEOPLE.map(([figure, start, x, y, rest]) =>
    `<g class="wk${rest ? "" : " extra"}" style="--x:${x}px;--y:${y}px;--d:${(start - now - PERIOD).toFixed(2)}s${rest ? `;transform:translate(${rest[0]}px,${rest[1]}px) scale(${rest[2]})` : ""}"><ellipse cy="-1" rx="15" ry="3" fill="#0A2A1D" opacity=".35"/><g class="wk-b">${figure}</g></g>`).join("")}</svg>`;
}
