// Phase 4 (2.3.0): next good deed, weekly review, share cards, invites,
// accountability summary and feedback links. Nothing is sent anywhere unless
// the person chooses to share it.
import { session } from "./session.js?v=2.22.0";
import { storage } from "./storage.js?v=2.22.0";
import { getDay, dayHabits, isPaused, score, streak, maxStreak } from "./records.js?v=2.22.0";
import { today, offsetDay, dateObj } from "./dates.js?v=2.22.0";
import { prayerService } from "./prayer.js?v=2.22.0";
import { quranService } from "./quran.js?v=2.22.0";
import { ramadanService } from "./ramadan.js?v=2.22.0";
import { jumuahFriday, jumuahRecord, KAHF_PAGES } from "./faith.js?v=2.22.0";
import { effectiveStatus } from "./faith-model.js?v=2.22.0";
import { isNative } from "./native-platform.js?v=2.22.0";
import { t } from "./i18n.js?v=2.22.0";
import { download, toast } from "./utils.js?v=2.22.0";
import { APP_URL, REPO_URL, PERSONALIZE_STEPS, growthDefaults, summarizeWeek, wrapText } from "./growth-model.js?v=2.22.0";

// Reading never changes stored records; only an action creates the settings.
export const growth = () => session.state.settings.growth || growthDefaults();
const growthForWrite = () => (session.state.settings.growth ??= growthDefaults());
const save = () => storage.save();

// ---- Next good deed ----
// One clear next step, based on the time and the person's plan.
export function nextDeed(now = Date.now(), key = today()) {
  const d = session.state.days[key] || { values: {} };
  const habits = dayHabits(key).filter((h) => !isPaused(h, d));
  const has = (id) => habits.find((h) => h.id === id);
  const open = (h) => h && (Number(d.values?.[h.id]) || 0) < h.target;
  const prayers = prayerService.calculate(key);
  const at = (name) => prayers.find((p) => p.name === name)?.date;
  // The prayer whose time has started and is not yet logged.
  const current = [...prayers].reverse().find((p) => +p.date <= now);
  if (current) {
    const h = has("prayer-" + current.name);
    if (open(h) && effectiveStatus(d, current.name) !== "missed")
      return { kind: "prayer", prayer: current.name, label: "Pray " + current.name, note: "Its time has started." };
  }
  const friday = jumuahFriday(now, key);
  if (friday && (jumuahRecord(friday).kahfPages || 0) < KAHF_PAGES)
    return { kind: "kahf", label: "Read Surah Al-Kahf", note: "It is Jumu'ah: time for Surah Al-Kahf." };
  const dhuhr = at("Dhuhr"), asr = at("Asr");
  if (open(has("adhkar-am")) && (!dhuhr || now < +dhuhr)) return { kind: "habit", id: "adhkar-am", label: has("adhkar-am").label, note: "Begin the day with remembrance." };
  if (open(has("adhkar-pm")) && asr && now >= +asr) return { kind: "habit", id: "adhkar-pm", label: has("adhkar-pm").label, note: "The evening remembrance is due." };
  const next = habits.find((h) => !h.prayer && open(h) && !["adhkar-am", "adhkar-pm"].includes(h.id));
  if (next) return { kind: "habit", id: next.id, label: next.label, note: "Your next small step." };
  const upcoming = prayers.find((p) => +p.date > now);
  if (upcoming) return { kind: "wait", prayer: upcoming.name, time: prayerService.format(upcoming.date), label: "Next prayer", note: "You are up to date. Rest, or read a page." };
  return { kind: "done", label: "All done for today", note: "Alhamdulillah. Sleep early and begin again tomorrow." };
}

