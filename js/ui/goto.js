// Open the screen for a habit (2.15.0): used by "Focus next" and the Daily Rhythm.
import { session } from "../session.js?v=2.36.0";
import { render } from "./core.js?v=2.36.0";
import { ensureView } from "./views.js?v=2.36.0";
import { openStep } from "./routine.js?v=2.36.0";
import { stepById } from "../routine-model.js?v=2.36.0";

export async function goToHabit(id) {
  const { surah, topic } = stepById(id)?.open || {};
  if (surah || topic) { await ensureView("tools"); openStep(id); return; }
  let target = `[data-habit-card="${CSS.escape(id)}"]`;
  if (id === "adhkar-am" || id === "adhkar-pm") {
    session.page = "reflections"; session.adhkarTab = id === "adhkar-am" ? "morning" : "evening"; target = "#adhkar-heading";
  } else if (id.startsWith("prayer-")) { session.page = "today"; target = "#prayers-card"; }
  else if (id.startsWith("skill-")) { session.page = "tools"; session.tool = "skills"; target = "#main"; }
  else session.page = "progress";
  await ensureView(session.page);
  render();
  const el = document.querySelector(target);
  const panel = el?.closest(".progress-detail");
  if (panel) panel.open = true;
  el?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (el && target.startsWith("[data-habit-card")) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1200); }
}
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-goto-habit]");
  if (!el) return;
  e.preventDefault();
  goToHabit(el.dataset.gotoHabit);
});
