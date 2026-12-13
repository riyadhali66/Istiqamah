// Event wiring for the recovery goal card on Today.
import { session } from "./session.js?v=2.22.0";
import { render, morphDone, celebrate } from "./ui/core.js?v=2.22.0";
import { setGoal, dismiss, completeGoal } from "./recovery.js?v=2.22.0";
import { save } from "./records.js?v=2.22.0";

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-recovery-action]");
  if (!el) return;
  switch (el.dataset.recoveryAction) {
    case "set": setGoal(el.dataset.habit, +el.dataset.target); return render();
    case "done": {
      morphDone(el);
      if (completeGoal()) { render(); celebrate(document.querySelector("#recovery")); }
      return;
    }
    case "change": delete session.state.settings.recovery; save(); return render();
    case "dismiss": dismiss(); return render();
    case "qada": session.page = "tools"; session.tool = "prayers"; return render();
  }
});