// ---- Weekly review ----
function weekDays(endKey) {
  return Array.from({ length: 7 }, (_, i) => {
    const key = offsetDay(endKey, i - 6), d = session.state.days[key];
    const habits = dayHabits(key).map((h) => ({
      id: h.id,
      label: h.label,
      category: h.category,
      counted: !!d && !isPaused(h, d),
      done: !!d && (Number(d.values?.[h.id]) || 0) >= h.target,
    }));
    return { key, score: d ? score(key) : 0, active: !!d && Object.values(d.values || {}).some((v) => v > 0), habits };
  });
}
export function weekSummary(key = today()) {
  const end = offsetDay(key, -1);
  return summarizeWeek(weekDays(end), weekDays(offsetDay(end, -7)));
}
// Shown on Sunday and Monday, once per week, after at least 3 active days.
export function reviewDue(key = today()) {
  const weekday = dateObj(key).getDay();
  if (![0, 1].includes(weekday)) return false;
  const sunday = offsetDay(key, -weekday);
  if (growth().reviewSeen >= sunday) return false;
  return weekSummary(key).activeDays >= 3;
}
export function finishReview() {
  growthForWrite().reviewSeen = today();
  return save();
}

// ---- Personalize more ----
export function personalizeRemaining() {
  const g = growth();
  if (!g.quick || g.personalizeHidden) return [];
  return PERSONALIZE_STEPS.filter((s) => !g.personalized.includes(s));
}
export function hidePersonalize() {
  growthForWrite().personalizeHidden = true;
  return save();
}

// ---- Accountability partner summary (text the person can edit) ----
export function partnerSummary(key = today()) {
  const s = weekSummary(key), end = offsetDay(key, -1);
  let onTime = 0, pages = 0;
  for (let i = 0; i < 7; i++) {
    const d = session.state.days[offsetDay(end, -i)];
    if (!d) continue;
    for (const p of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) if (effectiveStatus(d, p) === "on-time") onTime++;
    pages += Number(d.values?.quran) || 0;
  }
  const lines = [
    t("My Istiqamah week"),
    `• ${t("Average daily score")}: ${s.score}%`,
    `• ${t("Active days")}: ${s.activeDays} / 7`,
  ];
  if (onTime) lines.push(`• ${t("Prayers logged on time")}: ${onTime}`);
  if (pages) lines.push(`• ${t("Quran pages")}: ${pages}`);
  if (s.strongest) lines.push(`• ${t("Strongest habit")}: ${t(s.strongest.label)}`);
  lines.push(`• ${t("Consistency streak")}: ${streak()} ${t("days")}`, "", t("Please keep me in your duas and check on me next week."), APP_URL);
  return lines.join("\n");
}

// ---- Sharing ----
export async function shareText(text, title = "Istiqamah") {
  try {
    if (navigator.share) {
      await navigator.share({ title, text });
      return "shared";
    }
  } catch (e) {
    if (e?.name === "AbortError") return "cancelled";
  }
  try {
    await navigator.clipboard.writeText(text);
    toast(t("Copied. Paste it into WhatsApp or any chat."));
    return "copied";
  } catch {
    toast(t("Could not share. Copy the text instead."));
    return "failed";
  }
}
export const whatsappLink = (text) => "https://wa.me/?text=" + encodeURIComponent(text);
export function inviteText() {
  return `${t("I use Istiqamah to stay consistent with prayer, Quran and good habits. It is free, private and works offline.")}\n${APP_URL}`;
}
export const feedbackLinks = {
  idea: `${REPO_URL}/issues/new?template=feature_request.md`,
  content: `${REPO_URL}/issues/new?template=religious_content.md`,
  bug: `${REPO_URL}/issues/new?template=bug_report.md`,
};

