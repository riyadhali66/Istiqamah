import { session } from './session.js?v=2.8.0';
import { t } from './i18n.js?v=2.8.0';
import { esc } from './utils.js?v=2.8.0';
let dismissed=false;
export function releaseNotes(){
 if(dismissed || !session.state.onboarded || session.storageError || localStorage.getItem('istiqamah.releaseSeen.2.8.0'))return;
 if(document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;
 let sheet=document.querySelector('#release-notes');
 if(!sheet){sheet=document.createElement('dialog');sheet.id='release-notes';sheet.setAttribute('aria-labelledby','release-title');document.body.append(sheet);}
 sheet.innerHTML=`<h2 id="release-title">${esc(t("What's new in 2.8.0"))}</h2><p>${esc(t("New Feeling check-in on Today: choose how you feel and how strongly, add a reason if you like, and get a verse from the Quran and a dhikr to start in the counter. Duas and adhkar now have search (English or Arabic, with or without harakat), clear translations you can hide, and a Play button. Everything stays on this device."))}</p><button class="btn" id="release-dismiss">${esc(t('Continue'))}</button>`;
 const dismiss=()=>{dismissed=true;try{localStorage.setItem('istiqamah.releaseSeen.2.8.0','seen');sheet.close();}catch{sheet.close();}};
 sheet.querySelector('button').onclick=dismiss;sheet.oncancel=e=>{e.preventDefault();dismiss();};sheet.showModal();
}
