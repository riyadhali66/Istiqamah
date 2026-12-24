// 2.45.0: tonight's Tahajjud time, and the card that opens the page (Worship; on Today at night).
import { session } from "../session.js?v=2.45.0";
import { t } from "../i18n.js?v=2.45.0";
import { esc } from "../utils.js?v=2.45.0";
import { today, offsetDay } from "../dates.js?v=2.45.0";
import { prayerService } from "../prayer.js?v=2.45.0";
import { lastThird } from "../routine-model.js?v=2.45.0";
import { scene } from "./art.js?v=2.45.0";

const at = (key, name) => prayerService.calculate(key).find((p) => p.name === name)?.date;
// The night we are in or, by day, the coming one: Maghrib to Fajr. null without a location.
export function tonight(now = Date.now()) {
  const key = today(), dawn = at(key, "Fajr");
  if (!dawn) return null;
  const early = now < +dawn, maghrib = at(early ? offsetDay(key, -1) : key, "Maghrib"), fajr = early ? dawn : at(offsetDay(key, 1), "Fajr");
  const third = maghrib && fajr && lastThird(maghrib, fajr);
  if (!third) return null;
  return { third, fajr, now: now >= +third && now < +fajr, night: early || now >= +at(key, "Isha") };
}
const time = (d) => `<time>${esc(prayerService.format(d))}</time>`;
export const fromLine = (n) => n ? t("Last third of the night from {time}").replace("{time}", time(n.third)) : t("Set your location");

export function tahajjudCard(where = "worship") {
  const n = tonight();
  if (where === "today" && (!n?.night || session.selectedDate !== today())) return "";
  return `<section class="now-set art-tile tahajjud-card" aria-labelledby="tahajjud-card-title">${scene("night")}<span class="now-set-badge">${t(n?.now ? "Now" : "Tonight")}</span>
<div class="now-set-text"><div><h2 id="tahajjud-card-title">${t("Tahajjud")}</h2><p>${fromLine(n)}</p></div><button type="button" class="btn" data-dash="tool" data-id="tahajjud" aria-label="${t("Open")}: ${t("Tahajjud")}">${t("Open")}</button></div></section>`;
}
