import { session } from "./session.js?v=2.41.0";
import { today, offsetDay } from "./dates.js?v=2.41.0";
import { hijriService } from "./hijri.js?v=2.41.0";
import { prayerService } from "./prayer.js?v=2.41.0";
import { storage } from "./storage.js?v=2.41.0";
import { getDay } from "./records.js?v=2.41.0";
const span = (a, b) =>
  Math.round(
    (Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000,
  );
function gregorian(year, month, day = 1) {
  const d = ArabicCore.hijriToGregorian({ year, month, day });
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}
export const ramadanService = {
  config() {
    return session.ramadanPreview
      ? (session.ramadanPreviewConfig ??= structuredClone(
          session.state.ramadanConfig,
        ))
      : session.state.ramadanConfig;
  },
  context(key = session.selectedDate || today(), preview = true) {
    const c = this.config(),
      virtual = preview && session.ramadanPreview;
    const effective = virtual ? virtual : key,
      shifted = offsetDay(effective, c.adjustment),
      h = hijriService.get(shifted);
    if (!h)
      return {
        active: false,
        day: 0,
        coming: false,
        season: 0,
        keys: [],
        preview: !!virtual,
      };
    const season = h.month < 9 ? h.year - 1 : h.year;
    let start = offsetDay(gregorian(h.year, 9), -c.adjustment),
      end = offsetDay(gregorian(h.year, 10), -c.adjustment);
    if (h.month < 9 && span(start, effective) > 3) {
      start = offsetDay(gregorian(season, 9), -c.adjustment);
      end = offsetDay(gregorian(season, 10), -c.adjustment);
    }
    let year = h.month === 8 && span(start, effective) <= 3 ? h.year : season;
    if (virtual) {
      year = session.ramadanPreviewYear;
      start = offsetDay(gregorian(year, 9), -c.adjustment);
      end = offsetDay(start, 30);
    }
    if (!virtual && c.mode === "on" && c.manualStart) {
      start = c.manualStart;
      end = offsetDay(start, c.manualLength || 30);
      year = hijriService.get(start)?.year || h.year;
    }
    if (!virtual && c.mode === "off" && c.manualEnd) end = c.manualEnd;
    const day = span(effective, start) + 1,
      length = Math.min(30, Math.max(1, span(end, start)));
    const active =
      day >= 1 &&
      effective < end &&
      day <= 30 &&
      (!!virtual || c.mode !== "off");
    const coming =
      c.mode !== "off" &&
      span(start, effective) >= 1 &&
      span(start, effective) <= 3;
    return {
      active,
      coming,
      day: active ? day : 0,
      season: year,
      start,
      end,
      length,
      effective,
      hijri: h,
      preview: !!virtual,
      eid: effective >= end && span(effective, end) < 7,
      shawwal: h.month === 10 && h.day >= 2,
      keys: Array.from({ length: 30 }, (_, i) => offsetDay(start, i)),
    };
  },
  record(context = this.context()) {
    if (context.preview)
      return ((session.ramadanPreviewDays ??= {})[context.effective] ??= {
        season: context.season,
        day: context.day,
      });
    const day = getDay(context.effective);
    return (day.ramadanV3 ??= { season: context.season, day: context.day });
  },
  days(context = this.context()) {
    const source = context.preview
      ? session.ramadanPreviewDays || {}
      : session.state.days;
    return Object.entries(source)
      .map(([key, d]) => ({ key, ...(context.preview ? d : d.ramadanV3) }))
      .filter((d) => d.season === context.season)
      .sort((a, b) => a.key.localeCompare(b.key));
  },
  update(field, value) {
    const ctx = this.context();
    if (!ctx.active) return false;
    const d = this.record(ctx);
    d.planSnapshot ??= {goal:this.config().goal,dailyTargetEnabled:this.config().dailyTargetEnabled,dailyPages:this.config().dailyPages, completion:structuredClone(this.config().completion), nightGoals:this.config().nightGoals};
    d[field] = value;
    if (field === "fasted" && value) {d.notFasting = false;d.makeUpNeeded=false;}
    if (field === "notFasting" && value) d.fasted = false;
    if(field === "notFasting" && !value)d.makeUpNeeded=false;
    return ctx.preview || storage.save();
  },
  summary(ctx = this.context()) {
    const ds = this.days(ctx);
    let best = 0,
      run = 0,
      previous = "";
    for (const d of ds) {
      if (previous && span(d.key, previous) > 1) run = 0;
      if (d.fasted) run++;
      else if (!d.notFasting && !d.paused) run = 0;
      best = Math.max(best, run);
      previous = d.key;
    }
    const pages = ds.reduce((s, d) => s + (d.pages || 0), 0);
    return {
      fasted: ds.filter((d) => d.fasted).length,
      pages,
      best,
      percent: Math.min(
        100,
        Math.round((pages / (604 * this.config().goal)) * 100),
      ),
      taraweeh: ds.filter((d) => d.taraweeh).length,
    };
  },
  planner(ctx = this.context()) {
    let c=this.config();
    const snapshot=ctx.preview?null:session.state.days[ctx.effective]?.ramadanV3?.planSnapshot;
    if(ctx.effective<today() && snapshot){
      if(Array.isArray(snapshot)){
        const target=snapshot.find(h=>h.id==='ramadan-quran')?.target;
        if(target!=null)c={...c,dailyTargetEnabled:true,dailyPages:target,completion:{enabled:false}};
      }else c={...c,...snapshot};
    }
    const completion=c.completion;
    if(completion?.enabled && completion.deadline) {
      const days=Math.max(1,span(completion.deadline,ctx.effective)+1);
      const since=completion.setOn || ctx.effective;
      const read=this.days(ctx).filter(d=>d.key>=since).reduce((n,d)=>n+(d.pages||0),0);
      const remaining=Math.max(0,(+completion.pages||0)-read),perDay=Math.ceil(remaining/days);
      return {target:+completion.pages||0,read,remaining,days,perDay,perPrayer:Math.ceil(perDay/5),behind:false};
    }
    if(c.dailyTargetEnabled){
      const target=c.dailyPages*ctx.length,read=this.summary(ctx).pages,days=Math.max(1,ctx.length-(ctx.day||1)+1);
      return {target,read,remaining:Math.max(0,target-read),days,perDay:c.dailyPages,perPrayer:Math.ceil(c.dailyPages/5),behind:read<c.dailyPages*Math.max(0,(ctx.day||1)-1)};
    }
    const target = 604 * c.goal,
      read = this.summary(ctx).pages;
    const remaining = Math.max(0, target - read),
      days = Math.max(1, ctx.length - (ctx.day || 1) + 1),
      perDay = Math.ceil(remaining / days);
    return {
      target,
      read,
      remaining,
      days,
      perDay,
      perPrayer: Math.max(remaining ? 1 : 0, Math.round(perDay / 5)),
      behind: read < (target / ctx.length) * Math.max(0, (ctx.day || 1) - 1),
    };
  },
  fastingYears() {
    const years = new Map(this.qadaYears().map(row => [row.year, { ...row, fasted: 0 }]));
    for (const { ramadanV3: day } of Object.values(session.state.days)) {
      if (!day?.fasted || !day.season) continue;
      const year = Number(day.season);
      if (!years.has(year)) years.set(year, { year, added: 0, missed: 0, paid: 0, remaining: 0, fasted: 0 });
      years.get(year).fasted++;
    }
    const ctx = this.context();
    return [...years.values()].sort((a, b) => b.year - a.year).map(row => {
      const year = row.year;
      const length = !ctx.preview && ctx.season === year ? ctx.length : span(gregorian(year, 10), gregorian(year, 9));
      return { ...row, length };
    });
  },
  qadaYears() {
    const { qadaYears, qadaPaid } = session.state.ramadanConfig;
    const records = {};
    for (const { ramadanV3 } of Object.values(session.state.days)) {
      if (ramadanV3?.makeUpNeeded) records[ramadanV3.season] = (records[ramadanV3.season] || 0) + 1;
    }
    const years = [...new Set([...Object.keys(records), ...Object.keys(qadaYears || {})])].sort();
    // Older versions recorded one total. Allocate it oldest-first until the
    // first edit stores per-year values. Any excess remains in the old total.
    let legacy = qadaYears ? 0 : qadaPaid;
    return years.map((year) => {
      const recorded = records[year] || 0;
      const added = qadaYears?.[year]?.added || 0;
      const missed = recorded + added;
      const paid = qadaYears?.[year]?.paid ?? Math.min(legacy, missed);
      legacy -= Math.min(legacy, paid);
      return { year: Number(year), recorded, added, missed, paid, remaining: Math.max(0, missed - paid) };
    });
  },
  qada() {
    const rows = this.qadaYears();
    return {
      missed: rows.reduce((sum, row) => sum + row.missed, 0),
      paid: session.state.ramadanConfig.qadaPaid,
      remaining: rows.reduce((sum, row) => sum + row.remaining, 0),
    };
  },
  editFastQada(year, { added, delta } = {}) {
    const currentYear = hijriService.parts(today())?.year || 1700;
    if (!Number.isInteger(year) || year < 1300 || year > Math.min(1700, currentYear)) return false;
    const c = session.state.ramadanConfig;
    const rows = this.qadaYears();
    const row = rows.find((r) => r.year === year) || { added: 0, paid: 0, remaining: 0 };
    if (added != null && (!Number.isInteger(added) || added < 0 || added > 30)) return false;
    if (delta != null && (delta === 1 ? !row.remaining : delta !== -1 || !row.paid)) return false;
    const previous = c.qadaYears, previousPaid = c.qadaPaid;
    c.qadaYears = Object.fromEntries(rows.map((r) => [r.year, { added: r.added, paid: r.paid }]));
    c.qadaYears[year] = { added: added ?? row.added, paid: row.paid + (delta || 0) };
    c.qadaPaid += delta || 0;
    if (storage.save()) return true;
    if (previous == null) delete c.qadaYears;
    else c.qadaYears = previous;
    c.qadaPaid = previousPaid;
    return false;
  },
  makeUp(delta = 1) {
    const rows = this.qadaYears();
    const row = delta === 1 ? rows.find((r) => r.remaining) : rows.reverse().find((r) => r.paid);
    return row ? this.editFastQada(row.year, { delta }) : false;
  },
  mode(value) {
    const c = this.config();
    c.mode = value;
    c.manualStart =
      value === "on"
        ? this.context(today(), false).hijri?.month === 9
          ? this.context(today(), false).start
          : today()
        : "";
    c.manualEnd = value === "off" ? today() : "";
    storage.save();
  },
  preparation(key=today()) {
    const ctx=this.context(key,false),c=this.config();
    if(!ctx.active)return [];
    return [["Fajr","Suhoor preparation",c.suhoorMinutes],["Maghrib","Iftar preparation",c.iftarMinutes]].flatMap(([name,label,minutes])=>{
      const p=prayerService.calculate(key).find(p=>p.name===name);if(!p)return [];
      const date=new Date(+p.date-minutes*60000);
      const time=new Intl.DateTimeFormat('en-GB',{timeZone:session.state.profile.tz,hour:'2-digit',minute:'2-digit',hour12:false}).format(date);
      return [{id:'ramadan-'+name.toLowerCase()+'-prep',label,time,instant:date.toISOString(),ramadanPrep:true,note:'Personal preparation reminder'}];
    });
  },
  countdowns(ctx = this.context()) {
    // Preview uses the virtual local date and a fixed local noon, never writes real days.
    const prayers = prayerService.calculate(ctx.effective || today());
    const now = ctx.preview
      ? prayers.find((p) => p.name === "Dhuhr")?.date.getTime() || Date.now()
      : Date.now();
    return ["Fajr", "Maghrib"].map((name) => {
      let event = prayers.find((p) => p.name === name);
      if (
        event &&
        event.date.getTime() <= now &&
        (ctx.preview || ctx.effective === today())
      )
        event = prayerService
          .calculate(offsetDay(ctx.effective || today(), 1))
          .find((p) => p.name === name);
      return {
        name,
        date: event?.date,
        seconds: event
          ? Math.max(0, Math.floor((event.date - now) / 1000))
          : null,
      };
    });
  },
  night(ctx = this.context()) {
    const maghrib = prayerService
      .calculate(ctx.effective || today())
      .find((p) => p.name === "Maghrib");
    const after = !ctx.preview && maghrib && Date.now() >= +maghrib.date;
    const night = ctx.day + (after ? 1 : 0);
    return {
      number: night,
      lastTen: night >= 21 && night <= 30,
      odd: [21, 23, 25, 27, 29].includes(night),
    };
  },
  preview(day) {
    if (day === "off") {
      session.ramadanPreview = null;
      session.ramadanPreviewDays = {};
      session.ramadanPreviewConfig = null;
      return;
    }
    const h = hijriService.get(today()),
      year = h.month > 9 ? h.year + 1 : h.year;
    session.ramadanPreviewYear = year;
    session.ramadanPreview = offsetDay(gregorian(year, 9), Number(day) - 1);
  },
  span,
  gregorian,
};
