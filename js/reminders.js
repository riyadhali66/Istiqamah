import { session } from "./session.js?v=2.22.0";
import { t } from "./i18n.js?v=2.22.0";
import { $, toast } from "./utils.js?v=2.22.0";
import { getDay, save } from "./records.js?v=2.22.0";
import { today } from "./dates.js?v=2.22.0";

import { optionalAudio } from "./optional-content.js?v=2.22.0";
function playAudio(url) {
  if (session.audioPlayer) {
    session.audioPlayer.pause();
    session.audioPlayer = null;
  }
  session.audioPlayer = new Audio(url);
  session.audioPlayer
    .play()
    .catch(() =>
      toast("Audio unavailable. Check your connection and tap again."),
    );
}
async function playAdhan() {
  if (session.state.settings.sound === "silent") return;
  try {
    const url = await optionalAudio(session.state.settings.sound);
    if (url) playAudio(url);
    else toast("Download optional audio in Settings first.");
  } catch {
    toast("Download unavailable. Please try again.");
  }
}
async function notifications() {
  if (!("Notification" in window))
    return toast(
      "Notifications are unavailable in this browser. Use calendar export.",
    );
  let permission = await Notification.requestPermission();
  session.state.settings.reminders = permission === "granted";
  save();
  toast(
    session.state.settings.reminders
      ? "Reminders enabled while the app is open."
      : "Notifications are off. Calendar export is available.",
  );
}
const pomodoro = { running: false, remaining: 25 * 60, ends: 0 };
function timerText() {
  return `${String(Math.floor(pomodoro.remaining / 60)).padStart(2, "0")}:${String(pomodoro.remaining % 60).padStart(2, "0")}`;
}
function tickTimer() {
  if (pomodoro.running) {
    pomodoro.remaining = Math.max(
      0,
      Math.ceil((pomodoro.ends - Date.now()) / 1e3),
    );
    if (!pomodoro.remaining) {
      pomodoro.running = false;
      toast("A focus block completed. Take a gentle break.");
      let d = getDay(today()),
        h = session.state.habits.find((h2) => h2.id === "study");
      if (h) {
        d.values.study = (d.values.study || 0) + 1;
        save();
      }
    }
  }
  if ($("#pomodoro-time")) $("#pomodoro-time").textContent = timerText();
}

export { playAudio, playAdhan, notifications, pomodoro, timerText, tickTimer };

// Browser reminders are delivered by the running page. The worker only presents
// the notification and handles a click, including when the page has since closed.
const webCheckIns = new Set();
let checkInDay;
export function showPrayerNotification(day, prayer, checkInAt) {
  if (window.Capacitor?.isNativePlatform?.() || !("Notification" in window) || Notification.permission !== "granted") return;
  const checkIn = checkInAt != null;
  const tag = checkIn ? `prayer-checkin-${day}-${prayer}` : `adhan-${day}-${prayer}`;
  if (checkIn) {
    if (day !== checkInDay) { webCheckIns.clear(); checkInDay = day; }
    if (webCheckIns.has(tag)) return;
    webCheckIns.add(tag);
  }
  const title = checkIn ? `${t("Prayer completed?")} · ${t(prayer)}` : "Istiqamah";
  const options = { body: t(checkIn ? "Tap to mark this prayer as prayed." : prayer), icon: "icon-192.png", tag };
  if (checkIn) {
    options.actions = [{ action: "PRAYER_TRACK", title: t("Mark as prayed") }];
    options.data = { type: "PRAYER_TRACK", day, prayer };
  }
  const fallback = () => {
    // Some browsers only allow notifications from an installed worker.
    try {
      const notification = new Notification(title, { body: options.body, icon: options.icon, tag });
      if (checkIn) notification.onclick = () => {
        window.focus();
        window.dispatchEvent(new CustomEvent("istiqamah:prayer-notification", { detail: options.data }));
        notification.close();
      };
    } catch {}
  };
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.getRegistration().then((registration) =>
      registration ? registration.showNotification(title, options) : fallback()
    ).catch(fallback);
  } else fallback();
}
