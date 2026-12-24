import { nativeControls } from "./native.js?v=2.41.0";
import { ramadanSettings, ramadanPreviewControl } from "./ramadan.js?v=2.41.0";
import { backupControls } from "./backups.js?v=2.41.0";
import { optionalControls } from "./downloads.js?v=2.41.0";
import { session } from "../session.js?v=2.41.0";
import { personalizeCard } from "./growth.js?v=2.41.0";
import { render } from "./core.js?v=2.41.0";
import { t, LANGUAGES } from "../i18n.js?v=2.41.0";
import { esc, icon } from "../utils.js?v=2.41.0";
import { methodHint } from "./method.js?v=2.41.0";
import { locationFields, options } from "./core.js?v=2.41.0";
import { CATEGORIES, METHODS, METHOD_LABELS } from "../config.js?v=2.41.0";
import { timeFormat, setTimeFormat } from "../prayer.js?v=2.41.0";

const LANG_VALUES = LANGUAGES.map(([code]) => code);
const LANG_LABELS = LANGUAGES.map(([, label]) => label);
const langLabel = (code) => LANGUAGES.find(([c]) => c === code)?.[1] || "English";

// After "Set your location" from Qibla, offer the way back once a location is saved.
function returnBanner() {
  if (session.returnTo !== "qibla") return "";
  const ready = session.state.profile.lat !== "" && session.state.profile.lon !== "";
  return `<section class="card return-banner" id="qibla-return"><p>${t(ready ? "Location saved. Your Qibla direction is ready." : "Choose your city or enter coordinates below, then return to Qibla.")}</p><button class="btn" data-qibla-return ${ready ? "" : "disabled"}>${t("Back to Qibla")}</button></section>`;
}
document.addEventListener("click", (e) => {
  const from = e.target.closest?.("[data-return]");
  if (from) session.returnTo = from.dataset.return;
  else if (e.target.closest?.('[data-action="nav"]')) session.returnTo = null;
  if (e.target.closest?.('[data-anchor="sources"]')) session.panel = "about";
  if (e.target.closest?.("[data-qibla-return]")) { session.returnTo = null; session.page = "tools"; session.tool = "qibla"; window.scrollTo(0, 0); render(); }
}, true);
document.addEventListener("change", (e) => {
  if (e.target.id === "time-format-select") {
    setTimeFormat(e.target.value);
    render();
  }
});

function creditsHtml() {
  const items = [
    ["Capacitor Android and official plugins", "https://github.com/ionic-team/capacitor", "MIT · native-only bridge; notices bundled locally"],
    ["Azan: Aaqib Azeez", "https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3", "CC BY-SA 4.0 · Atcovi, Wikimedia Commons · mono, volume levelled · Android app only"],
    ["Fajr azan: Besim Azemi, Islamic Center Malmö", "https://commons.wikimedia.org/wiki/File:Eid_al-Fitr_Fajr_azan_at_Malm%C3%B6_Mosque_-_19_August_2012.webm", "CC BY 3.0 · Wikimedia Commons · mono, trimmed, volume levelled · Android app only"],
    ["Adhan JS 4.4.3", "https://github.com/batoulapps/adhan-js", "MIT"],
    ["arabic-core 0.1.1", "https://github.com/getkirnu/arabic-core", "MIT · ICU calendar: Unicode-3.0"],
    ["Chart.js 4.4.8", "https://www.chartjs.org", "MIT"],
    ["Seen Arabic Adhkar DB", "https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB", "MIT · © 2024 Seen Arabic"],
    ["Azkar DB", "https://github.com/osamayy/azkar-db", "README explicit reuse grant · Arabic supplementary categories"],
    ["Quran API", "https://github.com/fawazahmed0/quran-api", "The Unlicense · translations retain source attribution"],
    ["Hadith API", "https://github.com/fawazahmed0/hadith-api", "The Unlicense · grading retained verbatim"],
    ["Names of Allah JSON", "https://github.com/rn0x/Names_Of_Allah_Json", "MIT · original Arabic meanings"],
    ["EveryAyah audio", "https://everyayah.com", "External streaming; provider terms"],
    ["Quran.com / King Fahd Quran Complex", "https://quran.com", "External commentary; optional Uthmani font, redistribution rights unresolved; font not bundled"],
    ["Sunnah.com", "https://sunnah.com", "External references only; no API enabled"],
    ["SunnahSource (optional online library)", "https://sunnahsource.org", "Fetched on request through the Istiqamah Worker; translators and license not named by the provider"],
    ["Cloudflare Workers AI (optional skills coach)", "https://developers.cloudflare.com/workers-ai/", "Llama 3.1 8B Instruct · Llama 3.1 Community License · suggestions only"],
    ["Athan-MP3", "https://github.com/abodehq/Athan-MP3", "No license declared upstream; source attribution retained"],
    ["Inter / Amiri", "https://github.com/fontsource/fontsource", "SIL Open Font License 1.1"],
  ];
  return items.map(([n, u, l]) => `<p><a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a><br><small>${l}</small></p>`).join("");
}

