// A reading can appear under multiple topics while keeping a single ID and counter.
export const TOPICS = [
  { id: "daily", label: "Daily worship", children: [
    ["morning", "Morning dua"], ["evening", "Evening dua"],
    ["sleep", "Before sleep"], ["waking", "Waking up"],
    ["remembrance", "General remembrance"],
  ] },
  { id: "salah", label: "Prayer and purification", children: [
    ["purification", "Wudu and purification"], ["lavatory", "Using the lavatory"],
    ["mosque", "Mosque and adhan"], ["beginning-prayer", "Opening the prayer"],
    ["during-prayer", "During prayer"], ["end-prayer", "Before taslim"],
    ["after-prayer", "After salah"], ["special-prayers", "Special prayers"],
  ] },
  { id: "everyday", label: "Everyday life", children: [
    ["home", "At home"], ["food", "Food and drink"],
    ["greetings", "Greetings and replies"], ["family", "Marriage and family"],
    ["clothing", "Clothing"], ["gatherings", "Gatherings and daily encounters"],
  ] },
  { id: "support", label: "Hardship and healing", children: [
    ["hardship", "Hardship and protection"], ["illness", "Illness and healing"],
    ["bereavement", "Loss and bereavement"], ["guidance", "Guidance and forgiveness"],
  ] },
  { id: "occasions", label: "Travel and occasions", children: [
    ["travel", "Travel"], ["fasting", "Fasting"],
    ["weather", "Weather and new moon"],
  ] },
];

const IDS = TOPICS.flatMap(({ children }) => children.map(([id]) => id));
// 2.33.0: every topic has its own picture, assets/topics/<id>.webp (objects only, transparent).
export function duaArtwork(entry) {
  return IDS.includes(entry.category) ? entry.category : IDS.find((id) => (entry.contexts || []).includes(id)) || "remembrance";
}
export const topicLabel = (id) => TOPICS.flatMap(({ children }) => children).find(([x]) => x === id)?.[1] || "";
// The sets people count every day; the Dhikr page shows their progress.
export const DHIKR_SETS = ["morning", "evening", "after-prayer", "sleep", "remembrance"];

const shortTitle = (text) => {
  const clean = text.replace(/^[\s﴿({]+/, "").trim().replace(/\s+/g, " ");
  if (clean.length <= 62) return clean;
  return clean.slice(0, 63).replace(/\s+\S*$/, "") + "…";
};

export function duaTitle(entry, lang) {
  if (entry.titles?.[lang]) return entry.titles[lang];
  if (lang === "ar" && entry.text) return shortTitle(entry.text);
  if (entry.translations?.[lang]) return shortTitle(entry.translations[lang]);
  return entry.titles?.en || entry.categoryLabel || "";
}
