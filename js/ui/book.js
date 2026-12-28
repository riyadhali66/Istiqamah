import { session } from "../session.js?v=2.46.0";
import { t } from "../i18n.js?v=2.46.0";
import { esc, toast } from "../utils.js?v=2.46.0";
import { lead } from "./heading.js?v=2.46.0";
import { scene } from "./art.js?v=2.46.0";
import { render } from "./core.js?v=2.46.0";

const books = {
  wudu: {
    title: "Wudu & Before Prayer",
    labels: ["Complete Purity", "9 Wudu Steps", "Post-Wudu Dua", "Qiblah & Niyyah", "Perfecting Rows (Sufuf)", "Barrier (Sutrah)"],
    lead: ["Start clean,", "stand ready."],
    scenes: "wash wash dua qiblah rows sutrah"
  },
  salah: {
    title: "Salah — Form & Duas",
    labels: ["Takbir", "Hand Folding", "Opening Duas (1–3)", "Fatihah & Quran", "Ruku'", "Rising & I'tidal", "Sujud (7 Limbs)", "Between Sujuds", "Jilsat al-Istiraha", "First Tashahhud", "Final Tashahhud", "Salam (Taslim)", "Important Notes"],
    lead: ["Pray as he prayed ﷺ,", "step by step."],
    images: "takbir standing standing book bow itidal prostration seated seated seated seated seated book"
  },
  umrah: {
    title: "Umrah — Sunnah Form & Duas",
    labels: ["Summary & Pillars", "Part 1: Miqat", "Part 2: Ihram & Ghusl", "Part 3: Talbiyah", "Part 4: Masjid & Tawaf", "Part 5: Maqam Ibrahim", "Part 6: Zamzam, Sa'i & Hair"],
    lead: ["Answer the call,", "one step at a time."],
    scenes: "kaaba miqat ihram talbiyah kaaba maqam sai"
  },
  hajj: {
    title: "Hajj & Selected Supplications",
    labels: ["Virtues & Conditions", "Types & Miqat", "Ihram, Tawaf & Sa'i", "8th Mina", "9th Arafah", "Muzdalifah", "10th Eid / Nahr", "11–13th Tashriq", "Tawaf al-Wada'", "Arkan & Fidyah", "Quran Duas (25)", "Sayyidul Istighfar", "Hadith Duas", "Before Sleep", "Special Occasions", "Janazah & Graves"],
    lead: ["Answer the call,", "one step at a time."],
    scenes: "kaaba miqat ihram mina arafah muzdalifah mina mina kaaba book book dua dua night dua dua"
  }
};

const packs = new Map(), pending = new Set(), failed = new Set();
const checkKey = "istiqamah.guideChecks.v1";
function checks() {
  try { return JSON.parse(localStorage.getItem(checkKey)) || {}; }
  catch { return {}; }
}

async function load(lang) {
  if (pending.has(lang)) return;
  pending.add(lang);
  try {
    const response = await fetch(new URL(`../../data/guides-v2/${lang}.json?v=2.46.0`, import.meta.url));
    if (!response.ok) throw Error();
    const pack = await response.json();
    if (pack.language !== lang) throw Error();
    packs.set(lang, pack);
  } catch { failed.add(lang); }
  finally {
    pending.delete(lang);
    if (session.lang === lang && session.page === "tools" && books[session.tool]) render();
  }
}

