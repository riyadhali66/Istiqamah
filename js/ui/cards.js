// 2.40.0: the Progress cards. A glass that fills with moving water, a sleep dial, and one card per
// habit with a ring and a dot for each day of the month. They read and write the ordinary habits.
import { session } from "../session.js?v=2.44.0";
import { t } from "../i18n.js?v=2.44.0";
import { esc, icon, featureIcon } from "../utils.js?v=2.44.0";
import { today } from "../dates.js?v=2.44.0";
import { dayHabits, getDay, isPaused, logHabit, monthKeys } from "../records.js?v=2.44.0";
import { dayStatus } from "../tracking.js?v=2.44.0";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);

// ---- Water ----
/** The level before the last tap, so the water rises from there; shared by every glass drawn now. */
function previousLevel(id) {
  const prev = session.waterPrev?.id === id ? session.waterPrev.val : null;
  if (prev != null) queueMicrotask(() => { session.waterPrev = null; });
  return prev;
}
export function waterBody(h, d) {
  const val = d.values[h.id] || 0, paused = isPaused(h, d), prev = previousLevel(h.id);
  const level = (v) => Math.round(Math.min(1, v / h.target) * 100), more = prev != null && val > prev;
  const cells = h.target <= 16 ? `<span class="wg-cells" aria-hidden="true">${Array.from({ length: h.target }, (_, i) => `<i class="${i < val ? "on" : ""} ${more && i >= prev && i < val ? "new" : ""}"></i>`).join("")}</span>` : "";
  return `<div class="wg ${more ? "pour" : ""} ${val >= h.target ? "full" : ""}"><div class="wg-glass" data-level="${level(val)}" style="--level:${level(val)}%;--from:${level(prev ?? val)}%" aria-hidden="true"><div class="wg-in"><div class="wg-water"><i class="wave back"></i><i class="wave"></i><i class="bub b1"></i><i class="bub b2"></i><i class="bub b3"></i></div></div><i class="wg-drop"></i></div>
<div class="wg-side"><p class="wg-num"><b><bdi dir="ltr">${nf(val)}</bdi></b> <span>/ ${nf(h.target)} ${esc(t(h.unit))}</span></p>${cells}
<div class="row wg-actions"><button class="btn wg-add" data-action="water" data-id="${esc(h.id)}" data-value="${val + 1}" ${val >= h.target || paused ? "disabled" : ""}>${val >= h.target ? `${icon("check")}${t("Done today")}` : `＋ ${t("Add a glass")}`}</button>${val > 0 && !paused ? `<button class="iconbtn wg-undo" data-action="water" data-id="${esc(h.id)}" data-value="${val}" aria-label="${t("Remove a glass")}">−</button>` : ""}</div></div></div>`;
}
const card = (id, name, ic, sub, body) => `<section class="card act-card" id="${id}"><div class="act-head"><span class="tool-icon">${icon(ic)}</span><h2>${name}</h2>${sub ? `<small>${sub}</small>` : ""}</div>${body}</section>`;

// ---- Sleep: a dial from 0 to 12 hours, set by dragging, by keyboard or with the two buttons ----
const MAX = 12, TICKS = 48;
const hm = (v) => `${nf(Math.floor(v))}:${v % 1 ? nf(30).padStart(2, nf(0)) : nf(0) + nf(0)}`;
const at = (share, r) => { const a = Math.PI * (1 - share); return [(150 + Math.cos(a) * r).toFixed(1), (142 - Math.sin(a) * r).toFixed(1)]; };
function dial(h, val) {
  const ticks = Array.from({ length: TICKS + 1 }, (_, k) => { const [x, y] = at(k / TICKS, 100), [X, Y] = at(k / TICKS, 120); return `<path d="M${x} ${y}L${X} ${Y}"${k / TICKS <= val / MAX && val ? ' class="on"' : ""}/>`; }).join("");
  const [x, y] = at(val / MAX, 86), [gx, gy] = at(Math.min(1, h.target / MAX), 130);
  return `<div class="sd"><svg viewBox="0 0 300 150" aria-hidden="true"><g class="sd-ticks">${ticks}</g><circle class="sd-goal" cx="${gx}" cy="${gy}" r="3.5"/><circle class="sd-dot" cx="${x}" cy="${y}" r="7"/></svg>
<p class="sd-num"><b><bdi dir="ltr">${hm(val)}</bdi></b><span>${t("Target")}: ${nf(h.target)} ${esc(t(h.unit))}</span></p><input type="range" class="sd-range" min="0" max="${MAX}" step="0.5" value="${val}" data-habit="${esc(h.id)}" data-dial aria-label="${esc(t(h.label))}" aria-valuetext="${val} ${esc(t(h.unit))}"></div>
<div class="row sd-actions"><button class="pillbtn" data-sleep="-0.5" aria-label="−30 ${t("min")}">−30 ${t("min")}</button><button class="pillbtn" data-sleep="0.5" aria-label="+30 ${t("min")}">+30 ${t("min")}</button></div>`;
}
document.addEventListener("input", (e) => { // move the dot and the number while dragging; saved on release
  if (!e.target.matches?.("[data-dial]")) return;
  const v = Number(e.target.value), root = e.target.closest(".sd"), [x, y] = at(v / MAX, 86), dot = root.querySelector(".sd-dot");
  dot.setAttribute("cx", x); dot.setAttribute("cy", y);
  root.querySelector(".sd-num bdi").textContent = hm(v);
  root.querySelectorAll(".sd-ticks path").forEach((p, k) => p.classList.toggle("on", v > 0 && k / TICKS <= v / MAX));
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-sleep]");
  if (!b) return;
  const now = getDay().values.sleep || 0; // the first tap starts at seven hours, not at half an hour
  logHabit("sleep", now ? Math.min(MAX, Math.max(0, now + Number(b.dataset.sleep))) : 7);
});

