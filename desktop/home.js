// SPDX-License-Identifier: AGPL-3.0-only
// KovynOffice European-Minimalist Home Screen with full icons, document previews,
// quick power-tools, starter templates, theme switcher, and offline fuzzy search.
(() => {
'use strict';
const base='/example/local-assets/desktop-home/';

const TILE_ART={
 word:`<svg class="tile-preview-svg" viewBox="0 0 84 84" aria-hidden="true"><rect x="12" y="6" width="60" height="72" rx="6" fill="#EEF2FF" stroke="#4F46E5" stroke-width="2"/><rect x="20" y="16" width="28" height="5" rx="2" fill="#4F46E5"/><rect x="20" y="27" width="44" height="3" rx="1.5" fill="#94A3B8"/><rect x="20" y="35" width="40" height="3" rx="1.5" fill="#CBD5E1"/><rect x="20" y="43" width="44" height="3" rx="1.5" fill="#CBD5E1"/><rect x="20" y="53" width="26" height="3" rx="1.5" fill="#818CF8"/><rect x="20" y="61" width="38" height="3" rx="1.5" fill="#CBD5E1"/></svg>`,
 cell:`<svg class="tile-preview-svg" viewBox="0 0 84 84" aria-hidden="true"><rect x="8" y="10" width="68" height="64" rx="6" fill="#ECFDF5" stroke="#059669" stroke-width="2"/><rect x="8" y="10" width="68" height="14" rx="4" fill="#059669"/><path d="M8 38h68M8 52h68M8 64h68M30 24v50M54 24v50" stroke="#6EE7B7" stroke-width="1.5"/><rect x="59" y="55" width="5" height="7" rx="1" fill="#059669"/><rect x="66" y="48" width="5" height="14" rx="1" fill="#10B981"/></svg>`,
 slide:`<svg class="tile-preview-svg" viewBox="0 0 84 84" aria-hidden="true"><rect x="6" y="18" width="72" height="48" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="2"/><rect x="14" y="28" width="34" height="6" rx="2" fill="#D97706"/><rect x="14" y="39" width="24" height="3.5" rx="1.5" fill="#F59E0B"/><circle cx="62" cy="42" r="10" fill="#FDE68A" stroke="#D97706" stroke-width="1.5"/><rect x="14" y="50" width="30" height="3" rx="1.5" fill="#CBD5E1"/></svg>`,
 pdf:`<svg class="tile-preview-svg" viewBox="0 0 84 84" aria-hidden="true"><rect x="12" y="6" width="60" height="72" rx="6" fill="#FEF2F2" stroke="#DC2626" stroke-width="2"/><rect x="20" y="16" width="44" height="18" rx="3" fill="#FCA5A5" opacity="0.45"/><rect x="20" y="41" width="44" height="3" rx="1.5" fill="#94A3B8"/><rect x="20" y="49" width="36" height="3" rx="1.5" fill="#CBD5E1"/><text x="42" y="68" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="800" fill="#DC2626">PDF</text></svg>`,
 md:`<svg class="tile-preview-svg" viewBox="0 0 84 84" aria-hidden="true"><rect x="8" y="14" width="68" height="56" rx="6" fill="#F1F5F9" stroke="#475569" stroke-width="2"/><text x="42" y="49" text-anchor="middle" font-family="ui-monospace,monospace" font-size="22" font-weight="800" fill="#0F172A">M↓</text></svg>`
};

const STARTERS=[
 {id:'ats-tech-resume',title:'ATS-Friendly Tech Resume',cat:'Writer',format:'md',color:'#4F46E5',desc:'Single-column Swiss-grid engineering CV'},
 {id:'ieee-tech-report',title:'IEEE-Style Technical Report',cat:'Writer',format:'tex',color:'#0F172A',desc:'Abstract, equations & methodology'},
 {id:'monthly-budget',title:'Monthly Budget Tracker',cat:'Sheets',format:'csv',color:'#059669',desc:'Planned vs actual & auto variance'},
 {id:'project-dashboard',title:'Project Data Dashboard',cat:'Sheets',format:'json',color:'#0284C7',desc:'Sprint KPIs ready for live charts'},
 {id:'minimalist-pitch-deck',title:'Minimalist Pitch Deck',cat:'Slides',format:'md',color:'#D97706',desc:'5-slide startup deck + speaker notes'}
];

function starterThumb(color,cat){
 if(cat==='Sheets')return `<svg class="kv-starter-thumb" viewBox="0 0 200 78" preserveAspectRatio="none"><rect width="200" height="78" fill="#F8FAFC"/><rect width="200" height="16" fill="${color}"/><path d="M0 32h200M0 48h200M0 64h200M50 16v62M110 16v62M155 16v62" stroke="#CBD5E1" stroke-width="1"/><rect x="164" y="44" width="8" height="28" rx="1" fill="${color}" opacity=".85"/><rect x="176" y="34" width="8" height="38" rx="1" fill="${color}"/><rect x="188" y="50" width="8" height="22" rx="1" fill="${color}" opacity=".65"/></svg>`;
 if(cat==='Slides')return `<svg class="kv-starter-thumb" viewBox="0 0 200 78" preserveAspectRatio="none"><rect width="200" height="78" fill="#0F172A"/><rect width="6" height="78" fill="${color}"/><rect x="20" y="20" width="90" height="10" rx="2" fill="#F8FAFC"/><rect x="20" y="37" width="66" height="5" rx="2" fill="${color}"/><rect x="20" y="49" width="110" height="4" rx="2" fill="#64748B"/><circle cx="164" cy="40" r="18" fill="${color}" opacity=".22" stroke="${color}" stroke-width="2"/></svg>`;
 return `<svg class="kv-starter-thumb" viewBox="0 0 200 78" preserveAspectRatio="none"><rect width="200" height="78" fill="#F8FAFC"/><rect width="200" height="4" fill="${color}"/><rect x="16" y="14" width="76" height="7" rx="2" fill="${color}"/><rect x="16" y="28" width="160" height="3.5" rx="1.5" fill="#94A3B8"/><rect x="16" y="36" width="144" height="3.5" rx="1.5" fill="#CBD5E1"/><rect x="16" y="44" width="152" height="3.5" rx="1.5" fill="#CBD5E1"/><rect x="16" y="56" width="54" height="5" rx="1.5" fill="#334155"/><rect x="16" y="65" width="120" height="3" rx="1.5" fill="#CBD5E1"/></svg>`;
}

const BRAND_MARK=`<svg viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" rx="220" fill="#0F172A"/><rect x="276" y="240" width="116" height="544" rx="20" fill="#F8FAFC"/><polygon points="440,512 630,240 748,240 748,278 552,512" fill="#4F46E5"/><polygon points="630,240 748,240 748,278 656,388" fill="#818CF8"/><polygon points="440,512 552,512 748,746 748,784 630,784" fill="#F8FAFC"/><polygon points="440,512 552,512 598,567 486,567" fill="#818CF8"/></svg>`;

function render(container,info,actions,view='home'){
 const doc=container.ownerDocument,t=key=>info.strings?.[key]||key,element=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 const icon=name=>{const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),use=doc.createElementNS(svg.namespaceURI,'use');svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');use.setAttribute('href',base+'icons.svg#i-'+name);svg.append(use);return svg};
 const button=(label,fn,cls='btn')=>{const b=element('button',cls,label);b.type='button';b.onclick=fn;return b};
 container.replaceChildren();container.classList.add('eo-desktop-page');window.EOHomeTheme?.bind(container);

 const layout=element('div',info.embedded?'desktop-home-content':'layout');
 if(!info.embedded){
  const rail=element('nav','rail');rail.setAttribute('aria-label',t('home'));
  const brand=element('div','kv-rail-brand');brand.innerHTML=BRAND_MARK+`<div><strong>KovynOffice</strong><small>Offline · Private</small></div>`;
  rail.append(brand);
  for(const [name,symbol,label] of [['home','home',t('home')],['new','add',t('new')],['open','open',t('open')],['templates','template','Templates']]){
   const b=button('',()=>render(container,info,actions,name),'rail-item');
   b.append(icon(symbol),element('span','',label));b.dataset.view=name;if(name===view)b.setAttribute('aria-current','page');rail.append(b);
  }
  const application=element('div','rail-actions');
  for(const [label,command,sym] of [[t('options'),'settings','settings'],[t('help'),'help','help'],[t('about'),'about','about']]){
   const b=button('',()=>actions(command),'rail-item');b.dataset.action=command;b.append(icon(sym),element('span','',label));application.append(b);
  }
  rail.append(application);layout.append(rail);
 }

 const main=element('main');
 const topBar=element('div','kv-home-top');
 const headText=element('div','');
 const titleLabel={home:'Welcome to KovynOffice',new:'Create new file',open:'Open file',templates:'Starter Templates'}[view]||t(view);
 headText.append(element('h1','section-title',titleLabel),element('p','kv-home-sub','Documents, spreadsheets, presentations, and PDFs — fast, local, and private.'));
 topBar.append(headText,element('span','recent-fill'));

 const cmdBtn=button('',()=>window.KovynUI?.openPalette(),'kv-cmd-btn');
 cmdBtn.append(icon('search'),element('span','','Commands'),element('span','kv-kbd','Ctrl+K'));
 topBar.append(cmdBtn);

 const themePills=element('div','kv-theme-pills');
 const activeTheme=doc.documentElement.dataset.kovynTheme||'light';
 for(const [mode,lbl] of [['light','Light'],['dark','Dark'],['midnight','Midnight']]){
  const p=button(lbl,()=>{window.KovynUI?.setTheme(mode);render(container,info,actions,view)},activeTheme===mode?'active':'');
  themePills.append(p);
 }
 topBar.append(themePills);
 main.append(topBar);

 if(view!=='open'&&view!=='templates'){
  const tiles=element('div','tiles');
  const startItems=[
   ['docx','word','Writer Document','Rich text, tables & export','#4F46E5',()=>actions('new','docx')],
   ['xlsx','cell','Spreadsheet','Grid, formulas & charts','#059669',()=>actions('new','xlsx')],
   ['pptx','slide','Presentation','16:9 slides & presenter view','#D97706',()=>actions('new','pptx')],
   ['pdf','pdf','PDF Reader','Zoom, search & annotate','#DC2626',()=>window.KovynPdfViewer?.open({name:'Document.pdf'})],
   ['md','md','Markdown Note','Fast writing & LaTeX','#475569',()=>window.dispatchEvent(new CustomEvent('kovyn:open-starter-template',{detail:{id:'ats-tech-resume'}}))]
  ];
  for(const [format,type,label,sub,color,onClick] of startItems){
   const tile=button('',onClick,'tile tile-blank');tile.dataset.new=format;
   const thumb=element('span','thumb thumb-'+type);
   const badge=element('span','tile-badge',format.toUpperCase());badge.style.background=color;
   thumb.append(badge);thumb.insertAdjacentHTML('beforeend',TILE_ART[type]);
   tile.append(thumb,element('span','tile-label',label),element('span','tile-sub',sub));tiles.append(tile);
  }
  main.append(tiles);

  const strip=element('div','kv-tools-strip');
  for(const [lbl,sym,fn] of [
   ['Ask Kovyn AI','ai',()=>window.KovynUI?.openAskKovyn()],
   ['Diff Compare','diff',()=>window.KovynUI?.openDiffModal()],
   ['Data Profiler','chart',()=>window.KovynUI?.openProfilerModal()],
   ['Snippets & Formulas','snippet',()=>window.KovynUI?.openSnippets()],
   ['Privacy Sanitizer','shield',()=>window.KovynUI?.openSanitizerModal()]
  ]){
   const chip=button('',fn,'kv-tool-chip');chip.append(icon(sym),element('span','',lbl));strip.append(chip);
  }
  main.append(strip);
 }

 if(view==='open'){
  const drop=button('',()=>actions('open'),'dropzone');
  drop.setAttribute('role','button');drop.setAttribute('aria-label',t('browse'));
  drop.append(icon('open'),element('span','btn btn-primary',t('browse')),element('span','kv-home-sub','Supports DOCX, XLSX, PPTX, ODT, ODS, ODP, PDF, RTF, MD, HTML, LaTeX, CSV, TSV, JSON, XML'));
  main.append(drop);
 }

 if(view!=='templates'){
  const recent=element('section','recent'),head=element('div','recent-head');
  head.append(element('h2','section-title',t('recent')),element('span','recent-fill'),button(t('browse'),()=>actions('open')));
  if(info.recents.length){const clear=button(t('clearRecents'),()=>actions('recents-clear'),'recent-clear');head.append(clear);}
  recent.append(head);
  const table=element('table','files'),thead=element('thead'),tr=element('tr');
  for(const [text,cls] of [[t('name'),''],[t('modified'),'c-mod'],['','c-act']]){const th=element('th',cls,text);tr.append(th)}thead.append(tr);table.append(thead);
  const tbody=element('tbody');
  for(const item of info.recents){
   const row=element('tr'),cell=element('td','c-name'),b=button('',()=>actions('recent',item.id),'file-link');
   const type=/\.pdf$/i.test(item.name)?'pdf':/\.(xlsx|xls|ods|csv|tsv|json|xltx|xlsm)$/i.test(item.name)?'cell':/\.(pptx|ppt|odp|potx|ppsx)$/i.test(item.name)?'slide':/\.md$/i.test(item.name)?'md':'word';
   const symbol=icon(type);symbol.classList.add('t-'+type);
   const label=element('span'),name=element('span','file-name'),where=element('span','file-where');
   name.append(element('bdi','',item.name));where.append(element('bdi','',item.folder));label.append(name,where);b.append(symbol,label);cell.append(b);row.append(cell);
   const remove=button('×',()=>actions('recent-remove',item.id),'recent-remove');remove.title=t('removeRecent');
   const date=item.modified?new Intl.DateTimeFormat(info.language,{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.modified)):'—';
   row.append(element('td','c-date c-mod',date));const removeCell=element('td','c-remove c-act');removeCell.append(remove);row.append(removeCell);tbody.append(row);
  }
  table.append(tbody);if(info.recents.length)recent.append(table);else recent.append(element('p','recent-empty',t('noRecent')));main.append(recent);
 }

 if(view!=='open'){
  const extras=element('section','recent');
  const extrasHead=element('div','recent-head');
  extrasHead.append(element('h2','section-title','Starter Templates'),element('span','recent-fill'));
  const searchInput=element('input','kv-field');searchInput.type='search';searchInput.placeholder='Search templates & recent files…';searchInput.style.maxWidth='260px';
  searchInput.oninput=()=>{
   const q=searchInput.value.trim().toLowerCase();
   for(const row of main.querySelectorAll('.files tbody tr'))row.hidden=!!q&&!row.textContent.toLowerCase().includes(q);
   for(const card of grid.querySelectorAll('.kv-starter-card'))card.hidden=!!q&&!card.textContent.toLowerCase().includes(q);
  };
  extrasHead.append(searchInput);extras.append(extrasHead);
  const grid=element('div','kv-starter-grid');
  for(const tpl of STARTERS){
   const card=button('',()=>window.dispatchEvent(new CustomEvent('kovyn:open-starter-template',{detail:{id:tpl.id}})),'kv-starter-card');
   card.dataset.starter=tpl.id;
   card.insertAdjacentHTML('beforeend',starterThumb(tpl.color,tpl.cat));
   const tag=element('div','kv-starter-tag',`${tpl.cat} · ${tpl.format.toUpperCase()}`);tag.style.color=tpl.color;
   card.append(tag,element('div','kv-starter-title',tpl.title),element('div','kv-starter-desc',tpl.desc));
   grid.append(card);
  }
  extras.append(grid);main.append(extras);
 }

 layout.append(main);container.append(layout);
 const footer=element('footer','desktop-footer',t('privacy'));container.append(footer);
}
window.EODesktopHome={render};
})();
