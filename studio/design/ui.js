// Native controls stay readable at browser zoom. Every gesture has a
// keyboard or button equivalent in the same workspace.
const paths={
  keyboard:'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',check:'m4 12 5 5L20 6',x:'M6 6l12 12M18 6 6 18',
  down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',next:'m9 6 6 6-6 6',left:'m11 5-7 7 7 7M4 12h16',
  right:'m13 5 7 7-7 7M20 12H4',enter:'M12 20V4m-7 7 7-7 7 7',
  play:'m7 4 13 8-13 8Z',pause:'M8 5v14m8-14v14',
  reset:'M3 11a9 9 0 1 1 2.5 7M3 4v7h7',
  undo:'M4 9h11a5.5 5.5 0 1 1 0 11H9M9 4 4 9l5 5',
  redo:'M20 9H9a5.5 5.5 0 1 0 0 11h6M15 4l5 5-5 5',
  zoom:'M10.5 18A7.5 7.5 0 1 1 10.5 3a7.5 7.5 0 1 1 0 15M16 16l5 5',
  fit:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',expand:'M4 9V4h5m6 0h5v5M4 15v5h5m11-5v5h-5M10 10 4 4m16 0-6 6M4 20l6-6m4 0 6 6',
  graph:'M2 12h5l3-8 4 16 3-8h5',box:'m12 2 9 5v10l-9 5-9-5V7Zm0 20V12l9-5M3 7l9 5M8 5l8.5 4.5',
  shell:'M3 18l9 4 9-4m-18-5 9 4 9-4m-9-11 9 5-9 5-9-5Z',
  patch:'M4 10V4h6v6Zm10 10v-6h6v6ZM7 10v4q0 3 3 3h4M10 7h4q3 0 3 3v4',
  aperture:'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16Zm0-2v4m0 12v4M2 12h4m12 0h4m-10-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  tree:'M5 4h5v5H5zM14 15h6v5h-6zM7 9v6q0 2.5 3 2.5h4M14 6h6M14 10h6',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  board:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2zM7 9h5v6H7zM16 8h1m-1 4h1m-1 4h1M9 7v2m0 6v2',
  tag:'M4 4h8l9 9-8 8-9-9Zm5 4h.01',
  back:'M19 6 9 12l10 6zM5 5v14',forward:'M5 6l10 6-10 6zM19 5v14',
  menu:'M4 6h16M4 12h16M4 18h16',panel:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2zM14 4v16',
  clock:'M12 3a9 9 0 1 1-9 9M3 5v6h6M12 7v5l4 2',
  edit:'M4 20l4-1L21 6l-3-3L5 16ZM15 6l3 3M12 20h8',
  folder:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v2H6L3 20zm0 14h16l3-9',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',share:'M12 15V3m-5 5 5-5 5 5M4 12v8h16v-8',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  pin:'M8 3h8v5l3 6H5l3-6Zm4 11v7',wire:'M4 5h3v4H3V5Zm13 10h4v4h-4zM5 9v5a3 3 0 0 0 3 3h9m-3-12h6m-3-3v6',
  tune:'M3 8h5m4 0h9M3 16h9m4 0h5M8 5h4v6H8zM12 13h4v6h-4Z',
  cap:'M2 12h8m4 0h8M10 5v14m4-14v14',res:'M1 12h4l2-5 3 10 4-10 3 10 2-5h4',
  book:'M12 6Q8 3 3 5v14q5-2 9 1 4-3 9-1V5q-5-2-9 1v14',
  log:'M6 4h12q2 0 2 2v14H4V6q0-2 2-2ZM8 9h8m-8 4h8m-8 4h5',
  chat:'M3 6q0-2 2-2h14q2 0 2 2v9q0 2-2 2h-8l-6 4v-4q-2 0-2-2ZM7 9h10m-10 4h6',
  help:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Zm-3 7a3 3 0 1 1 5 2.3q-2 1.2-2 2.7m0 3h.02',
  warn:'M12 3 1.8 21h20.4ZM12 9v5m0 3v.1',info:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Zm0 9v5m0-9v.1',
  axis:'m12 3 4 4m-4-4L8 7m4-4v18m-4-4 4 4 4-4M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4',
  attach:'M8 13 16 5a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2m3 7-8 8',
  repair:'M14 4a5 5 0 0 0-3 7L3 19l2 2 8-8a5 5 0 0 0 7-3l-4 1-3-3z',
  globe:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
  bottom:'M4 10v9h16v-9M8 9l4 4 4-4m-4 4V2'
}
function icon(name,size=17){
 if(!name)return ''
 return `<svg class="dg-i" width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='pause'?3.5:1.75}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"${name==='play'?' fill="currentColor"':''}/></svg>`
}
const brand=`<svg aria-hidden="true" class="dg-mark" width="29" height="29" viewBox="0 0 32 32" fill="none"><path d="M7 26V5h12a5.5 5.5 0 0 1 0 11h-5m4 0h2a5.5 5.5 0 1 1 0 11h-6" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13.9" cy="16" r="3" fill="currentColor"/><circle cx="7" cy="26" r="3.1" fill="#ffc67c"/></svg>`
const quote=v=>esc(String(v)).replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(id,label,symbol='',cls='',disabled=false,title='')=>`<button type="button" data-do="${quote(id)}" class="dg-b ${cls}"${title?' title="'+quote(title)+'"':''}${!label?' aria-label="'+quote(title)+'"':''}${disabled?' disabled':''}>${icon(symbol)}${label?'<span>'+esc(String(label))+'</span>':''}</button>`
const mini=(id,sym,name,cls='',disabled=false)=>btn(id,'',sym,'dg-mini '+cls,disabled,name)
const on=bool=>bool?'is-on':''
const lead=(text,copy='')=>`<div class="dg-lead"><h2>${esc(text)}</h2>${copy?'<p>'+esc(copy)+'</p>':''}</div>`
const pairs=rows=>`<dl class="dg-dl">${rows.map(([k,v])=>`<div><dt>${esc(String(k))}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>`
const line=(label,sym='')=>`<h3>${icon(sym)}${esc(label)}</h3>`
const section=(title,html,rest='')=>`<section class="dg-section ${rest}">${line(title)}${html}</section>`
const links=(actions,cls='dg-link')=>`<div class="dg-actions">${actions.map(([label,id,sym])=>btn(id,label,sym,cls)).join('')}</div>`
const inp=(key,label,value,opts='')=>`<input data-field="${quote(key)}" aria-label="${quote(label)}" value="${quote(value)}" ${opts}>`
const sel=(key,title,current,items)=>`<select data-change="${key}" aria-label="${quote(title)}">${items.map(([id,label])=>`<option value="${quote(id)}"${current===id?' selected':''}>${esc(label)}</option>`).join('')}</select>`
const partIcon=p=>p.type==='resistor'?'res':p.type==='capacitor'?'cap':'board'
function header(u){
 const f=product(u)
 return `<header class="dg-head"><div class="dg-project">
 <button type="button" class="dg-brand" data-do="start" aria-label="BenchGuide start screen" title="Start here">${brand}<b>BenchGuide</b></button>
 <button type="button" class="dg-name" data-do="project" aria-label="Projects, ${quote(f.d.name)}"><span>${esc(f.d.name)}</span>${icon('down',14)}</button>
 ${mini('new','plus','New project','dg-new')}</div>
 <nav aria-label="Design stages">${pages.map(v=>btn('page:'+v,v,'',on(u.page===v)).replace('<button ',u.page===v?'<button aria-current="page" ':'<button ')).join('')}</nav>
 <div class="dg-ops">${mini('undo','undo','Undo design change','dg-history',!f.past.length)}${mini('redo','redo','Redo design change','dg-history',!stateBG(f).redo.length)}
 ${mini('save','save','Save a local design','dg-headsave')}
 ${btn(currentLab(u)?'lab:launch':'lab:design','Bench','aperture','dg-lab-start',false,currentLab(u)?'Return to the last circuit':'Build the selected input on the circuit bench')}
 ${btn('run',u.running?'Pause':'Run',u.running?'pause':'play','dg-primary dg-start')}
 ${mini('tools','grid','All tools')}</div></header>`
}
function footer(u){
 const f=product(u),b=boardForF(f),review=currentReview(u)
 const pill=review?review.pass?'Checked in simulation':'Review findings':'Run checks'
 return `<footer class="dg-foot"><span class="dg-local"><i></i>Simulation only</span>
 ${btn('history','Revision '+f.rev,'clock','dg-flat')}
 ${btn('page:Parts',b.parts.length+' PCB parts · '+dollars(stock(f,u.build).total),'','dg-flat dg-wide')}
 <span class="dg-grow"></span>
 ${btn('start','Start here','book','dg-flat dg-wide')}
 ${btn('lab:drawer','Circuit examples','graph','dg-flat dg-wide')}
 ${btn('open','Import','folder','dg-flat dg-wide')}
 ${btn('review',pill,review?.pass?'check':'log','dg-flat dg-wide')}
 ${btn('commands','Shortcuts','help','dg-flat dg-wide')}
 ${btn('toggle-guide',u.collapsed?'Show guide':u.drawer?'Hide guide':'Guide','chat','dg-flat dg-mobile')}
 </footer>`
}
function tree(u){
 const f=product(u),b=boardForF(f)
 if(!u.tree)return ''
 return `<aside class="dg-tree"><div class="dg-bar"><strong>Project</strong>${mini('tree','x','Close project panel')}</div>
 ${f.d.lanes.map((l,i)=>`<div class="dg-tree-group"><h4><em style="color:${color(i)}">${refLetter(i)}</em>${esc(inputsF[l.id].title)}</h4>
 ${b.parts.filter(p=>p.i===i).map(p=>`<button type="button" class="dg-row ${on(f.ref===p.ref&&!u.focusNet)}" data-do="part:${p.ref}">${icon(partIcon(p))}<strong>${p.ref}</strong><span>${esc(p.value)}</span></button>`).join('')}</div>`).join('')}
 <div class="dg-tree-group"><h4>Networks</h4>${b.nets.map(n=>btn('net:'+n,n,'patch',on(n===u.focusNet))).join('')}</div>
 ${btn('practice','Breadboard','grid','dg-flat')}</aside>`
}
function render(u){
 // A separate input screen never renders the project underneath. Leave its
 // state alone until the staged file is confirmed.
 if(u.modal==='open'||u.modal==='reviewFile'){
    return `<div class="dg-shell im-space">${dialog(u)}${u.error?`<div class="dg-toast dg-warn" role="alert"><div>${esc(u.error)}</div>${mini('close-toast','x','Dismiss message')}</div>`:''}</div>`
 }
 if(u.modal==='start')return `<div class="dg-shell">${dialog(u)}${u.error?`<div class="dg-toast dg-warn" role="alert"><div>${esc(u.error)}</div>${mini('close-toast','x','Dismiss message')}</div>`:''}</div>`
 if(u.lab?.active)return stationLayout(u)
 const name=product(u).d.name
 const main=u.page==='Brief'?briefPage(u):u.page==='Parts'?partsPage(u):u.page==='Simulate'?simulationPage(u):u.page==='Release'?releasePage(u):surface(u)
 return `<div class="dg-shell${u.collapsed?' dg-hiddenpanel':''}${u.drawer?' dg-drawer':''}${u.focus?' dg-focus':''}">
   ${header(u)}
   <div class="dg-split"><main class="dg-center" aria-label="${quote(name+' '+u.page)}">${main}</main>${sidebar(u)}</div>
   ${footer(u)}
   ${u.modal?dialog(u):''}
   ${u.error||u.notice?`<div class="dg-toast ${u.error?'dg-warn':''}" role="${u.error?'alert':'status'}">${icon(u.error?'warn':'info')}<div>${esc(u.error||u.notice)}</div>${mini('close-toast','x','Dismiss message')}</div>`:''}
 </div>`
}
