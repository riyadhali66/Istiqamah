import { isNative,shareBackup } from './native-platform.js?v=2.46.0';
import { nativeDefaults,buildWidget,scheduleNative,validNativePrefs,PRAYER_TRACK } from './native-model.js?v=2.46.0';
import { session } from './session.js?v=2.46.0';
import { prayerService } from './prayer.js?v=2.46.0';
import { ramadanService } from './ramadan.js?v=2.46.0';
import { today,offsetDay } from './dates.js?v=2.46.0';
import { zonedDate } from './schedule.js?v=2.46.0';
import { deliverPrayerNotification } from './faith-events.js?v=2.46.0';
import { faithProviders } from './faith.js?v=2.46.0';
import { storage } from './storage.js?v=2.46.0';
import { t } from './i18n.js?v=2.46.0';
import { hijriService } from './hijri.js?v=2.46.0';
import { timeFormat } from './prayer.js?v=2.46.0';
import { cachedPlace } from './places.js?v=2.46.0';
import { render } from './ui/core.js?v=2.46.0';
import { toast,esc } from './utils.js?v=2.46.0';
import { counters, selectedCounter, tally, setTally } from "./counters.js?v=2.46.0";
import { startVolumeCount } from "./volume-count.js?v=2.46.0";
let initialized=false,signature='',queue=Promise.resolve(),actionLanguage;
import { navigateBack } from "./navigation.js?v=2.46.0";
const prefs=()=>session.state.settings.nativeNotifications || nativeDefaults();
export function rescheduleNative(force=false){
 if(!isNative()||session.storageError)return Promise.resolve();
 const next=JSON.stringify([session.state.profile,session.state.settings.nativeNotifications,session.state.ramadanConfig,session.state.faith,today(),session.lang,timeFormat()]);
 if(!force&&signature===next)return queue;
 signature=next;
 queue=queue.catch(()=>{}).then(async()=>{
  const plugin = window.IstiqamahPlugins.LocalNotifications;
  if (actionLanguage !== session.lang) {
    const lang = session.lang;
    await plugin.registerActionTypes({ types: [{
      id: PRAYER_TRACK,
      actions: [{ id: PRAYER_TRACK, title: t('Mark as prayed'), foreground: true }],
    }] });
    actionLanguage = lang;
  }
  // 2.29.0: prayer times (and sunrise) go to the native PrayerCard when this APK has it.
  const cards=window.IstiqamahPlugins.PrayerCard||null,pr=session.state.profile;
  const place=pr.city||cachedPlace(pr.lat,pr.lon)||pr.country||'';
  // 2.32.0: the widget works with reminders off too.
  await cards?.updateWidget?.(buildWidget({start:today(),offsetDay,calculate:key=>prayerService.calculate(key),sunrise:key=>prayerService.sunrise(key),format:d=>prayerService.format(d),midnight:key=>zonedDate(key,'00:00'),hijri:key=>hijriService.format(key),place,t}));
  const result=await scheduleNative(plugin,{prefs:prefs(),start:today(),now:Date.now(),offsetDay,calculate:key=>prayerService.calculate(key),timeOnDate:zonedDate,preparation:key=>ramadanService.preparation(key),providers:faithProviders({timeOnDate:zonedDate}),t,
   sunrise:key=>prayerService.sunrise(key),format:d=>prayerService.format(d),place},cards);
  const out=document.querySelector('#native-status');if(out)out.textContent=t(result.permission!=='granted'?'Notifications are off.':result.exact==='granted'?'Reminders scheduled for the next seven days.':'Reminders scheduled. Android may delay delivery without exact alarm permission.');
 }).catch(()=>{signature='';toast('Android reminders could not be scheduled. Check notification settings and reopen the app.');});
 return queue;
}
// 2.46.0: the counter widget. Its taps are added to the day they were made on, then the widget gets the new number.
let counterQueue=Promise.resolve(),shownCounter='';
export function syncCounterWidget(force=false){
 const cards=isNative()&&window.IstiqamahPlugins?.PrayerCard;
 if(!cards?.updateCounterWidget||session.storageError)return Promise.resolve();
 counterQueue=counterQueue.catch(()=>{}).then(async()=>{
  if(force){
   const {taps={}}=await cards.takeCounterTaps();let added=0;
   for(const [key,n] of Object.entries(taps)){
    const [day,id]=key.split('|');
    if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isInteger(n)&&n>0&&counters().some(c=>c.id===id)&&setTally(id,tally(id,day)+n,day))added+=n;
   }
   if(added)render();
  }
  const c=selectedCounter(),data=c?{id:c.id,name:c.name,target:c.target,count:tally(c.id),day:today(),tz:session.state.profile.tz||'',lang:session.lang,hint:t('Tap to count')}:{id:''};
  const next=JSON.stringify(data);
  if(!force&&next===shownCounter)return;
  shownCounter=next;await cards.updateCounterWidget(data);
 }).catch(()=>{});
 return counterQueue;
}
// 2.46.0: one notification a few seconds from now. Its id is outside our reminder range, so rescheduling leaves it alone.
export const TEST_ID=110000001;
async function sendTest(plugin){
 let permission=await plugin.checkPermissions();
 if(permission.display!=='granted')permission=await plugin.requestPermissions();
 if(permission.display!=='granted')return toast('Notifications are off.');
 await plugin.createChannel({id:'istiqamah-reminders-v1',name:t('Prayer and habit reminders'),importance:4,visibility:0});
 await plugin.schedule({notifications:[{id:TEST_ID,title:t('Test notification'),body:t('Notifications are working.'),channelId:'istiqamah-reminders-v1',schedule:{at:new Date(Date.now()+4000),allowWhileIdle:true}}]});
 toast('Sent. It should appear in a few seconds.');
}
export async function initializeNative(){
 if(!isNative()||initialized)return;initialized=true;
 const p=window.IstiqamahPlugins;
 const notifications = p.LocalNotifications;
 await notifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
   if (actionId !== 'tap' && actionId !== PRAYER_TRACK) return;
   if (notification?.extra?.owner === 'istiqamah') deliverPrayerNotification(notification.extra);
 });
 // 2.29.0: "Mark as prayed" on the prayer card opens the app with the day and prayer.
 await p.PrayerCard?.addListener('prayerTrack',({day,prayer})=>deliverPrayerNotification({owner:'istiqamah',type:PRAYER_TRACK,day,prayer}));
 window.IstiqamahExportText=shareBackup;
 await p.StatusBar.setBackgroundColor({color:'#F6F5EE'}).catch(()=>{});
 await p.StatusBar.setStyle({style:'LIGHT'}).catch(()=>{});
 await p.SplashScreen.hide().catch(()=>{});
 await p.App.addListener('appStateChange',({isActive})=>{if(isActive){rescheduleNative(true);syncCounterWidget(true);}});
 await p.App.addListener('backButton', () => navigateBack(() => p.App.exitApp()));
 window.addEventListener('istiqamah:saved',()=>{rescheduleNative();syncCounterWidget();});
 syncCounterWidget(true);
 startVolumeCount().catch(()=>{});
 document.querySelector('#modal').addEventListener('close',()=>{if(!session.state.onboarded&&!session.storageError&&!document.querySelector('#modal').open&&!document.querySelector('#wizard').open&&!document.querySelector('#native-welcome'))import('./ui/onboarding.js?v=2.46.0').then(m=>m.showWizard());});
 document.addEventListener('click',async e=>{
  const a=e.target.closest('a[href]');
  if(a){const url=new URL(a.href,location.href);if(['https:','http:'].includes(url.protocol)&&url.origin!==location.origin){e.preventDefault();p.Browser.open({url:url.href}).catch(()=>toast('Could not open the browser.'));}}
  const action=e.target.closest('[data-native-action]')?.dataset.nativeAction;
  if(!action)return;
  try{
   if(action==='permission'){
    const result=await p.LocalNotifications.requestPermissions();
    if(result.display==='granted'){session.state.settings.nativeNotifications={...prefs(),enabled:true};if(storage.save()){render();await rescheduleNative(true);}}
    else toast('Notifications are off.');
   }
   if(action==='exact')await p.LocalNotifications.changeExactNotificationSetting();
   if(action==='azan'||action==='azan-fajr'){
    const fajr=action==='azan-fajr',result=await p.PrayerCard.previewAzan({azanChannelName:t('Azan'),silentChannelName:t('Silent prayer cards'),item:{id:109999999,preview:true,name:t(fajr?'Fajr':'Azan'),time:prayerService.format(new Date()),label:t('Now'),azan:fajr?'fajr':'regular',stop:t('Stop azan'),place:'',next:'',action:''}});
    if(!result.playing)toast('Your phone is on silent, so the azan will not play.');
   }
   if(action==='azan-stop')await p.PrayerCard.stopAzan();
   if(action==='widget'){const result=await p.PrayerCard.pinWidget();if(!result.supported)toast('Long-press your home screen and choose Widgets to add it.');}
   if(action==='test')await sendTest(p.LocalNotifications);
   if(action==='counter-widget'){const result=await p.PrayerCard.pinCounterWidget();if(!result.supported)toast('Long-press your home screen and choose Widgets to add it.');}
   if(action==='import')document.querySelector('#native-import-file').click();
  }catch{toast('Android reminders could not be scheduled. Check notification settings and reopen the app.');}
 });
 document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.id==='native-import-file'&&el.files?.[0]){await (await import('./ui/backups.js?v=2.46.0')).handleBackupFile(el.files[0]);el.value='';return;}
  if(!el.matches('[data-native-pref],[data-native-prayer],[data-native-habit],[data-native-time],[data-native-sound]'))return;
  const value=structuredClone(prefs());
  if(el.dataset.nativePref)value[el.dataset.nativePref]=el.type==='checkbox'?el.checked:Number(el.value);
  if(el.dataset.nativeSound)value.sounds={...value.sounds,[el.dataset.nativeSound]:el.value};
  if(el.dataset.nativePrayer)value.prayers[el.dataset.nativePrayer]=el.checked;
  if(el.dataset.nativeHabit)value.habits[el.dataset.nativeHabit]=el.checked;
  if(el.dataset.nativeTime)value.times[el.dataset.nativeTime]=el.value;
  if(!validNativePrefs(value))return;
  session.state.settings.nativeNotifications=value;if(storage.save()){render();await rescheduleNative();}
 });
 await rescheduleNative(true);
 if(!session.state.onboarded&&!session.storageError)showWelcome();
}
function showWelcome(){
 document.querySelector('#wizard').close();
 const d=document.createElement('dialog');d.id='native-welcome';d.setAttribute('aria-labelledby','native-welcome-title');
 d.innerHTML=`<h2 id="native-welcome-title">${esc(t('Already using Istiqamah on the website? Import your backup'))}</h2><p>${esc(t('On the website, open Settings and export a backup. Save it to your phone, then select it here. Encrypted backups need your passphrase. Website records do not transfer automatically.'))}</p><button class="btn" id="native-welcome-import">${esc(t('Import backup'))}</button><input type="file" accept="application/json,.json" id="native-welcome-file" hidden><button class="btn secondary" id="native-welcome-new">${esc(t('Start a new plan'))}</button>`;
 document.body.append(d);d.showModal();
 const start=async()=>{d.close();d.remove();(await import('./ui/onboarding.js?v=2.46.0')).showWizard();};
 d.oncancel=e=>{e.preventDefault();start();};
 d.querySelector('#native-welcome-new').onclick=start;
 d.querySelector('#native-welcome-import').onclick=()=>d.querySelector('input').click();
 d.querySelector('input').onchange=async e=>{if(e.target.files?.[0]){d.close();await (await import('./ui/backups.js?v=2.46.0')).handleBackupFile(e.target.files[0]);d.remove();if(!document.querySelector('#modal').open&&!session.state.onboarded)(await import('./ui/onboarding.js?v=2.46.0')).showWizard();}};
}