function renderGroup(title, rows) {
  return `<section class="settings-group" aria-label="${esc(t(title))}">
    <h2 class="settings-group-title">${esc(t(title))}</h2>
    <div class="settings-menu">${rows.map(([id, symbol, label, preview, body]) =>
      `<details data-panel="${esc(id)}" ${session.panel === id ? "open" : ""}>
        <summary>${icon(symbol)}<span>${t(label)}</span><small>${esc(String(preview))}</small>${icon("chevron")}</summary>
        ${body}
      </details>`
    ).join("")}</div>
  </section>`;
}

function view_settings() {
  const p = session.state.profile;
  const soundNames = { silent: t("Silent"), makkah: "Makkah", mishary: "Mishary" };
  const ramadanMode = t(({ on: "On", off: "Off", auto: "Auto" })[session.state.ramadanConfig.mode] || "Auto");
  const nativeHtml = nativeControls();

  const prayerBody = `<section id="prayer-settings" class="card"><div class="cardhead"><h2>${t("Prayer times")}</h2><button class="linkbtn" data-action="settings-geolocate">${t("Use my location")}</button></div>${methodHint()}${locationFields(p, "profile")}<div class="formgrid"><div><label>${t("Calculation method")}</label><select data-profile="method">${options(METHODS, p.method, METHODS.map((m) => METHOD_LABELS[m]))}</select></div><div><label>${t("Asr madhab")}</label><select data-profile="madhab">${options(["Shafi", "Hanafi"], p.madhab, ["Shafi'i, Maliki, Hanbali (standard Asr)", "Hanafi (later Asr)"])}</select></div></div><div class="notice">${t("Location is used only for local prayer calculations.")}</div></section>`;

  const timeFormatBody = `<section class="card" id="time-format-settings"><label for="time-format-select">${t("Time format")}</label><select id="time-format-select">${options(["12h", "24h"], timeFormat(), ["12h", "24h"])}</select></section>`;

  const languageBody = `<section class="card" id="language-settings"><label>${t("Language")}</label><select data-profile="language">${options(LANG_VALUES, p.language, LANG_LABELS)}</select></section>`;

  const personalBody = `<section class="card"><div class="cardhead"><h2>${t("Your personal information")}</h2><button class="linkbtn" data-action="onboarding">${t("Redo onboarding")}</button></div><div class="formgrid"><div><label>${t("Name")}</label><input data-profile="name" maxlength="80" value="${esc(p.name)}"></div><div><label>${t("Theme")}</label><select id="theme-select">${options(["light", "dark"], session.state.settings.theme, ["Light", "Dark"])}</select></div><div><label>${t("Gender")}</label><select data-profile="gender">${options(["", "Female", "Male"], p.gender, ["Prefer not to say", "Female", "Male"])}</select></div></div><h3 class="section-gap">${t("Your goals")}</h3>${p.goals.map((c, i) => `<div class="goals-rank"><strong>${i + 1}</strong><span>${t(c)}${p.goalText[c] ? '<small style="display:block">' + esc(p.goalText[c]) + "</small>" : ""}</span></div>`).join("")}${personalizeCard()}</section>`;

  const remindersBody = `<section class="card" id="reminder-settings"><div class="cardhead"><h2>${t("Adhan sound")}</h2><button class="linkbtn" data-reminders-open>${t("Choose your reminders")}</button></div><label>${t("Adhan sound")}</label><select id="sound-select">${options(["silent", "makkah", "mishary"], session.state.settings.sound, ["Silent", "Makkah \xB7 Athan-MP3", "Mishary Alafasi \xB7 Athan-MP3"])}</select><div class="row wrap section-gap"><button class="btn secondary" data-action="test-sound">${t("Test sound")}</button><button class="linkbtn" data-action="notifications">${t("Enable reminders")}</button></div><p class="subtle section-gap">${t("Reminders work while the app is open. Use calendar export for system reminders. Audio may require an initial tap; silent is the default.")}</p></section>`;

  const libraryBody = `<section class="card" id="library-settings"><h2>${t("Online library")}</h2><label class="inline-check"><input type="checkbox" data-library-toggle ${session.state.settings.library?.enabled ? "checked" : ""}>${t("Use the SunnahSource online library")}</label><p class="subtle section-gap">${t("Off by default. SunnahSource does not name the translators or editions of its texts.")}</p></section>`;

  const calendarBody = `<section class="card"><h2>${t("Export calendar")}</h2><div class="stack section-gap"><button class="btn secondary" data-action="export-day">${t("Today")}</button><button class="btn secondary" data-action="export-week">${t("Export this week")}</button><button class="btn secondary" data-action="schedule">${t("Edit plan")}</button></div></section>`;

  const privacyBody = `<section class="card"><h2>${t("Data & privacy")}</h2><div class="privacy-box">${icon("lock")}<h3>${t("Your data never leaves your phone.")}</h3><p class="subtle section-gap">${t("No ads. No trackers. No account.")}</p><p class="subtle">${t("Personal entries stay local. Optional audio and content requests reveal your network address to the provider. Local records and plain exports are unencrypted; anyone with access to this browser profile can view its records. Clearing browser data removes local records.")}</p></div><div class="stack section-gap"><button class="btn secondary" data-action="backup">${icon("download")}${t("Export backup")}</button>${backupControls()}<label class="btn secondary" style="margin:0">${t("Import backup")}<input type="file" accept="application/json,.json" id="import-file" class="sr-only"></label><button class="btn secondary" data-action="print">${icon("print")}${t("Print / Save as PDF")}</button><button class="btn danger" data-action="reset-plan">${t("Reset plan")}</button></div></section>`;

  const installBody = `<section class="card"><h2>${t("Install app")}</h2><p class="subtle section-gap">${t("Use your browser menu: Install app, or Share \u2192 Add to Home Screen.")}</p><button class="linkbtn" data-action="install">${t("Install app")} \u2192</button><p class="installed-label" id="offline-status"></p><button class="linkbtn" data-action="check-updates">${t("Check for updates")}</button></section>`;

  const aboutBody = `<section class="card credits-list" id="sources"><h2>${t("About & Credits")}</h2>${ramadanPreviewControl()}<p>Istiqamah 2.41.0 \xB7 ${t("Steadfast habits. Prophetic rhythm. Lasting transformation.")}</p><details class="credits-fold"><summary class="btn secondary">${t("Credits")}</summary><div class="credits-body">${creditsHtml()}</div></details></section>`;

  const group1 = [
    ["prayer-times", "pin", "Prayer Times & Location", p.city || t(METHOD_LABELS[p.method] || p.method), prayerBody],
    ["time-format", "clock", "12h/24h Time Format", timeFormat(), timeFormatBody],
    ["language", "words", "Language", langLabel(p.language), languageBody],
    ["personal", "family", "Personal Information", p.name || t("Not set"), personalBody],
  ];
  const group2 = [
    ["habits", "trend", "Manage habits", session.state.habits.length, habitManager()],
    ["ramadan", "lantern", "Ramadan & Qada", ramadanMode, ramadanSettings()],
    ["reminders", "bell", "Adhan Sound & Reminders", soundNames[session.state.settings.sound] || t("Silent"), remindersBody],
    ["library", "library", "Online library", t(session.state.settings.library?.enabled ? "On" : "Off"), libraryBody],
  ];
  const group3 = [
    ...(nativeHtml ? [["native", "settings", "Android", t("On"), nativeHtml]] : []),
    ["calendar", "calendar", "Export calendar", "ICS", calendarBody],
    ["privacy", "lock", "Data & Privacy / Backup", t("Local"), privacyBody],
    ["install", "download", "Install App & Updates", t("Offline"), installBody],
    ["downloads", "download", "Optional downloads", t("Offline"), optionalControls()],
    ["about", "book", "About & Credits", "2.41.0", aboutBody],
  ];

  return (
    this.heading(t("Settings"), "Your journey, at your pace.") +
    returnBanner() +
    `<div class="settings-groups">` +
    renderGroup("Prayer & Preferences", group1) +
    renderGroup("Worship & Reminders", group2) +
    renderGroup("Data & App", group3) +
    `</div>`
  );
}
export { view_settings };

