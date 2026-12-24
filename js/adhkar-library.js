import { entries as catalog, aliases, archive } from './adhkar-data.js?v=2.42.0';
import { tarefeEntries } from './adhkar-tarefe.js?v=2.42.0';
import { reviewedEntries } from "./reviewed-adhkar.js?v=2.42.0";
import { session } from './session.js?v=2.42.0';
import { getDay } from './records.js?v=2.42.0';
import { storage } from './storage.js?v=2.42.0';
import { today } from './dates.js?v=2.42.0';
// Legacy IDs remain resolvable for saved progress and dedicated guided sets.
// 2.30.0: readings restored to the active library at the user's request, reusing their existing
// catalog entries verbatim (Arabic, translation, count, reference); no new text.
const restored = [["seen-morning-17", "seen-evening-17"]].map(([id, eveningId]) => {
  const e = catalog.find((x) => x.id === id);
  return e && { ...e, reviewId: "R1", category: "morning", categoryLabel: "Morning dua", contexts: ["morning", "evening"], eveningId, translations: { en: e.en } };
}).filter(Boolean);
const entries = [...reviewedEntries, ...restored].flatMap((entry) => {
  if (!entry.contexts.includes("morning") || !entry.contexts.includes("evening")) return [entry];
  // One reading can have a separate prescribed occurrence in each period.
  return [
    { ...entry, contexts: entry.contexts.filter((topic) => topic !== "evening") },
    { ...entry, id: entry.eveningId || `${entry.id}-evening`, category: "evening",
      categoryLabel: "Evening dua", contexts: ["evening"] },
  ];
});
const legacyById = new Map([...catalog, ...tarefeEntries].map((entry) => [entry.id, entry]));
const normalize = s => String(s).normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').toLocaleLowerCase();
export const adhkarLibrary = {
  entries, archive,
  resolve(id) {
    const key = aliases[id] || id;
    return entries.find((entry) => entry.id === key) || legacyById.get(key) || null;
  },
  selected() { return this.resolve(session.state.adhkarPrefs.selected); },
  list(category = "") { if (category === "general") category = "remembrance"; return category.startsWith("tarefe-") ? tarefeEntries.filter(e=>e.category===category) : entries.filter(e=>e.contexts.includes(category)); },
  count(entry,key=today()) { return getDay(key).adhkarCounts[entry.id] || 0; },
  target(entry) { return entry.count || session.state.adhkarPrefs.personalTargets[entry.id] || null; },
  set(entry,n,key=today()) {
    const d=getDay(key);
    const previous = d.adhkarCounts[entry.id];
    d.adhkarCounts[entry.id]=Math.min(1e4,Math.max(0,Number(n)||0));
    // The morning/evening habit is done when either the full list or the At-Tarefe set is complete.
    const habit={morning:'adhkar-am','tarefe-morning':'adhkar-am',evening:'adhkar-pm','tarefe-evening':'adhkar-pm'}[entry.category];
    const priorHabits = {};
    const periods = entry.contexts?.filter((c) => c === 'morning' || c === 'evening') || [];
    if (habit && !periods.length) periods.push(habit === 'adhkar-am' ? 'morning' : 'evening');
    for (const period of periods) {
      const name = period === 'morning' ? 'adhkar-am' : 'adhkar-pm';
      const complete = (category) => {
        const items = this.list(category).filter((item) => item.count);
        return items.length > 0 && items.every((item) => this.count(item, key) >= item.count);
      };
      priorHabits[name] = d.values[name];
      d.values[name] = Number(complete(period) || complete('tarefe-' + period));
    }
    if (storage.save()) return true;
    if (previous == null) delete d.adhkarCounts[entry.id];
    else d.adhkarCounts[entry.id] = previous;
    for (const [name, value] of Object.entries(priorHabits)) {
      if (value == null) delete d.values[name];
      else d.values[name] = value;
    }
    return false;
  },
  increment(entry,key=today()) { const n=this.count(entry,key), goal=this.target(entry); if (!goal || n<goal) this.set(entry,n+1,key); },
  pickerCategory() {
    const saved = session.state.adhkarPrefs.category;
    const category = saved === "general" ? "remembrance" : saved;
    return category === "favorites" || entries.some((entry) => entry.category === category) ? category : "all";
  },
  filtered() {
    const category = this.pickerCategory();
    const prefs = session.state.adhkarPrefs;
    const query = normalize(prefs.search.trim());
    const pool = category === "favorites" ? prefs.favorites.map((id) => this.resolve(id)).filter(Boolean) : entries;
    return pool.filter((entry) => {
      if (category !== "all" && category !== "favorites" && !entry.contexts?.includes(category)) return false;
      if (!query) return true;
      const terms = [entry.text, entry.en, ...Object.values(entry.translations || {}),
        ...Object.values(entry.titles || {}), entry.transliteration, entry.reference, entry.categoryLabel, entry.sourceCategory];
      return normalize(terms.join(" ")).includes(query);
    });
  },
  favorite(id) {
    const p = session.state.adhkarPrefs, previous = p.favorites;
    p.favorites = previous.includes(id) ? previous.filter((entry) => entry !== id) : [...previous, id];
    if (storage.save()) return true;
    p.favorites = previous;
    return false;
  },
  move(delta) {const list=this.filtered();if(!list.length)return;const i=list.findIndex(e=>e.id===session.state.adhkarPrefs.selected);session.state.adhkarPrefs.selected=list[(Math.max(0,i)+delta+list.length)%list.length].id;storage.save();}
};
