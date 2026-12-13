// Clean, structured How to Pray (Wudu & Salah) offline guide data.
// Localized copy lives in data/guides/<lang>.json; English defaults are embedded for zero-flicker fallback.

export const WUDU_STEPS = [
  {
    id: "wudu-1",
    num: 1,
    svg: "assets/guides/wudu-hands.svg",
    ar: "بِسْمِ اللَّهِ",
    translit: "Bismillah",
  },
  {
    id: "wudu-2",
    num: 2,
    svg: "assets/guides/wudu-hands.svg",
  },
  {
    id: "wudu-3",
    num: 3,
    svg: "assets/guides/wudu-mouth-nose.svg",
  },
  {
    id: "wudu-4",
    num: 4,
    svg: "assets/guides/wudu-face.svg",
  },
  {
    id: "wudu-5",
    num: 5,
    svg: "assets/guides/wudu-arms.svg",
  },
  {
    id: "wudu-6",
    num: 6,
    svg: "assets/guides/wudu-head-ears.svg",
  },
  {
    id: "wudu-7",
    num: 7,
    svg: "assets/guides/wudu-feet.svg",
  },
  {
    id: "wudu-8",
    num: 8,
    svg: "assets/guides/wudu-hands.svg",
    ar: "أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    translit: "Ashhadu an la ilaha illallahu wahdahu la sharika lahu, wa ashhadu anna Muhammadan 'abduhu wa rasuluhu.",
  },
];

export const SALAH_STEPS = [
  {
    id: "salah-1",
    num: 1,
    svg: "assets/guides/salah-qiyam.svg",
  },
  {
    id: "salah-2",
    num: 2,
    svg: "assets/guides/salah-qiyam.svg",
    ar: "اللَّهُ أَكْبَرُ",
    translit: "Allahu Akbar",
  },
  {
    id: "salah-3",
    num: 3,
    svg: "assets/guides/salah-qiyam.svg",
    ar: "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَٰهَ غَيْرُكَ",
    translit: "Subhanakallahumma wa bihamdika, wa tabarakasmuka, wa ta'ala jadduka, wa la ilaha ghayruka.",
  },
  {
    id: "salah-4",
    num: 4,
    svg: "assets/guides/salah-ruku.svg",
    ar: "سُبْحَانَ رَبِّيَ الْعَظِيمِ",
    translit: "Subhana Rabbiyal-'Azim",
  },
  {
    id: "salah-5",
    num: 5,
    svg: "assets/guides/salah-itidal.svg",
    ar: "سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ — رَبَّنَا وَلَكَ الْحَمْدُ مِلْءَ السَّمَاوَاتِ وَمِلْءَ الْأَرْضِ وَمِلْءَ مَا شِئْتَ مِنْ شَيْءٍ بَعْدُ",
    translit: "Sami'allahu liman hamidah — Rabbana wa lakal-hamdu mil'as-samawati wa mil'al-ardi wa mil'a ma shi'ta min shay'in ba'd.",
  },
  {
    id: "salah-6",
    num: 6,
    svg: "assets/guides/salah-sujood.svg",
    ar: "سُبْحَانَ رَبِّيَ الْأَعْلَى",
    translit: "Subhana Rabbiyal-A'la",
  },
  {
    id: "salah-7",
    num: 7,
    svg: "assets/guides/salah-jalsah.svg",
    ar: "رَبِّ اغْفِرْ لِي وَارْحَمْنِي وَاجْبُرْنِي وَارْفَعْنِي وَارْزُقْنِي وَاهْدِنِي وَعَافِنِي",
    translit: "Rabbighfir li warhamni wajburni warfa'ni warzuqni wahdini wa 'afini.",
  },
  {
    id: "salah-8",
    num: 8,
    svg: "assets/guides/salah-sujood.svg",
    ar: "سُبْحَانَ رَبِّيَ الْأَعْلَى",
    translit: "Subhana Rabbiyal-A'la",
  },
  {
    id: "salah-9",
    num: 9,
    svg: "assets/guides/salah-jalsah.svg",
    ar: "التَّحِيَّاتُ الْمُبَارَكَاتُ الصَّلَوَاتُ الطَّيِّبَاتُ لِلَّهِ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ",
    translit: "At-tahiyyatul-mubarakatus-salawatut-tayyibatu lillah. As-salamu 'alayka ayyuhan-nabiyyu wa rahmatullahi wa barakatuh. As-salamu 'alayna wa 'ala 'ibadillahis-salihin. Ashhadu an la ilaha illallah wa ashhadu anna Muhammadan rasulullah.",
  },
  {
    id: "salah-10",
    num: 10,
    svg: "assets/guides/salah-jalsah.svg",
    ar: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ",
    translit: "Allahumma salli 'ala Muhammadin wa 'ala ali Muhammadin kama sallayta 'ala Ibrahima wa 'ala ali Ibrahima innaka Hamidun Majid. Allahumma barik 'ala Muhammadin wa 'ala ali Muhammadin kama barakta 'ala Ibrahima wa 'ala ali Ibrahima innaka Hamidun Majid.",
  },
  {
    id: "salah-11",
    num: 11,
    svg: "assets/guides/salah-tasleem.svg",
    ar: "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ",
    translit: "As-salamu 'alaykum wa rahmatullah",
  },
];