export function habitManager() {
  return `<section id="habit-manager" class="card"><div class="cardhead"><h2>${t("Manage habits")}</h2><span class="badge">${session.state.habits.length}</span></div><small>${t("Past records keep their original habits. Changes apply to today and future days.")}</small>${session.state.habits.map((h, i) => `<div class="edit-row"><div class="reorder"><button data-action="move-habit" data-id="${esc(h.id)}" data-value="-1" aria-label="${t("Move up")}: ${esc(t(h.label))}" ${i === 0 ? "disabled" : ""}>\u2191</button><button data-action="move-habit" data-id="${esc(h.id)}" data-value="1" aria-label="${t("Move down")}: ${esc(t(h.label))}" ${i === session.state.habits.length - 1 ? "disabled" : ""}>\u2193</button></div><input data-edit-habit="${esc(h.id)}" data-key="label" aria-label="${t("Habit name")}: ${esc(t(h.label))}" value="${esc(t(h.label))}" maxlength="120"><input type="number" min="1" max="1000000" data-edit-habit="${esc(h.id)}" data-key="target" aria-label="${t("Target")}: ${esc(t(h.label))}" value="${h.target}"><button class="smallbtn" data-action="remove-habit" data-id="${esc(h.id)}" aria-label="${t("Remove")}: ${esc(t(h.label))}">\xD7</button></div>`).join("")}<form id="habit-form"><h3 class="section-gap">${t("Add habit")}</h3><label>${t("Habit name")}</label><input name="label" required maxlength="120"><div class="formgrid"><div><label>${t("Category")}</label><select name="category">${options(CATEGORIES, "Skills")}</select></div><div><label>${t("Target")}</label><input type="number" name="target" min="1" max="1000000" value="1" required></div><div><label>${t("Unit")}</label><input name="unit" maxlength="30"></div></div><button class="btn section-gap">${icon("plus")}${t("Add habit")}</button></form></section>`;
}
