// Today dashboard interactions (2.9.0): location with step-by-step status, the gratitude
// sheet, the inspiration carousel, optimistic prayer chips, water pours and the quick-tools
// menu. Everything that changes data still goes through the app's own handlers and saves
// before any motion runs.
import { session } from "../session.js?v=2.19.0";
import { t } from "../i18n.js?v=2.19.0";
import { $, esc, toast } from "../utils.js?v=2.19.0";
import { getDay, logHabit, dayHabits } from "../records.js?v=2.19.0";
import { storage } from "../storage.js?v=2.19.0";
import { render, modal, reducedMotion } from "./core.js?v=2.19.0";
import { adhkarLibrary } from "../adhkar-library.js?v=2.19.0";
import { pop, haptic } from "../dhikr-feedback.js?v=2.19.0";

const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? 0 : ms));

// ---- Location: labour illusion while finding coordinates and calculating times ----
async function locate(btn) {
  const status = btn.querySelector("#loc-status");
  if (!navigator.geolocation) { session.page = "settings"; render(); return toast("Location is unavailable. Enter coordinates manually."); }
  btn.disabled = true; btn.classList.add("busy");
  status.textContent = t("Finding coordinates…");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const p = session.state.profile;
    p.lat = +pos.coords.latitude.toFixed(5); p.lon = +pos.coords.longitude.toFixed(5);
    p.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || p.tz;
    if (storage.save() === false) { btn.disabled = false; btn.classList.remove("busy"); return; }
    status.textContent = t("Calculating prayer times…");
    await wait(450);
    render(); toast("Saved");
  }, () => {
    btn.disabled = false; btn.classList.remove("busy");
    status.textContent = t("Set your location");
    session.page = "settings"; render(); $('#main [data-profile="city"]')?.focus();
    toast("Location was not available. Select a city or enter coordinates.");
  }, { timeout: 12e3, maximumAge: 3e5 });
}

// ---- Gratitude: a sheet that grows from the card ----
function reflect() {
  const d = getDay(), h = dayHabits(session.selectedDate).find((x) => x.id === "gratitude");
  modal("Gratitude reflection", `<div class="reflect-sheet"><label for="reflect-text">${t("3 things I am grateful for")}</label><textarea id="reflect-text" rows="5" maxlength="2000" placeholder="${t("A person, a moment, a mercy…")}">${esc(d.journal?.grateful || "")}</textarea><div class="row between section-gap"><small class="subtle">${t("Saved on this device")}</small><button class="btn" data-dash="reflect-save">${t(h && (d.values.gratitude || 0) < h.target ? "Save and mark done" : "Save")}</button></div></div>`);
  $("#modal").classList.add("sheet-modal");
  setTimeout(() => $("#reflect-text")?.focus({ preventScroll: true }), reducedMotion() ? 0 : 220);
}
function saveReflection() {
  const d = getDay(), text = $("#reflect-text")?.value.slice(0, 2000) ?? "";
  d.journal ??= {}; d.journal.grateful = text;
  const h = dayHabits(session.selectedDate).find((x) => x.id === "gratitude");
  $("#modal").close();
  if (h && text.trim() && (d.values.gratitude || 0) < h.target) return logHabit("gratitude", h.target); // saves and renders
  if (storage.save() !== false) render();
}

// ---- Carousel dots ----
function syncDots(car) {
  const slides = [...car.children], mid = car.scrollLeft + car.clientWidth / 2;
  let best = 0;
  slides.forEach((s, i) => { if (Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid) < Math.abs(slides[best].offsetLeft + slides[best].offsetWidth / 2 - mid)) best = i; });
  car.parentElement.querySelectorAll(".dot").forEach((d, i) => { d.classList.toggle("on", i === best); d.setAttribute("aria-selected", String(i === best)); });
}
document.addEventListener("scroll", (e) => { if (e.target.id === "inspiration-carousel") syncDots(e.target); }, true);

