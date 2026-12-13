/* Independent recovery and update bridge: deliberately has no app-module imports. */
(() => {
  const version='2.25.0',key='istiqamah.v1';
  const recovery=document.querySelector('#boot-recovery'),banner=document.querySelector('#app-update');
  const messages={en:['A new version of Istiqamah is ready — Update now','Update now'],ar:['إصدار جديد من استقامة جاهز — حدّث الآن','حدّث الآن'],ur:['استقامہ کا نیا ورژن تیار ہے — ابھی اپ ڈیٹ کریں','ابھی اپ ڈیٹ کریں'],ml:['ഇസ്തിഖാമയുടെ പുതിയ പതിപ്പ് തയ്യാറാണ് — ഇപ്പോൾ പുതുക്കുക','ഇപ്പോൾ പുതുക്കുക'],hi:['इस्तिक़ामह का नया संस्करण तैयार है — अभी अपडेट करें','अभी अपडेट करें'],ta:['இஸ்திகாமாவின் புதிய பதிப்பு தயாராக உள்ளது — இப்போது புதுப்பிக்கவும்','இப்போது புதுப்பிக்கவும்'],bn:['ইস্তিকামাহ-এর নতুন সংস্করণ প্রস্তুত — এখনই আপডেট করুন','এখনই আপডেট করুন'],id:['Versi baru Istiqamah telah siap — Perbarui sekarang','Perbarui sekarang'],tr:['Istiqamah yeni sürümü hazır — Şimdi güncelle','Şimdi güncelle']};
  let lang='en';try{const saved=JSON.parse(localStorage.getItem(key));lang=saved?.profile?.language||'en';document.documentElement.dataset.theme=saved?.settings?.theme==='dark'?'dark':'light';}catch{}
  document.documentElement.lang=lang;document.documentElement.dir=['ar','ur'].includes(lang)?'rtl':'ltr';
  const wait={en:'Keep this page open while the update is cached. Your saved records are unchanged.',ar:'أبقِ هذه الصفحة مفتوحة أثناء حفظ التحديث. سجلاتك المحفوظة لم تتغير.',ur:'اپ ڈیٹ محفوظ ہونے تک صفحہ کھلا رکھیں۔ آپ کے ریکارڈ تبدیل نہیں ہوئے۔',ml:'പുതുക്കൽ സൂക്ഷിക്കുന്നതുവരെ ഈ പേജ് തുറന്നുവയ്ക്കുക. നിങ്ങളുടെ രേഖകൾ മാറിയിട്ടില്ല.',hi:'अपडेट सहेजने तक यह पेज खुला रखें। आपके रिकॉर्ड बदले नहीं हैं।',ta:'புதுப்பிப்பு சேமிக்கப்படும் வரை இந்தப் பக்கத்தைத் திறந்து வைத்திருங்கள். உங்கள் பதிவுகள் மாறவில்லை.',bn:'আপডেট সংরক্ষণ না হওয়া পর্যন্ত এই পৃষ্ঠাটি খোলা রাখুন। আপনার রেকর্ড অপরিবর্তিত রয়েছে।',id:'Biarkan halaman ini terbuka saat pembaruan disimpan. Catatan Anda tidak berubah.',tr:'Güncelleme önbelleğe alınırken bu sayfayı açık tutun. Kayıtlı verileriniz değişmedi.'};
  document.querySelector('#boot-wait-text').textContent=wait[lang]||wait.en;
  const words=messages[lang]||messages.en;banner.querySelector('span').textContent=words[0];banner.querySelector('button').textContent=words[1];banner.dir=['ar','ur'].includes(lang)?'rtl':'ltr';
  const exportRaw=()=>{const raw={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);raw[k]=localStorage.getItem(k);}if(window.Capacitor?.isNativePlatform?.()){window.IstiqamahExportText('istiqamah-raw-localStorage.json',JSON.stringify(raw,null,2)).catch(()=>{document.querySelector('#boot-error').textContent='Could not share backup. Check available storage.';});return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(raw,null,2)],{type:'application/json'}));a.download='istiqamah-raw-localStorage.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
  document.querySelector('#boot-export').onclick=exportRaw;
  document.querySelector('#boot-restore').onclick=async()=>{
    try {
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('istiqamah-safety',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const copies=await new Promise((resolve,reject)=>{const t=db.transaction('daily','readonly'),r=t.objectStore('daily').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const localDate=new Date().toLocaleDateString('en-CA'),copy=copies.filter(c=>c.date<localDate).sort((a,b)=>b.date.localeCompare(a.date))[0];
      if(!copy)throw Error('No earlier daily copy is available. Export the raw data before troubleshooting.');
      const raw=localStorage.getItem(key),backup='istiqamah.recovery.'+Date.now();
      if(raw!==null){localStorage.setItem(backup,raw);if(localStorage.getItem(backup)!==raw)throw Error('Safety backup failed.');}
      JSON.parse(copy.data);
      if(localStorage.getItem(key)!==raw)throw Error('Another tab changed your records.');
      localStorage.setItem(key,copy.data);location.reload();
    }catch(e){document.querySelector('#boot-error').textContent=e.message;}
  };
  let requested=false,reloaded=false,reg;
  // A page already controlled by this version has finished any requested update.
  if(navigator.serviceWorker?.controller?.scriptURL.includes('v='+version))sessionStorage.removeItem('istiqamah.updateRequested');
  // Ask the newest waiting worker to activate, and ask again if it has not taken control
  // shortly after (a waiting worker can be swapped by a concurrent update check).
  // Only this release's worker counts: an old page can leave a copy waiting under its old URL.
  const ours=w=>w&&w.scriptURL.includes('v='+version)?w:null;
  const skipWaiting=(registration,tries=0)=>{
    const target=ours((reg||registration)?.waiting);
    target?.postMessage({type:'SKIP_WAITING'});
    if(tries<5)setTimeout(()=>{if(!reloaded && ours((reg||registration)?.waiting))skipWaiting(registration,tries+1);},1500);
  };
  const showUpdate=registration=>{
    if(!ours(registration.waiting) || !registration.active || !navigator.serviceWorker.controller)return;
    // An update the user already asked for finishes as soon as this release is ready.
    if(requested||sessionStorage.getItem('istiqamah.updateRequested')===version){requested=true;skipWaiting(registration);}
    banner.hidden=false;
    banner.querySelector('button').onclick=async()=>{
      // Updating is always an explicit choice. Commit a focused journal field first.
      const field=document.activeElement;
      if(field?.matches('input,textarea,select'))field.dispatchEvent(new Event('change',{bubbles:true}));
      if(window.Istiqamah && !window.Istiqamah.storage.save())return;
      requested=true;sessionStorage.setItem('istiqamah.updateRequested',version);
      skipWaiting(registration);
    };
  };
  navigator.serviceWorker?.addEventListener('controllerchange',()=>{
    if(!reg?.waiting)banner.hidden=true;
    if((requested||sessionStorage.getItem('istiqamah.updateRequested')===version)&&!reloaded){reloaded=true;location.reload();}
  });
  window.IstiqamahCheckUpdate=async()=>{if(reg){await reg.update();showUpdate(reg);}};
  async function start(){
    const native=!!window.Capacitor?.isNativePlatform?.();
    if(native){try{await import('./native-plugins.js');window.IstiqamahExportText=async(name,text)=>(await import('./native-platform.js?v=2.25.0')).shareBackup(name,text);}catch(e){recovery.hidden=false;document.querySelector('#boot-error').textContent='Android plugins could not load. Your records are unchanged.';return;}}
    let old=false;
    if(!native && 'serviceWorker' in navigator && location.protocol!=='file:'){
      old=!!navigator.serviceWorker.controller&&!navigator.serviceWorker.controller.scriptURL.includes('v='+version);
      try{
        reg=await navigator.serviceWorker.register('./sw.js?v='+version,{updateViaCache:'none'});
        reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed')showUpdate(reg);if(w.state==='redundant' && old){recovery.hidden=false;document.querySelector('#boot-error').textContent='The update could not be cached. Reconnect and reload. Your records remain exportable.';}});});
        const pending=sessionStorage.getItem('istiqamah.updateRequested')===version;
        if(pending && ours(reg.waiting)){requested=true;skipWaiting(reg);}
        showUpdate(reg);if(!ours(reg.waiting)&&!reg.installing)reg.update().catch(()=>{});
      }catch(e){if(old){recovery.hidden=false;document.querySelector('#boot-error').textContent='Update could not be cached. Reconnect and reload; your data is unchanged.';return;}}
    }
    if(old){document.documentElement.dataset.bootWait='true';document.querySelector('#boot-wait').hidden=false;return;}
    try{await import('./app.js?v=2.25.0');recovery.hidden=true;}
    catch(e){recovery.hidden=false;document.querySelector('#boot-error').textContent='The app could not start. Your saved records remain on this device. '+e.message;}
  }
  start();
})();

/* 2.21.0 phone chrome: the header frosts once the page scrolls, and the browser/status-bar
   colour follows the theme's --chrome token. */
(() => {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const frost = () => document.querySelector('.topbar')?.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', frost, { passive: true });
  const sync = () => { if (!meta) return; const cs = getComputedStyle(root); const c = ((root.dataset.page === 'today' && cs.getPropertyValue('--sky-top')) || cs.getPropertyValue('--chrome') || cs.getPropertyValue('--bg')).trim(); if (c && meta.content !== c) meta.content = c; };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-sky', 'data-page'] });
  // The app re-renders the header inside <main>; keep the frosted state on the new one.
  const watchMain = () => { const m = document.querySelector('main'); if (m) new MutationObserver(frost).observe(m, { childList: true }); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', watchMain, { once: true }); else watchMain();
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', sync, { once: true }); else sync();
})();
