// Phase 4 (2.3.0) cards: next good deed, weekly review, personalize more,
// share hub and feedback links.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { today } from "../dates.js?v=2.22.0";
import { modal } from "./core.js?v=2.22.0";
import { wizardTitles } from "./onboarding.js?v=2.22.0";
import {
  nextDeed,
  reviewDue,
  weekSummary,
  personalizeRemaining,
  partnerSummary,
  shareKinds,
  feedbackLinks,
  whatsappLink,
  inviteText,
} from "../growth.js?v=2.22.0";

// Rough time a deed takes, shown as a small tag (habits with minutes use their target).
const DURATION = { "adhkar-am": 10, "adhkar-pm": 10, quran: 10, gratitude: 3, "two-min": 2, "phone-off": 1, connect: 5, expenses: 5, "no-spend": 1, top3: 15, homework: 20, tahajjud: 15 };
function deedMeta(n) {
  const h = n.id ? session.state.habits.find((x) => x.id === n.id) : null;
  const mins = n.kind === "prayer" ? 10 : n.kind === "kahf" ? 20 : h?.unit === "minutes" ? h.target : DURATION[n.id] || null;
  const time = n.kind === "wait" ? n.time : n.kind === "prayer" || n.kind === "habit" || n.kind === "kahf" ? t("Now") : "";
  return { mins, time };
}
export function deedCard() {
  if (session.selectedDate !== today()) return "";
  const n = nextDeed(), { mins, time } = deedMeta(n);
  const tick = `<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>`;
  let action = "";
  if (n.kind === "prayer")
    action = `<button class="btn deed-btn" data-growth-action="deed-prayer" data-prayer="${n.prayer}">${tick}${t("Prayed on time")}</button><button class="linkbtn" data-growth-action="deed-later">${t("Later")}</button>`;
  else if (n.kind === "habit") action = `<button class="btn deed-btn" data-growth-action="deed-done" data-id="${esc(n.id)}">${tick}${t("Mark done")}</button>`;
  else if (n.kind === "kahf") action = `<button class="btn deed-btn" data-growth-action="deed-kahf">${t("Open Jumu'ah checklist")}</button>`;
  const title = n.kind === "prayer" ? t("Pray " + n.prayer) : n.kind === "wait" ? `${t(n.label)}: ${t(n.prayer)}` : esc(t(n.label));
  const enter = session.deedSwap ? " deed-enter" : "";
  session.deedSwap = false;
  return `<section class="card deed-card${enter}" id="next-deed"><div class="deed-top"><span class="gold-pill eyebrow">${t("Next good deed")}</span>${time ? `<span class="time-badge"><svg class="icon" aria-hidden="true"><use href="#i-clock"/></svg>${esc(time)}</span>` : ""}</div><h2>${title}</h2><p class="muted">${t(n.note)}</p>${action || mins ? `<div class="deed-actions">${action}${mins ? `<span class="duration-tag"><bdi dir="ltr">${mins}</bdi> ${t("min")}</span>` : ""}</div>` : ""}</section>`;
}

export function reviewCard() {
  if (session.selectedDate !== today() || !reviewDue()) return "";
  const s = weekSummary();
  const change = s.change > 0 ? `+${s.change}` : String(s.change);
  return `<section class="card review-card" id="weekly-review"><span class="eyebrow">${t("Weekly review")}</span><h2>${t("Your week")}</h2><div class="statgrid review-stats"><div><strong>${s.score}%</strong><small>${t("Average daily score")}</small></div><div><strong>${s.activeDays} / 7</strong><small>${t("Active days")}</small></div><div><strong>${change}</strong><small>${t("vs last week")}</small></div></div>${s.strongest ? `<p>✦ ${t("Strongest habit")}: <b>${esc(t(s.strongest.label))}</b> · ${s.strongest.percent}%</p>` : ""}${s.weakest ? `<p>◇ ${t("Needs care")}: <b>${esc(t(s.weakest.label))}</b> · ${s.weakest.percent}%</p><p class="muted">${t("Make it smaller this week: lower its target, or do it right after a prayer you already keep.")}</p>` : `<p class="muted">${t("Every habit was kept this week. Keep it gentle and steady.")}</p>`}<div class="row wrap"><button class="btn" data-growth-action="review-done">${t("Start a fresh week")}</button><button class="linkbtn" data-growth-action="partner">${t("Share with a partner")}</button></div></section>`;
}

export function personalizeCard() {
  if (session.selectedDate !== today()) return "";
  const steps = personalizeRemaining();
  if (!steps.length) return "";
  return `<section class="card" id="personalize-more"><div class="cardhead"><div><span class="eyebrow">${t("Personalize more")}</span><h2>${t("Make the plan fit your life")}</h2></div><button class="iconbtn" data-growth-action="personalize-hide" aria-label="${t("Hide this card")}">×</button></div><p class="muted">${t("Answer one short section at a time. New habits are added; nothing you set up is removed.")}</p><div class="row wrap">${steps.map((s) => `<button class="btn secondary" data-growth-action="personalize" data-step="${s}">${t(wizardTitles[s])}</button>`).join("")}</div></section>`;
}

export function feedbackHtml() {
  return `<div class="feedback-links"><a class="linkbtn" href="${feedbackLinks.idea}" target="_blank" rel="noopener noreferrer">${t("Send feedback or an idea")} ↗</a><a class="linkbtn" href="${feedbackLinks.content}" target="_blank" rel="noopener noreferrer">${t("Report a content mistake")} ↗</a><a class="linkbtn" href="${feedbackLinks.bug}" target="_blank" rel="noopener noreferrer">${t("Report a bug")} ↗</a><small class="subtle">${t("Opens GitHub. A free GitHub account is needed to post.")}</small></div>`;
}

export function shareHub() {
  const labels = { streak: "Streak image", verse: "Verse of the day image", ramadan: "Ramadan progress image" };
  return `<section class="card" id="share-hub"><div class="cardhead"><h2>${t("Share & invite")}</h2></div><p class="muted">${t("Images show only what is on the card and the app link. Nothing is shared unless you choose.")}</p><div class="row wrap">${shareKinds().map((k) => `<button class="btn secondary" data-growth-action="share" data-kind="${k}">${t(labels[k])}</button>`).join("")}</div><h3 class="section-gap">${t("Invite a friend")}</h3><div class="row wrap"><button class="btn" data-growth-action="invite">${t("Invite a friend")}</button><a class="btn secondary" href="${whatsappLink(inviteText())}" target="_blank" rel="noopener noreferrer">WhatsApp</a></div><h3 class="section-gap">${t("Accountability partner")}</h3><p class="muted">${t("Send a short weekly summary to a brother, sister or family member who will encourage you.")}</p><button class="btn secondary" data-growth-action="partner">${t("Prepare weekly summary")}</button><h3 class="section-gap">${t("Help improve Istiqamah")}</h3>${feedbackHtml()}</section>`;
}

export function showPartner() {
  const text = partnerSummary();
  modal(
    "Weekly summary",
    `<p class="muted">${t("Edit anything before sending. Missed prayers and private trackers are never included.")}</p><label for="partner-text" class="sr-only">${t("Weekly summary")}</label><textarea id="partner-text" rows="10" style="width:100%">${esc(text)}</textarea><div class="row wrap section-gap"><button class="btn" data-growth-action="partner-share">${t("Share")}</button><a class="btn secondary" id="partner-whatsapp" href="${whatsappLink(text)}" target="_blank" rel="noopener noreferrer">WhatsApp</a></div>`,
  );
}
