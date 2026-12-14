export const PRAYERS=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
export const PRAYER_TRACK = 'PRAYER_TRACK';
export const HABITS=['morning','evening','quran','bedtime','suhoor','iftar'];
export const nativeDefaults=()=>({enabled:false,before:0,prayers:Object.fromEntries(PRAYERS.map(p=>[p,true])),habits:Object.fromEntries(HABITS.map(p=>[p,false])),times:{morning:'06:30',evening:'18:30',quran:'07:00',bedtime:'22:00'}});
export function validNativePrefs(p){
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 return obj(p)&&typeof p.enabled==='boolean'&&(p.sunrise===undefined||typeof p.sunrise==='boolean')&&Number.isInteger(p.before)&&p.before>=0&&p.before<=120&&obj(p.prayers)&&PRAYERS.every(k=>typeof p.prayers[k]==='boolean')&&obj(p.habits)&&HABITS.every(k=>typeof p.habits[k]==='boolean')&&obj(p.times)&&['morning','evening','quran','bedtime'].every(k=>typeof p.times[k]==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p.times[k]));
}
export const ownsNotification=n=>Number.isInteger(n.id)&&n.id>=100000000&&n.id<110000000;
export function notificationId(key,slot){return 100000000+(Math.floor(Date.parse(key+'T12:00:00Z')/86400000)%100000)*100+slot;}
// Future Friday/Dhul-Hijjah providers can register their own slots 30..99.\n// 30-34 Jumu'ah and Dhul-Hijjah, 40-44 prayer check-ins, 45 sunrise warning (2.14.0).
// All calculations are injected: one prayer/calendar/timezone implementation.
export function buildNotifications({prefs,start,now,offsetDay,calculate,timeOnDate,preparation,t,providers=[],cards=false}) {
 if(!validNativePrefs(prefs))throw Error('Invalid reminder settings');
 if(!prefs.enabled)return [];
 const out=[],add=(key,slot,title,date,body)=>{
  if(!date||!Number.isFinite(+date)||+date<=now)return;
  const prayer = PRAYERS[slot - 40];
  const extra = { owner: 'istiqamah', day: key };
  if (prayer) Object.assign(extra, { type: PRAYER_TRACK, prayer });
  out.push({id:notificationId(key,slot),title:t(title),body:body||t('Your private reminder'),channelId:'istiqamah-reminders-v1',schedule:{at:new Date(+date),allowWhileIdle:true},extra,...(prayer ? { actionTypeId: PRAYER_TRACK } : {})});
 };
 for(let day=0;day<7;day++){
  const key=offsetDay(start,day),prayers=calculate(key);
  // 2.29.0: with the Android prayer card, prayer times are drawn by PrayerCard instead.
  if(!cards)for(const [i,name] of PRAYERS.entries())if(prefs.prayers[name]){const p=prayers.find(p=>p.name===name);if(p)add(key,i,name,new Date(+p.date-prefs.before*60000));}
  for(const [i,name] of ['morning','evening','quran','bedtime'].entries())if(prefs.habits[name])add(key,10+i,{morning:'Morning adhkar',evening:'Evening adhkar',quran:'Read Quran',bedtime:'Sleep'}[name],timeOnDate(key,prefs.times[name]));
  for(const b of preparation(key)){
   const kind=b.id.includes('fajr')?'suhoor':'iftar';if(prefs.habits[kind])add(key,kind==='suhoor'?20:21,b.label,new Date(b.instant));
  }
  for(const provider of providers)for(const item of provider(key))add(key,item.slot,item.title,item.date,item.body);
 }
 return out.sort((a,b)=>+a.schedule.at-+b.schedule.at);
}
// 2.29.0: rich prayer cards for Android (Muslim Pro style). Pure: every string arrives translated,
// so the native side only lays out text and draws the sun path. Ids keep the prayer slots 0-4; sunrise is 5.
export const CARD_EVENTS=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];
export function buildPrayerCards({prefs,start,now,offsetDay,calculate,sunrise,format,place='',t}){
 if(!validNativePrefs(prefs))throw Error('Invalid reminder settings');
 if(!prefs.enabled)return [];
 const eventsFor=key=>{const list=calculate(key);return CARD_EVENTS.map(n=>{const d=n==='Sunrise'?sunrise(key):list.find(x=>x.name===n)?.date;return d&&Number.isFinite(+d)?+d:null;});};
 const out=[];
 for(let day=0;day<7;day++){
  const key=offsetDay(start,day),ev=eventsFor(key);
  if(ev.includes(null))continue;
  CARD_EVENTS.forEach((name,i)=>{
   const isSunrise=name==='Sunrise';
   if(isSunrise?prefs.sunrise===false:!prefs.prayers[name])return;
   const lead=!isSunrise&&prefs.before>0,at=ev[i]-(lead?prefs.before*60000:0);
   if(at<=now)return;
   const nextName=i<5?CARD_EVENTS[i+1]:'Fajr',nextAt=i<5?ev[i+1]:eventsFor(offsetDay(start,day+1))[0];
   out.push({
    id:notificationId(key,isSunrise?5:PRAYERS.indexOf(name)),at,
    label:lead?t('In {n} min').replace('{n}',prefs.before):t('Now'),name:t(name),time:format(new Date(ev[i])),place,
    next:nextAt?t('{prayer} at {time}').replace('{prayer}',t(nextName)).replace('{time}',format(new Date(nextAt))):'',
    events:ev,current:i,day:key,prayer:isSunrise?'':name,action:isSunrise?'':t('Mark as prayed')
   });
  });
 }
 return out.sort((a,b)=>a.at-b.at);
}
export async function scheduleNative(plugin,context,cards=null){
 const pending=(await plugin.getPending()).notifications.filter(ownsNotification);
 const permission=await plugin.checkPermissions();
 if(permission.display!=='granted'||!context.prefs.enabled){if(pending.length)await plugin.cancel({notifications:pending.map(({id})=>({id}))});if(cards)await cards.cancelAll();return {permission:permission.display,count:0};}
 const exact=await plugin.checkExactNotificationSetting();
 const notifications=buildNotifications({...context,cards:!!cards}).map(n=>({...n,isExactNotification:exact.exact_alarm==='granted',isExactMandatory:false})),ids=new Set(notifications.map(n=>n.id));
 await plugin.createChannel({id:'istiqamah-reminders-v1',name:context.t('Prayer and habit reminders'),importance:4,visibility:0});
 // System-default sound only: no recording with unresolved rights is used.
 if(notifications.length)await plugin.schedule({notifications});
 const stale=pending.filter(n=>!ids.has(n.id));if(stale.length)await plugin.cancel({notifications:stale.map(({id})=>({id}))});
 const items=cards?buildPrayerCards(context):[];
 if(cards)await cards.schedule({channelId:'istiqamah-reminders-v1',channelName:context.t('Prayer and habit reminders'),items});
 return {permission:'granted',exact:exact.exact_alarm,count:notifications.length+items.length};
}