// ---- Quick tools menu ----
let menuWanted = false;
function veil(show) {
  let v = document.getElementById("quick-backdrop");
  if (!v) {
    v = document.createElement("div");
    v.id = "quick-backdrop";
    v.className = "quick-backdrop";
    v.hidden = true;
    document.body.append(v);
  }
  v.hidden = !show;
}
function setMenu(open) {
  const menu = $("#quick-menu"), fab = document.querySelector('[data-dash="quick"]');
  if (!menu || !fab) return;
  menuWanted = open;
  veil(open && matchMedia("(max-width: 850px)").matches);
  if (open) { menu.hidden = false; requestAnimationFrame(() => { if (menuWanted) menu.classList.add("open"); }); menu.querySelector("button")?.focus({ preventScroll: true }); }
  else { menu.classList.remove("open"); setTimeout(() => { if (!menuWanted) menu.hidden = true; }, reducedMotion() ? 0 : 200); }
  fab.setAttribute("aria-expanded", String(open)); fab.classList.toggle("menu-open", open);
}

// Captured first so these run before the app's own click handler.
document.addEventListener("pointerdown", (e) => {
  const chip = e.target.closest?.(".prayer-chip:not([disabled])");
  if (chip) chip.classList.add(chip.classList.contains("done") ? "pending-off" : "pending"); // optimistic fill
}, true);
document.addEventListener("click", (e) => {
  const water = e.target.closest?.('[data-action="water"]');
  if (water) { const d = getDay(); session.waterPrev = { id: water.dataset.id, val: d.values[water.dataset.id] || 0 }; }
  const inMenu = e.target.closest?.("#quick-menu");
  if (inMenu && e.target.closest('[data-action="nav"]')) setMenu(false);
  const el = e.target.closest?.("[data-dash]");
  if (!el) { if (!inMenu && menuWanted) setMenu(false); return; }
  const what = el.dataset.dash;
  if (what === "quick") return setMenu(!menuWanted);
  if (what === "reminder") {
    session.reminderTab = el.dataset.id;
    const root = document.getElementById("daily-reminder");
    if (!root) return;
    root.querySelectorAll("[data-dash='reminder']").forEach((b) => {
      const on = b.dataset.id === el.dataset.id;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    root.querySelectorAll("[data-reminder-panel]").forEach((p) => { p.hidden = p.dataset.reminderPanel !== el.dataset.id; });
    return;
  }
  if (what === "dhikr-plus") {
    const entry = adhkarLibrary.resolve(el.dataset.id);
    if (!entry) return;
    const before = adhkarLibrary.count(entry);
    adhkarLibrary.increment(entry);
    if (adhkarLibrary.count(entry) !== before) { pop(false); haptic(false); }
    return render();
  }
  if (what === "tool") { setMenu(false); session.page = "tools"; session.tool = el.dataset.id; if (el.dataset.id === "manzil") session.manzilJump = true; window.scrollTo(0, 0); return render(); }
  if (what === "locate") return locate(el);
  if (what === "reflect") return reflect();
  if (what === "reflect-save") return saveReflection();
  if (what === "clamp") { const box = document.getElementById(el.getAttribute("aria-controls")); const open = box.classList.toggle("open"); el.setAttribute("aria-expanded", String(open)); el.textContent = t(open ? "Show less" : "Read more"); return; }
  if (what === "slide") { const car = $("#inspiration-carousel"), s = car?.children[+el.dataset.i]; if (s) car.scrollTo({ left: s.offsetLeft - (car.clientWidth - s.offsetWidth) / 2, behavior: reducedMotion() ? "auto" : "smooth" }); }
}, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menuWanted) { setMenu(false); document.querySelector('[data-dash="quick"]')?.focus(); } });
document.addEventListener("close", (e) => { if (e.target.id === "modal") e.target.classList.remove("sheet-modal"); }, true);
