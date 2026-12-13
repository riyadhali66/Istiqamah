// Event wiring for the Phase 4 cards.
import { session } from "./session.js?v=2.22.0";
import { render, morphDone } from "./ui/core.js?v=2.22.0";
import { logHabit, dayHabits } from "./records.js?v=2.22.0";
import { setPrayerStatus } from "./faith.js?v=2.22.0";
import { finishReview, hidePersonalize, shareImage, shareText, inviteText, whatsappLink } from "./growth.js?v=2.22.0";
import { showPartner } from "./ui/growth.js?v=2.22.0";
import { showWizard } from "./ui/onboarding.js?v=2.22.0";

let busy = false;
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-growth-action]");
  if (!el || el.disabled) return;
  const { growthAction: action, id, prayer, kind, step } = el.dataset;
  switch (action) {
    case "deed-done": {
      const h = dayHabits(session.selectedDate).find((x) => x.id === id);
      morphDone(el);
      session.deedSwap = true;
      if (h) logHabit(id, h.target);
      return;
    }
    case "deed-prayer":
      morphDone(el);
      session.deedSwap = true;
      setPrayerStatus(session.selectedDate, prayer, "on-time");
      return render();
    case "deed-later":
      document.querySelector(".prayer-log")?.setAttribute("open", "");
      return document.querySelector(".prayer-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    case "deed-kahf":
      return document.querySelector("#jumuah-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    case "review-done":
      finishReview();
      return render();
    case "personalize":
      return showWizard(+step, "single");
    case "personalize-hide":
      hidePersonalize();
      return render();
    case "share":
      if (busy) return;
      busy = true;
      try {
        await shareImage(kind);
      } finally {
        busy = false;
      }
      return;
    case "invite":
      return shareText(inviteText());
    case "partner":
      return showPartner();
    case "partner-share":
      return shareText(document.querySelector("#partner-text")?.value || "");
  }
});
// Keep the WhatsApp link in step with the edited summary.
document.addEventListener("input", (e) => {
  if (e.target.id !== "partner-text") return;
  const a = document.querySelector("#partner-whatsapp");
  if (a) a.href = whatsappLink(e.target.value);
});
