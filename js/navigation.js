// Keep route state in memory. No notes, searches or worship records go into browser history.
import { session } from "./session.js?v=2.37.1";
import { toast } from "./utils.js?v=2.37.1";

let draw, current, armedUntil = 0, restoring = false;
const stack = [];
const mark = () => history.pushState({ istiqamah: (history.state?.istiqamah || 0) + 1 }, "");

// A dock destination starts a new path from Home.
export function selectTab() {
  if (!stack.length) return;
  stack.length = session.page === "today" ? 0 : 1;
  current = route();
  armedUntil = 0;
}
const route = () => {
  const { page, tool, panel } = session;
  const r = { page, panel: panel || null };
  if (page === "reflections") r.adhkarTab = session.adhkarTab;
  if (page !== "tools") return r;
  r.tool = tool || "more";
  if (["wudu", "salah", "umrah", "hajj"].includes(tool)) r.bookTopic = session.bookTopic ?? 0;
  if (tool === "duas" || tool === "dhikr") {
    r.duaLibraryPath = { ...session.duaLibraryPath, [tool]: session.duaLibraryPath?.[tool] || null };
    if (tool === "duas") r.duaTab = session.duaTab || "library";
  }
  if (tool === "quran") {
    const q = session.quran || {};
    r.quran = { view: q.view || "index", tab: q.tab || "surahs", s: q.s || 1, a: q.a || 1 };
  }
  return r;
};
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

export function recordRoute(render) {
  if (!session.state?.onboarded || restoring) return;
  draw = render;
  if (current && current.page !== session.page) session.panel = null;
  if (current?.tool !== session.tool || current?.page !== session.page) session.bookTopic = 0;
  const next = route();
  if (same(current, next)) return;
  armedUntil = 0;
  if (!current) {
    history.scrollRestoration = "manual";
    if (!history.state?.istiqamah) mark();
  } else if (next.page === "today") {
    stack.length = 0;
  } else if (current.panel && same(stack.at(-1)?.route, next)) {
    stack.pop();
  } else {
    stack.push({ route: current, y: scrollY, query: session.quran?.q, x: document.querySelector(".quick-jump-row")?.scrollLeft });
    mark();
  }
  current = next;
}

function dismiss() {
  const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
  // 2.31.1: an opened dua is a full screen of its own; Back closes it first.
  const dua = !dialog && document.querySelector("details.dua-pick[open]");
  if (dua) { armedUntil = 0; dua.open = false; return true; }
  if (!dialog) return false;
  armedUntil = 0;
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true })) && dialog.open) dialog.close();
  return true;
}

function restore() {
  const previous = stack.pop();
  current = previous?.route || { page: "today", panel: null };
  restoring = true;
  try {
    Object.assign(session, current);
    if (current.quran) session.quran = { ...current.quran, q: previous.query || "" };
    draw();
    scrollTo({ top: previous?.y || 0, behavior: "instant" });
    const strip = document.querySelector(".quick-jump-row");
    if (strip) strip.scrollLeft = previous?.x || 0;
  } finally { restoring = false; }
}

function rootBack(exit) {
  const now = Date.now();
  if (now < armedUntil) {
    armedUntil = 0;
    if (exit) exit();
    else history.go(-((history.state?.istiqamah || 1) + 1));
    return;
  }
  armedUntil = now + 2000;
  toast("Press back again to exit", 2000);
}

export function navigateBack(exit) {
  if (dismiss() || !current) return;
  if (stack.length) history.back();
  else if (current.page !== "today") restore();
  else rootBack(exit);
}

window.addEventListener("popstate", () => {
  if (!current) return;
  if (dismiss()) return mark();
  if (stack.length) return restore();
  mark();
  rootBack();
});

// Native toggle events are queued tasks. Keep the panel in sync before a
// subsequent input (such as changing language) can redraw the settings menu.
function syncPanel(panel) {
  if (!panel.isConnected || !panel.matches?.("details[data-panel]") || !draw) return;
  if (panel.open) {
    for (const other of document.querySelectorAll("details[data-panel][open]")) {
      if (other !== panel) other.open = false;
    }
    session.panel = panel.dataset.panel;
  } else if (session.panel === panel.dataset.panel) session.panel = null;
  else return;
  recordRoute(draw);
}
new MutationObserver(records => {
  for (const { target } of records) syncPanel(target);
}).observe(document.getElementById("main"), {
  subtree: true, attributes: true, attributeFilter: ["open"]
});
