import { session } from "./session.js?v=2.44.0";
import { dateObj, offsetDay, today } from "./dates.js?v=2.44.0";
import { timezone } from "./config.js?v=2.44.0";
import { $, toast } from "./utils.js?v=2.44.0";
import { t } from "./i18n.js?v=2.44.0";
import { PRAYERS, effectiveStatus, faithReminder, iqamaOffsets } from "./faith-model.js?v=2.44.0";
import { playAdhan, showPrayerNotification } from "./reminders.js?v=2.44.0";

const PHASE_HOURS = [[5, "Fajr"], [6, "Sunrise"], [12, "Dhuhr"], [15, "Asr"], [17, "Maghrib"], [19, "Isha"]];

export function prayerPhase(prayers, sunrise, now = Date.now(), previousIsha = null) {
  if (!prayers.length) {
    const hour = new Date(now).getHours();
    return { name: PHASE_HOURS.filter(([start]) => hour >= start).at(-1)?.[1] || "Isha" };
  }
  const phases = sunrise ? [...prayers, { name: "Sunrise", date: sunrise }] : prayers;
  return phases.reduce((current, phase) =>
    +phase.date <= now && (!current.date || phase.date > current.date) ? phase : current,
    { name: "Isha", date: previousIsha });
}

export const TIME_FORMAT_KEY = "istiqamah.timeFormat";
export function timeFormat() { try { return localStorage.getItem(TIME_FORMAT_KEY) === "24h" ? "24h" : "12h"; } catch { return "12h"; } }
export function setTimeFormat(v) { try { localStorage.setItem(TIME_FORMAT_KEY, v === "24h" ? "24h" : "12h"); } catch { /* private mode: stays 12h */ } }

