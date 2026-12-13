// Daily inspiration reader (2.17.0): tap the Verse, Hadith or Name of Allah card to open it in
// a quiet modal; arrows and dots browse the last seven days. "Share" draws a clean image card
// (emerald, gold and alabaster; no logo or watermark, only the reference) and opens the share
// sheet; "More" offers copy, save and the source link. Texts are the bundled licensed ones.
import { session } from "../session.js?v=2.22.0";
import { t } from "../i18n.js?v=2.22.0";
import { esc, toast } from "../utils.js?v=2.22.0";
import { offsetDay, dateObj } from "../dates.js?v=2.22.0";
import { contentService } from "../content.js?v=2.22.0";
import { openDialog } from "./core.js?v=2.22.0";
import { exportImage, lines } from "../growth.js?v=2.22.0";
import { wrapText } from "../growth-model.js?v=2.22.0";

const DAYS = 7;
const KIND = { verse: "quran", hadith: "hadith", name: "names" };
const TITLE = { verse: ["Verse", "of the day"], hadith: ["Hadith", "of the day"], name: ["Name", "of Allah"] };
const state = { kind: "verse", back: 0 };

const AUTH = ["Sahih", "Hasan", "Hasan Sahih"];
function itemFor(kind, back) {
  const key = offsetDay(session.selectedDate, -back);
  const x = contentService.daily(KIND[kind], key);
  if (!x) return null;
  if (kind === "hadith" && !(x.grades || []).some?.((g) => AUTH.includes(g.grade))) return null;
  return { x, key };
}
// The person's language when the source has it; otherwise English (none for Arabic).
function translation(kind, x) {
  if (kind === "name" || session.lang === "ar") return null;
  if (x[session.lang]) return { text: x[session.lang], lang: session.lang };
  return x.en ? { text: x.en, lang: "en", fallback: session.lang !== "en" } : null;
}
function refOf(kind, x) {
  if (kind === "verse") return `${t("Quran")} ${x.chapter}:${x.verse}`;
  if (kind === "hadith") { const m = /sunnah\.com\/([a-z]+):(\d+)/.exec(x.url || ""); return m ? `${{ abudawud: "Sunan Abi Dawud", bukhari: "Sahih al-Bukhari", muslim: "Sahih Muslim", tirmidhi: "Jami at-Tirmidhi", nasai: "Sunan an-Nasa'i", ibnmajah: "Sunan Ibn Majah" }[m[1]] || m[1]} ${m[2]}` : t("Hadith"); }
  return t("Meaning in Arabic, from Sa'eed al-Qahtani's explanation");
}
const linkOf = (kind, x) => (kind === "verse" ? `https://quran.com/${x.chapter}:${x.verse}` : kind === "hadith" ? x.url : "");
const arOf = (kind, x) => (kind === "name" ? x.name : x.ar);

function body() {
  const { kind, back } = state, it = itemFor(kind, back);
  const date = new Intl.DateTimeFormat(session.lang, { weekday: "long", day: "numeric", month: "long" }).format(dateObj(offsetDay(session.selectedDate, -back)));
  const [a, b] = TITLE[kind];
  let content = `<p class="muted insp-none">${t("Nothing for this day.")}</p>`;
  if (it) {
    const tr = translation(kind, it.x);
    content = `<p class="insp-ar ${kind === "verse" ? "quran" : ""} ${kind === "name" ? "goldtext" : ""}" lang="ar" dir="rtl">${esc(arOf(kind, it.x))}</p>${kind === "name" ? `<p class="insp-meaning" lang="ar" dir="rtl">${esc(it.x.meaning)}</p>` : ""}${tr ? `<p class="insp-tr" lang="${tr.lang}" dir="${tr.lang === "ur" ? "rtl" : "ltr"}">${esc(tr.text)}</p>${tr.fallback ? `<small class="subtle">${t("English shown: no licensed translation in your language yet.")}</small>` : ""}` : ""}<p class="insp-ref">${esc(refOf(kind, it.x))}</p>`;
  }
  return `<div class="dialog-inner insp-modal"><div class="cardhead"><h2 id="insp-title" class="dual"><span>${t(a)}</span> <span class="muted">${t(b)}</span></h2><button class="iconbtn" data-insp="close" aria-label="${t("Close")}">×</button></div><p class="subtle insp-date">${esc(date)}</p>
<div class="insp-stage"><button class="iconbtn insp-arrow" data-insp="prev" aria-label="${t("Previous day")}" ${back >= DAYS - 1 ? "disabled" : ""}>‹</button><div class="insp-content" aria-live="polite">${content}</div><button class="iconbtn insp-arrow" data-insp="next" aria-label="${t("Next day")}" ${back === 0 ? "disabled" : ""}>›</button></div>
<div class="dots insp-dots" role="tablist" aria-label="${t("Recent days")}">${Array.from({ length: DAYS }, (_, i) => DAYS - 1 - i).map((bk) => `<button class="dot ${bk === back ? "on" : ""}" role="tab" aria-selected="${bk === back}" data-insp="day" data-back="${bk}" aria-label="${new Intl.DateTimeFormat(session.lang, { day: "numeric", month: "short" }).format(dateObj(offsetDay(session.selectedDate, -bk)))}"></button>`).join("")}</div>
<div class="insp-actions"><button class="btn" data-insp="share" ${it ? "" : "disabled"}>${t("Share")}</button><details class="insp-more"><summary class="btn secondary">${t("More")}</summary><div class="insp-menu" role="menu"><button role="menuitem" data-insp="copy">${t("Copy text")}</button><button role="menuitem" data-insp="save">${t("Save image")}</button>${it && linkOf(kind, it.x) ? `<a role="menuitem" href="${esc(linkOf(kind, it.x))}" target="_blank" rel="noopener noreferrer">${t(kind === "verse" ? "Read explanation" : "Open source")} ↗</a>` : ""}</div></details></div></div>`;
}

