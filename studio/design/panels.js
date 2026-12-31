function partName(p){
 return p.type==='header'?p.value:p.type==='resistor'?'Resistor':'Capacitor'
}
function overview(f,ready){
 const q=pointNowF(f),d=f.d
 if(!ready)return 'Reconnect the leads to try this model. The circuit drawing still shows the intended design.'
 const demo=f.mode==='recorded'?target(f):null
 if(demo?.errors.length){
    const n=demo.errors[0],r=demo.trace[n],wanted=f.csv.rows[n].want
    const edge=edgeNear(demo.trace,f.csv.rows,n)
    const state=r.on?'on':'off'
    if(edge){
       const action=d.output==='flag'?(edge.on?'rises':'falls'):'turns '+(edge.on?'on':'off')
       const subject=d.output==='flag'?'flag':outputName(d).toLowerCase()
       return 'The '+subject+' '+action+' at '+edge.current+' ms. The goal is '+edge.target+' ms, so it’s '+Math.abs(edge.offset)+' ms '+(edge.offset<0?'early.':'late.')
    }
    return 'At '+r.ms+' ms the model is '+state+' and the goal is '+(wanted?'on.':'off.')+' Inspect both signals before changing the rule.'
 }
 if(demo)return 'All 400 samples now match. Try changing the input timing or run the release checks.'
 const sensors=d.lanes.map((l,i)=>inputsF[l.id].short+' reads '+unitF(l,q.drive[i])).join(' and ')
 return sensors+'. '+outputStatus(f,q)+'. Select a sensor to try a new input.'
}
function welcome(u){
 const f=product(u),b=boardForF(f),t=f.mode==='recorded'?target(f):null,bad=t?.errors.length
 const ready=inspect(f,u.build.wires).complete
 const notes={
    Brief:'Choose what your device reacts to and what it should do. Preview the rule before you change the circuit.',
    Parts:'These parts go on the input card. Enter prices from your own supplier and the quantity you need.',
    Schematic:'Follow one signal from its input header through the resistor and capacitor to the controller. Pick a line to trace its whole network.',
    Board:'Drag to look around. Select a sensor to try an input, or a part to see what it does.',
    Simulate:'Move the time cursor to inspect the controller at each 10 ms step. Change an input to try a new scenario.',
    Release:'Run the plan, timing, wiring and clearance checks together. Every finding stays with the draft.'
 }
 const source=u.page==='Board'&&u.view==='system'
 const patch=u.page==='Board'&&u.view==='wires',assembly=u.page==='Board'&&u.view==='breadboard'
 if(patch)notes.Board=ready?'All '+u.build.wires.length+' connections traced. Select a cord to remove it, or try the inputs.':'Select a device terminal and a board socket. A signal connects to pin 1. The common return connects to pin 2.'
 if(assembly)notes.Board='Each vertical strip joins five sockets. Try an equivalent empty hole. I’ll check the netlist again and adapt the next step.'
 if(u.page==='Board'&&!source&&!patch&&!assembly)notes.Board=({
    copper:'Pick a side or show both layers. Drag a part to try a new route, then review the length and clearance.',
    exploded:'The dashed lines show which pads belong to each part. Select a component to see its leads.',
    case:'The case is a clearance study. Change the gap to check how much room is left around the board.',
    assembled:'Select any part to see its value or pin connections. Drag the board to rotate it.'
 })[u.view]
 const generated=guideCard(u,ready,notes)
 const chartHelp=bad&&ready&&(source||u.page==='Simulate')
 let choices=bad&&ready?[['Compare a fix','fit','tune'],['Explain the miss','why']]:[['Try inputs','page:Simulate','graph'],['Run checks','review','check']]
 if(source&&ready&&!pendingEdit(u)&&!bad)choices=[['How it works','pulse:open','book'],['Run checks','review','check']]
 if(patch)choices=ready?[['Try inputs','inputs','tune'],['Start over','clear']]:[[inspect(f,u.build.wires).bad.length?'Remove error':'Connect next',inspect(f,u.build.wires).bad.length?'removebad':'hint','wire'],['Start over','clear']]
 if(assembly)choices=[['Choose a fault','puzzles','repair'],['Open in bench','lab:design','box']]
 if(u.page==='Brief')choices=[['Browse examples','new','grid'],['Open a circuit','open']]
 if(u.page==='Parts')choices=[['Shorten routes','shorten','board'],['Save costs','download:bom','save']]
 if(u.page==='Release')choices=currentReview(u)?.pass?[['Get the draft ZIP','download:packet','save'],['Save design','save','save']]:[['Review this draft','review','check'],['Save design','save','save']]
 if(u.page==='Schematic')choices=[['Explain '+f.ref,'explain','book'],['Find on PCB','view:assembled']]
 if(!ready&&!patch&&!assembly&&u.page!=='Brief')choices=[['Check wiring','view:wires','wire']]
 else if(!chartHelp&&u.page==='Board'&&!patch&&!source&&!assembly)choices=[['Explain '+f.ref,'explain','book'],['Show circuit','page:Schematic','patch']]
 return generated+(u.chat.length||u.trial||chartHelp?'':links(choices,'dg-chip'))
}
function describe(d){
 const match=presetsF.find(p=>same(d,presetF(p[0])))
 if(match)return match[2]
 const when=d.lanes.map(l=>describeLaneF(l)).join(d.logic==='all'?' and ':' or ')
 return outputsF[d.output].on+' when '+when+(d.wait?' for '+timeF(d.wait):'')+'.'
}
function trialCard(u){
 const p=u.trial,f=product(u)
 if(!p)return ''
 const create=p.kind==='new'
 const valid=p.card.passed&&p.plan
 const warnings=[...p.card.issues,...p.fit.issues,...(p.rule.passed?[]:[p.rule.problems+' timing cases fail. Inspect the rule before release.'])]
 const tests=!create&&u.tests.length?testResults(u,p.next):[]
 const failing=tests.filter(t=>!t.pass).length
 if(failing)warnings.push('The proposal still fails '+failing+' saved test'+(failing===1?'':'s')+'. Review before exporting.')
 const detailValue=(name,v)=>/^R\d$/.test(name)&&v.endsWith(' Ω')?fmtRF(parseFloat(v)):v
 const details=p.change.filter(d=>!d.label.endsWith('pin 1')||p.kind==='layout'||p.label.startsWith('Move'))
 const after=`<div class="dg-compare">
   ${details.map(d=>`<div><span>${esc(d.label)}</span><del>${esc(detailValue(d.label,d.from))}</del><b>${esc(detailValue(d.label,d.to))}</b></div>`).join('')}
   ${p.replay?`<div><span>Misses</span><del>${p.from}</del><b>${p.replay.errors.length} / 400</b></div>`:''}
   ${p.savedLength?`<div><span>Copper</span><del>${round(boardForF(f).length,1)}</del><b>${round(p.card.length,1)} mm</b></div>`:''}
 </div>`
 return `<article class="dg-proposal">
  <div class="dg-sender">${icon('tune')}Preview</div><h3>${esc(p.label)}</h3>
  ${create?`<p>${esc(sentenceF(p.next))}</p>${miniBoard(p.next)}<div class="dg-sub">${p.card.parts.length} parts · ${sizeOf(p.card)} · ${dollars(Math.round(100*p.card.cost))}</div>`:after}
  ${p.note?'<p class="dg-sub">'+esc(p.note)+'</p>':''}
  ${warnings.length?`<p class="dg-warning">${esc(warnings[0])}</p>`:''}
  ${tests.length?btn('tests','Saved tests · '+tests.filter(t=>t.pass).length+' / '+tests.length+' pass','check','dg-out'):''}
  ${p.kind==='fit'&&fernInputBG(f)?btn('shifts','Try different sensor timing','graph','dg-out'):''}
  <div class="dg-actions">${btn('accept',create?'Create project':'Apply change','check','dg-primary',!valid)}${btn('discard','Discard','','dg-flat')}</div>
 </article>`
}
function guide(u){
 const log=u.chat.filter(m=>m.kind!=='verdict'||currentReview(u))
 const renderReply=m=>m.me?`<div class="dg-prompt">${esc(m.text)}</div>`:
 `<div class="dg-reply"><div class="dg-sender">${brand}BenchGuide</div><p>${esc(m.text)}</p>${m.actions?.length&&!m.archived?links(m.actions,'dg-chip'):''}</div>`
 const end=log.length-(u.trial&&!log.at(-1)?.me?0:!u.trial&&log.at(-2)?.me?2:1)
 const older=log.slice(0,Math.max(0,end)),current=log.slice(Math.max(0,end))
 const live=(older.length?`<details class="dg-archived"><summary>Earlier messages (${older.length})</summary>${older.map(renderReply).join('')}</details>`:'')+current.map(renderReply).join('')
 return `<div class="dg-conversation" data-scroll="chat">
  ${!log.length&&!u.trial?welcome(u):''}${live}${trialCard(u)}
 </div>
 <div class="dg-ask">
  <div class="dg-compose"><textarea aria-label="Ask BenchGuide" data-field="request" rows="2" maxlength="240" placeholder="Try “explain R1” or “trace J1.1 to J2.1”…">${esc(u.draft)}</textarea>
  <div class="dg-actions">${mini('open','attach','Open design, circuit or trace')}${btn('commands','Local guide','help','dg-light')}<span class="dg-grow"></span>${mini('send','enter','Send request','dg-primary')}</div></div>
 </div>`
}
function inspector(u){
 const f=product(u),p=partBG(f),pins=stagePinsBG(f,p),b=boardForF(f),l=f.d.lanes[p.i]
 if(u.cuPins?.length&&(u.page==='Schematic'||u.page==='Board'&&['assembled','system'].includes(u.view)))return pinReading(u)
 const partPick=sel('selected','Selected component',p.ref,b.parts.map(a=>[a.ref,a.ref+' · '+partName(a)]))
 if(u.focusNet){
   const members=linkedParts(f,u.focusNet)
   return `<div class="dg-inspect">${section(u.focusNet,`<p>These pads share a connection on the passive card.</p>${members.map(v=>btn('part:'+v.ref,v.pads.filter(q=>q.net===u.focusNet).map(q=>q.key).join(', ')+' · '+partName(v),partIcon(v),'dg-out')).join('')}`)}
    ${btn('view:copper','Find on copper','patch','dg-out')}${btn('unnet','Clear highlight','x')}</div>`
 }
 const how=p.type==='resistor'?'Controls how quickly the capacitor charges. Higher resistance usually slows the response.':p.type==='capacitor'?'Stores charge to smooth the input. '+(l.polar?'Pin 1 is positive. The stripe indicates pin 2, the negative lead.':'This part has no polarity.'):'Connects this filter to the virtual '+(p.pads[0].net.endsWith('_IN')?'sensor.':'controller.')
 const code=p.type==='header'?'':`<div class="dg-inputline">${inp('component','Component value with unit',u.component??p.value,'maxlength="24"')}${btn('value','Preview','','dg-primary')}</div>`
 const rows=pins.map(t=>`<button type="button" class="dg-row" data-do="net:${t.net}"><em>${t.id}</em><span>${t.role}</span><b>${t.net}</b></button>`)
 const padText=p.type==='header'?'Reference nodes':p.ref+' on the practice board'
 return `<div class="dg-inspect" data-scroll="inspector">
   <div class="dg-part-top">${partPick}<small>${esc(p.detail)}</small>${code}<p>${esc(how)}</p>${btn('cu:component:'+p.ref,'Trace both pins','patch','dg-out')}</div>
   ${section('Pins',rows.join('')+pairs([['Output at '+pointNowF(f).ms+' ms',pointNowF(f).volts[p.i].toFixed(4)+' V'],['Nominal RC time',round(l.r*l.c/1e6,4)+' ms']]))}
   ${section('Placement',`<div class="dg-actions">${btn('lock',p.locked?'Unlock':'Lock','pin','dg-out '+on(p.locked))}
    ${btn('shorten','Optimize','tune','dg-out')}</div><div class="dg-nudge">${[['left','left'],['up','up'],['down','down'],['right','right']].map(([v,i])=>mini('move:'+v,i,'Move '+p.ref+' '+v,'dg-out',p.locked)).join('')}</div><small>Pin 1 at ${mmF(p.x)}, ${mmF(p.y)} mm · 0.635 mm steps</small>`)}
   ${section(padText,`<p>${pins.map(t=>t.id+' → '+(t.placed||t.target)).join(' · ')}</p>${btn('practice','Guide me on a breadboard','grid','dg-out') }`)}
  </div>`
}
function sidebar(u){
 const flat=u.page==='Board'&&u.view==='copper'
 const side=flat&&u.panel==='paths'?'Paths':u.panel==='guide'?'Guide':'Inspect'
 const tabs=flat?['Paths','Inspect','Guide']:['Guide','Inspect']
 return `<aside class="dg-aside" aria-label="Project companion"><div class="dg-aside-head">
   ${tabs.map(v=>btn('panel:'+v.toLowerCase(),v,v==='Guide'?'chat':v==='Paths'?'patch':'tune',on(v===side)).replace('<button ','<button aria-pressed="'+(v===side)+'" ')).join('')}
   <span class="dg-grow"></span>${mini('history','clock','Revision history')}${mini('hide-guide','panel','Hide sidebar')}
 </div>${side==='Paths'?cuInspector(u):side==='Guide'?guide(u):inspector(u)}</aside>`
}
function plotBar(u,large){
 const f=product(u),at=pointNowF(f).ms
 return `<div class="dg-bar dg-scopebar"><strong>${icon('graph')}${large?'Signal trace':'Scope'}</strong>
    <div class="dg-seg">${btn('scope:volts','Volts','',on(u.scope==='volts'))}${btn('scope:logic','Logic','',on(u.scope==='logic'))}</div>
    <span class="dg-grow"></span><em>${at} ms</em>
    ${mini('cursor:prev','back','Previous transition','dg-wide')}${mini('run',u.running?'pause':'play',u.running?'Pause replay':'Play trace','dg-play')}${mini('cursor:next','forward','Next transition','dg-wide')}
    ${mini(large?'download:vcd':'page:Simulate',large?'save':'expand',large?'Download VCD':'Open simulation','dg-wide')}
    ${large?'':mini('plot','down','Collapse scope')}</div>`
}
function chart(u,large=false){
 if(!inspect(product(u),u.build.wires).complete)return `<div class="dg-bar dg-warning">${icon('warn')}Signal paused until the leads match. <span class="dg-grow"></span>${btn('view:wires','Check wiring','wire','dg-out')}</div>`
 return `<div class="dg-plotdock">${plotBar(u,large)}${waveform(u,large)}</div>`
}
function wireTask(u){
 const f=product(u),q=inspect(f,u.build.wires)
 const p=q.bad[0],next=q.next
 const hint=p?'Check '+p.wire.join(' → ')+'. '+p.reason:u.start?'Choose the second end for '+u.start+'.':q.complete?'Every signal and return reaches its expected net.':next?'Connect '+next.remote+' to '+next.name+' · '+next.net:'Remove the incorrect lead first.'
 return `<div class="dg-wirebar">
 <div class="dg-bar"><strong>${u.build.wires.length} / ${q.points.length} leads</strong><span class="dg-grow"></span>
 ${mini('patch-undo','undo','Undo wiring','',!u.patches.length)}${btn('clear','Reset','reset')}${btn('connectall','Complete','','dg-out',q.complete)}</div>
 <div class="dg-wire-hint ${p?'dg-warning':''}"><span>${esc(hint)}</span>
 ${q.complete?btn('page:Simulate','Simulate','play','dg-primary'):btn(p?'removebad':'hint',p?'Remove lead':'Connect next',p?'x':'wire','dg-primary')}</div>
 ${u.narrow?'':`<details><summary>Choose a pin by name</summary><div class="dg-ports">${q.points.map(p=>[p.remote,p.name].map(key=>btn('end:'+key,key,'',on(u.start===key)+' dg-out')).join('')).join('')}</div></details>`}
 </div>`
}
function artwork(u){
 const w=u.width||920,h=u.height||420
 if(u.page==='Schematic')return u.narrow?smallDiagram(u,w,h):diagram(u,w,h)
 if(u.view==='wires')return patchLayout(u)
 return renderScene(u,w,h)
}
function mobileSummary(u){
 const f=product(u),n=f.mode==='recorded'&&target(f)?.errors.length
 if(!inspect(f,u.build.wires).complete)return ''
 return `<div class="dg-mobile-summary">${n?btn('follow:miss',n===1?'Why 1 sample differs':'Why '+n+' samples differ','tree','dg-light sr-why'):'<span>'+esc(outputStatus(f,pointNowF(f)))+' · '+boardForF(f).parts.length+' parts</span>'}
 ${n?btn('fit','Compare fix','tune','dg-out'):btn('panel:guide','Ask the guide','chat','dg-out')}</div>`
}
function surface(u){
 const f=product(u),v=u.view,a=stateBG(f),board=u.page==='Board',wires=board&&v==='wires',flat=board&&v==='copper'
 // Keep the whole label of each shortcut on small displays. The menu
 // always offers every view, including the current one.
 const compactViews=['system',v==='system'||v==='breadboard'?'assembled':v,'breadboard']
 const control=board?(u.narrow?compactViews:views).map(id=>btn('view:'+id,viewName(id),id==='wires'?'wire':'',on(v===id))).join(''):btn('view:assembled','Find on PCB','board')+(!u.narrow?btn('view:copper','Copper','patch'):'')+btn('practice','Breadboard','grid')
 const info=!board?'Select a part or network.':wires?'Tap two pins. Tap a lead to remove it.':flat?'Pick two pads · Drag a footprint to move it':v==='case'?'Nominal fit only.':v==='system'?'Drag to rotate · Select a sensor to change it':'Drag to orbit.'
 const action=flat?`<div class="dg-layers" role="group" aria-label="Copper layers">${['both','front','back'].map(k=>btn('layer:'+k,k==='both'?'Both':(k==='back'?'Back':'Front'),'',on(u.layer===k)).replace('<button ','<button aria-pressed="'+(u.layer===k)+'" ')).join('')}</div>`:
   v==='case'&&board?btn('gap',a.caseGap+' mm gap','tune','dg-dockbtn'):board&&v==='system'?btn('inputs','Try inputs','tune','dg-dockbtn')+(!pendingEdit(u)&&inspect(f,u.build.wires).complete?btn('pulse:open','Try a pulse','clock','dg-dockbtn pu-open'): ''):btn('panel:inspect',f.ref,'tune','dg-dockbtn')
 return `<div class="dg-surface${flat?' cu-work':''}">
 <div class="dg-bar dg-viewbar">
  ${wires||board&&v==='breadboard'?'':mini('tree','tree','Project parts and networks',on(u.tree))}<div class="dg-modes${u.narrow&&board?' sr-modes':''}" data-scroll-x="views">${control}</div>
  <span class="dg-grow"></span>${!board||wires||v==='breadboard'?'':mini('labels','tag','Show or hide labels',on(a.labels)+' dg-wide')}
  ${mini('focus','expand',u.focus?'Exit focus view':'Focus the canvas','dg-wide')}
  ${board?u.narrow?btn('views','More','down','sr-more',false,'Choose a board view'):mini('views','down','Choose a board view','dg-modes-all'):''}
  ${u.collapsed?mini('toggle-guide','panel','Show sidebar'):''}
 </div>
 ${u.lesson&&board?`<div class="dg-lesson"><span>${esc(u.lesson.message)}Find ${u.lesson.refs[u.lesson.index]} · ${u.lesson.index+1} of ${u.lesson.refs.length}</span>${mini('stop-lesson','x','Stop practice')}</div>`:''}
 ${board&&v==='breadboard'?practicePage(u):wires&&u.narrow?smallPatch(u)+wireTask(u):`<div class="dg-world">${tree(u)}
 <div class="dg-viewport ${board&&['system','assembled','exploded','case'].includes(v)?'dg-mat':''}">
 <div class="dg-art" role="group" aria-label="${board?viewName(v):'Schematic'} canvas. Use the project list for part selection." tabindex="0" data-canvas>${artwork(u)}</div>
 ${wires?'':`<div class="dg-float"><div class="dg-float-left">${action}<span>${info}</span></div>
   <div class="dg-dockbtn dg-zoom">${mini('zoom:-1','minus','Zoom out')}${mini('center','fit','Fit and center')}${mini('zoom:1','plus','Zoom in')}</div></div>`}
 </div>
 </div>
 ${!flat&&u.cuPins?.length&&(!board||v==='assembled'||v==='system')?`<div class="cu-return">${btn('view:copper','Back to copper','left','dg-out')}<b>${esc(u.cuPins.join(' → '))}</b></div>`:''}
 ${board&&v==='system'&&u.compact?mobileSummary(u):''}
 ${flat?cuBar(u)+(u.cuScope?chart(u):''):wires?wireTask(u):u.plot?chart(u):`<div class="dg-bar">${btn('plot','Show scope','graph')}<span class="dg-grow"></span>${btn('page:Simulate','Simulate','play')}</div>`}`}
 </div>`
}
