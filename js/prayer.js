import { session } from "./session.js?v=2.15.0";
import { dateObj, offsetDay, today } from "./dates.js?v=2.15.0";
import { timezone } from "./config.js?v=2.15.0";
import { $, toast } from "./utils.js?v=2.15.0";
import { t } from "./i18n.js?v=2.15.0";
import { playAdhan } from "./reminders.js?v=2.15.0";

const prayerService = {
  // One adhan.js PrayerTimes per day: prayers, sunrise and (2.14.0) iqama come from it.
  times(key) {
    const p = session.state.profile;
    if (p.lat === "" || p.lon === "" || !window.adhan) return null;
    try {
      const params = (
        adhan.CalculationMethod[p.method] ||
        adhan.CalculationMethod.MuslimWorldLeague
      )();
      params.madhab =
        p.madhab === "Hanafi" ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
      // Middle of the night is adhan's default, so existing users keep the
      // same times unless they choose another high-latitude rule.
      const rule = session.state.faith?.highLatitude;
      if (rule && adhan.HighLatitudeRule[rule])
        params.highLatitudeRule = adhan.HighLatitudeRule[rule];
      return new adhan.PrayerTimes(
        new adhan.Coordinates(+p.lat, +p.lon),
        dateObj(key),
        params,
      );
    } catch {
      return null;
    }
  },
  calculate(key) {
    const times = this.times(key);
    if (!times) return [];
    return ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]
      .map((n) => ({ name: n, date: times[n.toLowerCase()] }))
      .filter((a) => Number.isFinite(a.date.getTime()));
  },
  // Sunrise (Shuruq): the end of Fajr time.
  sunrise(key) {
    const d = this.times(key)?.sunrise;
    return d && Number.isFinite(d.getTime()) ? d : null;
  },
  // Iqama = adhan + the user's offset for that prayer (minutes).
  iqama(key, name, offsets) {
    const a = this.calculate(key).find((p) => p.name === name)?.date;
    return a ? new Date(+a + (offsets?.[name] ?? 0) * 60000) : null;
  },
  format(date) {
    return new Intl.DateTimeFormat(session.lang, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: session.state.profile.tz || timezone(),
    }).format(date);
  },
  next() {
    let now = Date.now();
    return [
      ...this.calculate(today()),
      ...this.calculate(offsetDay(today(), 1)),
    ].find((p) => p.date.getTime() > now);
  },
  tick() {
    const p = this.next();
    const el = $("#prayer-countdown");
    if (el) {
      if (p) {
        let s = Math.max(0, Math.floor((p.date - Date.now()) / 1e3));
        el.textContent =
          t(p.name) +
          " \xB7 " +
          [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
            .map((n) => String(n).padStart(2, "0"))
            .join(":");
      } else el.textContent = t("Set your location");
    }
    // Prayer sky: keep the big countdown and the sky colour current.
    const sky = $(".sky"), big = $("#sky-count");
    if (big && p) {
      const sec = Math.max(0, Math.floor((p.date - Date.now()) / 1e3)), nf = (n) => new Intl.NumberFormat(session.lang, { useGrouping: false }).format(n);
      const nf2 = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);
      const html = `${nf2(Math.floor(sec / 3600))}<small>${t("h")}</small> ${nf2(Math.floor((sec % 3600) / 60))}<small>${t("min")}</small>`;
      if (big.innerHTML !== html) big.innerHTML = html;
      const next = $("#sky-next"), label = `${t("Next")}: ${t(p.name)} ${this.format(p.date)}`;
      if (next && next.textContent !== label) next.textContent = label;
    }
    if (sky && session.selectedDate === today()) {
      const past = this.calculate(today()).filter((a) => a.date.getTime() <= Date.now());
      const period = "sky-" + (past.at(-1)?.name || "Isha").toLowerCase();
      if (!sky.classList.contains(period)) { sky.classList.remove("sky-fajr", "sky-dhuhr", "sky-asr", "sky-maghrib", "sky-isha"); sky.classList.add(period); }
    }
    if (p && session.state.settings.reminders) {
      const previous = this.calculate(today()).find(
        (a) => Math.abs(a.date - Date.now()) < 15e3,
      );
      if (previous && this.last !== previous.date.toISOString()) {
        this.last = previous.date.toISOString();
        toast(t(previous.name));
        if ("Notification" in window && Notification.permission === "granted")
          new Notification("Istiqamah", {
            body: t(previous.name),
            icon: "icon-192.png",
          });
        playAdhan();
      }
    }
  },
};

export { prayerService };
