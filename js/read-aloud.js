// Read aloud (2.8.0). One player for the whole app: Play on a dua, dhikr or verse starts it,
// a second tap pauses (stops) it, playing something else stops the first, and closing a
// dialog stops it. A recorded file is used when one exists for the item. Quran verses only
// ever play the existing online human recitation (Alafasy); for duas and dhikr the device's Arabic text-to-speech voice reads
// it: the native Android voice in the app, or speechSynthesis in a browser.
import { adhkarLibrary } from "./adhkar-library.js?v=2.31.2";
import { quranService } from "./quran.js?v=2.31.2";
import { t } from "./i18n.js?v=2.31.2";
import { esc, toast } from "./utils.js?v=2.31.2";

let current = null; // { key, kind: "audio"|"native"|"web", audio }
const listeners = new Set();

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';

export const playing = () => current?.key || null;
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Text for speech: the catalog text without bracket and verse-number punctuation.
export function speechText(text = "") {
  return String(text).replace(/[()[\]{}﴿﴾«»]/g, " ").replace(/\(\d+\)|[0-9٠-٩]+/g, " ").replace(/\s+/g, " ").trim();
}

// Catalog entries that are wholly Quran passages play the human recitation of those verses
// (ayah by ayah), never a synthetic voice.
const range = (c, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `${c}:${a + i}`);
const QULS = [...range(112, 1, 4), ...range(113, 1, 5), ...range(114, 1, 6)];
const RECITED = {
  "seen-morning-2": ["2:255"], "seen-evening-2": ["2:255"], "azkar-f72729ebefd260c39285": ["2:255"], "azkar-bd8398dcef746900559c": ["2:255"],
  "seen-evening-3": ["2:285", "2:286"],
  "seen-morning-4": range(112, 1, 4), "seen-evening-4": range(112, 1, 4),
  "seen-morning-5": range(113, 1, 5), "seen-evening-5": range(113, 1, 5),
  "seen-morning-6": range(114, 1, 6), "seen-evening-6": range(114, 1, 6),
  "azkar-d434a5d4aaed71d33b5e": QULS, "azkar-4c100c1ad8b6f6353a21": QULS,
  "azkar-76545505b014771b67bd": range(3, 190, 200),
};
export const recitedRefs = (id) => {
  const selectedPassages = adhkarLibrary.resolve(id)?.quran;
  return selectedPassages?.flatMap(([chapter, first, last]) => range(chapter, first, last)) || RECITED[id] || null;
};
const verseURL = (ref) => { const [chapter, verse] = ref.split(":").map(Number); return quranService.audio({ chapter, verse }); };

// key: a catalog id, or "q:<chapter>:<verse>[,<chapter>:<verse>]" for bundled verses.
function itemFor(key) {
  if (key.startsWith("q:")) {
    const verses = key.slice(2).split(",").map((r) => r.split(":").map(Number))
      .map(([c, v]) => (window.SOURCE_DATA?.quran || []).find((q) => q.chapter === c && q.verse === v)).filter(Boolean);
    return verses.length ? { quran: true, urls: verses.map((v) => quranService.audio(v)), text: "" } : null;
  }
  const e = adhkarLibrary.resolve(key);
  if (!e) return null;
  const verses = recitedRefs(e.id);
  if (verses) return { quran: true, urls: verses.map(verseURL), text: "" };
  return { urls: e.audio ? [e.audio] : [], text: e.text };
}

function sync() {
  for (const b of document.querySelectorAll("[data-speak]")) {
    const on = b.dataset.speak === current?.key;
    b.classList.toggle("playing", on);
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", t(on ? "Pause" : "Play"));
    b.innerHTML = on ? PAUSE : PLAY;
  }
  listeners.forEach((fn) => fn(current?.key || null));
}

export function stop() {
  const c = current;
  current = null;
  if (c) {
    try { c.audio?.pause(); } catch {}
    try { if (c.kind === "native") globalThis.IstiqamahPlugins?.TextToSpeech?.stop(); } catch {}
    try { if (c.kind === "web") speechSynthesis.cancel(); } catch {}
  }
  sync();
}

const done = (key) => () => { if (current?.key === key) { current = null; sync(); } };

