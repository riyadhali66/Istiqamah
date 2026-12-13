// "Choose your reminders" (2.17.0): the bell opens one sheet with five grouped switches.
// Each group maps onto the existing settings, so Settings and this sheet always agree:
//   prayer  → Android prayer reminders (+ optional iqama check-in and sunrise warning)
//   adhkar  → morning, evening and before-sleep reminders
//   fasting → sunnah fasts (Mon/Thu, White Days) + Ramadan suhoor/iftar check-ins
//   quran   → the Quran reminder; on automatically when you have a Quran or Hifz goal
//   jumuah  → Jumu'ah (Al-Kahf, last hour) and the Friday salawat reminder
// On Android they are scheduled by the app; in a browser, reminders only work while it is open.
import { session } from "../session.js?v=2.25.0";
import { ensureView } from "./views.js?v=2.25.0";
import { t } from "../i18n.js?v=2.25.0";
import { toast } from "../utils.js?v=2.25.0";
import { storage } from "../storage.js?v=2.25.0";
import { nativeDefaults, PRAYERS } from "../native-model.js?v=2.25.0";
import { faith } from "../faith.js?v=2.25.0";
import { faithReminder } from "../faith-model.js?v=2.25.0";
import { isNative } from "../native-platform.js?v=2.25.0";
import { openDialog, render } from "./core.js?v=2.25.0";

const TOUCHED = "istiqamah.quranReminderSet";
const svg = (n) => `<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const prefs = () => structuredClone(session.state.settings.nativeNotifications || nativeDefaults());
const hasQuranGoal = () => session.state.habits.some((h) => h.id === "quran") || (faith().hifz?.newPerDay || 0) > 0 && Object.keys(faith().hifz?.pages || {}).length > 0;

export function reminderState() {
  const p = prefs(), f = faith();
  let quranTouched = false; try { quranTouched = localStorage.getItem(TOUCHED) === "1"; } catch {}
  return {
    prayer: PRAYERS.some((x) => p.prayers[x]) && p.enabled,
    checkin: faithReminder(f, "checkin"),
    sunrise: faithReminder(f, "sunrise"),
    adhkar: p.enabled && (p.habits.morning || p.habits.evening || p.habits.bedtime),
    fasting: faithReminder(f, "fasting") || (p.enabled && (p.habits.suhoor || p.habits.iftar)),
    quran: p.enabled && p.habits.quran || (!quranTouched && hasQuranGoal()),
    jumuah: f.reminders.jumuah && faithReminder(f, "salawat"),
  };
}

const GROUPS = [
  ["prayer", "prayer", "Prayer adhan & iqama alerts", "At each prayer time, with optional iqama check-ins and a sunrise nudge."],
  ["adhkar", "tasbih", "Adhkar reminders", "Morning, evening and before-sleep adhkar."],
  ["fasting", "fasting", "Fasting reminders", "Sunnah fasts on Mondays, Thursdays and the White Days, and Ramadan check-ins."],
  ["quran", "hifz", "Hifz & Quran plan", "Your daily Quran reading. On automatically when you set a Quran or Hifz goal."],
  ["jumuah", "calendar", "Jumu'ah special", "Friday salawat upon the Prophet ﷺ and Surah Al-Kahf."],
];

export function openReminders() {
  const d = document.querySelector("#reminder-sheet") || Object.assign(document.createElement("dialog"), { id: "reminder-sheet", className: "pick-sheet reminder-sheet" });
  if (!d.isConnected) { d.setAttribute("aria-labelledby", "rem-title"); document.body.append(d); d.addEventListener("click", onClick); d.addEventListener("change", onChange); }
  const s = reminderState();
  d.innerHTML = `<div class="pick-head"><span class="pick-handle" aria-hidden="true"></span><div class="row between"><h2 id="rem-title">${t("Choose your reminders")}</h2><button type="button" class="iconbtn" data-rem="close" aria-label="${t("Close")}">×</button></div><p class="muted">${t("Turn on the reminders you want. You can change your choices anytime.")}</p></div>
