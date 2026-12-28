'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const langs = 'en ar ur ml hi ta bn id tr'.split(' ');
const guides = { wudu:6, salah:13, umrah:7, hajj:16 };
const output = 'docs/screenshots/release-2.26.0';
const source = fs.readFileSync('namaskaram_and_hajj_umra_full_book_9_languages.txt');
const sw = fs.readFileSync('sw.js','utf8');
const temp = fs.mkdtempSync(require('node:os').tmpdir() + '/book-');
const packs = {};
for (const path of ['js/data/pray-guide.js','js/data/hajj-umrah.js','js/ui/guides.js','data/guides','assets/guides','tests/guides-2.25.0.cjs']) {
  assert(!fs.existsSync(path), path);
  assert(!sw.includes('./' + path + (path.includes('.') ? '' : '/')), path);
}
try {
  execFileSync(process.execPath, ['tools/parse-full-book-9lang.mjs', temp]);
  let text = '';
  for (const lang of langs) {
    const file = 'data/guides-v2/' + lang + '.json';
    assert(sw.includes('./' + file));
    const json = fs.readFileSync(file,'utf8');
    assert.equal(json, fs.readFileSync(temp + '/' + lang + '.json','utf8'));
    const pack = packs[lang] = JSON.parse(json);
    assert.equal(pack.language,lang);
    assert(pack.wudu[0].paragraphs.join('').includes('[' + lang.toUpperCase() + ']'));
    assert(!pack.hajj[0].paragraphs[0].startsWith('*'));
    assert.equal(pack.hajj[0].paragraphs[1].trim(), '****************');
    for (const [key, size] of Object.entries(guides)) {
      assert.equal(pack[key].length,size);
      for (const topic of pack[key]) {
        assert(topic.paragraphs.length && topic.paragraphs.every(x => x.trim()));
        text += topic.paragraphs.join('');
      }
    }
  }
  assert(Buffer.from(text).equals(source), 'Exact reconstruction of the entire UTF-8 book');
  console.log('PASS 378 topics, all ' + source.length + ' bytes identical');
} finally { fs.rmSync(temp,{recursive:true}); }
for (const name of fs.readdirSync('assets/guides-3d')) assert(sw.includes('./assets/guides-3d/' + name));

