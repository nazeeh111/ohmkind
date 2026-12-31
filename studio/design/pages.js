function photograph(d,sample,id='device'){
 const w=540,h=256.5,g=new Canvas(w)
 sceneF(g,d,sample,0,0,w,h,0,false)
 // SVG clip paths must stay local to their illustration when a gallery opens.
 const body=g.body
 g.body=body.replace(/\bid="([^"]+)"/g,(_,v)=>'id="'+id+'-'+v+'"').replace(/url\(#([^)]+)\)/g,(_,v)=>'url(#'+id+'-'+v+')')
 return stage(g,w,h,id)
}
function miniBoard(d){
 const f=makeWorkF(d),s={e:{product:f}},g=new Canvas(290)
 stateBG(f).labels=false
 boardBG(g,s,{x:0,y:0,w:290,h:150})
 return '<div class="dg-small-board">'+stage(g,290,150,'small')+'</div>'
}
function page(u,contents){
 return `<div class="dg-document" data-scroll="${u.page}"><div class="dg-paper">${contents}</div></div>`
}
const labeled=(label,control,cls='')=>`<label class="dg-formitem ${cls}"><span>${esc(label)}</span>${control}</label>`
const num=(key,label,value,min,max,step=1)=>labeled(label,inp(key,label,value,`type="number" data-change="${key}" min="${min}" max="${max}" step="${step}"`))
const choice=(key,label,current,items)=>labeled(label,sel(key,label,current,items))
const bar=(a,b='')=>`<div class="dg-between">${a}<div class="dg-actions">${b}</div></div>`
function briefPage(u){
 const f=product(u),d=u.brief||f.d
 const pick=Object.entries(inputsF).map(([id,t])=>[id,t.title])
 const ask=d.lanes.map((l,i)=>{
   const t=inputsF[l.id]
   return `<div class="dg-rule"><em style="color:${color(i)}">${refLetter(i)}</em>${choice('sensor:'+i,'Sensor',l.id,pick)}
    ${choice('side:'+i,'Triggers when',l.side,t.binary?[['high',t.high],['low',t.low]]:[['low','At or below'],['high','At or above']])}
    ${t.binary?'':num('limit:'+i,'Limit ('+t.unit+')',l.trip,t.max*.1,t.max*.9)}
    ${d.lanes.length===2?mini('remove:'+i,'x','Remove input '+refLetter(i)):''}</div>`
 }).join('')
 return page(u,bar(lead('Project brief','Describe a different idea in Guide, or edit this rule.'),btn('new','Examples','grid','dg-out'))+
   `<div class="dg-hero"><div class="dg-photo wg-draft">${photograph(d,pointNowF(makeWorkF(d)),'brief')}<span>Example state</span></div>
    <div>${labeled('Project name',inp('name','Project name',d.name,'maxlength="36" data-change="name"'))}<p>${esc(sentenceF(d))}</p></div></div>
    <section class="dg-section">
    ${bar(line('Inputs','tune'),d.lanes.length===2?sel('logic','Trigger logic',d.logic,[['all','Both conditions'],['any','Either condition']]):btn('add','Add input','plus','dg-out'))}
    ${ask}
    </section><section class="dg-section">${line('Reaction','graph')}
    <div class="dg-form">${choice('output','Virtual output',d.output,Object.entries(outputsF).map(([id,t])=>[id,t.title]))}${num('wait','Wait (ms)',d.wait,0,2000,10)}
    ${choice('size','Filter board',d.size,[['small','Compact'],['wide','Wide']])}</div>
    <p>${esc(outputsF[d.output].why)}</p>
    <details><summary>Timing tests</summary><div class="dg-form">${num('noise','Ignore pulse (ms)',d.noise,10,1000,10)}${num('deadline','Respond by (ms)',d.deadline,50,3000,10)}${num('release','Turn off by (ms)',d.release,50,1500,10)}</div></details>
    </section>${bar('<small>Changing sensors resets virtual leads.</small>',(pendingEdit(u)?btn('reset-brief','Reset changes','','dg-light'):'')+btn('page:Parts','See parts','right','dg-out')+btn('plan','Preview rule','tune','dg-primary'))}`)
}
function partsPage(u){
 const f=product(u),data=stock(f,u.build),n=u.build.count
 const counts=data.rows.map((r,i)=>`<tr><td><button class="dg-ref" style="--item:${[green,violet,orange,'#74b7e9','#bdcf86'][i]||dim}" data-do="part:${r.p.ref}" type="button">${icon(partIcon(r.p))}<b>${esc(r.p.type==='header'?'Header':r.p.value)}</b></button>
   <small>${esc(r.refs.join(' · '))}</small></td><td>${esc(r.p.detail)}</td>
   <td>${r.qty}</td><td>${inp('price:'+i,'Unit USD for '+r.refs.join(', '),(r.price/100).toFixed(2),'inputmode="decimal" data-change="price:'+i+'"')}<small>${Object.hasOwn(u.build.prices,r.key)?'Entered':'Estimate'}</small></td><td>${dollars(r.total)}</td></tr>`).join('')
 const list=`<div class="dg-table"><table><thead><tr><th>Part</th><th>Specification</th><th>Qty</th><th>Each (USD)</th><th>Total</th></tr></thead><tbody>${counts}
 <tr><td>Bare PCB</td><td>${sizeOf(boardForF(f))}</td><td>${n}</td><td>${inp('bare','Bare PCB unit USD',u.build.bare===null?'':(u.build.bare/100).toFixed(2),'data-change="bare" placeholder="Optional" inputmode="decimal"')}</td><td>${data.pcb===null?'—':dollars(data.pcb)}</td></tr></tbody></table></div>`
 return page(u,bar(lead('Parts & cost','Editable estimates for the passive input board.'),btn('download:bom','Save CSV','save','dg-out'))+
   `<div class="dg-budget"><div><span>${data.pcb===null?'Parts subtotal':'Estimated subtotal'}</span><strong>${dollars(data.total)}</strong><small>${dollars(Math.round(data.total/n))} per board · ${data.pcb===null?'Bare board excluded':'Includes bare board'}</small></div>
    <div>${num('count','Boards',n,1,1000)}<small>USD · quantity ${n}</small></div></div>
    <div class="dg-stack">${data.rows.map((v,i)=>`<i style="flex:${v.total||0};background:${[green,violet,orange,'#74b7e9','#bdcf86'][i]}"></i>`).join('')}<i style="flex:${data.pcb||0};background:#8f9cb0"></i></div>
    ${list}
    <p class="dg-sub">No supplier lookup. The estimate excludes labor, shipping, tax, case, external sensors and controller. A blank PCB price excludes fabrication.</p>
    ${bar(btn('reset-budget','Use estimates','reset'),btn('page:Schematic','Trace the circuit','right','dg-primary'))}`)
}
function inputs(u){
 const f=product(u),q=pointNowF(f)
 return f.d.lanes.map((l,i)=>{
   const t=inputsF[l.id],value=q.drive[i]
   return `<div class="dg-slider"><div class="dg-between"><b><em style="color:${color(i)}">${refLetter(i)}</em>${esc(t.title)}</b><em>${esc(unitF(l,value))}</em></div>
    <div class="dg-range">${btn('drive:'+i+':0',t.low,'','dg-out '+on(value<.5))}
    ${t.binary?'':`<input type="range" min="0" max="1000" step="1" style="--range:${color(i)};--amount:${value*100}%;accent-color:${color(i)}" aria-label="${quote(t.title)}" aria-valuetext="${esc(unitF(l,value))}" data-range="input:${i}" value="${Math.round(value*1000)}">`}
    ${btn('drive:'+i+':1',t.high,'','dg-out '+on(value>=.5))}</div></div>`
 }).join('')
}
function outputStatus(f,q){
 const d=f.d
 if(d.output==='flag'&&q.on&&q.pose<8)return 'Raise requested · flag moving'
 if(d.output==='flag'&&!q.on&&q.pose>0)return 'Lower requested · flag moving'
 if(d.output==='fan'&&!q.on&&q.motor>.02)return 'Fan coasting'
 return outputsF[d.output][q.on?'on':'off']
}
function simulationPage(u){
 const f=product(u),d=f.d,q=pointNowF(f),valid=inspect(f,u.build.wires).complete,rec=f.mode==='recorded',goal=target(f),err=goal?.errors.length
 if(!valid)return page(u,lead('Reconnect the signal','The model assumes a correct connection. Resolve the patch before you play it.')+btn('view:wires','Check wiring','wire','dg-primary'))
 const miss=rec&&err>0
 const card=`<div class="dg-simhero">
    <div><div class="dg-photo">${photograph(d,q,'demo')}</div>
    <div class="dg-device"><b>${esc(outputStatus(f,q))}</b>${btn('follow:open','Why at '+q.ms+' ms?','tree','dg-out ds-explain')}</div></div>
    <div>${inputs(u)}</div></div>`
 const comparison=u.trial?.replay&&rec
 const tests=btn('tests','Saved tests'+(u.tests.length?' · '+u.tests.length:''),'check','dg-out')
 if(comparison)return page(u,bar(lead('Compare the change','Preview only. The saved design still drives the scope.'),btn('panel:guide','Review change','tune','dg-out'))+
   compareInterval(u)+'<div class="dg-big-scope">'+chart(u,true)+'</div>'+tests+
   (fernInputBG(f)?btn('shifts','Vary sensor timing','graph','dg-out'):'')+
   pairs([['Current misses',err+' / 400'],['Proposed misses',u.trial.replay.errors.length+' / 400']]))
 return page(u,bar(lead('Simulation','Change a sensor to create a new input step.'),tests+btn('events:project','Logic analyzer','graph','dg-out')+btn('code','Controller','code','dg-out'))+
   card+`<div class="dg-choice"><div class="dg-seg">${btn('mode:hands','Manual','',on(f.mode==='hands'))}${btn('mode:sweep','Sequence','',on(f.mode==='sweep'))}${f.csv?btn('mode:recorded',f.csv.want?'Goal':'Trace','',on(rec)):''}</div>
    <span class="dg-grow"></span>${btn('sequence','Draw','edit','dg-light')}${btn('signals','Signals','folder','dg-light')}</div>
    <div class="dg-big-scope">${chart(u,true)}</div>
    ${compareInterval(u)}
    ${miss?`<div class="dg-fault">${icon('warn',20)}<div><b>${err===1?'1 sample differs':err+' of 400 samples differ'}</b><small>First difference at ${goal.trace[goal.errors[0]].ms} ms</small></div>${btn('follow:miss','Explain','tree','dg-out')}${btn('fit','Compare fix','tune','dg-primary')}</div>`:
       rec&&goal?`<div class="dg-good">${icon('check')} All 400 nominal samples match. ${btn('review','Check tolerances','right','dg-out')}</div>`:''}
    ${section('At this sample',pairs([...d.lanes.map((l,i)=>[describeLaneF(l),q.volts[i].toFixed(4)+' V · '+(q.gates[i]?'true':'false')]),['Condition held',q.held+' / '+d.wait+' ms'],...(rec&&goal?[['Requested state',f.csv.rows[f.at].want?'High':'Low']]:[])]))}
    ${fernInputBG(f)?btn('shifts','Try 425 timing cases','graph','dg-out'):''}
    ${links([['Advanced timeline','classic:timeline'],['Teach by example','classic:teach'],['Probe loading','probe:open:project'],['Export CSV','download:csv']],'dg-out')}`)
}
function releasePage(u){
 const f=product(u),b=boardForF(f),r=currentReview(u),fit=caseBG(f)
 const title=r?r.pass?'Simulation checks complete':'Review the findings':'Review this revision'
 const failed=r?.results.filter(v=>v.passed===false)||[]
 const detail=r?r.results.filter(v=>v.passed===true).length+' checks passed · '+failed.length+(failed.length===1?' needs attention':' need attention'):'Check both the intended design and your virtual connections.'
 const list=items=>items.map(v=>`<button type="button" data-do="finding:${v.key}" class="dg-finding${v.passed===false?' dg-failed':''}"><span class="dg-badge ${v.passed===false?'amber':v.passed===null?'gray':''}">${icon(v.passed===null?'minus':v.passed?'check':'warn')}</span><span><b>${esc(v.title)}</b><small>${esc(v.detail)}</small></span>${icon('next')}</button>`).join('')
 const rows=r?list(r.results.filter(v=>v.passed!==false)):''
 return page(u,bar(lead(title,detail),(r?.pass?btn('download:packet','Download ZIP','save','dg-primary'):'')+btn('review',r?'Check again':'Review design','check',r?.pass?'dg-out':'dg-primary'))+
    `${failed.length?`<div class="dg-blockers">${list(failed)}</div>`:''}<div class="dg-review-card">${miniBoard(f.d)}<div><h3>${esc(f.d.name)} · r${f.rev}</h3>${pairs([['Input board',sizeOf(b)],['Parts',b.parts.length],['Copper',round(b.length,2)+' mm'],['Case',round(fit.outerW)+' × '+round(fit.outerH)+' mm']])}</div></div>
    ${pendingEdit(u)?`<section class="rg-pending">${line('Changes are waiting','edit')}<p>Apply or discard the proposed changes to review this design.</p>${u.trial?btn('panel:guide','Show preview','tune','dg-out'):btn('page:Brief','Open brief','edit','dg-out')}</section>`:''}
    ${studyCard(u,r)}
    ${rows}
    <section class="dg-section">${line('Draft files','folder')}
     <p>KiCad, controller source, SPICE, case study, editable project and check results. Only the filter board is laid out. Virtual sensors and the controller stay in the simulator.</p>
     ${r?.pass?'':'<p class="wg-lock">'+icon('info')+(r?'The draft ZIP unlocks after all required checks pass.':'Review this revision to prepare the draft ZIP.')+'</p>'}
     ${r&&!r.pass?'<small>Resolve failed checks before creating the complete package. You can always save the design.</small>':''}
     <p class="wg-caution"><b>Simulation only.</b> Leave hardware unpowered. Contact sensing, interlocks and physical dimensions still need testing.</p>
     ${links([['Save design','save','save'],['Code','code','code'],['Budget','download:bom'],['SPICE '+refLetter(f.lane),'download:input'],['Signals','download:vcd'],...(!fit.issues.length?[['Tray STL','download:tray'],['Cover STL','download:cover']]:[])],'dg-out')}
    </section>${section('Build and debug',links([['Assembly guide','practice','grid'],['Find a fault','classic:debug','repair'],['Bench & AD2','lab:launch','graph'],['Saved tests','tests','check']],'dg-out'))}`)
}
