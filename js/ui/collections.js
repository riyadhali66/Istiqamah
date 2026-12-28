// 2.46.0: My collections: the tiles above Bookmarks, one collection, and "Add to collection" on a dua.
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, icon, toast } from "../utils.js?v=2.46.0";
import { adhkarLibrary as library } from "../adhkar-library.js?v=2.46.0";
import { collections, collection, saveCollection, removeCollection, toggleDua, MAX } from "../collections.js?v=2.46.0";
import { render, openDialog } from "./core.js?v=2.46.0";

const nf = (n) => new Intl.NumberFormat(session.lang).format(n);
const items = (c) => c.ids.map((id) => library.resolve(id)).filter(Boolean);
const form = (name = "", id = "") => `<form class="col-form" data-col-form="${esc(id)}"><label for="col-name">${t("Collection name")}</label><div class="row"><input id="col-name" maxlength="40" required autocomplete="off" value="${esc(name)}"><button class="btn">${t("Save")}</button></div></form>`;

export function collectionTiles() {
  return `<section class="topic-group col-group" aria-labelledby="col-title"><div class="cardhead"><h2 id="col-title">${t("My collections")}</h2><button type="button" class="linkbtn" data-col="new" aria-expanded="${!!session.colForm}">+ ${t("New collection")}</button></div>
${session.colForm ? form() : ""}${collections().length ? `<div class="set-list">${collections().map((c) => `<button type="button" class="set-row" data-col="open" data-id="${c.id}"><span class="tool-icon">${icon("bookmark")}</span><span class="set-name"><strong><bdi>${esc(c.name)}</bdi></strong><small>${nf(items(c).length)} ${t("duas")}</small></span><span class="dua-next" aria-hidden="true">›</span></button>`).join("")}</div>` : `<p class="muted">${t("Group your duas under your own names, such as Parents or Travel. Open a dua, tap ••• and choose Add to collection.")}</p>`}</section>`;
}
export function collectionView(cards) {
  const c = collection(session.collection);
  if (!c) return "";
  const list = items(c), ask = session.colDelete === c.id;
  return `<section class="dua-browse-level col-view" aria-labelledby="col-title"><button type="button" class="linkbtn" data-col="back"><span class="flip-rtl arrow" aria-hidden="true">←</span> ${t("My collections")}</button>
<div class="cardhead"><h2 id="col-title" tabindex="-1"><bdi>${esc(c.name)}</bdi></h2><small>${nf(list.length)} ${t("duas")}</small></div>
${session.colForm ? form(c.name, c.id) : ""}${list.length ? cards(list, "duas") : `<p class="muted">${t("Nothing here yet. Open a dua, tap ••• and choose Add to collection.")}</p>`}
<div class="row wrap">${ask ? `<span role="alert">${t("Delete this collection? The duas stay in the app.")}</span><button type="button" class="btn danger" data-col="delete" data-id="${c.id}">${t("Delete")}</button><button type="button" class="btn secondary" data-col="keep">${t("Cancel")}</button>` : `<button type="button" class="btn secondary" data-col="rename">${t("Rename")}</button><button type="button" class="btn secondary" data-col="ask" data-id="${c.id}">${t("Delete")}</button>`}</div></section>`;
}

function sheetBody(dua) {
  return `<div class="pick-head"><span class="pick-handle" aria-hidden="true"></span><div class="row between"><h2 id="col-sheet-title">${t("Add to collection")}</h2><button type="button" class="iconbtn" data-col="close" aria-label="${t("Close")}">×</button></div></div>
<div class="col-sheet">${collections().map((c) => `<label class="toggle-row"><input type="checkbox" data-col-dua="${c.id}" ${c.ids.includes(dua) ? "checked" : ""}><span><bdi>${esc(c.name)}</bdi></span></label>`).join("")}
${collections().length < MAX ? form() : ""}</div>`;
}
export function openCollectionSheet(dua) {
  let d = document.querySelector("#collection-sheet");
  if (!d) {
    d = Object.assign(document.createElement("dialog"), { id: "collection-sheet", className: "pick-sheet" });
    d.setAttribute("aria-labelledby", "col-sheet-title");
    document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => { d.innerHTML = ""; render(); });
  }
  d.dataset.dua = dua; d.innerHTML = sheetBody(dua); openDialog(d);
}

document.addEventListener("click", (event) => {
  const el = event.target.closest?.("[data-col], [data-col-add]");
  if (!el) return;
  if (el.dataset.colAdd) return openCollectionSheet(el.dataset.colAdd);
  const { col: what, id } = el.dataset;
  if (what === "close") return document.querySelector("#collection-sheet").close();
  if (what === "new" || what === "rename") { session.colForm = !session.colForm; render(); return document.querySelector("#col-name")?.focus(); }
  if (what === "ask") session.colDelete = id;
  if (what === "keep") session.colDelete = null;
  if (what === "open") { session.collection = id; session.colForm = false; (session.duaOpen ??= {}).duas = null; }
  if (what === "back") { session.collection = null; session.colForm = false; session.colDelete = null; (session.duaOpen ??= {}).duas = null; }
  if (what === "delete") { removeCollection(id); session.collection = null; session.colDelete = null; }
  render();
  if (what === "open" || what === "back") document.querySelector("#col-title")?.scrollIntoView({ block: "nearest" });
});
document.addEventListener("submit", (event) => {
  const f = event.target.closest?.("[data-col-form]");
  if (!f) return;
  event.preventDefault();
  const sheet = f.closest("#collection-sheet"), id = saveCollection(f.querySelector("input").value, f.dataset.colForm || undefined);
  if (!id) return toast("Couldn't save that. Check the name and try again.");
  if (sheet) { toggleDua(id, sheet.dataset.dua); sheet.innerHTML = sheetBody(sheet.dataset.dua); return sheet.querySelector(`[data-col-dua="${id}"]`)?.focus(); }
  session.colForm = false; render();
});
document.addEventListener("change", (event) => {
  const box = event.target.closest?.("[data-col-dua]");
  if (box) toggleDua(box.dataset.colDua, box.closest("dialog").dataset.dua);
});
