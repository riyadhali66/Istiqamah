// Skills coach screens: Toolkit tab and the Today follow-up card.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { today } from "../dates.js?v=2.22.0";
import { rollMarkup } from "./core.js?v=2.22.0";
import { LEVELS, MINUTES, SKILL_TYPES } from "../skills-model.js?v=2.22.0";
import { skills, skillProgress, skillFollowUp, todayNudge, coachBase } from "../skills.js?v=2.22.0";

const nf = (n) => new Intl.NumberFormat(session.lang, { useGrouping: false }).format(n);
export const stepTitle = (m) => (m.key ? t(m.title) : m.title);
const LEVEL_LABEL = { new: "New to it", some: "I know some", good: "Quite good" };
const TYPE_LABEL = { language: "Language", coding: "Coding & tech", trading: "Trading & money", design: "Design & creative", quran: "Quran & Arabic", general: "Something else" };
const TIP = {
  start: "Start small: open your first step and practise for a few minutes today.",
  steady: "Keep the same time every day, for example right after a prayer you already keep.",
  behind: "Missing days happens. A short session today restarts the habit.",
  milestone: "You have practised enough for this step. Tick it off if you can do it without help.",
  finished: "Every step is done. Teach someone what you learned, or start the next skill.",
};
// UI state for this screen only (not saved).
const ui = () => (session.skillsUi ??= { adding: false, coach: {} });

function newForm(first) {
  const u = ui();
  return `<section class="card skill-new" id="skill-new">${first ? `<h2 class="dual"><span>${t("What do you want to learn?")}</span></h2><p class="muted">${t("Tell us the skill. We make a step-by-step plan and a small daily practice.")}</p>` : `<div class="cardhead"><h2>${t("Add a skill")}</h2><button class="iconbtn" data-skill-action="cancel-new" aria-label="${t("Close")}">×</button></div>`}
<label for="skill-name">${t("Skill")}</label><input id="skill-name" maxlength="60" placeholder="${esc(t("Name a skill you want to grow"))}" value="${esc(u.name || "")}" data-skill-draft="name">
<label for="skill-type">${t("Kind of skill")}</label><select id="skill-type" data-skill-draft="type"><option value="">${t("Choose for me")}</option>${SKILL_TYPES.map((k) => `<option value="${k}" ${u.type === k ? "selected" : ""}>${t(TYPE_LABEL[k])}</option>`).join("")}</select>
<label for="skill-why">${t("Why it matters to you (optional)")}</label><input id="skill-why" maxlength="200" value="${esc(u.why || "")}" data-skill-draft="why">
<div class="label-like">${t("Your level")}</div><div class="seg-pill" role="group" aria-label="${esc(t("Your level"))}">${LEVELS.map((l) => `<button class="tab ${(u.level || "new") === l ? "active" : ""}" data-skill-action="draft-level" data-value="${l}" aria-pressed="${(u.level || "new") === l}">${t(LEVEL_LABEL[l])}</button>`).join("")}</div>
<div class="label-like">${t("Minutes a day")}</div><div class="seg-pill" role="group" aria-label="${esc(t("Minutes a day"))}">${MINUTES.map((m) => `<button class="tab ${(u.minutes || 20) === m ? "active" : ""}" data-skill-action="draft-minutes" data-value="${m}" aria-pressed="${(u.minutes || 20) === m}">${nf(m)}</button>`).join("")}</div>
<button class="btn section-gap skill-create" data-skill-action="create">${t("Create my plan")}</button></section>`;
}

