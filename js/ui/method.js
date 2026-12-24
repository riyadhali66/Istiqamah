// 2.38.0: suggests the calculation method used in the user's country. The country comes from the
// offline place list, nothing is sent anywhere, and times change only after "Use these times".
import { session } from "../session.js?v=2.39.0";
import { t } from "../i18n.js?v=2.39.0";
import { $, esc, toast } from "../utils.js?v=2.39.0";
import { COUNTRY_METHOD, METHOD_LABELS } from "../config.js?v=2.39.0";
import { cachedCountry, resolvePlace } from "../places.js?v=2.39.0";
import { prayerService } from "../prayer.js?v=2.39.0";
import { today } from "../dates.js?v=2.39.0";
import { storage } from "../storage.js?v=2.39.0";
import { modal, render } from "./core.js?v=2.39.0";

const KEPT = "istiqamah.methodKept"; // the suggestion the user said no to, e.g. "AE:MuslimWorldLeague"
const kept = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };
const hasPlace = (p) => p.lat !== "" && p.lon !== "" && p.lat != null && p.lon != null;

/** { code, method } when this country usually uses another method, else null. */
export function suggestion(p = session.state.profile) {
  if (!hasPlace(p)) return null;
  const code = cachedCountry(p.lat, p.lon), method = COUNTRY_METHOD[code];
  return method && method !== p.method ? { code, method } : null;
}
const countryName = (code) => {
  try { return new Intl.DisplayNames([session.lang], { type: "region" }).of(code); } catch { return code; }
};

function compare() {
  const s = suggestion();
  if (!s) return;
  const now = prayerService.calculate(today()), next = prayerService.calculate(today(), s.method);
  if (!now.length || !next.length) return;
  const fmt = (d) => esc(prayerService.format(d));
  modal("Prayer times for your country", `<div id="method-compare"><p>${t("Some countries use their own calculation method. Check which times match your local mosque.")}</p>
<p class="mc-place"><strong>${esc(countryName(s.code))}</strong><span>${t(METHOD_LABELS[s.method])}</span></p>
<table class="mc-table"><thead><tr><th scope="col">${t("Prayer")}</th><th scope="col">${t("Now")}</th><th scope="col">${t("Suggested")}</th></tr></thead><tbody>${now.map((a, i) => {
    const b = next[i], changed = fmt(a.date) !== fmt(b.date);
    return `<tr><th scope="row">${t(a.name)}</th><td>${fmt(a.date)}</td><td${changed ? ' class="mc-new"' : ""}>${fmt(b.date)}</td></tr>`;
  }).join("")}</tbody></table>
<div class="mc-actions"><button class="btn" data-method="use">${t("Use these times")}</button><button class="btn secondary" data-method="keep">${t("Keep my times")}</button></div></div>`);
}

/** After "Use my location": ask when the country usually uses another method. */
export async function suggestMethod() {
  const p = session.state.profile;
  if (!hasPlace(p)) return;
  await resolvePlace(p.lat, p.lon);
  if (suggestion() && !document.querySelector("dialog[open]")) compare();
}
/** During setup there are no times to change yet, so the usual method is filled in. */
export async function presetMethod(p) {
  await resolvePlace(p.lat, p.lon);
  const s = suggestion(p);
  if (s) p.method = s.method;
}

const hint = () => {
  const s = suggestion();
  return s && kept() !== `${s.code}:${session.state.profile.method}`
    ? `<div class="notice method-hint"><span>${t("Your prayer times may not match your country.")}</span><button class="linkbtn" data-method="compare">${t("Compare times")}</button></div>` : "";
};
/** A quiet line on the prayer pages for people whose location was saved earlier. */
export function methodHint() {
  const p = session.state.profile;
  if (hasPlace(p) && cachedCountry(p.lat, p.lon) === undefined)
    resolvePlace(p.lat, p.lon).then(() => document.querySelectorAll("[data-method-hint]").forEach((el) => { el.innerHTML = hint(); }));
  return `<div data-method-hint>${hint()}</div>`;
}

document.addEventListener("click", (e) => {
  const what = e.target.closest?.("[data-method]")?.dataset.method;
  if (!what) return;
  if (what === "compare") return compare();
  const p = session.state.profile, s = suggestion();
  $("#modal").close();
  if (!s) return;
  if (what === "keep") {
    try { localStorage.setItem(KEPT, `${s.code}:${p.method}`); } catch { /* private mode: the line stays */ }
    return render();
  }
  const before = p.method;
  p.method = s.method;
  if (storage.save() === false) { p.method = before; return; }
  render();
  toast("Prayer times updated");
});
