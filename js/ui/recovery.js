// Today: recovery goal card. Shows what was missed, what the person keeps,
// and one small focus anchored to a habit they already do.
import { session } from "../session.js?v=2.10.0";
import { t } from "../i18n.js?v=2.10.0";
import { esc } from "../utils.js?v=2.10.0";
import { today } from "../dates.js?v=2.10.0";
import { plan, goal, goalDone } from "../recovery.js?v=2.10.0";

const nf = (n) => new Intl.NumberFormat(session.lang, { useGrouping: false }).format(n);
const label = (x) => esc(t(x));
const amount = (n, unit) => `${nf(n)}${unit ? " " + esc(t(unit)) : ""}`;

export function recoveryCard() {
  if (session.selectedDate !== today()) return "";
  const r = goal();
  if (r?.dismissed) return "";
  if (r) {
    const h = session.state.habits.find((x) => x.id === r.habit);
    const name = label(h?.label || r.habit);
    if (goalDone(r)) return `<section class="card recovery-card done" id="recovery"><span class="eyebrow">${t("Recovery goal")}</span><h2>${t("Back on track")}</h2><p class="muted"><b dir="auto">${name}</b> ${t("is done today. MashaAllah. Keep the same small step tomorrow.")}</p></section>`;
    return `<section class="card recovery-card" id="recovery"><span class="eyebrow">${t("Recovery goal")}</span><h2 dir="auto">${name}${r.target !== h?.target ? ` · ${amount(r.target, h?.unit)}` : ""}</h2><p class="muted">${t("One small step today is enough to restart.")}</p><div class="row wrap"><button class="btn" data-recovery-action="done">${t("Done")}</button><button class="linkbtn" data-recovery-action="change">${t("Change")}</button></div></section>`;
  }
  const p = plan();
  if (!p) return "";
  const f = p.focus;
  const missed = p.missed.map((m) => `<li><span dir="auto">${label(m.label)}</span><small>${t("missed")} ${nf(m.count)}/${nf(p.days)} ${t("days")}</small></li>`).join("") + (p.more ? `<li class="muted">+${nf(p.more)} ${t("more")}</li>` : "");
  const kept = p.strengths.length ? `<div class="kept"><div class="label-like">${t("What you kept")}</div><div class="chips">${p.strengths.map((s) => `<span class="badge" dir="auto">✓ ${label(s.label)} · ${nf(s.done)}/${nf(s.total)}</span>`).join("")}</div></div>` : "";
  const how = [
    f.target > 1 ? `${t("Just")} ${amount(f.small, f.unit)} ${t("today")}` : "",
    p.anchor ? `${t("right after")} <b dir="auto">${label(p.anchor.label)}</b>` : "",
  ].filter(Boolean).join(", ");
  return `<section class="card recovery-card" id="recovery"><h2 class="dual"><span>${t("Let's get back")}</span> <span class="muted">${t("on track")}</span></h2>
<p class="muted">${t("Yesterday")}: ${nf(p.yesterdayRate)}% ${t("done")}. ${t("No guilt. One small focus restarts the habit.")}</p>
<div class="recovery-grid"><div><div class="label-like">${t("What you missed")}</div><ul class="missed">${missed}</ul></div>${kept}</div>
<div class="focus"><small>${t("Focus next")}</small><div class="focus-title" dir="auto">${label(f.label)}</div>${how ? `<p>${how}.</p>` : ""}</div>
<div class="row wrap section-gap"><button class="btn" data-recovery-action="set" data-habit="${esc(f.id)}" data-target="${f.small}">${t("Set as today's goal")}</button>${p.prayerMissed ? `<button class="btn secondary" data-recovery-action="qada">${t("Log make-up prayers")}</button>` : ""}<button class="linkbtn" data-recovery-action="dismiss">${t("Not today")}</button></div></section>`;
}
