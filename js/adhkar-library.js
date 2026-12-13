import { entries as catalog, byId, aliases, archive } from './adhkar-data.js?v=2.22.0';
import { tarefeEntries } from './adhkar-tarefe.js?v=2.22.0';
// The At-Tarefe sets (2.14.0) come first; they reuse catalog text with their own counts.
const entries = [...tarefeEntries, ...catalog];
import { session } from './session.js?v=2.22.0';
import { getDay } from './records.js?v=2.22.0';
import { storage } from './storage.js?v=2.22.0';
import { today } from './dates.js?v=2.22.0';
const normalize = s => String(s).normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').toLocaleLowerCase();
export const adhkarLibrary = {
  entries, archive,
  resolve(id) { return entries.find(e=>e.id === (aliases[id] || id)) || null; },
  selected() { return this.resolve(session.state.adhkarPrefs.selected); },
  list(category) { return entries.filter(e=>e.category===category); },
  count(entry,key=today()) { return getDay(key).adhkarCounts[entry.id] || 0; },
  target(entry) { return entry.count || session.state.adhkarPrefs.personalTargets[entry.id] || null; },
  set(entry,n,key=today()) {
    const d=getDay(key);
    const previous = d.adhkarCounts[entry.id];
    d.adhkarCounts[entry.id]=Math.min(1e4,Math.max(0,Number(n)||0));
    // The morning/evening habit is done when either the full list or the At-Tarefe set is complete.
    const habit={morning:'adhkar-am','tarefe-morning':'adhkar-am',evening:'adhkar-pm','tarefe-evening':'adhkar-pm'}[entry.category];
    const previousHabit = d.values[habit];
    if (habit) {
      const p=habit==='adhkar-am'?'morning':'evening', complete=c=>{const l=this.list(c);return l.length>0&&l.every(e=>e.count && this.count(e,key)>=e.count);};
      d.values[habit]=complete(p)||complete('tarefe-'+p)?1:0;
    }
    if (storage.save()) return true;
    if (previous == null) delete d.adhkarCounts[entry.id];
    else d.adhkarCounts[entry.id] = previous;
    if (habit) {
      if (previousHabit == null) delete d.values[habit];
      else d.values[habit] = previousHabit;
    }
    return false;
  },
  increment(entry,key=today()) { const n=this.count(entry,key), goal=this.target(entry); if (!goal || n<goal) this.set(entry,n+1,key); },
  filtered() {
    const p=session.state.adhkarPrefs, q=normalize(p.search.trim());
    return entries.filter(e=>(p.category==='all'||e.category===p.category||p.category==='favorites'&&p.favorites.includes(e.id)) && (!q||normalize([e.text,e.en||'',...Object.values(e.translations||{}),e.reference,e.categoryLabel,e.sourceCategory].join(' ')).includes(q)));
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
