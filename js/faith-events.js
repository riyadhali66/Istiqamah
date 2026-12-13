// Event wiring for the Phase 3 screens. Kept apart from app.js so each
// feature can be reviewed on its own.
import { session } from "./session.js?v=2.28.0";
import { today } from "./dates.js?v=2.28.0";
import { render } from "./ui/core.js?v=2.28.0";
import { toast } from "./utils.js?v=2.28.0";
import { t } from "./i18n.js?v=2.28.0";
import { adhkarLibrary } from "./adhkar-library.js?v=2.28.0";
import { ramadanService } from "./ramadan.js?v=2.28.0";
import { prayerService, setTimeFormat } from "./prayer.js?v=2.28.0";
import { chooseDhikrCategory, openAdabGuide, openQadaLog } from "./ui/faith.js?v=2.28.0";
import { storage } from "./storage.js?v=2.28.0";
import { turnAngle } from "./faith-model.js?v=2.28.0";
import {
  faith,
  setPrayerStatus,
  trackNotificationPrayer,
  makeUp,
  setOwed,
  estimateOwed,
  toggleSunnah,
  hideDua,
  learnPage,
  reviewPage,
  markPages,
  unmarkPages,
  setHifzOption,
  setJumuah,
  setDhulHijjah,
  setOption,
  setReminder,
  setIqama,
  setAdjustment,
  exportEvents,
} from "./faith.js?v=2.28.0";

export function deliverPrayerNotification(data) {
  if (!trackNotificationPrayer(data)) return;
  session.page = "today";
  session.selectedDate = today();
  render();
  window.scrollTo(0, 0);
}

