// A reading can appear under multiple topics while keeping a single ID and counter.
export const TOPICS = [
  { id: "daily", label: "Daily worship", art: "morning-dua", children: [
    ["morning", "Morning dua", "morning-dua"], ["evening", "Evening dua", "night"],
    ["sleep", "Before sleep", "night"], ["waking", "Waking up", "morning-dua"],
    ["remembrance", "General remembrance", "supplication"],
  ] },
  { id: "salah", label: "Prayer and purification", art: "standing", children: [
    ["purification", "Wudu and purification", "wash"], ["lavatory", "Using the lavatory", "wash"],
    ["mosque", "Mosque and adhan", "mosque"], ["beginning-prayer", "Opening the prayer", "takbir"],
    ["during-prayer", "During prayer", "prostration"], ["end-prayer", "Before taslim", "seated"],
    ["after-prayer", "After salah", "supplication"], ["special-prayers", "Special prayers", "standing"],
  ] },
  { id: "everyday", label: "Everyday life", art: "food-dua", children: [
    ["home", "At home", "mosque"], ["food", "Food and drink", "food-dua"],
    ["greetings", "Greetings and replies", "supplication"], ["family", "Marriage and family", "supplication"],
    ["clothing", "Clothing", "travel-dua"], ["gatherings", "Gatherings and daily encounters", "supplication"],
  ] },
  { id: "support", label: "Hardship and healing", art: "supplication", children: [
    ["hardship", "Hardship and protection", "supplication"], ["illness", "Illness and healing", "supplication"],
    ["bereavement", "Loss and bereavement", "supplication"], ["guidance", "Guidance and forgiveness", "book"],
  ] },
  { id: "occasions", label: "Travel and occasions", art: "travel-dua", children: [
    ["travel", "Travel", "travel-dua"], ["fasting", "Fasting", "food-dua"],
    ["weather", "Weather and new moon", "night"],
  ] },
];

export function duaArtwork(entry) {
  return TOPICS.flatMap(({ children }) => children)
    .find(([id]) => id === entry.category)?.[2] || "supplication";
}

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
