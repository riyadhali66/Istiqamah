// Event wiring for the Skills coach.
import { session } from "./session.js?v=2.22.0";
import { render, celebrate, morphDone, shake } from "./ui/core.js?v=2.22.0";
import { toast } from "./utils.js?v=2.22.0";
import { t } from "./i18n.js?v=2.22.0";
import { find, createSkill, updateSkill, removeSkill, toggleMilestone, renameMilestone, addMilestone, removeMilestone, replacePlan, logMinutes, markNudged, makeSmaller, setAi, askCoach } from "./skills.js?v=2.22.0";

const ui = () => (session.skillsUi ??= { adding: false, coach: {} });
const ERR = { not_configured: "The AI coach is not set up on this server yet.", offline: "You are offline. The offline coach still works.", timeout: "The coach took too long. Try again.", server: "The coach is not answering right now. Try again later.", invalid: "The coach sent an answer the app could not read. Try again." };

async function runCoach(id, mode, question) {
  const s = find(id); if (!s) return;
  const { stepTitle } = await import("./ui/skills.js?v=2.22.0");
  const c = (ui().coach[id] = { status: "loading", mode, label: mode === "plan" ? "Making a plan that fits you…" : "Thinking about your next step…" });
  render();
  try {
    const r = await askCoach(s, mode, question, session.lang, stepTitle);
    Object.assign(c, { status: "ok", steps: r.steps, tip: r.tip });
  } catch (e) {
    Object.assign(c, { status: "error", message: ERR[e.code] || ERR.server });
  }
  if (ui().coach[id] === c) render();
}

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-skill-action]");
  if (!el || el.disabled) return;
  const a = el.dataset.skillAction, id = el.dataset.id, u = ui();
  switch (a) {
    case "start-new": u.adding = true; render(); return document.querySelector("#skill-name")?.focus();
    case "cancel-new": u.adding = false; return render();
    case "draft-level": u.level = el.dataset.value; return render();
    case "draft-minutes": u.minutes = +el.dataset.value; return render();
    case "create": {
      const input = document.querySelector("#skill-name"), name = (input?.value || "").trim();
      if (!name) { shake(input); input?.focus(); return toast(t("Write the skill you want to learn.")); }
      const s = createSkill({ name, why: document.querySelector("#skill-why")?.value || "", type: document.querySelector("#skill-type")?.value || "", level: u.level || "new", minutes: u.minutes || 20 });
      if (!s) return toast(t("You can learn up to 12 skills at a time."));
      session.skillsUi = { adding: false, coach: {}, open: s.id };
      morphDone(el);
      return render();
    }
    case "milestone": {
      const wasDone = find(id)?.milestones.find((m) => m.id === el.dataset.mid)?.done;
      const m = toggleMilestone(id, el.dataset.mid);
      if (!m) return;
      if (!wasDone) { if (el.tagName === "BUTTON") morphDone(el); }
      render();
      if (find(id)?.status === "done") { celebrate(document.querySelector(`#skill-${id}`) || el); toast(t("Every step is done. MashaAllah!")); }
      return;
    }
    case "log": {
      if (!logMinutes(id, +el.dataset.value)) return;
      if (el.dataset.from === "today") markNudged(id);
      render();
      return toast(`+${el.dataset.value} ${t("min")}`);
    }
    case "smaller": makeSmaller(id); render(); return toast(t("Smaller daily practice saved."));
    case "not-yet": markNudged(id); return render();
    case "pause": updateSkill(id, { status: "paused" }); return render();
    case "resume": updateSkill(id, { status: "active" }); return render();
    case "remove": {
      if (!confirmRemove(el)) return;
      removeSkill(id); return render();
    }
    case "remove-step": removeMilestone(id, el.dataset.mid); u.open = id; return render();
    case "add-step": {
      const input = document.querySelector(`[data-skill-new-step="${CSS.escape(id)}"]`);
      if (!addMilestone(id, input?.value)) return shake(input);
      u.open = id; return render();
    }
    case "open-skills": session.page = "tools"; session.tool = "skills"; u.adding = true; return render();
    case "ai-next": return runCoach(id, "next");
    case "ai-plan": return runCoach(id, "plan");
    case "ai-ask": {
      const input = document.querySelector(`[data-skill-ask="${CSS.escape(id)}"]`), q = (input?.value || "").trim();
      if (!q) return shake(input);
      return runCoach(id, "ask", q);
    }
    case "use-plan": {
      const c = u.coach[id];
      if (c?.steps && replacePlan(id, c.steps)) { delete u.coach[id]; u.open = id; toast(t("Your plan was updated. Finished steps were kept.")); }
      return render();
    }
    case "dismiss-ai": delete u.coach[id]; return render();
  }
});

// Removing asks twice on the same button: first tap arms it, second tap removes.
function confirmRemove(el) {
  if (el.dataset.armed === "1") return true;
  el.dataset.armed = "1";
  el.textContent = t("Tap again to remove");
  setTimeout(() => { if (el.isConnected) { el.dataset.armed = ""; el.textContent = t("Remove"); } }, 3500);
  return false;
}

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches?.("[data-skill-ai]")) { setAi(el.checked); return render(); }
  if (el.matches?.("[data-skill-rename]")) {
    if (!renameMilestone(el.dataset.skillRename, el.dataset.mid, el.value)) { shake(el); return render(); }
    ui().open = el.dataset.skillRename; return;
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.matches?.("[data-skill-draft]")) ui()[el.dataset.skillDraft] = el.value.slice(0, el.dataset.skillDraft === "why" ? 200 : 60);
});
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (d.matches?.("[data-skill-plan]")) ui().open = d.open ? d.dataset.skillPlan : ui().open === d.dataset.skillPlan ? null : ui().open;
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const el = e.target;
  if (el.matches?.("[data-skill-ask]")) document.querySelector(`[data-skill-action="ai-ask"][data-id="${CSS.escape(el.dataset.skillAsk)}"]`)?.click();
  if (el.matches?.("[data-skill-new-step]")) document.querySelector(`[data-skill-action="add-step"][data-id="${CSS.escape(el.dataset.skillNewStep)}"]`)?.click();
});
