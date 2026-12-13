// Event wiring for the optional online library (SunnahSource).
import { session } from "./session.js?v=2.22.0";
import { render, shake } from "./ui/core.js?v=2.22.0";
import { storage } from "./storage.js?v=2.22.0";
import { toast } from "./utils.js?v=2.22.0";
import { t } from "./i18n.js?v=2.22.0";
import { validParam, DEFAULT_PARAMS } from "./sunnahsource-model.js?v=2.22.0";

const st = () => (session.library ??= { tab: "quran", params: { ...DEFAULT_PARAMS }, results: {}, q: "", shown: 40 });

export function setLibrary(enabled) {
  session.state.settings.library = { enabled: !!enabled };
  if (!storage.save()) return false;
  if (!enabled) import("./sunnahsource.js?v=2.22.0").then((m) => m.clearCache()).catch(() => {});
  return true;
}

async function retry(refresh) {
  const { request } = await import("./ui/library.js?v=2.22.0");
  request(st().tab, { refresh });
  render();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-library-action]");
  if (!el) return;
  const s = st(), a = el.dataset.libraryAction;
  if (a === "enable" || a === "disable") {
    if (setLibrary(a === "enable")) { toast(t(a === "enable" ? "Online library is on" : "Online library is off; saved copies were removed")); session.tool = "library"; render(); }
    return;
  }
  if (a === "more") { s.shown += 40; render(); return; }
  if (a === "retry") return void retry(false);
  if (a === "refresh") return void retry(true);
  if (a === "step") {
    const p = el.dataset.param, v = String(+s.params[p] + +el.dataset.value);
    if (validParam(p, v)) { s.params[p] = v; s.shown = 40; render(); }
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches?.("[data-library-toggle]")) {
    if (setLibrary(el.checked)) render();
    return;
  }
  if (el.matches?.("[data-library-section]")) { const s = st(); s.tab = el.value; s.q = ""; s.shown = 40; render(); return; }
  if (!el.matches?.("[data-library-param]")) return;
  const s = st(), p = el.dataset.libraryParam, v = el.value.trim();
  if (!validParam(p, v)) { shake(el); toast(t("Check the numbers you entered.")); el.value = s.params[p]; return; }
  s.params[p] = v; s.shown = 40; render();
});

let timer;
document.addEventListener("input", (e) => {
  if (!e.target.matches?.("[data-library-search]")) return;
  const s = st();
  s.q = e.target.value.slice(0, 80);
  clearTimeout(timer);
  timer = setTimeout(() => {
    s.shown = 40; render();
    const box = document.querySelector("#lib-search");
    if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
  }, 250);
});
