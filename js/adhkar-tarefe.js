// At-Tarefe sets (2.14.0): the morning, evening and after-sunset adhkar in the order, counts and
// references of "A Summary of the Authentic Morning & Evening Adhkar" by Shaykh Abdul Aziz
// At-Tarefe (compiled by Yasser Peerun). Only that selection is taken from the summary.
// The Arabic, English and source reference of every item come unchanged from the licensed
// Hisn al-Muslim catalog entry named in `base` (the Seen dataset, MIT), so wording can differ
// slightly from the PDF. The summary's own transliteration and English are not bundled: it
// gives no permission to reuse them. Each item keeps its own daily count.
import { entries as catalog } from "./adhkar-data.js?v=2.22.0";

const SUMMARY = "A Summary of the Authentic Morning & Evening Adhkar — Shaykh Abdul Aziz At-Tarefe (compiled by Yasser Peerun): order, counts and references";

// [base catalog id, count in the summary, the summary's reference]
const SHARED = (p) => [
  [`seen-${p}-11`, 1, "Sahih al-Bukhari 6306"],
  [`seen-${p}-28`, 10, "Sahih al-Bukhari 3293 & Sahih Muslim 2691; Musnad Ahmad 8719"],
  [`seen-${p}-34`, 100, "Sahih al-Bukhari 6405 & Sahih Muslim 2691"],
  [`seen-${p}-20`, 1, "Musnad Ahmad 446 & Sunan al-Tirmidhi 3388"],
  [`seen-${p}-18`, 1, "Sunan Abi Dawud 5074"],
  [`seen-${p}-4`, 3, "Surah Al-Ikhlas"],
  [`seen-${p}-5`, 3, "Surah Al-Falaq"],
  [`seen-${p}-6`, 3, "Surah An-Nas"],
  [`seen-${p}-21`, 3, "Musnad Ahmad 18968"],
  [`seen-${p}-19`, 1, "Sunan Abi Dawud 5067 & Sunan al-Tirmidhi 3529"],
  [`seen-${p}-22`, 1, "Sunan an-Nasa'i al-Kubra 10405"],
];
export const SETS = {
  "tarefe-morning": {
    label: "Morning — At-Tarefe summary", period: "morning", when: "Between Fajr and sunrise",
    items: [...SHARED("morning"),
      ["seen-morning-7", 1, "Sahih Muslim 2723"],
      ["seen-morning-9", 1, "Sunan Abi Dawud 5068"],
      ["seen-morning-31", 3, "Sahih Muslim 2726"],
      ["seen-morning-25", 1, "Musnad Ahmad 15360"],
      ["seen-morning-17", 7, "Sunan Abi Dawud 5081 (mawquf, Abu ad-Darda)"]],
  },
  "tarefe-evening": {
    label: "Evening — At-Tarefe summary", period: "evening", when: "Between Asr and Maghrib",
    items: [...SHARED("evening"),
      ["seen-evening-8", 1, "Sahih Muslim 2723"],
      ["seen-evening-10", 1, "Sunan Ibn Majah 3868"],
      ["seen-evening-17", 7, "Sunan Abi Dawud 5081 (mawquf, Abu ad-Darda)"],
      ["seen-evening-30", 1, "Sahih Muslim 2708, 2709"]],
  },
  "tarefe-night": {
    label: "After sunset — At-Tarefe summary", period: "evening", when: "Recited after sunset",
    items: [["seen-evening-3", 1, "Sahih al-Bukhari 4008 & Sahih Muslim 807"]],
  },
};

const byId = new Map(catalog.map((e) => [e.id, e]));
export const tarefeEntries = Object.entries(SETS).flatMap(([category, set]) =>
  set.items.map(([base, count, ref], i) => {
    const b = byId.get(base);
    if (!b) throw Error(`At-Tarefe base entry missing: ${base}`);
    return {
      ...b,
      legacyKey: undefined,
      id: `${category}-${i + 1}`,
      base,
      category,
      period: set.period,
      sourceOrder: i + 1,
      count,
      reference: ref,
      catalogReference: b.reference,
      categoryLabel: set.label,
      when: set.when,
      provenance: { ...b.provenance, selection: SUMMARY },
    };
  }),
);