const done = (ok) => {
  if (ok !== false) render();
};
const range = () => {
  const pick = document.querySelector("#hifz-surah")?.value || document.querySelector("#hifz-juz")?.value;
  if (pick) return pick.split("-").map(Number);
  const a = +document.querySelector("#hifz-from")?.value, b = +document.querySelector("#hifz-to")?.value || a;
  return a ? [a, b] : null;
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-faith-action]");
  if (!el || el.disabled) return;
  const { faithAction: action, prayer, value, id, page } = el.dataset;
  switch (action) {
    case "time-format":
      setTimeFormat(value); return render();
    case "prayer-status":
      return done(setPrayerStatus(session.selectedDate, prayer, value));
    case "check-in": {
      const day = el.dataset.day;
      if (prayerService.unlogged(day).includes(prayer) && ["prayed", "missed"].includes(value)) {
        return done(setPrayerStatus(day, prayer, value, { confirm: true }));
      }
      return;
    }
    case "qada-log":
      return openQadaLog();
    case "add-past-prayer":
      return done(setOwed(prayer, faith().qada.owed[prayer] + 1));
    case "make-up":
      return completeQada(makeUp(prayer, 1));
    case "fast-missed": {
      const year = +(el.dataset.year || el.form.elements.year.value);
      const row = ramadanService.qadaYears().find(item => item.year === year);
      return done(ramadanService.editFastQada(year, { added: (row?.added || 0) + 1 }));
    }
    case "fast-qada":
      return completeQada(ramadanService.editFastQada(+el.dataset.year, { delta: +value }));
    case "make-up-undo":
      return done(makeUp(prayer, -1));
    case "qada-estimate":
      return done(estimateOwed(document.querySelector("#qada-years")?.value, document.querySelector("#qada-days")?.value));
    case "sunnah":
      return done(toggleSunnah(id));
    case "hide-dua":
      return done(hideDua(id, true));
    case "open-tool":
      session.page = "tools";
      session.tool = id;
      return render();
    case "guide":
      return openAdabGuide();
    case "dhikr-category":
      return chooseDhikrCategory(id);
    case "dhikr-count": {
      const entry = adhkarLibrary.resolve(id);
      if (!entry) return;
      const n = adhkarLibrary.count(entry), goal = adhkarLibrary.target(entry);
      if (goal && n >= goal) return;
      if (adhkarLibrary.set(entry, goal ? n + 1 : Number(!n))) {
        render();
        const item = document.querySelector(`[data-dhikr-entry="${CSS.escape(id)}"]`);
        const button = item?.querySelector('[data-faith-action="dhikr-count"]:not(:disabled)');
        (button || item)?.focus({ preventScroll: true });
      }
      return;
    }
    case "dua-group":
      session.duaGroup = id;
      render();
      document.getElementById("duas-" + id)?.scrollIntoView({ block: "start" });
      return;
    case "dua-tab":
      session.duaGroup = null;
      session.duaTab = id;
      if (session.duaSearch) session.duaSearch.duas = "";
      render();
      document.querySelector(`[data-faith-action="dua-tab"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      return;
    case "dua-bookmark":
      if (adhkarLibrary.resolve(id) && adhkarLibrary.favorite(id)) {
        render();
        queueMicrotask(() => {
          const buttons = document.querySelectorAll(`[data-faith-action="dua-bookmark"][data-id="${CSS.escape(id)}"]`);
          [...buttons].find((button) => !button.closest("[hidden]"))?.focus({ preventScroll: true });
        });
      }
      return;
    case "dua-tasbih":
      session.state.adhkarPrefs.selected = id;
      session.state.adhkarPrefs.category = "all";
      session.state.adhkarPrefs.search = "";
      storage.save();
      session.page = "tools";
      session.tool = "tasbih";
      return render();
    case "hifz-learn":
      return done(learnPage(+page));
    case "hifz-rate":
      return done(reviewPage(+page, value));
    case "hifz-add": {
      const r = range();
      if (!r) return toast(t("Choose a surah, a juz or a page range."));
      return done(markPages(r[0], r[1], !!document.querySelector("#hifz-recent")?.checked));
    }
    case "hifz-remove": {
      const r = range();
      if (!r) return toast(t("Choose a surah, a juz or a page range."));
      return done(unmarkPages(r[0], r[1]));
    }
    case "cal-month": {
      const [y, m] = (session.calMonth || new Date().toISOString().slice(0, 7)).split("-").map(Number);
      const d = new Date(y, m - 1 + Number(value), 1);
      session.calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return render();
    }
    case "export-events":
      return exportEvents();
    case "compass":
      return startCompass();
  }
});

document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-faith]");
  if (!el) return;
  const { faith: kind, field, friday, prayer, id } = el.dataset;
  const value = el.type === "checkbox" ? el.checked : el.value;
  switch (kind) {
    case "jumuah":
      return done(setJumuah(friday, field, value));
    case "dhul-hijjah":
      return done(setDhulHijjah(field, value));
    case "option":
      return done(setOption(field, value));
    case "reminder":
      return done(setReminder(field, value));
    case "iqama":
      return done(setIqama(prayer, value));
    case "owed":
      return done(setOwed(prayer, value));
    case "hifz":
      return done(setHifzOption(field, value));
    case "adjust":
      return done(setAdjustment(value));
    case "dua-show": {
      const s = { distress: "Stress / anxiety", debt: "Money problems", sleep: "Poor sleep" }[id];
      if (value && s && !session.state.profile.struggles.includes(s)) session.state.profile.struggles.push(s);
      return done(hideDua(id, !value));
    }
  }
});

// ---- Live Qibla compass ----
let listening = null;
function setStatus(text) {
  const el = document.querySelector("#qibla-status");
  if (el) el.textContent = t(text);
}
function onOrientation(e) {
  const rose = document.querySelector("#qibla-rose"), badge = document.querySelector("#qibla-bearing");
  if (!rose || !badge) return stopCompass();
  // iPhone: webkitCompassHeading is degrees from magnetic north.
  // Android: absolute alpha is counter-clockwise from north.
  let heading = null;
  if (typeof e.webkitCompassHeading === "number") heading = e.webkitCompassHeading;
  else if ((e.absolute || e.type === "deviceorientationabsolute") && typeof e.alpha === "number") heading = (360 - e.alpha) % 360;
  // Browsers also fire empty events (no sensor data). Ignore them once a
  // real reading has arrived, so the needle does not flicker.
  if (heading == null) {
    if (!received) setStatus("No compass sensor found. Use the bearing with any compass.");
    return;
  }
  received = true;
  rose.setAttribute("transform", `rotate(${(-heading).toFixed(1)} 100 100)`);
  rose.dataset.heading = heading.toFixed(1);
  const off = turnAngle(+badge.dataset.bearing, heading), delta = off > 180 ? off - 360 : off;
  if (typeof e.webkitCompassAccuracy === "number" && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25))
    setStatus("Low compass accuracy. Move your phone in a figure-of-eight.");
  else if (Math.abs(delta) <= 5) setStatus("You are facing the Qibla.");
  else setStatus(delta > 0 ? "Turn right until the arrow points up." : "Turn left until the arrow points up.");
}
function stopCompass() {
  if (listening) window.removeEventListener(listening, onOrientation);
  listening = null;
}
let watchdog = 0, received = false;
async function startCompass() {
  const Ctor = window.DeviceOrientationEvent;
  if (!Ctor) return setStatus("No compass sensor found. Use the bearing with any compass.");
  // 2.25.0: answer the tap at once; a permission prompt (iPhone, newer Chromium) can take a moment.
  setStatus("Hold your phone flat and turn slowly.");
  // iPhone asks for permission. Some browsers expose requestPermission but
  // throw instead of answering: only an explicit "denied" stops the compass.
  if (typeof Ctor.requestPermission === "function") {
    let answer = "granted";
    try { answer = await Ctor.requestPermission(); } catch {}
    if (answer === "denied")
      return setStatus("Compass permission was not granted. Use the bearing with any compass.");
  }
  stopCompass();
  received = false;
  listening = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  window.addEventListener(listening, onOrientation);
  setStatus("Hold your phone flat and turn slowly.");
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    if (!received && listening) setStatus("No compass sensor found. Use the bearing with any compass.");
  }, 3000);
}
export { startCompass, stopCompass };

function completeQada(ok) {
  if (!ok) return;
  document.querySelector("#qada-log")?.closest("dialog").close();
  render();
}

document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-fast-qada-form]")) return;
  event.preventDefault();
  const fields = new FormData(event.target);
  if (!ramadanService.editFastQada(+fields.get("year"), { added: +fields.get("added") })) return;
  render();
  const form = document.querySelector("[data-fast-qada-form]");
  form.elements.year.value = fields.get("year");
  form.elements.added.value = fields.get("added");
  const button = form.querySelector("button[type=submit]");
  button.textContent = t("Saved") + " ✓";
  button.classList.add("saved");
  toast("Saved");
});
document.addEventListener("change", (event) => {
  if (event.target.id !== "fast-qada-year") return;
  const row = ramadanService.qadaYears().find((item) => item.year === event.target.valueAsNumber);
  event.target.form.elements.added.value = row?.added ?? 0;
});

document.addEventListener("input", event => {
  const button = event.target.closest("[data-fast-qada-form]")?.querySelector(".saved");
  if (button) {
    button.textContent = t("Save");
    button.classList.remove("saved");
  }
});