const evidence = /Bukh[aā]r|Buhâr|Bukhori|Muslim|Müslim|D[aāâ]w[uū]d|Dâvûd|Tirm|Nasa|Nasâ|Khuz|Bayha|Beyha|Hakim|Ahmad|Ahmed|Tabar|Daraq|Tahaw|بخاري|بخاری|مسلم|داود|داؤد|ترمذ|نسائ|خزيم|خزیم|بيهق|بیہق|حاكم|حاکم|أحمد|احمد|طبران|دارقط|طحاو|ബുഖാരി|മുസ്‌ലിം|മുസ്ലിം|ദാവൂദ്|തിർമി|ത്വബ്റാ|ബൈഹഖി|അഹ്മദ്|बुख़?ारी|मुस्लिम|दाऊद|तिर्मि|अहमद|புகாரி|முஸ்லிம்|தாவூத்|திர்மி|அஹ்மத்|বুখারী|বুখারি|মুসলিম|দাউদ|তিরমি|আহমদ|scholars|difference of opinion|خلاف بين|علماء|പണ്ഡിത|मतभेद|கருத்து வேறுபாடு|মতভেদ|perbedaan pendapat|ihtilaf/i;
// Comparison captions in this edition. Never infer rulings from keywords in prose.
function formBadge(topic, paragraph) {
  if (topic === 1 && paragraph === 2) return session.lang === "ar" ? "✕ / ✓" : "✕";
  if (topic === 1 && paragraph === 3) return "✓";
  if (topic === 4 && paragraph === 3) return "✕";
  if (topic === 6) {
    const first = session.lang === "ar" ? 6 : ["en", "tr"].includes(session.lang) ? 7 : 8;
    if (paragraph === first || (first === 8 && paragraph === 9)) return "✕";
  }
  if (topic === 7 && paragraph === (session.lang === "ar" ? 4 : 5)) return "✕";
  return "";
}
const arabic = /^[\s“«(]*[\u0600-\u06ff]/u;
function paragraph(text, badge, steps) {
  // 2.46.0: ruled lines of the typed source ("=====") and "===" around titles are not shown; the words are untouched.
  const lines = text.trimEnd().split("\n").filter((line) => !/^\s*[=#*_-]{4,}\s*$/.test(line)).map((line) => line.replace(/^={3,}\s*|\s*={3,}$/g, ""));
  if (!lines.join("").trim()) return "";
  const format = (line, index) => {
    if (steps && /^[1-9১-৯]\./.test(line)) {
      const key = "book.wudu.step." + "123456789১২৩৪৫৬৭৮৯".indexOf(line[0]) % 9;
      return `<label class="wash-step"><input type="checkbox" data-book-check="${key}" ${steps[key] ? "checked" : ""}><span>${esc(line)}</span></label>`;
    }
    const glossary = arabic.test(line) && /\s[-–—]\s/.test(line);
    const rtl = arabic.test(line) && !glossary;
    const sep = /^(?:[#=*]{4,}|LANGUAGE:|SALAH \(HOW|Languages:)/.test(line);
    return `<span dir="${rtl ? "rtl" : "auto"}" class="${sep ? "book-meta" : glossary ? "book-term" : rtl ? "book-rtl" : ""}" data-form="${index ? "" : badge}">${esc(line)}</span>`;
  };
  const content = `<div class="book-text">${lines.map(format).join("\n")}</div>`;
  const copy = `<button class="linkbtn" data-book-copy>${t("Copy text")}</button>`;
  const body = content + (/[\u0600-\u06ff]/.test(text) || text.length > 100 ? copy : "");
  if (/^(?:###|SALAH \(HOW|=== )/.test(text))
    return `<details class="book-piece"><summary>${t("Sources")}</summary>${content}</details>`;
  if (evidence.test(text) && !/^(?:\d+\.|[১-৯]\.)/.test(text) && !(arabic.test(text) && /[َُِّ]/.test(text) && !text.includes("(")))
    return `<details class="book-piece"><summary>${t("Hadith Evidence & Scholarly Details")}</summary>${body}</details>`;
  return `<div class="book-piece">${body}</div>`;
}

export function bookView() {
  const { lang, tool, bookTopic: selected = 0 } = session;
  const { title, labels, images, scenes, lead: words } = books[tool];
  const pack = packs.get(lang);
  if (!pack) {
    if (failed.has(lang)) return `<button class="btn" data-book-retry>${t("Try again")}</button>`;
    load(lang);
    return `<p role="status">${t("Loading…")}</p>`;
  }
  const numbered = tool === "wudu" || tool === "salah";
  const label = i => (numbered ? (i + 1) + ". " : "") + t(labels[i]);
  const pill = (i, text) => `<button data-topic="${i}" aria-pressed="${i === selected}">${esc(text)}</button>`;
  const saved = checks();
  const topic = ({ paragraphs }, i) => {
    const key = "book." + tool + "." + i;
    return `<article data-chapter="${i}">
      <header><h2>${esc(label(i))}</h2><label><input type="checkbox" data-book-check="${key}" ${saved[key] ? "checked" : ""}>${t("Done")}</label></header>
      ${scenes ? `<div class="book-scene art-tile">${scene(scenes.split(" ")[i])}</div>` : `<img class="book-art" src="assets/guides-3d/${images.split(" ")[i]}.webp" alt="${esc(label(i))}" loading="lazy">`}
      ${paragraphs.map((text, pos) => paragraph(text, tool === "salah" ? formBadge(i, pos) : "", tool === "wudu" && i === 1 ? saved : null)).join("")}
    </article>`;
  };
  const topics = pack[tool];
  requestAnimationFrame(() => {
    const active = document.querySelector('.book-pills [aria-pressed="true"]');
    if (active) {
      const bar = active.parentElement;
      bar.scrollLeft += active.getBoundingClientRect().left - bar.getBoundingClientRect().left + (active.offsetWidth - bar.clientWidth) / 2;
    }
  });
  return `<section class="book-reader">
    ${lead(esc(t(title)), ...words)}
    <nav class="book-pills" data-noswipe aria-label="${esc(t(title))}">${numbered ? pill(-1, t("All")) : ""}${labels.map((_, i) => pill(i, label(i))).join("")}</nav>
    ${selected === -1 ? topics.map(topic).join("") : topic(topics[selected], selected)}
    <footer>${selected > 0 ? pill(selected - 1, (document.documentElement.dir === "rtl" ? "→ " : "← ") + t("Previous")) : ""}
    ${selected >= 0 && selected < topics.length - 1 ? pill(selected + 1, t("Next") + (document.documentElement.dir === "rtl" ? " ←" : " →")) : ""}</footer>
  </section>`;
}

document.addEventListener("error", e => {
  if (e.target.matches?.(".book-art")) e.target.hidden = true;
}, true);
document.addEventListener("click", async e => {
  const button = e.target.closest("[data-topic],[data-book-check],[data-book-copy],[data-book-retry]");
  if (!button) return;
  if (button.hasAttribute("data-book-copy")) {
    try {
      await navigator.clipboard.writeText(button.previousElementSibling.textContent);
      toast(t("Copied"));
    } catch { toast(t("Could not copy.")); }
  } else if (button.hasAttribute("data-book-check")) {
    const state = checks();
    state[button.dataset.bookCheck] = button.checked;
    try { localStorage.setItem(checkKey, JSON.stringify(state)); }
    catch { button.checked = !button.checked; }
  } else {
    if (button.hasAttribute("data-topic")) session.bookTopic = Number(button.dataset.topic);
    failed.delete(session.lang);
    render();
    scrollTo({ top: 0, behavior: "instant" });
    document.querySelector('.book-pills [aria-pressed="true"]')?.focus({ preventScroll: true });
  }
});