const prayerService = {
  // One adhan.js PrayerTimes per day: prayers, sunrise and (2.14.0) iqama come from it.
  // `method` compares another calculation method without changing the profile (2.38.0).
  times(key, method = session.state.profile.method) {
    const p = session.state.profile;
    if (p.lat === "" || p.lon === "" || !window.adhan) return null;
    try {
      const params = (
        adhan.CalculationMethod[method] ||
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
  calculate(key, method) {
    const times = this.times(key, method);
    if (!times) return [];
    return PRAYERS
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
  // 2.21.2: 12-hour by default ("6:47 pm"); "24h" in localStorage istiqamah.timeFormat keeps "18:47".
  format(date) {
    const h12 = timeFormat() === "12h";
    const parts = new Intl.DateTimeFormat(session.lang, {
      hour: h12 ? "numeric" : "2-digit",
      minute: "2-digit",
      hour12: h12,
      timeZone: session.state.profile.tz || timezone(),
    }).formatToParts(date);
    return parts.map((x) => (x.type === "dayPeriod" && /^[A-Za-z.\s]+$/.test(x.value) ? x.value.replace(/\./g, "").toLowerCase() : x.value)).join("").replace(/\u202f/g, " ");
  },
  phase(key = today(), now = Date.now(), prayers = this.calculate(key), sunrise = this.sunrise(key)) {
    if (key !== today()) return { name: "Isha" };
    const fajr = prayers.find((p) => p.name === "Fajr");
    const previousIsha = fajr && +fajr.date > now
      ? this.calculate(offsetDay(key, -1)).find((p) => p.name === "Isha")?.date
      : null;
    return prayerPhase(prayers, sunrise, now, previousIsha);
  },
  unlogged(key, now = Date.now()) {
    const day = session.state.days[key];
    if (!session.state.onboarded || day?.pauseFaith) return [];
    const times = this.times(key);
    if (!times) return [];
    const nextFajr = this.times(offsetDay(key, 1))?.fajr;
    const ends = [times.sunrise, times.asr, times.maghrib, times.isha, nextFajr];
    return PRAYERS.filter((name, i) => Number.isFinite(+ends[i]) && ends[i] && now >= +ends[i] && !effectiveStatus(day, name) &&
      (day?.snapshot || session.state.habits).some((h) => h.id === "prayer-" + name));
  },
  // 2.44.0: who is on the path of the Today card's masjid. "in" from shortly before the adhan until about
  // the iqamah, "out" after the prayer, "" in between and for the rest of the day. A picture, not a timetable.
  masjid(prayers, now = Date.now()) {
    const friday = new Date(today() + "T12:00:00Z").getUTCDay() === 5;
    for (const { name, date } of prayers) {
      const min = (now - date) / 6e4;
      const [from, until, leave, end] = name === "Dhuhr" && friday ? [-30, 12, 40, 60] : { Fajr: [-10, 22, 37, 52], Maghrib: [-5, 6, 18, 33] }[name] || [-10, 18, 32, 47];
      if (min >= from && min < until) return "in";
      if (min >= leave && min < end) return "out";
    }
    return "";
  },
  // What the Today card shows: the current prayer and its time, the next one, and the wait.
  card(phase, next, now = Date.now()) {
    const nf = (n) => new Intl.NumberFormat(session.lang === "ar" ? "ar-EG" : session.lang, { useGrouping: false }).format(n);
    const clock = this.format(new Date(now)), name = phase.name ? t(phase.name) : "";
    if (!next || !phase.date) return { clock, now: name, start: "", next: "", nextTime: "", left: "", leftHtml: "", share: "0%" };
    const min = Math.max(0, Math.floor((next.date - now) / 6e4));
    const time = `${min >= 60 ? `${nf(Math.floor(min / 60))}${t("h")} ` : ""}${nf(min % 60)}${t("min")}`;
    const line = t("{time} left until {prayer}").replace("{prayer}", t(next.name));
    const share = `${Math.round(100 * Math.min(1, Math.max(0, (now - phase.date) / (next.date - phase.date))))}%`;
    return { clock, now: name, start: this.format(phase.date), next: t(next.name), nextTime: this.format(next.date),
      left: line.replace("{time}", time), leftHtml: line.replace("{time}", `<b id="sky-count">${time}</b>`), share };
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
    const sky = $(".sky");
    if (sky && session.selectedDate === today()) {
      const phase = this.phase();
      sky.dataset.sky = phase.name.toLowerCase();
      sky.dataset.masjid = this.masjid(this.calculate(today()));
      document.documentElement.dataset.sky = sky.dataset.sky; // 2.21.2: header bar and status bar follow the sky
      // 2.35.1: Now and Next, the live clock, the time left and its bar.
      const c = this.card(phase, p);
      const set = (id, text) => { const el = $(id); if (el && el.textContent !== text) el.textContent = text; };
      set("#sky-current-time", c.clock);
      set("#sky-current", c.now); set("#sky-prayer-time", c.start);
      set("#sky-next", c.next); set("#sky-next-time", c.nextTime);
      const left = $("#sky-left"), bar = $("#sky-bar");
      if (left && left.dataset.text !== c.left) { left.dataset.text = c.left; left.innerHTML = c.leftHtml; }
      if (bar && bar.style.width !== c.share) bar.style.width = c.share;
      document.querySelectorAll(".hero-time").forEach((el) => {
        const now = el.dataset.name === phase.name;
        el.classList.toggle("now", now);
        if (now) el.setAttribute("aria-current", "time"); else el.removeAttribute("aria-current");
      });
    }
    const tile = $("#worship-prayer");
    if (tile && p) { const c = this.card(this.phase(), p), text = `${c.now} · ${c.start}`; if (c.start && tile.textContent !== text) tile.textContent = text; }
    if ($("#prayer-checks") && session.selectedDate === today()) {
      const phase = this.phase();
      // 2.21.1: gold marks the prayer whose time it is now; "next" stays for screen readers' context only.
      document.querySelectorAll("#prayer-checks .prayer-slot").forEach((chip) => {
        chip.classList.toggle("next", chip.dataset.id === "prayer-" + p?.name);
        const now = chip.dataset.id === "prayer-" + phase.name;
        chip.classList.toggle("now", now);
        if (now) chip.setAttribute("aria-current", "time"); else chip.removeAttribute("aria-current");
      });
    }
    const key = today();
    if (session.state.settings.reminders && faithReminder(session.state.faith, "checkin")) {
      const offsets = iqamaOffsets(session.state.faith);
      for (const prayer of this.calculate(key)) {
        const due = +prayer.date + (offsets[prayer.name] + 20) * 60000;
        const elapsed = Date.now() - due;
        const day = session.state.days[key];
        if (elapsed >= 0 && elapsed < 15000 && !day?.pauseFaith && !effectiveStatus(day, prayer.name)) {
          showPrayerNotification(key, prayer.name, due);
        }
      }
    }
    if (p && session.state.settings.reminders) {
      const previous = this.calculate(today()).find(
        (a) => Math.abs(a.date - Date.now()) < 15e3,
      );
      if (previous && session.state.settings.nativeNotifications?.prayers?.[previous.name] !== false &&
          this.last !== previous.date.toISOString()) {
        this.last = previous.date.toISOString();
        toast(t(previous.name));
        showPrayerNotification(key, previous.name);
        playAdhan();
      }
    }
  },
};

export { prayerService };
