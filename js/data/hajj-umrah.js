// Clean, structured Hajj & Umrah offline guide data.
// Localized copy lives in data/guides/<lang>.json.

export const UMRAH_STEPS = [
  {
    id: "umrah-1",
    num: 1,
    svg: "assets/guides/hajj-ihram.svg",
    ar: "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ",
    translit: "Labbaykallahumma labbayk, labbayka la sharika laka labbayk. Innal-hamda wan-ni'mata laka wal-mulk, la sharika lak.",
  },
  {
    id: "umrah-2",
    num: 2,
    svg: "assets/guides/hajj-tawaf.svg",
    ar: "بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ",
    translit: "Bismillahi wallahu Akbar",
  },
  {
    id: "umrah-3",
    num: 3,
    svg: "assets/guides/hajj-tawaf.svg",
    ar: "وَٱتَّخِذُوا۟ مِن مَّقَامِ إِبْرَٰهِـۧمَ مُصَلًّى",
    translit: "Wattakhidhu min maqami Ibrahima musalla",
  },
  {
    id: "umrah-4",
    num: 4,
    svg: "assets/guides/hajj-sai.svg",
    ar: "إِنَّ ٱلصَّفَا وَٱلْمَرْوَةَ مِن شَعَآئِرِ ٱللَّهِ فَمَنْ حَجَّ ٱلْبَيْتَ أَوِ ٱعْتَمَرَ فَلَا جُنَاحَ عَلَيْهِ أَن يَطَّوَّفَ بِهِمَا وَمَن تَطَوَّعَ خَيْرًا فَإِنَّ ٱللَّهَ شَاكِرٌ عَلِيمٌ",
    translit: "Innas-Safa wal-Marwata min sha'a'irillah — Abda'u bima bada'allahu bihi.",
  },
  {
    id: "umrah-5",
    num: 5,
    svg: "assets/guides/hajj-halq.svg",
  },
];

export const HAJJ_DAYS = [
  {
    id: "hajj-day-8",
    day: "8",
    svg: "assets/guides/hajj-ihram.svg",
    ar: "لَبَّيْكَ اللَّهُمَّ حَجًّا",
    translit: "Labbaykallahumma Hajjan",
  },
  {
    id: "hajj-day-9-arafat",
    day: "9",
    svg: "assets/guides/hajj-arafat.svg",
    ar: "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    translit: "La ilaha illallahu wahdahu la sharika lahu, lahul-mulku wa lahul-hamdu, yuhyi wa yumitu, wa huwa 'ala kulli shay'in qadir.",
  },
  {
    id: "hajj-day-9-muzdalifah",
    day: "9–10",
    svg: "assets/guides/hajj-muzdalifah.svg",
  },
  {
    id: "hajj-day-10",
    day: "10",
    svg: "assets/guides/hajj-jamarat.svg",
    ar: "اللَّهُ أَكْبَرُ",
    translit: "Allahu Akbar",
  },
  {
    id: "hajj-day-11-13",
    day: "11–13",
    svg: "assets/guides/hajj-jamarat.svg",
  },
  {
    id: "hajj-wada",
    day: "Final",
    svg: "assets/guides/hajj-tawaf.svg",
  },
];

export const HAJJ_DUAS = [
  {
    id: "hdua-talbiyah",
    ar: "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ",
    translit: "Labbaykallahumma labbayk, labbayka la sharika laka labbayk. Innal-hamda wan-ni'mata laka wal-mulk, la sharika lak.",
  },
  {
    id: "hdua-kaaba",
    ar: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ فَحَيِّنَا رَبَّنَا بِالسَّلَامِ",
    translit: "Allahumma antas-salamu wa minkas-salamu fahayyina Rabbana bis-salam.",
  },
  {
    id: "hdua-yamani",
    ar: "رَبَّنَآ ءَاتِنَا فِى ٱلدُّنْيَا حَسَنَةً وَفِى ٱلْـَٔاخِرَةِ حَسَنَةً وَقِنَا عَذَابَ ٱلنَّارِ",
    translit: "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar.",
  },
  {
    id: "hdua-maqam",
    ar: "وَٱتَّخِذُوا۟ مِن مَّقَامِ إِبْرَٰهِـۧمَ مُصَلًّى",
    translit: "Wattakhidhu min maqami Ibrahima musalla.",
  },
  {
    id: "hdua-safa-approach",
    ar: "إِنَّ ٱلصَّفَا وَٱلْمَرْوَةَ مِن شَعَآئِرِ ٱللَّهِ فَمَنْ حَجَّ ٱلْبَيْتَ أَوِ ٱعْتَمَرَ فَلَا جُنَاحَ عَلَيْهِ أَن يَطَّوَّفَ بِهِمَا وَمَن تَطَوَّعَ خَيْرًا فَإِنَّ ٱللَّهَ شَاكِرٌ عَلِيمٌ",
    translit: "Innas-Safa wal-Marwata min sha'a'irillah... Abda'u bima bada'allahu bihi.",
  },
  {
    id: "hdua-safa-top",
    ar: "لَا إِلَٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ",
    translit: "La ilaha illallahu wallahu Akbar. La ilaha illallahu wahdahu la sharika lahu, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadir. La ilaha illallahu wahdahu, anjaza wa'dahu, wa nasara 'abdahu, wa hazamal-ahzaba wahdah.",
  },
  {
    id: "hdua-green-lights",
    ar: "رَبِّ اغْفِرْ وَارْحَمْ إِنَّكَ أَنْتَ الْأَعَزُّ الْأَكْرَمُ",
    translit: "Rabbighfir warham innaka antal-A'azzul-Akram.",
  },
  {
    id: "hdua-arafat",
    ar: "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    translit: "La ilaha illallahu wahdahu la sharika lahu, lahul-mulku wa lahul-hamdu, yuhyi wa yumitu, wa huwa 'ala kulli shay'in qadir.",
  },
];
