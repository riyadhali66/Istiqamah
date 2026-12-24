// 2.36.0: My tree, the last card on Today. See tree-model.js.
import { session } from "../session.js?v=2.37.1";
import { t } from "../i18n.js?v=2.37.1";
import { esc, icon } from "../utils.js?v=2.37.1";
import { today } from "../dates.js?v=2.37.1";
import { save } from "../records.js?v=2.37.1";
import { modal, render, reducedMotion } from "./core.js?v=2.37.1";
import { STAGES, picture, deedsSince, growth } from "../tree-model.js?v=2.37.1";

const SEEN = "istiqamah.treeSeen"; // the stage last shown on this device, so growing can be seen
const seen = () => { const n = parseInt(localStorage.getItem(SEEN), 10); return n >= 0 && n < STAGES.length ? n : null; };
const setSeen = (n) => { try { localStorage.setItem(SEEN, String(n)); } catch { /* private mode */ } };
const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang).format(n);
const tree = () => session.state.settings.tree || null;
const total = () => deedsSince(session.state.days, tree().start);
const now = () => growth(total() - tree().base);
const img = (stage, cls, alt = "") => `<img class="${cls}" src="${picture(stage)}" width="960" height="720" alt="${esc(alt)}" decoding="async">`;

let watching = null;
export function treeCard() {
  const x = tree();
  if (!x) return `<section class="card tree-card" id="my-tree" aria-labelledby="tree-title"><div class="tree-photo">${img(0, "tree-img", t("A seed"))}</div>
<div class="tree-text"><h2 id="tree-title">${t("Grow your own tree")}</h2><p>${t("It begins with one small seed. Every good deed you tick helps it grow.")}</p><button class="btn" data-tree="plant">${t("Plant my seed")}</button></div></section>`;
  const g = now(), was = seen(), grew = was != null && was < g.stage;
  queueMicrotask(watch);
  const line = g.deeds === 0 ? t("Your seed is planted. Tick one good deed to water it.") : t("{count} good deeds have helped it grow.").replace("{count}", nf(g.deeds));
  return `<section class="card tree-card" id="my-tree" aria-labelledby="tree-title" data-stage="${g.stage}" ${grew ? `data-from="${was}"` : ""}>
<button class="tree-photo" data-tree="open" aria-label="${t("My tree")}: ${t(g.label)}">${grew ? img(was, "tree-img before") : ""}${img(g.stage, "tree-img", t(g.label))}<span class="tree-tag">${t(g.label)}</span></button>
<div class="tree-text"><h2 id="tree-title">${t("My tree")}</h2><p>${line}</p>
${g.next ? `<div class="progress-track tree-bar" aria-hidden="true"><div style="width:${Math.round(g.share * 100)}%"></div></div><p class="tree-next">${t("Next")}: ${t(g.next)}</p>`
    : `<p class="tree-next">${t("Your tree is full of fruit. It stays yours.")}</p><button class="btn secondary" data-tree="again">${t("Plant another seed")}</button>`}</div></section>`;
}

// The change to a new stage plays when the card is really on screen, once.
function watch() {
  watching?.disconnect(); watching = null;
  const card = document.querySelector("#my-tree[data-stage]");
  if (!card) return;
  const stage = +card.dataset.stage;
  const show = () => {
    setSeen(stage);
    if (card.dataset.from == null) return;
    card.classList.add("grown");
    if (!reducedMotion()) setTimeout(() => card.querySelector(".before")?.remove(), 2600); else card.querySelector(".before")?.remove();
  };
  // A stage can also go back when a tick is undone; then the picture simply follows.
  if (card.dataset.from == null && (seen() ?? -1) >= stage) return setSeen(stage);
  watching = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { watching?.disconnect(); watching = null; show(); } }, { threshold: 0.5 });
  watching.observe(card.querySelector(".tree-photo"));
}

function openTree() {
  const g = now(), grown = tree().grown;
  modal("My tree", `<div class="tree-sheet">${img(g.stage, "tree-big", t(g.label))}<h3>${t(g.label)}</h3>
${grown ? `<p class="tree-next">${t("Trees you have grown")}: ${nf(grown)}</p>` : ""}
<p>${t("Every prayer and good deed you tick waters it. If you miss a day it waits for you; it never dries up.")}</p>
<ol class="tree-stages">${STAGES.map(([, label], i) => `<li class="${i <= g.stage ? "" : "later"}" ${i === g.stage ? 'aria-current="step"' : ""}>${img(i, "")}<span>${t(label)}</span></li>`).join("")}</ol>
<p class="subtle">${t("The tree shows only what you tick here. The reward is with Allah.")}</p></div>`);
}

document.addEventListener("click", (event) => {
  const el = event.target.closest?.("[data-tree]");
  if (!el) return;
  const action = el.dataset.tree;
  if (action === "open") return openTree();
  if (action === "plant" && !tree()) {
    // Today's earlier ticks belong to before the seed; it starts from nothing for everyone.
    session.state.settings.tree = { start: today(), base: deedsSince(session.state.days, today()), grown: 0 };
  } else if (action === "again" && tree() && !now().next) {
    const x = tree(); session.state.settings.tree = { ...x, base: total(), grown: x.grown + 1 };
  } else return;
  setSeen(0); save(); render();
  document.querySelector("#my-tree")?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
});
