// 2.46.0: where a number comes from, said plainly next to every count.
import { session } from "./session.js?v=2.46.0";
import { t } from "./i18n.js?v=2.46.0";
export const NOTES = {
  hadith: "This number is from the hadith",
  book: "This number is from the source book",
  own: "This is your own goal",
  none: "The source gives no number",
};
export function noteKind(entry) {
  if (entry.count > 1) return String(entry.category).startsWith("tarefe-") ? "book" : "hadith";
  return session.state.adhkarPrefs.personalTargets[entry.id] && !entry.count ? "own" : "none";
}
export const noteMarkup = (kind) => `<p class="count-note ${kind}">${t(NOTES[kind])}</p>`;
export const countNote = (entry) => noteMarkup(noteKind(entry));
