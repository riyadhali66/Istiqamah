// Daily Dhikr (2.12.0): one dhikr a day from the licensed catalog, shown on Today and at the
// top of Duas. The pick is fixed by the date, so every screen shows the same one all day.
// Only entries with a prescribed count and a translation in the source are eligible; the
// text, translation and reference are the catalog's own. "Count" opens the full-screen
// counter, which shares its count with Tasbih and the adhkar checklist.
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.14.0";
import { session } from "../session.js?v=2.14.0";
import { t } from "../i18n.js?v=2.14.0";
import { esc } from "../utils.js?v=2.14.0";
import { today } from "../dates.js?v=2.14.0";
import { translationBlock, translationOf } from "../translation-pref.js?v=2.14.0";

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
export function dailyDhikr(key = today()) {
  const all = library.entries.filter((e) => e.count && e.en && !e.base), many = all.filter((e) => e.count >= 3);
  const pool = many.length ? many : all;
  return pool.length ? pool[hash(key) % pool.length] : null;
}
const num = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);
const STAR = `<svg class="dd-star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l9.6 22.8L83 17l-9.8 23.2L96 50l-22.8 9.6L83 83l-23.4-9.8L50 96l-9.6-22.8L17 83l9.8-23.4L4 50l22.8-9.6L17 17l23.4 9.8z" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="29" y="29" width="42" height="42" transform="rotate(45 50 50)" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;

export function dailyDhikrCard(where = "today") {
  const e = dailyDhikr();
  if (!e) return "";
  const n = Math.min(library.count(e), e.count), goal = e.count, p = goal ? n / goal : 0, R = 15, C = 2 * Math.PI * R, done = n >= goal;
  const tr = translationOf(e);
  return `<section class="daily-dhikr" id="daily-dhikr-${where}" aria-labelledby="dd-title-${where}">${STAR}
<div class="dd-head"><span class="dd-badge">${esc(t(e.categoryLabel || ""))}</span><h2 id="dd-title-${where}" class="dd-title">${t("Daily dhikr")}</h2></div>
<p class="dd-ar" lang="ar" dir="rtl">${esc(e.text)}</p>${tr ? `<p class="dd-tr" lang="${tr.lang}" dir="${tr.lang === "ur" ? "rtl" : "ltr"}">${esc(tr.text)}</p>` : ""}
${e.reference ? `<p class="dd-source" lang="ar" dir="rtl">${esc(e.reference)}</p>` : ""}
<div class="dd-bar"><svg class="dd-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" class="trk"/><circle cx="18" cy="18" r="${R}" class="val" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/></svg><div class="dd-count"><strong><bdi dir="ltr">${num(n)} / ${num(goal)}</bdi></strong><small>${t(done ? "Done for today" : "Today's target")}</small></div><button class="dd-go" data-dhikr-open="${esc(e.id)}" aria-label="${t("Count")}: ${n} / ${goal}">${t("Count")} →</button></div>
<details class="dd-more"><summary><span class="dd-closed">${t("Show all")}</span><span class="dd-opened">${t("Show less")}</span></summary><div class="dd-bento"><article><span class="dd-label">${t("Arabic")}</span><p lang="ar" dir="rtl" class="dd-full-ar">${esc(e.text)}</p></article><article><span class="dd-label">${t("Meaning")}</span>${translationBlock(e)}</article>${e.reference || e.provenance ? `<article><span class="dd-label">${t("Source")}</span>${e.reference ? `<p lang="ar" dir="rtl">${esc(e.reference)}</p>` : ""}<p class="subtle">${esc(e.provenance?.dataset || "")}${e.provenance?.license ? " · " + esc(e.provenance.license) : ""}</p></article>` : ""}</div></details>
</section>`;
}
