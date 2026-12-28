'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
module.exports=async({browser,check})=>{
 for(const [label,commit,schema] of [['A','964ba52',0],['B','fd79768',0],['C','d142ca9',1],['D','4ff5851',2],['E','4941e2b',3],['F','9555f83',3],['G','b7bc84c',4],['H','ea4f281',4],['I','db57343',4],['J','6e96e86',4],['K','dedce99',4],['L','97738c5',4],['M','03ad861',4],['N','085761a',4],['O','db04fea',4],['P','bf4a9a9',4],['Q','416e33a',4],['R','ab4c064',4],['S','5cd59e0',4],['T','47feb7d',4],['U','9e55a28',4],['V','6d551be',4],['W','e4fe00e',4],['X','93d7498',4],['Y','4edde58',4],['Z','1cf2307',4],['AA','2f759c1',4],['AB','922e88e',4],['AC','5e5c8aa',4],['AD','b33b1f3',4],['AE','f9f2e93',4],['AF','8371783',4],['AG','3ce423f',4],['AH','b98f93e',4],['AI','8d473ef',4],['AJ','999733b',4],['AK','31a7c73',4],['AL','f50345c',4],['AM','9852689',4],['AN','64968ac',4],['AO','979c782',4],['AP','de8e24f',4],['AQ','11c3421',4],['AR','3a72421',4],['AS','cfb145c',4],['AT','34dd670',4],['AU','adb3751',4],['AV','1925611',4],['AW','5299e81',4],['AX','3ac9e4e',4],['AY','ddea66c',4],['AZ','5705ee4',4],['BA','feb219e',4],['BB','30cda4c',4],['BC','7f7a1b5',4],['BD','8b71277',4],['BE','0ee02d0',4],['BF','32776e9',4],['BG','5022446',4],['BH','53e1b0b',4],['BI','b3d849b',4]])
 await check(`REAL UPGRADE ${label}: ${commit} app-created records, waiting banner, one tap, exact bytes, offline`,async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'istiqamah-release-'));
  const tar=path.join(dir,'old.tar');execFileSync('git',['archive','--output='+tar,commit]);execFileSync('tar',['-xf',tar,'-C',dir]);
  let root=dir;
  const server=http.createServer((req,res)=>{
   let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
   if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
   if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
   try{res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png'})[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-cache');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
  const context=await browser.newContext({timezoneId:'Asia/Dubai',viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
  // Hermetic: old builds fetch CDN audio/text through their service worker; a hanging external request would delay activation.
  await context.route(u=>!u.href.startsWith('http://127.0.0.1'),r=>r.abort());page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.clock.install({time:new Date('2027-02-09T08:00:00+04:00')});
   await context.addInitScript(()=>{localStorage.setItem('istiqamah.releaseSeen.2.25.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.24.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.23.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.22.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.1.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.1.1','seen');localStorage.setItem('istiqamah.releaseSeen.2.2.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.3.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.4.0','seen');localStorage.setItem('istiqamah.releaseSeen.2.5.0','seen');});
   await page.goto(base);await page.waitForFunction(()=>!!window.Istiqamah);
   await page.locator('[data-draft="name"]').fill('Upgrade '+label);
   await page.locator('[data-draft="city"]').fill('Dubai');await page.locator('[data-draft="city"]').blur();
   await page.locator('[data-action="skip-wizard"]').click();await page.locator('[data-action="finish-wizard"]').click();
   if(await page.locator('[data-action="ramadan-setup-skip"]').isVisible())await page.locator('[data-action="ramadan-setup-skip"]').click();
   await page.evaluate(label=>{
    const a=Istiqamah,s=a.state,key=a.today(),d=a.getDay();
    d.values[s.habits[0].id]=1;d.journal.well='Family walk — preserve exact bytes '+label;
    d.mood=4;d.stress=2;
    s.debts.push({id:'upgrade-debt',name:'Family loan',total:1000,paid:125,payments:[{date:key,amount:125}]});
    s.words.push({id:'upgrade-word',word:'consistency',meaning:'Steady effort',example:'One step every day'});
    s.children.push({id:'upgrade-child',name:'Maryam',age:'7',reward:'A park visit'});
    d.kids['upgrade-child']={Prayer:true};
    a.getDay(a.offsetDay(key,-1)).journal.well='Yesterday stays unchanged';
    s.tasbih.count=27;s.profile.language=['C','D'].includes(label)?'ar':'en';s.settings.theme=['B','D'].includes(label)?'dark':'light';
    if(s.schemaVersion>=3){const e=a.adhkarLibrary.list('general')[0];s.adhkarPrefs.selected=e.id;s.adhkarPrefs.favorites=[e.id];a.adhkarLibrary.set(e,7,key);a.ramadanService.mode('on');a.ramadanService.update('pages',6);a.ramadanService.update('notFasting',true);}
    else if(s.phase2){
      const e=a.adhkarLibrary.list('general')[0];s.tasbih.selected=e.id;s.phase2.adhkar.favorites=[e.id];
      a.adhkarLibrary.set(e,7,key);
      s.phase2.ramadan.startDate='2027-02-08';s.phase2.ramadan.quran={enabled:true,pages:100,deadline:'2027-03-01',setOn:key};
      a.ramadanService.setEnabled(true);a.ramadanService.ensure(key);d.ramadan.fasting='paused';d.ramadan.reason='Private';d.values['ramadan-quran']=6;
    }else{d.adhkar['morning-1']=2;s.tasbih.selected='morning-1';}
    if(s.schemaVersion===2){a.ramadanService.mode('on');a.ramadanService.update('pages',6);a.ramadanService.update('notFasting',true);}
    a.storage.save();
   },label);
   await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
   await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&!!window.Istiqamah);
   const before=await page.evaluate(()=>localStorage.getItem('istiqamah.v1')),old=JSON.parse(before);
   assert.equal(old.schemaVersion||0,schema);
   root=path.resolve(__dirname,'..');
   // Legacy apps cannot learn new UI while already loaded. Their next online navigation loads the independent bridge.
   await page.reload();await page.locator('#app-update:not([hidden])').waitFor({timeout:30000});
   assert.equal(await page.evaluate(()=>localStorage.getItem('istiqamah.v1')),before);
   fs.mkdirSync(path.resolve(__dirname,'../docs/screenshots/release-2.21.1'),{recursive:true});
   await page.screenshot({path:path.resolve(__dirname,`../docs/screenshots/release-2.21.1/update-${['C','D'].includes(label)?'ar':'en'}-${['B','D'].includes(label)?'dark':'light'}.png`)});
   let navigations=0;page.on('request',req=>{if(req.isNavigationRequest()&&req.frame()===page.mainFrame())navigations++;});
   await page.locator('#app-update button').click();await page.waitForFunction(()=>window.Istiqamah?.state.schemaVersion===4);
   assert.equal(navigations,1);
   const after=await page.evaluate(()=>Istiqamah.state);
   for(const k of Object.keys(old))if(k!=='schemaVersion'){if(k==='days'){for(const [date,d] of Object.entries(old.days))for(const field of Object.keys(d))assert.deepEqual(after.days[date][field],d[field],`archival day ${date}.${field}`);}else assert.deepEqual(after[k],old[k],`archival root ${k}`);}
   assert.equal(await page.evaluate(()=>localStorage.getItem('istiqamah.migration.v4')),before);
   assert.equal(await page.evaluate(()=>Istiqamah.validate(Istiqamah.state)),true);
   const id=after.adhkarPrefs.selected;
   if(label==='B'){assert(after.adhkarPrefs.favorites.includes(id));assert.equal(after.days[Object.keys(old.days).sort().at(-1)].adhkarCounts[id],7);assert.equal(after.ramadanConfig.completion.pages,100);assert(Object.values(after.days).some(d=>d.ramadanV3?.paused));}
   await page.waitForFunction(async()=>!(await caches.keys()).some(k=>k!=='istiqamah-v2-46-0'&&k.startsWith('istiqamah-')));
   await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.Istiqamah?.state.schemaVersion===4&&SOURCE_DATA.adhkar.length===50);
   assert.equal(await page.evaluate(()=>Istiqamah.state.profile.name),'Upgrade '+label);
   assert.deepEqual(errors,[]);
  }finally{await context.close();await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
 });
};