<div class="rem-list" data-noswipe>${GROUPS.map(([id, ic, title, sub]) => `<div class="rem-group ${s[id] ? "on" : ""}"><label class="rem-row" for="rem-${id}"><span class="rem-icon">${svg(ic)}</span><span class="rem-text"><b>${t(title)}</b><small>${t(sub)}</small></span><input type="checkbox" role="switch" class="switch-input" id="rem-${id}" data-rem-group="${id}" ${s[id] ? "checked" : ""}><span class="switch-ui" aria-hidden="true"></span></label>${id === "prayer" ? `<div class="rem-sub" ${s.prayer ? "" : "hidden"}><label><input type="checkbox" data-rem-sub="checkin" ${s.checkin ? "checked" : ""}> ${t("Ask if I prayed, 20 minutes after the iqama")}</label><label><input type="checkbox" data-rem-sub="sunrise" ${s.sunrise ? "checked" : ""}> ${t("Warn me 15 minutes before sunrise")}</label></div>` : ""}</div>`).join("")}
<p class="subtle rem-note">${t(isNative() ? "Reminders are scheduled on this phone for the next seven days." : "In the browser, reminders only arrive while Istiqamah is open. The Android app delivers them on time.")}</p></div>
<div class="rem-actions"><button class="btn" data-rem="save">${t("Save & continue")}</button><button class="linkbtn" data-rem="settings">${t("Open reminder settings")}</button></div>`;
  if (!d.open) openDialog(d);
}

function onChange(e) {
  const g = e.target.dataset.remGroup;
  if (!g) return;
  e.target.closest(".rem-group").classList.toggle("on", e.target.checked);
  if (g === "prayer") e.currentTarget.querySelector(".rem-sub").hidden = !e.target.checked;
}

async function save(d) {
  const on = (id) => d.querySelector(`[data-rem-group="${id}"]`).checked, sub = (id) => d.querySelector(`[data-rem-sub="${id}"]`)?.checked;
  const p = prefs(), f = faith(), any = GROUPS.some(([id]) => on(id));
  for (const x of PRAYERS) p.prayers[x] = on("prayer");
  Object.assign(p.habits, { morning: on("adhkar"), evening: on("adhkar"), bedtime: on("adhkar"), suhoor: on("fasting"), iftar: on("fasting"), quran: on("quran") });
  p.enabled = any;
  Object.assign(f.reminders, { checkin: on("prayer") && !!sub("checkin"), sunrise: on("prayer") && !!sub("sunrise"), fasting: on("fasting"), jumuah: on("jumuah"), salawat: on("jumuah") });
  if (on("quran") !== reminderState().quran) try { localStorage.setItem(TOUCHED, "1"); } catch {}
  session.state.settings.nativeNotifications = p;
  if (!any && !isNative()) session.state.settings.reminders = false;
  if (storage.save() === false) return;
  d.close();
  if (!any) { toast("Reminders are off."); return render(); }
  if (isNative()) {
    const LN = window.IstiqamahPlugins?.LocalNotifications;
    const r = await LN?.requestPermissions().catch(() => null);
    toast(r?.display === "granted" ? "Your reminders are set." : "Notifications are off. Allow them in Android settings to receive reminders.");
    const { rescheduleNative } = await import("../native.js?v=2.25.0");
    await rescheduleNative(true);
  } else if ("Notification" in window) {
    const perm = await Notification.requestPermission().catch(() => "denied");
    session.state.settings.reminders = perm === "granted"; storage.save();
    toast(perm === "granted" ? "Reminders enabled while the app is open." : "Notifications are off. Calendar export is available.");
  } else toast("Notifications are unavailable in this browser. Use calendar export.");
  render();
}

function onClick(e) {
  const d = e.currentTarget, a = e.target.closest?.("[data-rem]")?.dataset.rem;
  if (e.target === d || a === "close") return d.close();
  if (a === "save") return save(d);
  if (a === "settings") return openReminderSettings(d);
}

// 2.25.0: Settings loads lazily and its sections sit inside collapsed rows, so wait for the
// view, then open the row that holds the reminder settings before scrolling to it.
async function openReminderSettings(d) {
  d.close(); session.page = "settings";
  await ensureView("settings");
  render();
  const target = document.querySelector("#native-status, #reminder-settings");
  const host = target?.closest("details[data-panel]");
  if (host) { host.open = true; session.panel = host.dataset.panel; }
  target?.scrollIntoView({ block: "start" });
}

document.addEventListener("click", (e) => { if (e.target.closest?.("[data-reminders-open]")) { e.preventDefault(); openReminders(); } });