function coachBox(s, f) {
  const c = ui().coach[s.id] || {}, on = skills().ai, ready = !!coachBase();
  const ai = !on ? "" : !ready
    ? `<p class="subtle">${t("The AI coach is not set up on this server yet.")}</p>`
    : `<div class="row wrap section-gap"><button class="btn secondary" data-skill-action="ai-next" data-id="${s.id}">${t("Suggest today's steps")}</button><button class="btn secondary" data-skill-action="ai-plan" data-id="${s.id}">${t("Tailor my plan")}</button></div><div class="row section-gap ask-row"><label class="sr-only" for="ask-${s.id}">${t("Ask the coach")}</label><input id="ask-${s.id}" maxlength="300" placeholder="${esc(t("Ask the coach"))}" data-skill-ask="${s.id}"><button class="btn" data-skill-action="ai-ask" data-id="${s.id}">${t("Ask")}</button></div>
${c.status === "loading" ? `<div aria-busy="true" class="section-gap"><p class="muted">${t(c.label || "Thinking about your next step…")}</p><div class="skeleton skel-line"></div><div class="skeleton skel-line short"></div></div>` : ""}
${c.status === "error" ? `<div class="notice section-gap" role="alert">${t(c.message)}</div>` : ""}
${c.status === "ok" ? `<div class="coach-answer section-gap"><ol>${c.steps.map((x) => `<li dir="auto">${esc(x)}</li>`).join("")}</ol>${c.tip ? `<p class="muted" dir="auto">${esc(c.tip)}</p>` : ""}${c.mode === "plan" ? `<div class="row wrap"><button class="btn" data-skill-action="use-plan" data-id="${s.id}">${t("Use this plan")}</button><button class="btn secondary" data-skill-action="dismiss-ai" data-id="${s.id}">${t("Keep my plan")}</button></div>` : `<button class="linkbtn" data-skill-action="dismiss-ai" data-id="${s.id}">${t("Close")}</button>`}<small class="subtle">${t("AI suggestions can be wrong. They are not religious guidance.")}</small></div>` : ""}`;
  return `<div class="coach"><div class="coach-head">${t("Coach")}</div><p>${t(TIP[f?.kind || "steady"])}</p>${ai}</div>`;
}

function skillCard(s) {
  const p = skillProgress(s), f = skillFollowUp(s), open = ui().open === s.id;
  const status = s.status === "paused" ? `<span class="badge">${t("Paused")}</span>` : s.status === "done" ? `<span class="badge">${t("Finished")}</span>` : "";
  const current = p.current ? `<div class="skill-current"><div><small>${t("Current step")}</small><div dir="auto">${esc(stepTitle(p.current))}</div></div><button class="btn" data-skill-action="milestone" data-id="${s.id}" data-mid="${p.current.id}">${t("Done")}</button></div>` : "";
  const plan = `<details class="skill-plan" ${open ? "open" : ""} data-skill-plan="${s.id}"><summary>${t("Your plan")} · ${nf(p.done)}/${nf(p.total)}</summary><ol>${s.milestones.map((m) => `<li class="${m.done ? "done" : ""}"><label class="inline-check"><input type="checkbox" data-skill-action="milestone" data-id="${s.id}" data-mid="${m.id}" ${m.done ? "checked" : ""}><span class="sr-only">${esc(stepTitle(m))}</span></label><input class="step-title" aria-label="${esc(t("Step"))}" maxlength="120" value="${esc(stepTitle(m))}" data-skill-rename="${s.id}" data-mid="${m.id}" dir="auto"><button class="iconbtn" data-skill-action="remove-step" data-id="${s.id}" data-mid="${m.id}" aria-label="${esc(t("Remove step"))}" ${s.milestones.length <= 1 ? "disabled" : ""}>×</button></li>`).join("")}</ol>${s.milestones.length < 12 ? `<div class="row ask-row"><label class="sr-only" for="add-step-${s.id}">${t("Add a step")}</label><input id="add-step-${s.id}" maxlength="120" placeholder="${esc(t("Add a step"))}" data-skill-new-step="${s.id}"><button class="btn secondary" data-skill-action="add-step" data-id="${s.id}">${t("Add")}</button></div>` : ""}</details>`;
  const actions = `<div class="row wrap section-gap">${s.status === "active" ? `<button class="tab" data-skill-action="log" data-id="${s.id}" data-value="10">+${nf(10)} ${t("min")}</button><button class="tab" data-skill-action="log" data-id="${s.id}" data-value="${s.minutes}">+${nf(s.minutes)} ${t("min")}</button><button class="linkbtn" data-skill-action="pause" data-id="${s.id}">${t("Pause")}</button>` : s.status === "paused" ? `<button class="btn secondary" data-skill-action="resume" data-id="${s.id}">${t("Resume")}</button>` : ""}<button class="linkbtn" data-skill-action="remove" data-id="${s.id}">${t("Remove")}</button></div>`;
  return `<section class="card skill-card" id="skill-${s.id}"><div class="cardhead"><div><h2 dir="auto">${esc(s.name)}</h2><small>${t(TYPE_LABEL[s.type])} · ${t(LEVEL_LABEL[s.level])} · ${nf(s.minutes)} ${t("min a day")}</small></div>${status}</div>
<div class="bento3"><div><b><bdi dir="ltr">${rollMarkup("sk-done-" + s.id, nf(p.done))}/${nf(p.total)}</bdi></b><span>${t("Steps done")}</span></div><div><b><bdi dir="ltr">${rollMarkup("sk-week-" + s.id, nf(p.week))}</bdi></b><span>${t("Minutes this week")}</span></div><div><b>${p.weeks ? `~${nf(p.weeks)}` : "✓"}</b><span>${t(p.weeks ? "Weeks to go" : "Finished")}</span></div></div>
<div class="progress-track section-gap" role="progressbar" aria-valuenow="${p.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t("Steps done"))}"><div style="width:${p.percent}%"></div></div>
${s.why ? `<p class="muted section-gap" dir="auto">${esc(s.why)}</p>` : ""}${current}${actions}${plan}${coachBox(s, f)}</section>`;
}

