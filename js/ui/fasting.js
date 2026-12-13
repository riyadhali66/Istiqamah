import { dateObj, offsetDay, today } from "../dates.js?v=2.25.0";
import { hijriService } from "../hijri.js?v=2.25.0";
import { ramadanService } from "../ramadan.js?v=2.25.0";
import { monthKeys } from "../records.js?v=2.25.0";
import { session } from "../session.js?v=2.25.0";
import { t } from "../i18n.js?v=2.25.0";

function view_fasting() {
  let tomorrow = offsetDay(today(), 1),
    tags = hijriService.fasts(tomorrow),
    keys = monthKeys(),
    shawwalFasted = Object.entries(session.state.days).filter(([k, d]) => {
      let h = hijriService.get(k),
        now = hijriService.get(session.selectedDate);
      return d.fasted && h?.month === 10 && h?.year === now?.year;
    }).length;
  return `<div class="stack"><section class="card"><div class="cardhead"><h2>${t("Fasting calendar")}</h2><label class="sr-only" for="month-picker">${t("Fasting month")}</label><input type="month" id="month-picker" value="${session.month}" style="width:auto" aria-label="${t("Fasting month")}"></div>${tags.length ? `<div class="notice">\u263E ${t("Fasting tomorrow?")} \xB7 ${tags.map(t).join(" \xB7 ")}</div>` : ""}<p class="muted">${t("Mark only days you actually fasted.")}</p><small>Umm al-Qura \xB7 ${t("Local moon-sighting announcements may differ by a day. These are optional fasting suggestions.")}</small><div class="calendar-grid">${Array.from({ length: dateObj(keys[0]).getDay() }, () => "<span></span>").join("")}${keys
    .map((k, i) => {
      let tags2 = hijriService.fasts(k),
        d = session.state.days[k],
        h = hijriService.get(k);
      return `<button class="daycell ${tags2.length ? "recommended" : ""} ${d?.fasted ? "fasted" : ""}" data-action="fast" data-id="${k}" aria-pressed="${!!d?.fasted}" ${k > today() || hijriService.prohibited(k) || d?.pauseFaith ? "disabled" : ""}><span>${i + 1} ${d?.fasted ? "\u2713" : ""}</span><small>${h ? h.day + "/" + h.month : ""}</small><small>${tags2.map(t).join(" \xB7 ")}</small></button>`;
    })
    .join(
      "",
    )}</div><span class="badge">${t("Shawwal")}: ${shawwalFasted} / 6</span></section>${fastQadaCard()}</div>`;
}
const num = (n) => new Intl.NumberFormat(session.lang, { useGrouping: false }).format(n);

export function fastQadaCard() {
  const current = hijriService.parts(today())?.year;
  const rows = ramadanService.fastingYears();
  const annual = rows.map(({ year, missed, paid, remaining, fasted, length, added }) => `<div class="list-row">
<div class="row between wrap"><strong>${num(year)} ${t("AH")}</strong><span>${t("Missed")} ${num(missed)} · ${t("Make-ups logged")} ${num(paid)}</span></div>
<p>${t("Fasted")} · ${num(fasted)}/${num(length)} · ${num(remaining)} ${t("left")}</p>
<div class="row wrap section-gap"><button class="btn secondary" data-faith-action="fast-missed" data-year="${year}" ${added >= 30 ? "disabled" : ""}>+1 ${t("Missed")}</button>
<button class="btn secondary" aria-label="${t("Log a make-up fast")}" data-faith-action="fast-qada" data-year="${year}" data-value="1" ${remaining ? "" : "disabled"}>+1 ${t("Completed")}</button><button class="linkbtn" data-faith-action="fast-qada" data-year="${year}" data-value="-1" ${paid ? "" : "disabled"}>${t("Undo make-up")}</button></div></div>`).join("");
  return `<section class="card" id="fast-qada-card"><h2>${t("Missed Ramadan fasts")}</h2>${annual}
<form class="formgrid section-gap" data-fast-qada-form>
<div><label for="fast-qada-year">${t("Hijri year")}</label><input id="fast-qada-year" name="year" type="number" min="1300" max="${current || 1700}" value="${current || ""}" required></div>
<div><label for="fast-qada-count">${t("Past missed fasts")}</label><input id="fast-qada-count" name="added" type="number" min="0" max="30" value="${rows.find((row) => row.year === current)?.added ?? 0}" required></div>
<p class="full subtle">${t("Set the number of past missed fasts in addition to any days recorded in the Ramadan tracker.")}</p>
<div class="row wrap"><button type="submit" class="btn">${t("Save")}</button><button type="button" class="btn secondary" data-faith-action="fast-missed">+1 ${t("Missed")}</button></div></form></section>`;
}

export { view_fasting };
