import { habitManager } from "./settings.js?v=2.44.0";
import {
  categoryScore,
  dayHabits,
  getDay,
  isPaused,
  maxStreak,
  monthKeys,
  monthlyHabits,
  score,
  streak,
} from "../records.js?v=2.44.0";
import { habitsSection, checkinCard } from "./today.js?v=2.44.0";
import { faith, qadaTotals } from "../faith.js?v=2.44.0";
import { ramadanService } from "../ramadan.js?v=2.44.0";
import { render } from "./core.js?v=2.44.0";
import { navigateBack } from "../navigation.js?v=2.44.0";
import { fastQadaCard } from "./fasting.js?v=2.44.0";
import { prayerQadaCard } from "./faith.js?v=2.44.0";
import { feelingCard, feelingHistory } from "./feeling.js?v=2.44.0";
import { recoveryCard } from "./recovery.js?v=2.44.0";
import { skillNudgeCard } from "./skills.js?v=2.44.0";
import { rhythmCard } from "./rhythm.js?v=2.44.0";
import { bodyCards, monthCards } from "./cards.js?v=2.44.0";
import { lead } from "./heading.js?v=2.44.0";
import { session } from "../session.js?v=2.44.0";
import { t } from "../i18n.js?v=2.44.0";
import { rollMarkup } from "./core.js?v=2.44.0";
import { offsetDay, today } from "../dates.js?v=2.44.0";
import { esc, icon } from "../utils.js?v=2.44.0";
import { CATEGORIES } from "../config.js?v=2.44.0";
import { shareHub, reviewCard, deedCard } from "./growth.js?v=2.44.0";
import { dayStatus } from "../tracking.js?v=2.44.0";

const dateLabel = (k) => new Intl.DateTimeFormat(session.lang === "ar" ? "ar-EG" : session.lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(k + "T12:00:00"));

function weekOverview() {
  const weekday = new Intl.DateTimeFormat(session.lang, { weekday: "short" });
  const bars = Array.from({ length: 7 }, (_, i) => {
    const key = offsetDay(session.selectedDate, i - 6);
    const value = score(key);
    return `<div${key === today() ? ' class="now"' : ""}><small>${session.state.days[key] ? value + "%" : "—"}</small>
      <i><span style="height:${value}%"></span></i>
      <time datetime="${key}">${weekday.format(new Date(key + "T12:00:00"))}</time></div>`;
  });
  return `<section class="card week-overview"><div class="cardhead"><h2>${t("Weekly rhythm")}</h2>
    <span class="badge">${t("Best streak")} · ${maxStreak()}</span></div>
    <div class="week-bars">${bars.join("")}</div></section>`;
}

// The same panel routes as Settings, with one full-width editor at a time.
function detail(id, label, body, summary = "") {
  return `<details class="progress-detail" data-panel="${id}" ${session.panel === id ? "open" : ""}>
    <summary><span>${label}${summary ? `<small>${summary}</small>` : ""}</span>
      <span class="detail-back">${t("Back")}</span>${icon("chevron")}</summary>
    <div class="stack">${body}</div></details>`;
}

document.addEventListener("click", event => {
  const row = event.target.closest(".progress-detail > summary");
  if (!row) return;
  event.preventDefault();
  if (row.parentElement.open) return navigateBack();
  // Record the overview position before a shorter detail view can clamp scrollY.
  session.panel = row.parentElement.dataset.panel;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.querySelector(".progress-detail[open] > summary")?.focus({ preventScroll: true });
});

function qadaSummary() {
  const { left } = qadaTotals();
  const target = faith().qada.target;
  const years = ramadanService.fastingYears();
  const { season, length } = ramadanService.context();
  const year = years.find(row => row.remaining) || years[0] ||
    { year: season, remaining: 0, fasted: 0, length };
  const prayers = left ? t("{count} owed · Target {target}/day")
    .replace("{count}", left).replace("{target}", target) : t("Nothing owed");
  const fasts = `${year.year} ${t("AH")} · ${year.remaining} ${t("left")} · <bdi>${year.fasted}/${year.length}</bdi>`;
  return `<section class="card progress-group" id="progress-qada"><h2>${t("Qada tracker")}</h2>
    ${detail("prayer-qada", t("Missed prayers (qada)"), prayerQadaCard(), prayers)}
    ${detail("fast-qada", t("Missed Ramadan fasts"), fastQadaCard(), fasts)}</section>`;
}

