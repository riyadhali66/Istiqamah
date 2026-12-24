'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{spawn}=require('node:child_process');
const base='http://127.0.0.1:8773',server=spawn('python3',['-m','http.server','8773','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
(async()=>{
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Dubai'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.install({time:new Date('2026-11-08T00:00:00Z')});
 await c.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true};localStorage.setItem('istiqamah.releaseSeen.2.43.0','seen');});
 await p.route('**/js/native-plugins.js',r=>r.fulfill({contentType:'text/javascript',body:`window.nativeCalls=[];window.nativeHandlers={};const log=(k,x)=>nativeCalls.push([k,x]);window.IstiqamahPlugins={App:{addListener:async(k,f)=>{nativeHandlers[k]=f},exitApp:async()=>log('exit')},LocalNotifications:{addListener:async(k,f)=>{nativeHandlers[k]=f},registerActionTypes:async o=>log('actions',o),getPending:async()=>({notifications:[]}),checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),checkExactNotificationSetting:async()=>({exact_alarm:'denied'}),changeExactNotificationSetting:async()=>log('exact'),createChannel:async o=>log('channel',o),schedule:async o=>log('schedule',o),cancel:async o=>log('cancel',o)},Filesystem:{writeFile:async o=>log('write',o),getUri:async()=>({uri:'file:///cache/backup.json'})},Share:{share:async o=>log('share',o)},Browser:{open:async o=>log('browser',o)},StatusBar:{setBackgroundColor:async()=>{},setStyle:async()=>{}},SplashScreen:{hide:async()=>{}}};`}));
 await p.goto(base);await p.locator('#native-welcome').waitFor();assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0);
 await p.locator('#native-welcome-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await p.locator('#wizard').waitFor();await p.locator('[data-draft="city"]').fill('Dubai');await p.locator('[data-draft="city"]').blur();await p.locator('[data-action="skip-wizard"]').click();await p.locator('[data-action="finish-wizard"]').click();
 await p.locator('[data-action="nav"][data-id="settings"]').first().click();await p.locator('details[data-panel="native"] > summary').click();await p.locator('[data-native-action="permission"]').click();await p.waitForFunction(()=>nativeCalls.some(c=>c[0]==='schedule'));
 assert(await p.evaluate(()=>nativeCalls.filter(c=>c[0]==='schedule').at(-1)[1].notifications.every(n=>n.isExactNotification===false)));
 assert(!await p.evaluate(()=>nativeCalls.some(c=>c[0]==='exact')));
 await p.locator('[data-native-action="exact"]').click();assert(await p.evaluate(()=>nativeCalls.some(c=>c[0]==='exact')));
 const before=await p.evaluate(()=>nativeCalls.filter(c=>c[0]==='schedule').length);await p.locator('[data-native-prayer="Fajr"]').uncheck();await p.waitForFunction(n=>nativeCalls.filter(c=>c[0]==='schedule').length>n,before);assert(!await p.evaluate(()=>nativeCalls.filter(c=>c[0]==='schedule').at(-1)[1].notifications.some(n=>n.title==='Fajr')));
 /* 2.32.0: azan per prayer, early reminder, previews and the widget go to the native plugin */
 await p.evaluate(()=>{const log=k=>async x=>{nativeCalls.push(['card:'+k,x]);return {playing:false,supported:false};};IstiqamahPlugins.PrayerCard=Object.fromEntries(['schedule','cancelAll','updateWidget','pinWidget','previewAzan','stopAzan'].map(k=>[k,log(k)]));});
 const last=k=>p.evaluate(k=>nativeCalls.filter(c=>c[0]==='card:'+k).at(-1)?.[1],k);
 await p.locator('[data-native-sound="Dhuhr"]').selectOption('short');await p.waitForFunction(()=>nativeCalls.some(c=>c[0]==='card:schedule'));
 const items=(await last('schedule')).items;assert.equal(items.find(i=>i.prayer==='Dhuhr').sound,'short');assert.equal(items.find(i=>i.prayer==='Asr').sound,'azan');assert(await p.locator('[data-native-sound="Fajr"]').isDisabled());
 await p.locator('select[data-native-pref="before"]').selectOption('10');await p.waitForFunction(()=>nativeCalls.filter(c=>c[0]==='card:schedule').at(-1)[1].items.some(i=>i.label==='In 10 min'));
 const widget=await last('updateWidget');assert.equal(widget.days.length,30);assert.equal(widget.names[3],'Asr');assert.match(widget.days[0].times[0],/am$/);assert.match(widget.days[0].hijri,/1448/);
 await p.locator('[data-native-action="azan-fajr"]').click();await p.waitForFunction(()=>nativeCalls.some(c=>c[0]==='card:previewAzan'));assert.equal((await last('previewAzan')).item.azan,'fajr');assert.match(await p.locator('#toast').innerText(),/silent/);
 await p.locator('[data-native-action="widget"]').click();await p.waitForFunction(()=>nativeCalls.some(c=>c[0]==='card:pinWidget'));
 await p.evaluate(()=>{delete IstiqamahPlugins.PrayerCard;});
 await p.locator('details[data-panel="privacy"] > summary').click();await p.locator('[data-action="backup"]').first().click();await p.waitForFunction(()=>nativeCalls.some(c=>c[0]==='share'));const raw=await p.evaluate(()=>nativeCalls.find(c=>c[0]==='write')[1].data);assert.equal(JSON.parse(raw).schemaVersion,4);
 await p.locator('[data-action="encrypted-backup"]').click();await p.locator('#export-passphrase').fill('a private test passphrase');await p.locator('#export-passphrase-confirm').fill('a private test passphrase');await p.locator('#encrypted-export-form button').click();await p.waitForFunction(()=>nativeCalls.filter(c=>c[0]==='share').length===2);assert(await p.evaluate(()=>JSON.parse(nativeCalls.filter(c=>c[0]==='write').at(-1)[1].data).ciphertext));
 const incoming=JSON.parse(raw);incoming.profile.name='Imported on Android';await p.locator('#native-import-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});await p.locator('#confirm-import').click();await p.waitForFunction(()=>Istiqamah.state.profile.name==='Imported on Android');
 await p.evaluate(()=>{const a=document.createElement('a');a.href='https://sunnah.com/';a.textContent='External';a.id='external-test';document.body.append(a);});await p.evaluate(()=>document.querySelector('#external-test').click());assert(await p.evaluate(()=>nativeCalls.some(c=>c[0]==='browser')));await p.evaluate(()=>document.querySelector('#external-test').remove());
 /* 2.25.0: Back steps through the Settings rows opened above (Data & Privacy -> Android -> Settings) before Today, never exiting */await p.evaluate(()=>nativeHandlers.backButton({canGoBack:false}));await p.waitForFunction(()=>document.querySelector('details[data-panel][open]')?.dataset.panel==='native');for(let i=0;i<3&&await p.evaluate(()=>document.querySelector('.navbtn.active')?.dataset.id!=='today');i++){await p.evaluate(()=>nativeHandlers.backButton({canGoBack:false}));await p.waitForTimeout(200);}await p.waitForFunction(()=>document.querySelector('.navbtn.active')?.dataset.id==='today');assert.equal(await p.evaluate(()=>nativeCalls.some(c=>c[0]==='exitApp')),false,'Back never exits from a sub-screen');
 const press = () => p.evaluate(() => nativeHandlers.backButton({canGoBack:true}));
 await p.locator('.dock [data-id="settings"]').click();
 await p.locator('[data-panel="personal"] > summary').click();
 await p.locator('[data-profile="name"]').waitFor();
 await press();
 await p.locator('[data-panel="personal"]:not([open])').waitFor();
 await press();
 await p.locator('.dash-hero').waitFor();
 await press();
 assert.equal(await p.locator('#toast').innerText(), 'Press back again to exit');
 await p.clock.fastForward(2100);
 await press();
 assert.equal(await p.evaluate(()=>nativeCalls.filter(c=>c[0]==='exit').length),0);
 await press();
 assert.equal(await p.evaluate(()=>nativeCalls.filter(c=>c[0]==='exit').length),1);
 await p.evaluate(async()=>{const {setReminder}=await import('./js/faith.js?v=2.43.0');setReminder('checkin',true);});
 await p.waitForFunction(()=>nativeCalls.filter(c=>c[0]==='schedule').at(-1)?.[1].notifications.some(n=>n.actionTypeId==='PRAYER_TRACK'));
 const checkIns=await p.evaluate(()=>{const actions=nativeCalls.find(c=>c[0]==='actions')[1].types;
  const notifications=nativeCalls.filter(c=>c[0]==='schedule').at(-1)[1].notifications.filter(n=>n.extra.day===Istiqamah.today()&&n.extra.type==='PRAYER_TRACK');
  return { actions, notifications };
 });
 assert.deepEqual(checkIns.actions,[{id:'PRAYER_TRACK',actions:[{id:'PRAYER_TRACK',title:'Mark as prayed',foreground:true}]}]);
 assert(checkIns.notifications.length>=2);
 for(const [index,actionId] of ['tap','PRAYER_TRACK'].entries()){
  const notification=checkIns.notifications[index], prayer=notification.extra.prayer;
  await p.evaluate(data=>nativeHandlers.localNotificationActionPerformed(data),{actionId,notification});
  assert.equal(await p.evaluate(name => Istiqamah.getDay().values['prayer-' + name], prayer), 1);
 }
 console.log('PASS native prayer check-in: registered action and body taps update Today through the saved prayer log');
 const shots='docs/screenshots/release-2.21.1';fs.mkdirSync(shots,{recursive:true});
 for(const lang of ['en','ar','ur','ml','hi'])for(const theme of ['light','dark']){
  await p.evaluate(async({lang,theme})=>{const {session}=await import('./js/session.js?v=2.43.0'),{loadTranslations}=await import('./js/i18n.js?v=2.43.0');session.lang=lang;session.state.profile.language=lang;session.state.settings.theme=theme;session.page='settings';await loadTranslations(lang);Istiqamah.render();session.panel='native';/* 2.25.0: open the Android row */Istiqamah.render();},{lang,theme});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);if(['en','ar'].includes(lang))await p.locator('[data-native-action="permission"]').locator('..').screenshot({path:`${shots}/native-settings-${lang}-${theme}.png`});
 }
 assert.deepEqual(errors,[]);console.log('PASS native browser mocks: no worker; welcome; optional permissions/exact fallback; settings refresh; plain/encrypted share; picker import; back; external browser; five languages/RTL/themes');await c.close();
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();});