const server = spawn('python3',['-m','http.server','8816','--bind','127.0.0.1'],{stdio:'ignore'});
// 2.46.0: only the typed rules are left out on the page; every word stays.
const shown = (x) => x.trimEnd().split('\n').filter(l => !/^\s*[=#*_-]{4,}\s*$/.test(l)).map(l => l.replace(/^={3,}\s*|\s*={3,}$/g, '')).join('\n');
(async () => {
  let browser;
  try {
    fs.mkdirSync(output,{recursive:true});
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
    const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => localStorage.setItem('istiqamah.releaseSeen.2.46.0','seen'));
    await p.goto('http://127.0.0.1:8816');
    await p.locator('[data-action="skip-wizard"]').click();
    await p.locator('[data-action="finish-wizard"]').click();
    await p.evaluate(async () => { await navigator.serviceWorker.ready; });
    await p.reload();
    await p.waitForSelector('.quick-jump-row');
    await context.setOffline(true);
    assert(await p.evaluate(async () => {
      const cache = await caches.open('istiqamah-v2-46-0');
      return (await cache.match('./assets/guides-3d/itidal.webp'))?.ok &&
        (await cache.match('./assets/guides-3d/standing.webp'))?.ok;
    }), 'Both Salah poses are precached');
    const shot = name => p.screenshot({path:output+'/'+name+'.png',animations:'disabled'});
    for (const key of Object.keys(guides)) {
      const tile = p.locator('.quick-jump-btn[data-feature="'+key+'"]');
      assert(await tile.locator('svg').evaluate(el=>getComputedStyle(el).backgroundImage.includes('rgb(29, 90, 67)') && getComputedStyle(el).borderRadius === '16px' && getComputedStyle(el).borderColor === 'rgb(18, 63, 46)'));
      await tile.click();
      await p.waitForSelector('.book-reader [data-chapter="0"]');
      await p.goBack();
      await p.waitForSelector('.quick-jump-row');
    }
    await p.locator('.dock-pill [data-id="tools"]').click();
    await p.waitForSelector('.worship-bento');
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await shot('worship');
    for (const [key,i] of Object.entries({wudu:1,salah:9,umrah:4,hajj:4})) {
      const tile = p.locator('.worship-bento [data-id="'+key+'"]');
      assert(await tile.locator('.tile-art').isVisible()); // 2.39.0
      await tile.click();
      const pill = n => p.locator('.book-pills [data-topic="'+n+'"]');
      await pill(i).click();
      if (key === 'salah') await p.locator('.book-art').evaluate(el=>el.decode()); else assert(await p.locator('.book-scene .tile-art').isVisible()); // 2.46.0
      assert.equal(await p.locator('[data-chapter]').count(),1);
      assert(await p.locator('[data-chapter="'+i+'"]').evaluate(el=>el.getBoundingClientRect().top < 260 && scrollY === 0));
      await shot(key);
      if (key === 'wudu') {
        assert.equal(await p.locator('.wash-step').count(),9);
        await p.locator('.wash-step input').first().check();
        const copy = p.locator('[data-book-copy]').first();
        await copy.click();
        assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),packs.en.wudu[1].paragraphs[0].trimEnd());
      }
      await p.locator('article header [data-book-check]').check();
      await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      assert((await p.locator('.book-pills').boundingBox()).y < 100);
      await pill(i+1).click();
      await p.waitForSelector('[data-chapter="'+(i+1)+'"]');
      await p.evaluate(async () => (await import('./js/navigation.js?v=2.46.0')).navigateBack());
      await p.waitForSelector('[data-chapter="'+i+'"]');
      assert(await p.locator('article header [data-book-check]').isChecked());
      if (key === 'wudu') assert(await p.locator('.wash-step input').first().isChecked());
      await p.goBack();
      await p.waitForSelector('[data-chapter="0"]');
      await p.goBack();
      await p.waitForSelector('.worship-bento');
    }
    for (const lang of langs) {
      await p.evaluate(async lang=>{
        const {session}=await import('./js/session.js?v=2.46.0');
        const {loadTranslations}=await import('./js/i18n.js?v=2.46.0');
        await loadTranslations(lang);
        session.lang=lang;
        session.state.profile.language=lang;
        session.state.settings.theme=['ar','ur','ta'].includes(lang)?'dark':'light';
        Istiqamah.render();
      },lang);
      for (const key of Object.keys(guides)) {
        await p.locator('.worship-bento [data-id="'+key+'"]').click();
        await p.waitForSelector('.book-pills');
        if (key === 'salah') {
          // Check Qiyam, Rising & I’tidal, then return to folded hands while offline.
          for (const [index, pose] of [[1,'standing'], [5,'itidal'], [2,'standing']]) {
            await p.locator(`.book-pills [data-topic="${index}"]`).click();
            const art = p.locator(`[data-chapter="${index}"] .book-art`);
            assert.equal(await art.getAttribute('src'), `assets/guides-3d/${pose}.webp`, lang);
            await art.evaluate(img => img.decode());
            assert(await art.isVisible(), lang + ' ' + pose);
            if (pose === 'itidal' && lang === 'en') await p.screenshot({path:'docs/screenshots/release-2.27.0/itidal.png', animations:'disabled'});
          }
          console.log('PASS offline Qiyam and I’tidal images', lang);
        }
        const content = await p.evaluate(()=>{
          const all=[];
          for (const button of document.querySelectorAll('.book-pills button')) {
            const index=Number(button.dataset.topic);
            document.querySelector('.book-pills [data-topic="'+index+'"]').click();
            if (document.documentElement.scrollWidth>innerWidth) throw Error('overflow');
            if (index<0) {
              if(document.querySelectorAll('[data-chapter]').length<2) throw Error('All');
              continue;
            }
            const chapter=document.querySelector('[data-chapter="'+index+'"]');
            all.push([...chapter.querySelectorAll('.book-text')].map(el=>el.textContent));
          }
          return all;
        });
        assert.deepEqual(content,packs[lang][key].map(t=>t.paragraphs.map(shown).filter(x=>x.trim())));
        await p.locator('.dock-pill [data-id="tools"]').click();
      }
      console.log('PASS offline rendered text and topic isolation',lang);
    }
    assert.deepEqual(errors,[]);
  } finally { server.kill(); await browser?.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