// ---- One card per habit: this month in dots ----
const RING = 2 * Math.PI * 30;
function monthCard({ id, label, ic, shareOf, action }) {
  const keys = monthKeys(), now = today();
  let done = 0, days = 0;
  const dots = keys.map((k) => {
    const st = dayStatus(session.state, k, now), counted = !["upcoming", "before"].includes(st), s = counted ? shareOf(k) : 0;
    if (s === null) return `<i class="rest"></i>`; // paused: left out of the count
    if (counted) days++;
    if (s >= 1) done++;
    return `<i class="${s >= 1 ? "on" : s > 0 ? "half" : counted ? "" : "off"} ${k === now ? "now" : ""}"></i>`;
  }).join("");
  const text = t("{done} of {total} days").replace("{done}", nf(done)).replace("{total}", nf(days));
  return `<section class="card month-card" data-month-card="${esc(id)}"><div class="mc-top"><span class="mc-ring"><svg viewBox="0 0 70 70" aria-hidden="true"><circle cx="35" cy="35" r="30"/>${done ? `<circle class="bar" cx="35" cy="35" r="30" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - done / Math.max(1, days))).toFixed(1)}"/>` : ""}</svg>${ic}</span><div><h2>${label}</h2><small>${text}</small></div></div>
<div class="mc-dots" aria-hidden="true">${dots}</div>${action}</section>`;
}
const HABIT_ICON = { quran: () => featureIcon("quran"), dhikr: () => featureIcon("dhikr"), gratitude: () => icon("heart") };
// A tap redraws the page; the row of cards stays where the finger left it.
const rowAt = {}, ROWS = ["month-cards", "body-cards"];
const noteRows = () => ROWS.forEach((c) => { const row = document.querySelector("." + c); if (row) rowAt[c] = row.scrollLeft; });
document.addEventListener("scroll", (e) => { if (ROWS.some((c) => e.target.classList?.contains(c))) noteRows(); }, { capture: true, passive: true });
document.addEventListener("click", noteRows, true); // a quick tap can come before the scroll event
const keepRows = () => queueMicrotask(() => ROWS.forEach((c) => { const row = document.querySelector("." + c); if (row && rowAt[c]) row.scrollTo({ left: rowAt[c], behavior: "instant" }); }));
export function monthCards(max = 4) {
  keepRows();
  const d = getDay(), hs = dayHabits(session.selectedDate), current = session.selectedDate === today() && session.month === today().slice(0, 7);
  const prayers = hs.filter((h) => h.id.startsWith("prayer-"));
  const val = (k, id) => session.state.days[k]?.values?.[id] || 0;
  const cards = [];
  if (prayers.length) cards.push(monthCard({ id: "prayers", label: t("Five prayers"), ic: featureIcon("prayers"),
    shareOf: (k) => { const list = dayHabits(k).filter((h) => h.id.startsWith("prayer-")), open = list.filter((h) => !isPaused(h, session.state.days[k])); return list.length && !open.length ? null : open.length ? open.filter((h) => val(k, h.id) >= h.target).length / open.length : 0; },
    action: current ? `<button class="btn secondary" data-action="prayer-times">${t("Prayers")} · <bdi dir="ltr">${nf(prayers.filter((h) => (d.values[h.id] || 0) >= h.target).length)}/${nf(prayers.length)}</bdi></button>` : "" }));
  for (const h of hs.filter((x) => !x.id.startsWith("prayer-") && !["water", "sleep"].includes(x.id)).slice(0, max)) {
    const done = (d.values[h.id] || 0) >= h.target, paused = isPaused(h, d);
    cards.push(monthCard({ id: h.id, label: esc(t(h.label)), ic: (HABIT_ICON[h.id] || (() => icon("today")))(),
      shareOf: (k) => { const x = dayHabits(k).find((a) => a.id === h.id); return x && isPaused(x, session.state.days[k]) ? null : x ? Math.min(1, val(k, h.id) / x.target) : 0; },
      action: !current ? "" : paused ? `<p class="muted">${t("Paused — streak protected")}</p>` : `<button class="btn ${done ? "secondary" : ""}" data-action="check" data-id="${esc(h.id)}" aria-pressed="${done}">${done ? `${t("Done today")} ✓` : t("I did it today")}</button>` }));
  }
  return `<div class="month-cards">${cards.join("")}</div>`;
}
export function bodyCards() {
  const d = getDay(), hs = dayHabits(session.selectedDate), find = (id, unit) => hs.find((h) => h.id === id && h.unit === unit && !isPaused(h, d));
  const water = find("water", "glasses"), sleep = find("sleep", "hours");
  if (!water && !sleep) return "";
  return `<div class="body-cards">${water ? card("water-glass", esc(t(water.label)), "water", "", waterBody(water, d)) : ""}${sleep ? card("sleep-dial", esc(t(sleep.label)), "moon", "", dial(sleep, Math.min(MAX, d.values.sleep || 0))) : ""}</div>`;
}
