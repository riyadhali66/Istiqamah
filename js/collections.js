// 2.46.0: the person's own groups of duas ("Parents", "Travel"). Only the ids of bundled duas are saved.
import { session } from "./session.js?v=2.46.0";
import { storage } from "./storage.js?v=2.46.0";
export const MAX = 30;
export const collections = () => session.state.adhkarPrefs.collections || [];
export const collection = (id) => collections().find((c) => c.id === id) || null;
export function saveCollection(name, id) {
  name = String(name || "").trim().slice(0, 40);
  if (!name) return null;
  const p = session.state.adhkarPrefs, list = (p.collections ??= []), old = list.find((c) => c.id === id);
  if (old) old.name = name;
  else {
    if (list.length >= MAX) return null;
    id = `g${Date.now().toString(36)}${list.length}`;
    list.push({ id, name, ids: [] });
  }
  return storage.save() === false ? null : id;
}
export function removeCollection(id) {
  session.state.adhkarPrefs.collections = collections().filter((c) => c.id !== id);
  return storage.save();
}
export function toggleDua(id, dua) {
  const c = collection(id);
  if (!c) return false;
  c.ids = c.ids.includes(dua) ? c.ids.filter((x) => x !== dua) : [...c.ids, dua].slice(0, 300);
  return storage.save();
}
