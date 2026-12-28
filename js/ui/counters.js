// 2.46.0: the "Mine" side of Tasbih: named counters, each with its own goal.
import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, toast } from "../utils.js?v=2.46.0";
import { counters, selectedCounter, tally, total, setTally, saveCounter, removeCounter, MAX } from "../counters.js?v=2.46.0";
import { noteMarkup } from "../count-note.js?v=2.46.0";
import { storage } from "../storage.js?v=2.46.0";
import { render } from "./core.js?v=2.46.0";

const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const IDEAS = ["Istighfar", "Salawat", "Tasbih"];

function form(c) {
  return `<form class="counter-form" data-counter-form="${c ? c.id : ""}"><label for="counter-name">${t("Counter name")}</label><input id="counter-name" maxlength="40" required autocomplete="off" value="${c ? esc(c.name) : ""}">
${c ? "" : `<div class="row wrap">${IDEAS.map((x) => `<button type="button" class="chip" data-counter="idea" data-id="${esc(t(x))}">${t(x)}</button>`).join("")}</div>`}
<label for="counter-target">${t("Your goal")}</label><input id="counter-target" type="number" inputmode="numeric" min="1" max="10000" required value="${c ? c.target : 100}">
<div class="row wrap"><button class="btn">${t("Save")}</button>${counters().length ? `<button type="button" class="btn secondary" data-counter="cancel">${t("Cancel")}</button>` : ""}</div></form>`;
}
export function counterReading() {
  const c = selectedCounter(), list = counters(), editing = session.counterForm || (!list.length && "new");
  const chips = list.length ? `<div class="rt-parts counter-chips" role="group" aria-label="${t("My counters")}">${list.map((x) => `<button type="button" class="rt-part" data-counter="pick" data-id="${x.id}" aria-pressed="${x.id === c.id}"><bdi>${esc(x.name)}</bdi></button>`).join("")}${list.length < MAX ? `<button type="button" class="rt-part" data-counter="new" aria-label="${t("New counter")}">+</button>` : ""}</div>` : "";
  if (editing) return `${chips}<article class="tasbih-reading free"><h2 id="tasbih-title">${t(editing === "new" ? "New counter" : "Edit counter")}</h2>${form(editing === "new" ? null : c)}</article>`;
  const ask = session.counterDelete === c.id;
  return `${chips}<article class="tasbih-reading free"><div class="row between"><h2 id="tasbih-title"><bdi>${esc(c.name)}</bdi></h2><bdi class="counter-goal" dir="ltr">${nf(tally(c.id))} / ${nf(c.target)}</bdi></div>${noteMarkup("own")}<p class="muted">${t("All time")}: ${nf(total(c.id))}</p>
${ask ? `<div class="reset-confirm" role="alertdialog" aria-label="${t("Delete")}"><span>${t("Delete this counter?")}</span><button type="button" class="btn danger" data-counter="delete" data-id="${c.id}">${t("Delete")}</button><button type="button" class="btn secondary" data-counter="keep">${t("Cancel")}</button></div>` : `<div class="row"><button type="button" class="linkbtn" data-counter="edit">${t("Edit")}</button><button type="button" class="linkbtn" data-counter="ask" data-id="${c.id}">${t("Delete")}</button></div>`}</article>`;
}
export const counterFormOpen = () => !!session.counterForm || !counters().length;

document.addEventListener("click", (event) => {
  const el = event.target.closest?.("[data-counter]");
  if (!el) return;
  const { counter: what, id } = el.dataset;
  if (what === "idea") { document.querySelector("#counter-name").value = id; return document.querySelector("#counter-target").focus(); }
  if (what === "pick") { session.state.tasbih.active = id; session.counterForm = null; session.counterDelete = null; if (storage.save() === false) return; }
  if (what === "new") session.counterForm = "new";
  if (what === "edit") session.counterForm = "edit";
  if (what === "cancel") session.counterForm = null;
  if (what === "ask") session.counterDelete = id;
  if (what === "keep") session.counterDelete = null;
  if (what === "delete") { removeCounter(id); session.counterDelete = null; }
  render();
  if (what === "new" || what === "edit") document.querySelector("#counter-name")?.focus();
  if (what === "pick") document.querySelector(`[data-counter="pick"][data-id="${id}"]`)?.focus({ preventScroll: true });
});
document.addEventListener("submit", (event) => {
  const f = event.target.closest?.("[data-counter-form]");
  if (!f) return;
  event.preventDefault();
  if (!saveCounter({ id: f.dataset.counterForm || undefined, name: f.querySelector("#counter-name").value, target: f.querySelector("#counter-target").value })) return toast("Couldn't save that. Check the name and try again.");
  session.counterForm = null; render();
});
export { setTally };