// ---- Share images (no personal data unless the person chose the card) ----
const W = 1080, H = 1350;
async function canvasFor(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  try {
    await Promise.all(["48px Inter", "64px Amiri"].map((f) => document.fonts.load(f)));
  } catch {}
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#184f40");
  g.addColorStop(1, "#0f3a2f");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "#d9ba75";
  c.lineWidth = 4;
  c.strokeRect(48, 48, W - 96, H - 96);
  c.textAlign = "center";
  c.fillStyle = "#efdaad";
  c.font = "600 44px Inter, sans-serif";
  c.fillText("ISTIQAMAH", W / 2, 150);
  c.font = "28px Inter, sans-serif";
  c.fillStyle = "#cfe5d8";
  c.fillText(t("Steadfast habits. Prophetic rhythm. Lasting transformation."), W / 2, 200);
  draw(c);
  c.fillStyle = "#efdaad";
  c.font = "30px Inter, sans-serif";
  c.fillText(APP_URL.replace("https://", ""), W / 2, H - 110);
  return canvas;
}
export function lines(c, text, font, width, x, y, lineHeight, color = "#ffffff") {
  c.font = font;
  c.fillStyle = color;
  const out = wrapText(text, width, (s) => c.measureText(s).width);
  out.forEach((l, i) => c.fillText(l, x, y + i * lineHeight));
  return y + out.length * lineHeight;
}
export function shareKinds() {
  const out = ["streak"];
  if (quranService.daily()) out.push("verse");
  const ctx = ramadanService.context();
  if (ctx.active && !ctx.preview) out.push("ramadan");
  return out;
}
export async function shareImage(kind) {
  let canvas, name;
  if (kind === "streak") {
    const n = streak(), best = maxStreak();
    canvas = await canvasFor((c) => {
      c.fillStyle = "#efdaad";
      c.font = "bold 220px Inter, sans-serif";
      c.fillText(String(n), W / 2, 620);
      lines(c, t("days of consistency"), "56px Inter, sans-serif", 860, W / 2, 720, 70);
      lines(c, `${t("Best streak")}: ${best} ${t("days")}`, "36px Inter, sans-serif", 860, W / 2, 840, 50, "#cfe5d8");
      lines(c, t("One small step, a little closer."), "italic 34px Inter, sans-serif", 860, W / 2, 1000, 48, "#cfe5d8");
    });
    name = "istiqamah-streak.png";
  } else if (kind === "verse") {
    const v = quranService.daily();
    if (!v) return toast(t("Image could not be saved."));
    const translation = session.lang !== "ar" ? v[session.lang] : "";
    canvas = await canvasFor((c) => {
      // Measure first, then centre the verse block between header and link.
      const count = (text, font, width) => { c.font = font; return wrapText(text, width, (s) => c.measureText(s).width).length; };
      const arH = count(v.ar, "56px Amiri, serif", 880) * 96, trH = translation ? 40 + count(translation, "34px Inter, sans-serif", 860) * 50 : 0;
      const total = arH + trH + 70 + 44, top = 260, bottom = H - 180;
      let y = Math.max(top + 60, top + (bottom - top - total) / 2 + 60);
      c.direction = "rtl";
      y = lines(c, v.ar, "56px Amiri, serif", 880, W / 2, y, 96, "#ffffff");
      c.direction = "ltr";
      if (translation) y = lines(c, translation, "34px Inter, sans-serif", 860, W / 2, y + 40, 50, "#cfe5d8");
      lines(c, `${t("Quran")} ${v.chapter}:${v.verse}`, "600 32px Inter, sans-serif", 860, W / 2, Math.min(y + 70, H - 200), 44, "#efdaad");
    });
    name = `istiqamah-verse-${v.chapter}-${v.verse}.png`;
  } else if (kind === "ramadan") {
    const ctx = ramadanService.context(), s = ramadanService.summary(ctx);
    canvas = await canvasFor((c) => {
      lines(c, t("Ramadan"), "bold 90px Amiri, serif", 860, W / 2, 470, 100, "#efdaad");
      lines(c, `${t("Day")} ${ctx.day} / ${ctx.length}`, "bold 110px Inter, sans-serif", 860, W / 2, 660, 120);
      lines(c, `${s.percent}% ${t("Khatm progress")}`, "44px Inter, sans-serif", 860, W / 2, 800, 60, "#cfe5d8");
      lines(c, t("Ramadan Mubarak"), "italic 34px Inter, sans-serif", 860, W / 2, 980, 48, "#cfe5d8");
    });
    name = `istiqamah-ramadan-day-${ctx.day}.png`;
  } else return;
  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  if (!blob) return toast(t("Image could not be saved."));
  return exportImage(name, blob);
}
export async function exportImage(name, blob) {
  if (isNative()) {
    try {
      const { shareImageFile } = await import("./native-platform.js?v=2.22.0");
      await shareImageFile(name, blob);
      return "shared";
    } catch {
      toast(t("Image could not be saved."));
      return "failed";
    }
  }
  const file = typeof File === "function" ? new File([blob], name, { type: "image/png" }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Istiqamah", text: APP_URL });
      return "shared";
    }
  } catch (e) {
    if (e?.name === "AbortError") return "cancelled";
  }
  download(name, blob, "image/png");
  return "downloaded";
}
