// SPDX-License-Identifier: AGPL-3.0-only
// Use the shared web home stylesheet, Fluent sprite and approved template previews.
(() => {
'use strict';
const base='/example/local-assets/desktop-home/';
function render(container,info,actions,view='home'){
 const doc=container.ownerDocument,t=key=>info.strings[key],element=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 const icon=name=>{const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),use=doc.createElementNS(svg.namespaceURI,'use');svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');use.setAttribute('href',base+'icons.svg#i-'+name);svg.append(use);return svg};
 const button=(label,fn,cls='btn')=>{const b=element('button',cls,label);b.type='button';b.onclick=fn;return b};
 container.replaceChildren();container.classList.add('eo-desktop-page');window.EOHomeTheme?.bind(container);
 const layout=element('div',info.embedded?'desktop-home-content':'layout'),rail=element('nav','rail');rail.setAttribute('aria-label',t('home'));
 for(const [name,symbol] of [['home','home'],['new','add'],['open','open']]){
  const b=button('',()=>render(container,info,actions,name),'rail-item');b.append(icon(symbol),element('span','',t(name)));b.dataset.view=name;if(name===view)b.setAttribute('aria-current','page');rail.append(b);
 }
 if(!info.embedded){
  const application=element('div','rail-actions');
  for(const [label,command]of [['options','settings'],['help','help'],['about','about']]){
   const b=button(t(label),()=>actions(command),'rail-item');b.dataset.action=command;application.append(b);
  }
  rail.append(application);layout.append(rail);
 }
 const main=element('main');main.append(element('h1','section-title',t(view)));layout.append(main);container.append(layout);
 if(view!=='open'){
  const section=element('section','start'),tiles=element('div','tiles');
  for(const [format,type,key] of [['docx','word','blankDoc'],['xlsx','cell','blankBook'],['pptx','slide','blankSlide']]){
   const tile=button('',()=>actions('new',format),'tile tile-blank');tile.dataset.new=format;
   const thumb=element('span','thumb thumb-'+type),sheet=element('span','sheet');thumb.setAttribute('aria-hidden','true');thumb.append(sheet);
   tile.append(thumb,element('span','tile-label',t(key)));tiles.append(tile);
  }
  for(const template of info.templates){
   const tile=button('',()=>actions('template',template.id),'tile tile-template'),thumb=element('span','thumb thumb-image'),img=element('img');img.src=base+'templates/'+template.thumb;img.alt='';thumb.append(img);
   tile.append(thumb,element('span','tile-label',template.title||t(template.titleKey)));tile.dataset.template=template.id;tiles.append(tile);
  }
  section.append(tiles);main.append(section);
 }
 const recent=element('section','recent'),head=element('div','recent-head');head.append(element('h2','section-title',t('recent')),element('span','recent-fill'),button(t('browse'),()=>actions('open')));
 if(info.recents.length){const clear=button(t('clearRecents'),()=>actions('recents-clear'),'recent-clear');clear.setAttribute('title',t('clearRecents'));clear.setAttribute('aria-label',t('clearRecents'));head.append(clear);}
 recent.append(head);
 if(view==='open'){
  const drop=button('',()=>actions('open'),'dropzone');
  drop.setAttribute('role','button');drop.setAttribute('aria-label',t('browse'));
  drop.append(icon('open'),element('span','btn btn-primary',t('browse')));main.append(drop);
 }
 const table=element('table','files'),thead=element('thead'),tr=element('tr');for(const [text,cls] of [[t('name'),''],[t('modified'),'c-mod'],['','c-act']]){const th=element('th',cls,text);if(!text)th.setAttribute('aria-hidden','true');tr.append(th)}thead.append(tr);table.append(thead);
 const tbody=element('tbody');
 for(const item of info.recents){
  const row=element('tr'),cell=element('td','c-name'),b=button('',()=>actions('recent',item.id),'file-link');
  const type=/\.pdf$/i.test(item.name)?'pdf':/\.(xlsx|xls|ods|csv|xltx|xlsm)$/i.test(item.name)?'cell':/\.(pptx|ppt|odp|potx|ppsx)$/i.test(item.name)?'slide':'word',symbol=icon(type);symbol.classList.add('t-'+type);
  const label=element('span'),name=element('span','file-name'),where=element('span','file-where');
  name.append(element('bdi','',item.name));where.append(element('bdi','',item.folder));label.append(name,where);b.append(symbol,label);cell.append(b);row.append(cell);
  const remove=button('×',()=>actions('recent-remove',item.id),'recent-remove');remove.setAttribute('title',t('removeRecent'));remove.setAttribute('aria-label',t('removeRecent'));
  const date=item.modified?new Intl.DateTimeFormat(info.language,{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.modified)):'—';row.append(element('td','c-date c-mod',date));const removeCell=element('td','c-remove c-act');removeCell.append(remove);row.append(removeCell);tbody.append(row);
 }
 table.append(tbody);if(info.recents.length)recent.append(table);else recent.append(element('p','recent-empty',t('noRecent')));main.append(recent);
 const extras=element('section','kv-home-extras');
 const extrasHead=element('div','recent-head');
 extrasHead.append(element('h2','section-title','Starter Templates'),element('span','recent-fill'));
 const searchInput=element('input','kv-field');searchInput.type='search';searchInput.placeholder='Search recent files & templates…';searchInput.style.maxWidth='260px';
 searchInput.oninput=()=>{
  const q=searchInput.value.trim().toLowerCase();
  for(const row of tbody.querySelectorAll('tr'))row.hidden=!!q&&!row.textContent.toLowerCase().includes(q);
  for(const card of grid.querySelectorAll('.kv-starter-card'))card.hidden=!!q&&!card.textContent.toLowerCase().includes(q);
 };
 extrasHead.append(searchInput);extras.append(extrasHead);
 const grid=element('div','kv-starter-grid');
 const starters=[
  ['ats-tech-resume','ATS-Friendly Tech Resume','Writer','#4F46E5'],
  ['ieee-tech-report','IEEE-Style Technical Report','Writer','#0F172A'],
  ['monthly-budget','Monthly Budget & Expense Tracker','Sheets','#059669'],
  ['project-dashboard','Project Data Dashboard','Sheets','#0EA5E9'],
  ['minimalist-pitch-deck','Minimalist Pitch Deck','Slides','#D97706']
 ];
 for(const [id,title,cat,color] of starters){
  const card=button('',()=>window.KovynUI?.openTemplatesModal(),'kv-starter-card');card.dataset.starter=id;
  const tag=element('div','kv-starter-tag',cat);tag.style.color=color;
  card.append(tag,element('div','',title));grid.append(card);
 }
 extras.append(grid);main.append(extras);
 const footer=element('footer','desktop-footer',t('privacy'));container.append(footer);
}
window.EODesktopHome={render};
})();
