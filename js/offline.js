import { isNative } from "./native-platform.js?v=2.22.0";
import { t } from "./i18n.js?v=2.22.0";
import { $, toast } from "./utils.js?v=2.22.0";
import { session } from "./session.js?v=2.22.0";

function updateOfflineStatus() {
  if(isNative()){const el=$("#offline-status");if(el)el.textContent=t("Android app assets are bundled offline.");return;}
  const el = $("#offline-status");
  if (el)
    el.textContent = t(
      location.protocol === "file:"
        ? "Offline installation requires HTTPS or localhost."
        : session.offlineReady
          ? "Offline app cached."
          : "Offline cache is preparing; keep this page open briefly.",
    );
}
async function registerWorker() {
  if (!isNative() && "serviceWorker" in navigator && location.protocol !== "file:") {
    try {
      await window.IstiqamahCheckUpdate?.();
      await navigator.serviceWorker.ready;
      session.offlineReady = true;
      updateOfflineStatus();
    } catch {
      toast(
        "Offline cache could not be installed. The app can still save entries.",
      );
    }
  }
}

export { updateOfflineStatus, registerWorker };
