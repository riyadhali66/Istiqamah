// 2.46.0: counting with the phone's volume buttons, in the Android app only. Off until switched on.
// The buttons are taken over only while a counter is on the screen; everywhere else they change the volume.
import { isNative } from "./native-platform.js?v=2.46.0";
import { t } from "./i18n.js?v=2.46.0";
const KEY = "istiqamah.volumeCount";
const wanted = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
const plugin = () => (isNative() ? globalThis.IstiqamahPlugins?.PrayerCard : null);
const seen = (el) => el && !el.disabled && el.getClientRects().length > 0;
export function counterOnScreen() {
  const open = document.querySelector("dialog[open]");
  if (open) return open.id === "dhikr" ? open.querySelector(".dhikr-tap") : null;
  return [...document.querySelectorAll('#main .as-tap, #main .tasbih-stage [data-action="tasbih"], #main details.dua-pick[open] [data-dua-count]')].find(seen) || null;
}
export const volumeButton = () => (plugin()?.setVolumeCount ? `<button type="button" class="util" data-volume-count aria-pressed="${wanted()}"><span aria-hidden="true">🔉</span><small>${t("Volume button")}</small></button>` : "");
let on = false, queued = false;
async function sync() {
  queued = false;
  const next = wanted() && !document.hidden && !!counterOnScreen();
  if (next === on) return;
  on = next;
  try { await plugin().setVolumeCount({ on }); } catch { on = false; }
}
export async function startVolumeCount() {
  if (!plugin()?.setVolumeCount) return;
  await plugin().addListener?.("volumeTap", () => counterOnScreen()?.click());
  const queue = () => { if (!queued) { queued = true; setTimeout(sync, 60); } };
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "disabled"] });
  document.addEventListener("visibilitychange", queue);
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-volume-count]");
    if (!b) return;
    try { localStorage.setItem(KEY, wanted() ? "off" : "on"); } catch {}
    b.setAttribute("aria-pressed", String(wanted())); queue();
  });
  queue();
}