export function openInspiration(kind) {
  state.kind = kind; state.back = 0;
  let d = document.querySelector("#insp-dialog");
  if (!d) {
    d = Object.assign(document.createElement("dialog"), { id: "insp-dialog", className: "insp-dialog" });
    d.setAttribute("aria-labelledby", "insp-title");
    document.body.append(d);
    d.addEventListener("click", onClick);
    d.addEventListener("keydown", (e) => {
      const rtl = document.documentElement.dir === "rtl";
      if (e.key === "ArrowLeft") { e.preventDefault(); step(rtl ? -1 : 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); step(rtl ? 1 : -1); }
    });
  }
  d.innerHTML = body();
  if (!d.open) openDialog(d);
}
function step(delta) { // +1 = an earlier day
  state.back = Math.max(0, Math.min(DAYS - 1, state.back + delta));
  const d = document.querySelector("#insp-dialog"); d.innerHTML = body();
}

// Clean share card: no logo, no watermark; Arabic, translation and the reference only.
async function card() {
  const { kind, back } = state, it = itemFor(kind, back);
  if (!it) return null;
  const W = 1080, H = 1350, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  try { await Promise.all(["48px Inter", "64px Amiri"].map((f) => document.fonts.load(f))); } catch {}
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#124E37"); g.addColorStop(1, "#092A1D");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(217,164,59,0.55)"; c.lineWidth = 3; c.strokeRect(56, 56, W - 112, H - 112);
  c.textAlign = "center";
  const ar = arOf(kind, it.x), tr = translation(kind, it.x), ref = refOf(kind, it.x), extra = kind === "name" ? it.x.meaning : "";
  const arFont = kind === "name" ? "88px Amiri, serif" : "54px Amiri, serif", arLH = kind === "name" ? 120 : 92;
  // Long hadith are shortened on the image only, at a word, with an ellipsis.
  const clip = (s, n) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + " …" : s);
  // Amiri has no glyphs for the Uthmani open-tanween marks (U+08F0–08F2); on the image only,
  // draw them as the ordinary tanween so no empty boxes appear.
  const drawable = (x) => x.replace(/\u08F0/g, "\u064B").replace(/\u08F1/g, "\u064C").replace(/\u08F2/g, "\u064D");
  const arText = drawable(clip(ar, kind === "hadith" ? 320 : 600)), trText = tr ? clip(tr.text, kind === "hadith" ? 420 : 700) : "";
  const count = (text, font, width) => { c.font = font; return wrapText(text, width, (s) => c.measureText(s).width).length; };
  const total = count(arText, arFont, 880) * arLH + (extra ? 30 + count(extra, "38px Amiri, serif", 860) * 60 : 0) + (trText ? 40 + count(trText, "32px Inter, sans-serif", 860) * 48 : 0) + 80;
  let y = Math.max(200, (H - total) / 2 + 40);
  c.direction = "rtl"; y = lines(c, arText, arFont, 880, W / 2, y, arLH, kind === "name" ? "#F2D7A6" : "#FFFFFF");
  if (extra) y = lines(c, extra, "38px Amiri, serif", 860, W / 2, y + 30, 60, "#F2EFE8");
  c.direction = tr?.lang === "ur" ? "rtl" : "ltr";
  if (trText) y = lines(c, trText, "32px Inter, sans-serif", 860, W / 2, y + 40, 48, "#E7F1EC");
  c.direction = "ltr";
  lines(c, ref, "600 30px Inter, sans-serif", 860, W / 2, Math.min(y + 70, H - 140), 42, "#D9A43B");
  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  return blob ? { blob, name: `${kind}-${it.key}.png` } : null;
}

async function onClick(e) {
  const d = e.currentTarget, el = e.target.closest?.("[data-insp]"), a = el?.dataset.insp;
  if (e.target === d || a === "close") return d.close();
  if (a === "prev") return step(1);
  if (a === "next") return step(-1);
  if (a === "day") { state.back = +el.dataset.back; d.innerHTML = body(); return; }
  if (a === "share" || a === "save") {
    const img = await card();
    if (!img) return toast("Image could not be saved.");
    if (a === "share") return exportImage(img.name, img.blob);
    const { download } = await import("../utils.js?v=2.22.0");
    return download(img.name, img.blob, "image/png");
  }
  if (a === "copy") {
    const it = itemFor(state.kind, state.back); if (!it) return;
    const tr = translation(state.kind, it.x);
    const text = [arOf(state.kind, it.x), state.kind === "name" ? it.x.meaning : "", tr?.text || "", refOf(state.kind, it.x)].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Could not copy."); }
    d.querySelector(".insp-more")?.removeAttribute("open");
  }
}

// Tap a card (not its buttons or links) to open the reader.
document.addEventListener("click", (e) => {
  const open = e.target.closest?.("[data-insp-open]");
  if (open) { e.preventDefault(); return openInspiration(open.dataset.inspOpen); }
  const cardEl = e.target.closest?.(".insp-card");
  if (!cardEl || e.target.closest("button, a, input, summary, [data-speak]")) return;
  const kind = cardEl.classList.contains("verse-slide") ? "verse" : cardEl.classList.contains("hadith-slide") ? "hadith" : cardEl.classList.contains("name-slide") ? "name" : null;
  if (kind) openInspiration(kind);
});
