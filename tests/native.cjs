'use strict';
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const m=await import(pathToFileURL(path.resolve('js/native-model.js'))),platform=await import(pathToFileURL(path.resolve('js/native-platform.js')));
 assert(!platform.isNative());assert(!platform.isNative({isNativePlatform:()=>false}));assert(platform.isNative({isNativePlatform:()=>true}));
 const prefs=m.nativeDefaults();prefs.enabled=true;prefs.before=10;prefs.prayers.Isha=false;prefs.habits.morning=true;prefs.habits.suhoor=true;
 const offsetDay=(key,n)=>new Date(Date.parse(key+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const ctx={prefs,start:'2027-02-08',now:Date.parse('2027-02-08T00:00:00Z'),offsetDay,t:s=>s,
 calculate:key=>m.PRAYERS.map((name,i)=>({name,date:new Date(key+`T${String(5+i*3).padStart(2,'0')}:00:00Z`)})),timeOnDate:(key,time)=>new Date(key+'T'+time+':00Z'),
 preparation:key=>[{id:'ramadan-fajr-prep',label:'Suhoor preparation',instant:key+'T04:15:00Z'}]};
 const rows=m.buildNotifications(ctx);assert.equal(rows.length,42);assert.equal(new Set(rows.map(r=>r.id)).size,42);assert.equal(rows.find(n=>n.title==='Fajr').schedule.at.toISOString(),'2027-02-08T04:50:00.000Z');assert(!rows.some(r=>r.title==='Isha'));assert(rows.every(n=>!('sound' in n)));
 assert.equal(m.buildNotifications({...ctx,prefs:{...prefs,enabled:false}}).length,0);
 assert(!m.validNativePrefs({...prefs,before:999}));assert(!m.validNativePrefs({...prefs,times:{...prefs.times,bedtime:'25:90'}}));
 const later=Date.parse('2027-02-08T08:00Z');assert(m.buildNotifications({...ctx,now:later}).every(n=>+n.schedule.at>later));
 const calls=[];let permission='granted';
 const plugin={getPending:async()=>({notifications:[{id:100000001},{id:7}]}),checkPermissions:async()=>({display:permission}),checkExactNotificationSetting:async()=>({exact_alarm:'denied'}),createChannel:async o=>calls.push(['channel',o]),schedule:async o=>calls.push(['schedule',o]),cancel:async o=>calls.push(['cancel',o])};
 let r=await m.scheduleNative(plugin,ctx);assert.equal(r.count,42);assert.equal(r.exact,'denied');assert(calls.find(c=>c[0]==='schedule')[1].notifications.every(n=>n.isExactNotification===false));assert(calls.find(c=>c[0]==='cancel')[1].notifications.every(n=>n.id!==7));
 permission='denied';calls.length=0;r=await m.scheduleNative(plugin,ctx);assert.equal(r.count,0);assert(!calls.some(c=>c[0]==='schedule'));assert.equal(calls[0][0],'cancel');
 const future=m.buildNotifications({...ctx,providers:[key=>[{slot:30,title:'Future Friday reminder',date:new Date(key+'T10:00Z')}]]});assert.equal(future.length,49);
 globalThis.Capacitor={isNativePlatform:()=>true};globalThis.IstiqamahPlugins={Filesystem:{writeFile:async x=>calls.push(['write',x]),getUri:async()=>({uri:'file:///private/cache/backup.json'})},Share:{share:async x=>calls.push(['share',x])}};
 await platform.shareBackup('../backup.json','exact bytes\n');assert.equal(calls.find(c=>c[0]==='write')[1].data,'exact bytes\n');assert(!calls.find(c=>c[0]==='write')[1].path.includes('../'));assert.deepEqual(calls.find(c=>c[0]==='share')[1].files,['file:///private/cache/backup.json']);
 // 2.29.0: rich prayer cards (Android). Prayers move from plain notifications to PrayerCard; sunrise gets a card too.
 const cardCtx={...ctx,prefs:{...prefs,before:0,prayers:{...prefs.prayers,Isha:true}},sunrise:key=>new Date(key+'T06:30:00Z'),format:d=>d.toISOString().slice(11,16),place:'Al Ain City',
  calculate:key=>[['Fajr','05:00'],['Dhuhr','12:00'],['Asr','15:00'],['Maghrib','18:00'],['Isha','19:30']].map(([name,hm])=>({name,date:new Date(key+'T'+hm+':00Z')}))};
 const cards=m.buildPrayerCards(cardCtx);assert.equal(cards.length,42,'6 cards a day for 7 days');
 const fajr=cards[0];assert.deepEqual([fajr.label,fajr.name,fajr.time,fajr.place,fajr.next,fajr.current,fajr.prayer,fajr.action,fajr.day],['Now','Fajr','05:00','Al Ain City','Sunrise at 06:30',0,'Fajr','Mark as prayed','2027-02-08']);
 assert.equal(fajr.events.length,6);assert.equal(fajr.id,m.notificationId('2027-02-08',0));
 const sr=cards[1];assert.deepEqual([sr.name,sr.current,sr.prayer,sr.action,sr.next,sr.id],['Sunrise',1,'','','Dhuhr at 12:00',m.notificationId('2027-02-08',5)]);
 assert.equal(cards[5].next,'Fajr at 05:00','Isha points to tomorrow\'s Fajr');
 assert.equal(new Set(cards.map(c=>c.id)).size,42);assert(cards.every((c,i)=>!i||c.at>=cards[i-1].at));
 const lead=m.buildPrayerCards({...cardCtx,prefs:{...cardCtx.prefs,before:10}});assert.equal(lead.length,77,'5 early reminders a day on top of the 6 cards');assert.deepEqual([lead[1].label,lead[1].at,lead[1].sound,lead[1].id],['Now',Date.parse('2027-02-08T05:00:00Z'),'azan',m.notificationId('2027-02-08',0)],'the azan still comes at its time');assert.deepEqual([lead[0].sound,lead[0].action,lead[0].id],['short','',m.notificationId('2027-02-08',50)]);assert.equal(new Set(lead.map(c=>c.id)).size,77);assert.equal(lead[0].label,'In 10 min');assert.equal(lead[0].at,Date.parse('2027-02-08T04:50:00Z'));assert.equal(lead[0].time,'05:00','the card shows the prayer time, not the alarm time');
 assert.equal(lead.find(c=>c.name==='Sunrise').label,'Now','sunrise is not shifted');
 assert.equal(m.buildPrayerCards({...cardCtx,prefs:{...cardCtx.prefs,sunrise:false}}).filter(c=>c.name==='Sunrise').length,0);
 assert(m.validNativePrefs({...prefs,sunrise:false})&&m.validNativePrefs(prefs)&&!m.validNativePrefs({...prefs,sunrise:'yes'}),'sunrise is optional so saved settings stay valid');
 assert(m.buildPrayerCards({...cardCtx,now:Date.parse('2027-02-08T13:00Z')}).every(c=>c.at>Date.parse('2027-02-08T13:00Z')));
 assert.equal(m.buildPrayerCards({...cardCtx,prefs:{...cardCtx.prefs,enabled:false}}).length,0);
 // 2.32.0: azan, short sound or silent per prayer; Fajr has its own recording; sunrise never plays the azan.
 const mixed=m.buildPrayerCards({...cardCtx,prefs:{...cardCtx.prefs,sounds:{Dhuhr:'short',Isha:'silent'}}}).slice(0,6);
 assert.deepEqual(mixed.map(c=>c.sound),['azan','short','short','azan','azan','silent']);assert.deepEqual(mixed.map(c=>c.azan),['fajr','regular','regular','regular','regular','regular']);
 assert(m.validNativePrefs({...prefs,sounds:{Fajr:'azan'}})&&!m.validNativePrefs({...prefs,sounds:{Fajr:'loud'}})&&!m.validNativePrefs({...prefs,sounds:[]}));
 // 2.32.0: widget data
 const widget=m.buildWidget({...cardCtx,midnight:key=>new Date(key+'T00:00:00Z'),hijri:key=>'H '+key});
 assert.equal(widget.days.length,30);assert.deepEqual(widget.names,m.CARD_EVENTS);assert.deepEqual(widget.days[0],{start:Date.parse('2027-02-08T00:00Z'),hijri:'H 2027-02-08',at:fajr.events,times:['05:00','06:30','12:00','15:00','18:00','19:30']});
 const nowhere=m.buildWidget({...cardCtx,calculate:()=>[],sunrise:()=>null,midnight:()=>0,hijri:()=>''});assert.equal(nowhere.days.length,0);assert.equal(nowhere.empty,'Set your location');
 const plain=m.buildNotifications({...ctx,cards:true});assert(!plain.some(n=>m.PRAYERS.includes(n.title)),'no duplicate plain prayer notifications');assert(plain.some(n=>n.title==='Morning adhkar'));
 const cardCalls=[],cardPlugin={schedule:async o=>cardCalls.push(['schedule',o]),cancelAll:async()=>cardCalls.push(['cancelAll'])};
 permission='granted';calls.length=0;r=await m.scheduleNative(plugin,cardCtx,cardPlugin);
 assert.equal(cardCalls[0][1].items.length,42);assert.equal(cardCalls[0][1].channelId,'istiqamah-reminders-v1');assert(!calls.find(c=>c[0]==='schedule')[1].notifications.some(n=>m.PRAYERS.includes(n.title)));
 permission='denied';cardCalls.length=0;await m.scheduleNative(plugin,cardCtx,cardPlugin);assert.deepEqual(cardCalls,[['cancelAll']],'permission off clears the cards');
 console.log('PASS native: detection, 7-day scheduling, offsets, toggles, stable IDs, no past alarms, permissions, exact fallback, owned cancellation, extension providers, private share bytes, rich prayer cards (content, sunrise, lead time, no duplicates, cancel)');
})().catch(e=>{console.error(e);process.exitCode=1;});