function aiCard() {
  const on = skills().ai;
  return `<section class="card" id="skills-ai"><div class="cardhead"><h2 class="dual"><span>${t("AI coach")}</span> <span class="muted">${t("optional")}</span></h2></div><label class="inline-check"><input type="checkbox" data-skill-ai ${on ? "checked" : ""}>${t("Use the AI coach for tailored plans and answers")}</label><p class="subtle section-gap">${t("Off by default. When you ask, only the skill, your level, minutes a day and your step names are sent to Istiqamah's server and its AI. Your name, records and reasons are never sent.")}</p></section>`;
}

function view_skills() {
  const list = skills().items, u = ui();
  if (!list.length) return newForm(true) + aiCard();
  const active = list.filter((s) => s.status === "active").length;
  return `<div class="skills-summary card"><h2 class="dual"><span>${t("Skills")}</span> <span class="muted">${t("you are learning")}</span></h2><p class="muted">${nf(active)} ${t("active")} · ${t("Each skill is a daily intention on Today.")}</p>${u.adding ? "" : `<button class="btn secondary section-gap" data-skill-action="start-new">${t("Add a skill")}</button>`}</div>${u.adding ? newForm(false) : ""}${list.map(skillCard).join("")}${aiCard()}`;
}

// Today: one kind follow-up when a skill needs attention.
export function skillNudgeCard() {
  if (session.selectedDate !== today()) return "";
  const n = todayNudge();
  if (!n) return "";
  const s = n.skill, name = `<b dir="auto">${esc(s.name)}</b>`;
  const body = n.kind === "behind"
    ? `<h2>${t("Get back to your skill")}</h2><p>${name}: ${t("no practice for 3 days. A short session today keeps it alive.")}</p><div class="row wrap"><button class="btn" data-skill-action="log" data-id="${s.id}" data-value="10" data-from="today">${t("Log 10 minutes")}</button><button class="btn secondary" data-skill-action="smaller" data-id="${s.id}">${t("Make it smaller")}</button><button class="linkbtn" data-skill-action="pause" data-id="${s.id}">${t("Pause")}</button></div>`
    : n.kind === "milestone"
      ? `<h2>${t("Ready for the next step?")}</h2><p>${name}: ${t("you have practised enough for")} “${esc(stepTitle(n.progress.current))}”.</p><div class="row wrap"><button class="btn" data-skill-action="milestone" data-id="${s.id}" data-mid="${n.progress.current.id}">${t("Yes, done")}</button><button class="btn secondary" data-skill-action="not-yet" data-id="${s.id}">${t("Not yet")}</button></div>`
      : `<h2>${t("Skill finished")}</h2><p>${name}: ${t("every step is done. MashaAllah!")}</p><div class="row wrap"><button class="btn" data-skill-action="open-skills">${t("Add the next skill")}</button></div>`;
  return `<section class="card skill-nudge" id="skill-nudge"><span class="eyebrow">${t("Skills coach")}</span>${body}</section>`;
}

export { view_skills };
