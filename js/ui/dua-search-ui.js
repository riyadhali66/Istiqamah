// Live search bar for the Duas and Adhkar views (2.8.0). Filtering happens in place as you
// type: the input is never re-rendered, so focus and the keyboard stay put.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc } from "../utils.js?v=2.22.0";
import { adhkarLibrary } from "../adhkar-library.js?v=2.22.0";
import { matches, search } from "../dua-search.js?v=2.22.0";
import { translationToggle } from "../translation-pref.js?v=2.22.0";

const results = {}; // scope -> { render(entries) -> html, extra(entry) -> keywords }
export function registerResults(scope, fns) { results[scope] = fns; }
const query = (scope) => ((session.duaSearch ??= {})[scope] || "");

export function searchBox(scope) {
  const q = query(scope);
  if (q) queueMicrotask(() => apply(scope));
  return `<div class="searchrow"><div class="searchbar" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><input type="search" id="search-${scope}" data-search="${scope}" value="${esc(q)}" placeholder="${t("Search duas: sleep, debt, anxiety, or Arabic")}" aria-label="${t("Search duas and adhkar")}" autocomplete="off" enterkeyhint="search"><button type="button" class="search-clear" data-search-clear="${scope}" aria-label="${t("Clear search")}" ${q ? "" : "hidden"}>×</button></div>${translationToggle()}</div><p class="sr-only" aria-live="polite" id="search-${scope}-status"></p>`;
}
export function searchEmpty() {
  return `<div class="search-empty" hidden><p>${t("No duas match your search.")}</p><small class="subtle">${t("Try another word, such as sleep, debt or forgiveness, or search in Arabic with or without harakat.")}</small></div>`;
}

export function apply(scope) {
  const q = query(scope).trim(), root = document.querySelector(`#search-${scope}`)?.closest("main, .view, body") || document;
  const clear = root.querySelector(`[data-search-clear="${scope}"]`);
  if (clear) clear.hidden = !q;
  let shown = 0;
  if (scope === "adhkar") {
    for (const el of root.querySelectorAll("#adhkar-list [data-search-id]")) {
      const e = adhkarLibrary.resolve(el.dataset.searchId);
      const ok = !q || (e && matches(e, q));
      el.hidden = !ok; if (ok) shown++;
    }
    const empty = root.querySelector("#adhkar-list .search-empty");
    if (empty) empty.hidden = shown > 0;
  } else {
    const r = results[scope], box = root.querySelector(`#${scope}-results`), normal = root.querySelector(`#${scope}-browse`);
    if (!r || !box) return;
    if (!q) { box.hidden = true; box.innerHTML = ""; if (normal) normal.hidden = false; return; }
    const found = search(r.entries?.() || adhkarLibrary.entries, q, r.extra || (() => ""));
    shown = found.length;
    box.innerHTML = found.length ? r.render(found.slice(0, 40)) + (found.length > 40 ? `<small class="subtle">${t("Showing the first 40. Add a word to narrow it down.")}</small>` : "") : searchEmpty().replace(" hidden", "");
    box.hidden = false; if (normal) normal.hidden = true;
  }
  const status = document.querySelector(`#search-${scope}-status`);
  if (status) status.textContent = q ? `${shown} ${t("results")}` : "";
}

document.addEventListener("input", (e) => {
  const scope = e.target.dataset?.search;
  if (!scope) return;
  (session.duaSearch ??= {})[scope] = e.target.value.slice(0, 100);
  apply(scope);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-search-clear]");
  if (!b) return;
  const scope = b.dataset.searchClear;
  (session.duaSearch ??= {})[scope] = "";
  const input = document.querySelector(`#search-${scope}`);
  if (input) { input.value = ""; input.focus(); }
  apply(scope);
});