function view_progress() {
  const keys = monthKeys(),
    active = keys.filter(
      (k) =>
        session.state.days[k] &&
        Object.values(session.state.days[k].values || {}).some((v) => v > 0),
    ),
    avg = active.length
      ? Math.round(active.reduce((s, k) => s + score(k), 0) / active.length)
      : 0,
    allHabits = monthlyHabits(),
    // Days with check-ins count only days that could have one: from setup to today.
    eligible = keys.filter((k) => !["upcoming", "before"].includes(dayStatus(session.state, k, today())));
  const d = getDay(), hs = dayHabits(session.selectedDate), activeHabits = hs.filter((h) => !isPaused(h, d));
  const restActive = activeHabits.filter((h) => !h.id.startsWith("prayer-"));
  const restDone = restActive.filter((h) => (d.values[h.id] || 0) >= h.target).length;
  return (
    '<div class="progress-body">' + `<div class="progress-lead">${lead(t("Progress"), "Small deeds,", "kept every day.")}<div><label class="sr-only" for="month-picker">${t("Month")}</label><input id="month-picker" type="month" value="${session.month}" max="${today().slice(0, 7)}"></div></div>` +
    `<div class="statgrid"><section class="card"><span class="eyebrow">${t("Today's score")}</span><strong>${rollMarkup("p-score", score(session.selectedDate))}<span style="font-size:15px">%</span></strong><small>${t("Daily score")}</small></section><section class="card"><span class="eyebrow">${t("Monthly average")}</span><strong>${rollMarkup("p-avg", avg)}<span style="font-size:15px">%</span></strong><small>${t("Daily score")}</small></section><section class="card"><span class="eyebrow">${t("Days with check-ins")}</span><strong>${rollMarkup("p-days", active.length)}<span style="font-size:15px"> / ${eligible.length}</span></strong><small>${t("One small step, a little closer.")}</small></section><section class="card"><span class="eyebrow">${t("Day streak")}</span><strong>${rollMarkup("p-streak", streak())}</strong><small>${t("Milestones")} ${[7, 21, 40].map((n) => `${maxStreak() >= n ? "\u2726" : "\u25C7"} ${n}`).join(" \xB7 ")}</small></section></div>` +
    weekOverview() + bodyCards() + monthCards() +
    `<details class="consistency-folder" data-panel="consistency" ${session.panel === "consistency" ? "open" : ""}>
      <summary>${icon("trend")}${t("Consistency & Rhythm")}${icon("chevron")}</summary>
      ${rhythmCard()}<section class="card"><div class="cardhead"><h2>${t("Your consistency map")}</h2><small>\u25CB \u2192 \u25CF</small></div><div class="heat-wrap"><table class="heatmap"><thead><tr><th>${t("Daily intentions")}</th>${keys.map((k, i) => `<th scope="col">${i + 1}</th>`).join("")}</tr></thead><tbody>${allHabits
      .map(
        (h) =>
          `<tr><td>${esc(t(h.label))}</td>${keys
            .map((k) => {
              const snapshot = dayHabits(k).find((a) => a.id === h.id),
                paused = isPaused(h, session.state.days[k]),
                ratio = snapshot
                  ? (session.state.days[k]?.values?.[h.id] || 0) /
                    snapshot.target
                  : 0;
              // One date rule with Today: upcoming, before tracking, no record, or a recorded value.
              const st = dayStatus(session.state, k, today());
              const what = st === "upcoming" ? t("Upcoming") : st === "before" ? t("Before you started") : paused ? t("Paused \u2014 streak protected") : st === "no-record" ? t("No record") : `${Math.min(100, Math.round(ratio * 100))}%`;
              const cls = st === "upcoming" ? "future" : st === "before" ? "before" : paused ? "paused" : st === "no-record" ? "norecord" : ratio >= 1 ? "level3" : ratio >= 0.5 ? "level2" : ratio > 0 ? "level1" : "zero";
              return `<td class="${cls}" title="${k} \xB7 ${esc(t(h.label))}: ${esc(what)}" aria-label="${esc(t(h.label))}, ${dateLabel(k)}: ${esc(what)}">${paused && st === "recorded" ? "\u2013" : ""}</td>`;
            })
            .join("")}</tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><div class="row between section-gap"><small class="heat-legend"><span><i class="lg level3"></i>${t("Done")}</span> <span><i class="lg zero"></i>${t("Recorded, not done")}</span> <span><i class="lg norecord"></i>${t("No record")}</span> <span><i class="lg future"></i>${t("Upcoming")}</span> <span><i class="lg before"></i>${t("Before you started")}</span> <span>\u2013 ${t("Paused \u2014 streak protected")}</span></small><button class="linkbtn" data-action="print">${t("Print / Save as PDF")}</button></div></section><div class="weekgrid">${Array.from(
      { length: 5 },
      (_, i) => {
        let wk = active.filter(
          (k) => Math.min(4, Math.floor((+k.slice(-2) - 1) / 7)) === i,
        );
        let val = wk.length
          ? Math.round(wk.reduce((s, k) => s + score(k), 0) / wk.length)
          : null;
        return `<section class="card"><small>${t("Week")} ${i + 1}</small><p><b style="color:var(--ink)">${val === null ? "\u2014" : val + "%"}</b></p><div class="progress-track"><div style="width:${val || 0}%"></div></div><p style="margin-top:8px">${CATEGORIES.filter(
          (c) => allHabits.some((h) => h.category === c),
        )
          .map(
            (c) =>
              `${t(c)} ${wk.length ? Math.round(wk.reduce((s, k) => s + categoryScore(k, c), 0) / wk.length) : 0}%`,
          )
          .join("<br>")}</p></section>`;
      },
    ).join(
      "",
    )}</div><div class="grid"><section class="card"><div class="cardhead"><h2>${t("Daily score")}</h2></div><div class="chartbox"><canvas id="score-chart" role="img" aria-label="${t("Daily score")}"></canvas></div></section><section class="card"><div class="cardhead"><h2>${t("Category balance")}</h2></div><div class="chartbox"><canvas id="radar-chart" role="img" aria-label="${t("Category balance")}"></canvas></div></section><section class="card full"><div class="cardhead"><h2>${t("Mood & sleep")}</h2></div><div class="chartbox"><canvas id="mood-chart" role="img" aria-label="${t("Mood & sleep")}"></canvas></div></section></div></details>` +
    `<section class="card progress-group">
      <div class="row between wrap"><h2>${t("Daily habits")}</h2>
      <small>${t("{done} / {total} completed today").replace("{done}", restDone).replace("{total}", restActive.length)}</small></div>
      <progress value="${restDone}" max="${restActive.length || 1}" aria-label="${t("Daily habits")}"></progress>
      ${detail("daily-habits", t("Manage habits & Edit plan"),
        habitsSection(d, hs, restDone, restActive.length, session.state.profile) +
        `<details class="card plan-editor" ${session.planOpen ? "open" : ""}>
          <summary>${t("Manage habits")} · ${t("Add habit")}</summary>
          ${habitManager()}
          <button class="linkbtn" data-action="reset-plan">${t("Reset plan")}</button>
        </details>` + deedCard() + recoveryCard() + skillNudgeCard())}
    </section>` +
    qadaSummary() +
    checkinCard(d, feelingCard(), detail("feeling-history",
      `${t("Feeling history")} · <bdi>${session.month}</bdi>`, feelingHistory(keys))) +
    `<section class="card progress-group">
      ${detail("monthly-review", t("Monthly Review & Next Month’s Goals"), this.review() + reviewCard())}
      ${detail("accountability", t("Share Streak, Verse & Weekly Summary"), shareHub())}
    </section></div>`
  );
}

document.addEventListener("toggle", ({ target }) => {
  if (target.isConnected && target.matches(".plan-editor")) session.planOpen = target.open;
}, true);

export { view_progress };