function playFiles(key, urls) {
  const audio = new Audio();
  let i = 0;
  current = { key, kind: "audio", audio };
  const next = () => { if (current?.key !== key) return; if (i >= urls.length) return done(key)(); audio.src = urls[i++]; audio.play().catch(() => fallback()); };
  // Quran is only ever played as a human recitation, never by a synthetic voice.
  const fallback = () => {
    if (current?.key !== key) return;
    const item = itemFor(key);
    if (item?.quran) { done(key)(); return toast("The recitation needs an internet connection."); }
    speak(key, item?.text || "");
  };
  audio.addEventListener("ended", next);
  audio.addEventListener("error", fallback, { once: true });
  next();
}

function arabicVoice() {
  // Prefer a voice that runs on the device; some browsers also offer online voices.
  try { const ar = speechSynthesis.getVoices().filter((v) => /^ar(-|_|$)/i.test(v.lang)); return ar.find(v => /^ar[-_]SA$/i.test(v.lang)) || ar.find((v) => v.localService) || ar[0] || null; } catch { return null; }
}

// A neutral cue avoids reading Arabic aloud with the wrong pronunciation.
function cue(key) {
  if (current?.key !== key) return;
  done(key)();
  toast("Install an Arabic voice for audio. The text is highlighted.");
  for (const button of document.querySelectorAll(`[data-speak="${CSS.escape(key)}"]`)) {
    const block = button.closest("[data-library-entry], article, section, .card, dialog");
    const target = block?.querySelector('[lang="ar"]') || button;
    target.classList.add("reading-highlight");
    setTimeout(() => target.classList.remove("reading-highlight"), 4000);
  }
  try {
    const ctx = new AudioContext(), tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.connect(gain).connect(ctx.destination);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    tone.onended = () => ctx.close();
    tone.start();
    tone.stop(ctx.currentTime + 0.3);
  } catch { /* The visual cue also works without Web Audio. */ }
}

function speak(key, text) {
  const tts = globalThis.IstiqamahPlugins?.TextToSpeech;
  const words = speechText(text);
  const request = current = { key, kind: "native" };
  const web = () => {
    if (current !== request) return;
    try {
      const voice = arabicVoice();
      if (!voice && speechSynthesis.getVoices().length) return cue(key);
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(words);
      u.lang = voice?.lang || "ar-SA";
      if (voice) u.voice = voice;
      u.rate = 0.85;
      u.onend = () => { if (current === request) done(key)(); };
      u.onerror = () => { if (current === request) cue(key); };
      request.kind = "web";
      speechSynthesis.speak(u);
    } catch { cue(key); }
  };
  if (globalThis.Capacitor?.isNativePlatform?.() && tts) {
    try {
      Promise.resolve(tts.speak({ text: words, lang: "ar-SA", rate: 0.85, pitch: 1, volume: 1, category: "playback" }))
        .then(() => { if (current === request) done(key)(); }, web);
    } catch { web(); }
  } else web();
  sync();
}

export function toggle(key) {
  if (current?.key === key) return stop();
  stop();
  const item = itemFor(key);
  if (!item) return;
  if (item.quran && navigator.onLine === false) return toast("The recitation needs an internet connection.");
  if (item.urls.length && navigator.onLine !== false) playFiles(key, item.urls);
  else speak(key, item.text);
  sync();
}

export function speakButton(key, extra = "") {
  const on = current?.key === key;
  return `<button type="button" class="playbtn ${on ? "playing" : ""} ${extra}" data-speak="${esc(key)}" aria-pressed="${on}" aria-label="${t(on ? "Pause" : "Play")}">${on ? PAUSE : PLAY}</button>`;
}

// Captured on the document so the tap never reaches other handlers: Play inside the
// dhikr counter card must not count.
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-speak]");
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  toggle(b.dataset.speak);
}, true);
// Closing any dialog stops reading.
document.addEventListener("close", (e) => { if (e.target.tagName === "DIALOG" && current) stop(); }, true);
// Keep buttons in step after the app re-renders.
new MutationObserver(() => { if (current) for (const b of document.querySelectorAll(`[data-speak]:not(.playing)`)) if (b.dataset.speak === current.key) return sync(); })
  .observe(document.documentElement, { childList: true, subtree: true });
try { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.("voiceschanged", () => {}); } catch {}
