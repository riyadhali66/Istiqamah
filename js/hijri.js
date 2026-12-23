import { dateObj } from "./dates.js?v=2.31.0";
import { session } from "./session.js?v=2.31.0";

// Hijri month names (calendar labels, not religious text).
const HIJRI_MONTHS = {
  en: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"],
  ar: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
  ur: ["محرم", "صفر", "ربیع الاول", "ربیع الثانی", "جمادی الاول", "جمادی الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذوالقعدہ", "ذوالحجہ"],
  ml: ["മുഹർറം", "സഫർ", "റബീഉൽ അവ്വൽ", "റബീഉൽ ആഖിർ", "ജുമാദൽ ഊലാ", "ജുമാദൽ ആഖിറ", "റജബ്", "ശഅബാൻ", "റമദാൻ", "ശവ്വാൽ", "ദുൽ ഖഅദ", "ദുൽ ഹിജ്ജ"],
  hi: ["मुहर्रम", "सफ़र", "रबी उल-अव्वल", "रबी उस-सानी", "जुमादा अल-अव्वल", "जुमादा अस-सानी", "रजब", "शाबान", "रमज़ान", "शव्वाल", "ज़ुल-क़ादा", "ज़ुल-हिज्जा"],
  ta: ["முஹர்ரம்", "ஸஃபர்", "ரபீஉல் அவ்வல்", "ரபீஉல் ஆகிர்", "ஜுமாதல் ஊலா", "ஜுமாதல் ஆகிரா", "ரஜப்", "ஷஅபான்", "ரமழான்", "ஷவ்வால்", "துல்கஅதா", "துல்ஹஜ்"],
  bn: ["মুহররম", "সফর", "রবিউল আউয়াল", "রবিউস সানি", "জমাদিউল আউয়াল", "জমাদিউস সানি", "রজব", "শাবান", "রমজান", "শাওয়াল", "জিলকদ", "জিলহজ"],
  id: ["Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir", "Rajab", "Sya'ban", "Ramadan", "Syawal", "Dzulkaidah", "Dzulhijjah"],
  tr: ["Muharrem", "Safer", "Rebiülevvel", "Rebiülahir", "Cemaziyelevvel", "Cemaziyelahir", "Recep", "Şaban", "Ramazan", "Şevval", "Zilkade", "Zilhicce"],
};
export { HIJRI_MONTHS };

const hijriService = {
  get(key) {
    try {
      const d = dateObj(key);
      return ArabicCore.gregorianToHijri({
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
      });
    } catch {
      return null;
    }
  },
  // Day, month and year come from the Umm al-Qura calendar as numbers, and the month name
  // from our own list. Some Android WebViews ship without Islamic calendar names and printed
  // Gregorian month names with an era ("June 29, 1448 BC"); numbers avoid that.
  parts(key) {
    try {
      const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
      if (f.resolvedOptions().calendar === "islamic-umalqura") {
        const p = Object.fromEntries(f.formatToParts(dateObj(key)).map((x) => [x.type, x.value]));
        const out = { day: +p.day, month: +p.month, year: parseInt(p.year, 10) };
        if (out.month >= 1 && out.month <= 12 && out.day >= 1 && out.day <= 30 && out.year > 1300) return out;
      }
    } catch {}
    return this.get(key);
  },
  format(key) {
    const h = this.parts(key);
    if (!h) return "";
    const names = HIJRI_MONTHS[session.lang] || HIJRI_MONTHS.en;
    const nf = new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false });
    const era = { en: "AH", ar: "هـ", ur: "ھ", ml: "ഹി.", hi: "हि.", ta: "ஹி.", bn: "হি.", id: "H", tr: "H" }[session.lang] || "AH";
    return `${nf.format(h.day)} ${names[h.month - 1]} ${nf.format(h.year)} ${era}`;
  },
  fasts(key) {
    const d = this.get(key);
    if (!d) return [];
    let tags = [],
      weekday = dateObj(key).getDay();
    if (d.month === 9) return [];
    if (weekday === 1 || weekday === 4) tags.push("Monday / Thursday");
    if ([13, 14, 15].includes(d.day)) tags.push("White Days");
    if (d.month === 1 && d.day === 10) tags.push("Ashura");
    if (d.month === 12 && d.day === 9) tags.push("Arafah");
    if (d.month === 10 && d.day > 1) tags.push("Shawwal");
    if (
      (d.month === 10 && d.day === 1) ||
      (d.month === 12 && d.day >= 10 && d.day <= 13)
    )
      return [];
    return tags;
  },
  prohibited(key) {
    const d = this.get(key);
    return (
      d &&
      ((d.month === 10 && d.day === 1) ||
        (d.month === 12 && d.day >= 10 && d.day <= 13))
    );
  },
};

export { hijriService };