export const FARD_RAKAH_SUMMARY = [
  { id: "Fajr", fard: 2, sunnahBefore: 2, sunnahAfter: 0, recitation: "loud" },
  { id: "Dhuhr", fard: 4, sunnahBefore: 4, sunnahAfter: 2, recitation: "silent" },
  { id: "Asr", fard: 4, sunnahBefore: 0, sunnahAfter: 0, recitation: "silent" },
  { id: "Maghrib", fard: 3, sunnahBefore: 0, sunnahAfter: 2, recitation: "loud2" },
  { id: "Isha", fard: 4, sunnahBefore: 0, sunnahAfter: 2, recitation: "loud2" },
];

export const SALAH_DUAS = [
  {
    id: "dua-wudu",
    ar: "أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    translit: "Ashhadu an la ilaha illallahu wahdahu la sharika lahu, wa ashhadu anna Muhammadan 'abduhu wa rasuluhu.",
  },
  {
    id: "dua-istiftah-fard",
    ar: "اللَّهُمَّ بَاعِدْ بَيْنِي وَبَيْنَ خَطَايَايَ كَمَا بَاعَدْتَ بَيْنَ الْمَشْرِقِ وَالْمَغْرِبِ، اللَّهُمَّ نَقِّنِي مِنَ الْخَطَايَا كَمَا يُنَقَّى الثَّوْبُ الْأَبْيَضُ مِنَ الدَّنَسِ، اللَّهُمَّ اغْسِلْنِي مِنْ خَطَايَايَ بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ",
    translit: "Allahumma ba'id bayni wa bayna khatayaya kama ba'adta baynal-mashriqi wal-maghrib. Allahumma naqqini minal-khataya kama yunaqqath-thawbul-abyadu minad-danas. Allahummaghsilni min khatayaya bil-ma'i wath-thalji wal-barad.",
  },
  {
    id: "dua-istiftah-sunnah",
    ar: "وَجَّهْتُ وَجْهِيَ لِلَّذِي فَطَرَ السَّمَاوَاتِ وَالْأَرْضَ حَنِيفًا مُسْلِمًا وَمَا أَنَا مِنَ الْمُشْرِكِينَ، إِنَّ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي لِلَّهِ رَبِّ الْعَالَمِينَ، لَا شَرِيكَ لَهُ وَبِذَٰلِكَ أُمِرْتُ وَأَنَا مِنَ الْمُسْلِمِينَ",
    translit: "Wajjahtu wajhiya lilladhi fataras-samawati wal-arda hanifan musliman wa ma ana minal-mushrikin. Inna salati wa nusuki wa mahyaya wa mamati lillahi Rabbil-'alamin. La sharika lahu wa bidhalika umirtu wa ana minal-muslimin.",
  },
  {
    id: "dua-istiftah-short",
    ar: "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَٰهَ غَيْرُكَ",
    translit: "Subhanakallahumma wa bihamdika, wa tabarakasmuka, wa ta'ala jadduka, wa la ilaha ghayruka.",
  },
  {
    id: "dua-ruku",
    ar: "سُبْحَانَ رَبِّيَ الْعَظِيمِ — سُبْحَانَكَ اللَّهُمَّ رَبَّنَا وَبِحَمْدِكَ، اللَّهُمَّ اغْفِرْ لِي",
    translit: "Subhana Rabbiyal-'Azim — Subhanakallahumma Rabbana wa bihamdika, Allahummaghfir li.",
  },
  {
    id: "dua-itidal",
    ar: "رَبَّنَا وَلَكَ الْحَمْدُ مِلْءَ السَّمَاوَاتِ وَمِلْءَ الْأَرْضِ وَمِلْءَ مَا شِئْتَ مِنْ شَيْءٍ بَعْدُ",
    translit: "Rabbana wa lakal-hamdu mil'as-samawati wa mil'al-ardi wa mil'a ma shi'ta min shay'in ba'd.",
  },
  {
    id: "dua-sujood",
    ar: "سُبْحَانَ رَبِّيَ الْأَعْلَى — سُبْحَانَكَ اللَّهُمَّ رَبَّنَا وَبِحَمْدِكَ، اللَّهُمَّ اغْفِرْ لِي",
    translit: "Subhana Rabbiyal-A'la — Subhanakallahumma Rabbana wa bihamdika, Allahummaghfir li.",
  },
  {
    id: "dua-jalsah",
    ar: "رَبِّ اغْفِرْ لِي وَارْحَمْنِي وَاجْبُرْنِي وَارْفَعْنِي وَارْزُقْنِي وَاهْدِنِي وَعَافِنِي",
    translit: "Rabbighfir li warhamni wajburni warfa'ni warzuqni wahdini wa 'afini.",
  },
  {
    id: "dua-tashahhud",
    ar: "التَّحِيَّاتُ الْمُبَارَكَاتُ الصَّلَوَاتُ الطَّيِّبَاتُ لِلَّهِ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ",
    translit: "At-tahiyyatul-mubarakatus-salawatut-tayyibatu lillah. As-salamu 'alayka ayyuhan-nabiyyu wa rahmatullahi wa barakatuh. As-salamu 'alayna wa 'ala 'ibadillahis-salihin. Ashhadu an la ilaha illallah wa ashhadu anna Muhammadan rasulullah.",
  },
  {
    id: "dua-before-tasleem",
    ar: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ جَهَنَّمَ، وَمِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ، وَمِنْ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ",
    translit: "Allahumma inni a'udhu bika min 'adhabi jahannama, wa min 'adhabil-qabri, wa min fitnatil-mahya wal-mamati, wa min fitnatil-masihid-dajjal.",
  },
];
