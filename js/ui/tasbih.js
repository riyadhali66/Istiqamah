import { adhkarLibrary as library } from '../adhkar-library.js?v=2.46.0';
import { getDay } from '../records.js?v=2.46.0';
import { today } from '../dates.js?v=2.46.0';
import { session } from '../session.js?v=2.46.0';
import { t } from '../i18n.js?v=2.46.0';
import { esc } from '../utils.js?v=2.46.0';
import { stageInfo, stageMarkup } from './tasbih-stage.js?v=2.46.0';
import { translationBlock, translationToggle } from '../translation-pref.js?v=2.46.0';
import { countNote, noteKind } from '../count-note.js?v=2.46.0';
import { activeCounter, mineMode, tally } from '../counters.js?v=2.46.0';
import { counterReading, counterFormOpen } from './counters.js?v=2.46.0';
import { volumeButton } from '../volume-count.js?v=2.46.0';
import { ambientFor, progressFor } from '../dhikr-model.js?v=2.46.0';
import { beadsLit } from './tasbih-stage.js?v=2.46.0';
import './dhikr-picker.js?v=2.46.0';
export function earlierProgress(key=today()) {
 const old=getDay(key).earlierAdhkar || {};
 return Object.entries(old).some(([,n])=>n>0)?`<details class="card"><summary>${t('Earlier counter progress')}</summary><p>${t('Earlier entries are kept unchanged; some source entries differ.')}</p>${Object.entries(old).filter(([,n])=>n>0).map(([id,n])=>{const e=library.archive[id];return `<article><strong>${esc(id)}: ${n}${(session.state.adhkarPrefs.earlierFavorites || []).includes(id)?" ★":""}</strong>${e?`<p class="quote" lang="ar" dir="rtl">${esc(e.text)}</p><p>${esc(e.reference)} · Azkar DB</p>`:''}</article>`;}).join('')}</details>`:'';
}
// Tasbih (2.12.0): Dhikr | Free modes, a compact reading card, the animated stage with 12
// beads, and Undo / Reset / Screen on. Guided counts are the daily adhkar counts; the free
// counter keeps its own count. Both survive reload.
const GUIDED_KEY = 'istiqamah.tasbihGuided';
export function lastGuided() { try { return localStorage.getItem(GUIDED_KEY) || ''; } catch { return ''; } }
export function rememberGuided(id) { try { if (id) localStorage.setItem(GUIDED_KEY, id); } catch {} }
const nf = (n) => new Intl.NumberFormat(session.lang === 'ar' ? 'ar-EG' : session.lang, { useGrouping: false }).format(n);
// 2.46.0: an own counter keeps counting past its goal; the ring stays full.
function ownInfo(c,n) {
 const pr=progressFor(n,c.target);
 return { key:'mine-'+c.id, guided:true, n, theme:'simple', palette:ambientFor({category:'general'}), ring:pr.ring, scene:pr.scene, done:pr.done, round:false, beads:beadsLit(n,c.target) };
}
function view_tasbih() {
 const mine=mineMode(),own=activeCounter();
 const p=session.state.adhkarPrefs,e=library.selected(),unmatched=!!p.selected&&!e,old=unmatched?library.archive[p.selected]:null,n=own?tally(own.id):e?library.count(e):unmatched?(getDay(today()).earlierAdhkar[p.selected] || 0):session.state.tasbih.count,goal=own?own.target:e?library.target(e):unmatched?null:session.state.tasbih.goal;
 const guided=!!p.selected;
 if(e) rememberGuided(e.id);
 const done=!!(e&&goal&&n>=goal), taps=session.tasbihTaps||0;
 const mode=`<div class="tasbih-top"><div class="seg" role="tablist" aria-label="${t('Counter mode')}" style="--i:${guided?0:mine?2:1}"><span class="seg-ind" aria-hidden="true"></span><button role="tab" data-tasbih-mode="dhikr" aria-selected="${guided}">${t('Dhikr')}</button><button role="tab" data-tasbih-mode="free" aria-selected="${!guided&&!mine}">${t('Free')}</button><button role="tab" data-tasbih-mode="mine" aria-selected="${mine}">${t('Mine')}</button></div></div>`;
 const reading=mine?counterReading():e?`<article class="tasbih-reading${session.tasbihOpen?' open':''}" id="tasbih-reading"><div class="row between reading-head"><button type="button" class="badge badge-btn" data-picker-open aria-haspopup="dialog" aria-label="${t('Choose dhikr')}: ${esc(t(e.categoryLabel))}">${esc(t(e.categoryLabel))}${e.count?` · <bdi dir="ltr">${nf(e.count)}×</bdi>`:''}</button><div class="row"><button class="iconbtn fav-star" data-action="dhikr-favorite" aria-pressed="${p.favorites.includes(e.id)}" aria-label="${t(p.favorites.includes(e.id)?'Remove favorite':'Add favorite')}">${p.favorites.includes(e.id)?'★':'☆'}</button><button class="linkbtn" data-tasbih-change data-picker-open aria-haspopup="dialog">${t('Change')}</button></div></div><h2 id="tasbih-title" class="sr-only">${esc(t(e.categoryLabel||'Tasbih'))}</h2><p class="quote reading-ar" lang="ar" dir="rtl">${esc(e.text)}</p>${translationBlock(e,'reading-tr')}<div class="reading-more" id="reading-more" ${session.tasbihOpen?'':'hidden'}>${translationToggle()}<p class="source" lang="ar" dir="rtl">${esc(e.reference||t('Reference not supplied by source'))}</p><p class="subtle">${esc(e.provenance.dataset)} · ${e.provenance.dataset==='Seen Arabic'?'MIT':t('Reuse permission in source README')}</p>${e.base?`<p class="subtle">${t('Selection, order and counts: A Summary of the Authentic Morning & Evening Adhkar (Shaykh Abdul Aziz At-Tarefe).')}</p>`:''}${e.category==='tarefe-night'?`<p class="when-note">☾ ${t('Recited after sunset')}</p>`:''}</div><div class="row between reading-foot"><button class="linkbtn" data-tasbih-expand aria-expanded="${!!session.tasbihOpen}" aria-controls="reading-more">${t(session.tasbihOpen?'Show less':'Show all')}</button><div class="row"><button class="iconbtn" data-dhikr-open="${esc(e.id)}" aria-label="${t('Open counter')}">⤢</button><button class="iconbtn" data-action="tasbih-previous" aria-label="${t('Previous dhikr')}">‹</button>${done?'':`<button class="iconbtn" data-action="tasbih-next" aria-label="${t('Next dhikr')}">›</button>`}</div></div>${noteKind(e)==='none'?'':countNote(e)}${!e.count?`<label class="personal-goal">${t('Personal counting goal')}<input id="dhikr-personal-target" type="number" min="1" max="10000" value="${goal||''}"></label>${noteKind(e)==='own'?'':`<p class="subtle">${t('No prescribed repetition count supplied by source.')}</p>`}`:''}</article>`
  :unmatched?`<article class="tasbih-reading"><h2 id="tasbih-title">${t('Earlier counter progress')}: ${n}</h2><p>${t('Earlier entries are kept unchanged; some source entries differ.')}</p>${old?`<p class="quote" lang="ar" dir="rtl">${esc(old.text)}</p><p>${esc(old.reference)} · Azkar DB</p>`:''}<button class="btn secondary section-gap" data-picker-open aria-haspopup="dialog">${t('Choose dhikr')}</button></article>`
  :`<article class="tasbih-reading free"><h2 id="tasbih-title">${t('Free counter')}</h2><p class="muted">${t('Count anything you like. A soft pulse marks 33, 66 and 100.')}</p><button class="btn secondary section-gap" data-picker-open aria-haspopup="dialog">${t('Choose dhikr')}</button></article>`;
 const hint=taps<2&&!done&&!unmatched?`<p class="tap-hint" id="tap-hint">${t('Tap the ring to count')}</p>`:'';
 const complete=done?`<div class="tasbih-complete" role="status"><p><strong>${t('Alhamdulillah — target complete')}</strong></p><button class="btn" data-action="tasbih-next">${t('Next dhikr')} →</button></div>`:'';
 const confirm=session.tasbihConfirmReset?`<div class="reset-confirm" role="alertdialog" aria-label="${t('Reset counter')}"><span>${t('Reset this count to zero?')}</span><button class="btn danger" data-action="tasbih-reset">${t('Reset')}</button><button class="btn secondary" data-tasbih-cancel>${t('Cancel')}</button></div>`:'';
 const util=`<div class="tasbih-utils"><button class="util" data-action="tasbih-undo" ${n>0&&!unmatched?'':'disabled'}><span aria-hidden="true">↶</span><small>${t('Undo')}</small></button><button class="util" ${n>5?'data-tasbih-askreset':'data-action="tasbih-reset"'} ${unmatched||!n?'disabled':''}><span aria-hidden="true">↺</span><small>${t('Reset')}</small></button><button class="util" data-tasbih-wake aria-pressed="false"><span aria-hidden="true">☀</span><small>${t('Screen on')}</small></button>${volumeButton()}</div>${confirm}`;
 const free=!guided&&!mine?`<div class="card free-more"><span class="eyebrow">${t('Free counter')}</span><div class="row wrap section-gap"><button class="btn secondary" data-action="tasbih-goal" data-value="33" aria-pressed="${session.state.tasbih.goal===33}">33</button><button class="btn secondary" data-action="tasbih-goal" data-value="100" aria-pressed="${session.state.tasbih.goal===100}">100</button></div><label for="tasbih-link">${t('Linked habit')} · ${t('Optional')}</label><select id="tasbih-link"><option value="">${t('Optional')}</option>${session.state.habits.filter(h=>h.category==='Faith'&&!h.prayer).map(h=>`<option value="${esc(h.id)}" ${session.state.tasbih.link===h.id?'selected':''}>${esc(t(h.label))}</option>`).join('')}</select><small class="subtle">${t('The linked habit is marked done each time you reach your goal.')}</small></div>`:'';
 const btn=`<button class="tasbih-button" data-action="tasbih" aria-label="${t('Tasbih')}: ${n}${goal&&(guided||own)?` / ${goal}`:''}" ${unmatched||done?'disabled':''}>${n}</button>`;
 return `<section class="tasbih-screen" aria-labelledby="tasbih-title">${mode}${reading}${mine&&counterFormOpen()?'':`${stageMarkup(own?ownInfo(own,n):stageInfo(e,n,goal,guided),btn)}${hint}${complete}${util}`}<p class="privacy">${t('Saved on this device')} · ${today()}</p></section>${free}${earlierProgress()}`;
}
export { view_tasbih };
