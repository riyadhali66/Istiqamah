// Dua and adhkar search (2.8.0). Pure functions: no DOM, so tests can run them in Node.
// Arabic is matched with or without harakat: diacritics, tatweel and Quranic marks are
// removed and letter variants (alif forms, ya/alif maqsura, ta marbuta) are unified.

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export function normalize(text = "") {
  return String(text).normalize("NFC").replace(MARKS, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ة/g, "ه")
    .toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

// English keywords per category and for a few specific entries, so people can search
// by situation ("debt", "anxiety") as well as by words in the text.
const CATEGORY_WORDS = {
  morning: "morning dawn fajr sunrise day adhkar",
  evening: "evening night maghrib sunset adhkar",
  sleep: "sleep night bed bedtime rest",
  waking: "waking wake up morning",
  home: "home house leaving entering",
  food: "food eating meal eat",
  travel: "travel journey trip riding",
  forgiveness: "forgiveness istighfar repent repentance tawbah sins mercy",
  "after-prayer": "after prayer salah salat",
  remembrance: "general dhikr remembrance praise tasbih",
  hardship: "distress anxiety depression stress worry calamity debt hardship refuge",
  illness: "illness sick health healing pain fever recovery",
  guidance: "guidance forgiveness repentance istighfar mercy",
};
const ENTRY_WORDS = {
  "azkar-5a0feb3546279c367a2f": "debt debts money finances rizq provision poverty loan",
  "seen-morning-22": "anxiety anxious stress distress worry sad overwhelmed help",
  "seen-evening-22": "anxiety anxious stress distress worry sad overwhelmed help",
  "seen-morning-17": "anxiety anxious stress worry trust reliance sufficient hasbiyallah",
  "seen-evening-17": "anxiety anxious stress worry trust reliance sufficient hasbiyallah",
  "seen-morning-33": "forgiveness istighfar repent repentance",
  "seen-morning-16": "health body healing wellbeing",
  "seen-evening-16": "health body healing wellbeing",
  "seen-morning-18": "pardon wellbeing hope protection",
  "seen-evening-18": "pardon wellbeing hope protection",
};

export function haystack(entry, extra = "") {
  return normalize([entry.text, entry.en, Object.values(entry.translations || {}).join(" "),
    Object.values(entry.titles || {}).join(" "), entry.transliteration, entry.reference,
    entry.categoryLabel, entry.category, CATEGORY_WORDS[entry.category], ENTRY_WORDS[entry.id], extra].filter(Boolean).join(" "));
}
// Every word of the query must appear somewhere in the entry.
export function matches(entry, query, extra = "") {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const h = haystack(entry, extra);
  return words.every((w) => h.includes(w));
}
// Entries whose situation, category or keywords match come before ones that only mention
// the word in passing (for example "sleep" inside Ayat al-Kursi's translation).
export function search(entries, query, extraFor = () => "") {
  const words = normalize(query).split(" ").filter(Boolean);
  const tagged = (e) => { const tags = normalize([Object.values(e.titles || {}).join(" "), e.categoryLabel, e.category, CATEGORY_WORDS[e.category], ENTRY_WORDS[e.id], extraFor(e)].filter(Boolean).join(" ")); return words.every((w) => tags.includes(w)); };
  const found = entries.filter((e) => matches(e, query, extraFor(e)));
  return [...found.filter(tagged), ...found.filter((e) => !tagged(e))];
}
