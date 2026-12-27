// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const BUILTIN_EN=Object.freeze({
 home:'Home',new:'New',open:'Open',recent:'Recent',browse:'Browse',
 blankDoc:'New document',blankBook:'New spreadsheet',blankSlide:'New presentation',
 options:'Settings',help:'Help',about:'About',close:'Close',cancel:'Cancel',
 file:'File',edit:'Edit',view:'View',window:'Window',quit:'Quit',
 save:'Save',saveAs:'Save As',pdf:'Export PDF',print:'Print',
 name:'Name',modified:'Modified',clearRecents:'Clear recent',removeRecent:'Remove from recent',
 noRecent:'No recent documents yet. Create a document or open a file from your computer.',
 untitled:'Untitled',newDocument:'New document',readOnlySuffix:'Read-only',
 privacy:'Private & offline-first · Documents stay on your computer · KovynOffice by Praneeth Reddy',
 error:'KovynOffice could not complete the operation.',
 opClose:'Close',opPreparing:'Preparing…',
 fontAsk:'Allow KovynOffice to use fonts installed on your computer?',
 fontDetail:'Fonts stay local on your device and are never uploaded.',
 lockedMessage:'"{name}" appears to be open in another application. Open a read-only copy?',
 tabSaveWaitTimeout:'Saving is still in progress. Please wait before closing this tab.'
});
function match(preferred,supported){
 for(let language of preferred){
  language=String(language).toLowerCase().replaceAll('_','-');
  if(/^(zh-hant|zh-tw|zh-hk)(-|$)/.test(language))language='zh-tw';
  else if(/^zh(-|$)/.test(language))language='zh';
  else if(/^pt-pt(-|$)/.test(language))language='pt-pt';
  else if(/^pt(-|$)/.test(language))language='pt';
  else if(/^sr-cyrl(-|$)/.test(language))language='sr-cyrl';
  else if(/^sr(-|$)/.test(language))language='sr';
  else if(/^(nb|nn)(-|$)/.test(language))language='no';
  for(const candidate of [language,language.split('-')[0]])if(supported.includes(candidate))return candidate;
 }
 return null;
}
function choose(preferred,supported){return match(preferred,supported)||'en';}
// #108: the OS regional format (e.g. fr-CH) as an editor region name "ll[-Ssss]-CC"; undefined without a country.
function region(value){
 const parts=String(value||'').replace(/[.@].*$/,'').replaceAll('_','-').split('-').filter(Boolean);
 if(!/^[a-z]{2,3}$/i.test(parts[0]||''))return undefined;
 const out=[parts[0].toLowerCase()];let i=1;
 if(/^[a-z]{4}$/i.test(parts[i]||'')){out.push(parts[i][0].toUpperCase()+parts[i].slice(1).toLowerCase());i++;}
 if(!/^([a-z]{2}|[0-9]{3})$/i.test(parts[i]||''))return undefined;
 out.push(parts[i].toUpperCase());
 return out.join('-');
}
async function load(assets,preferred,display){
 const home=path.join(assets,'desktop-home');
 let supported,strings;
 try{
  supported=JSON.parse(await fs.readFile(path.join(home,'locales.json'),'utf8'));
  if(display)preferred=require('./display-language.cjs').preferred({...display,system:preferred,supported});
  const language=choose(preferred,supported);
  strings=JSON.parse(await fs.readFile(path.join(home,'i18n',language+'.json'),'utf8'));
  const safety=require('./save-messages.cjs');
  strings.saveRestoreUncertain||=safety[language]||safety.en;
  return {language,strings,supported};
 }catch(error){
  if(error?.code!=='ENOENT')throw error;
  const safety=require('./save-messages.cjs');
  return {language:'en',strings:{...BUILTIN_EN,saveRestoreUncertain:safety.en},supported:['en']};
 }
}
module.exports={match,choose,region,load,BUILTIN_EN};
