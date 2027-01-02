// The plan and the survey are rendered from different sources. A missing
// lead or identity in the survey is never filled from the placement plan.
function labTitle(d){
 return d.name||'Untitled circuit'
}
function labHeader(u,ctx){
 const {q,w,state,physical}=ctx
 return `<header class="dg-head lb-head">
  <div class="dg-project"><button type="button" data-do="lab:leave" class="dg-brand" aria-label="Back to designer">${brand}<b>BenchGuide</b></button>
  <button type="button" class="dg-name" data-do="lab:drawer" aria-label="Open circuits, ${quote(q.title)}"><span>${esc(q.title)}</span>${icon('down',14)}</button>
  </div>
  <nav aria-label="Bench steps">${benchTabs.map(v=>btn('lab:tab:'+v,v,'',on(q.tab===v)).replace('<button ',q.tab===v?'<button aria-current="page" ':'<button ')).join('')}</nav>
  <div class="dg-ops">${btn('lab:leave','Designer','left','dg-flat lb-designer')}${btn('lab:open','Open','folder','dg-out')}${btn('lab:files','Save','save','dg-primary')}</div>
 </header>`
}
function labMap(ctx){
 const {w,s,q,facts,lead,part}=ctx,observed=facts.current&&q.tab==='Inspect'
 const graph=observed?w.report.graph:null,decoded=observed?w.evidence.decoded:null
 const anonymous=w.report?.assignment?.status==='unresolved'
 const actual=observed?(anonymous?{}:graph.leads):w.placed
 const loc=observed?actual[lead]:actual[lead]||w.plan.map[lead]
 const map=new Map(Object.entries(actual).map(([id,h])=>[h,id]))
 const W=734,H=343,g=new Canvas(W),mat=materialsBG(g)
 const at=id=>[86+(column(id)-1)*51,81+rowOf(id)*46]
 const probes=!observed&&s.probes?s.probeSites:[]
 const cue=observed?null:pinNo(lead)
 const showPins=pinsOf(part)
 const net=q.net
 const good='#0c966b',red='#e05032',gold='#f7af47',weak='#7b8792'
 g.add('<defs><linearGradient id="lb-resin" x1="0" y1="0" x2="0.18" y2="1"><stop stop-color="#fafaf5"/><stop offset=".5" stop-color="#eceee9"/><stop offset="1" stop-color="#c9d2d2"/></linearGradient><linearGradient id="lb-well" x2=".14" y2="1"><stop stop-color="#c6cbcb"/><stop offset="1" stop-color="#f1f2ec"/></linearGradient></defs>')
 g.rect(12,26,710,302,'#080c1180',23)
 g.rect(12,20,710,299,'#657477',18,'#101b23',2)
 g.rect(12,14,710,295,'url(#lb-resin)',18,'#ffffff',1)
 for(let j=0;j<5;j++)for(const x of [39,694])g.mid(x,81+j*46,'ABCDE'[j],15,'#536776',620,true)
 for(let i=1;i<=12;i++){
   const x=86+(i-1)*51,active=!ctx.cueOnly&&loc&&column(loc)===i,illum=probes.some(h=>column(h)===i)
   const group=observed&&facts.full&&facts.netlist&&graph.nodes[lead]
   const inNet=observed?group!=null&&group!==false&&Object.keys(actual).some(k=>graph.nodes[k]===group&&column(actual[k])===i):
      net&&w.plan.keys.some(k=>netAtE(w,k)===net&&column(w.plan.map[k])===i)
   g.mid(x,40,i,15,active?'#006449':'#536776',660,true)
   g.rect(x-21,58,42,230,active?'#9cdec9':inNet?'#bcd9ff':illum?'#a2cfdd':'url(#lb-well)',10,'#a6b2b4',1)
   g.line(x,81,x,265,active?'#4b9379':'#9da7aa',4)
 }
 let controls=''
 const marked=[]
 for(const h of sockets){
    const [x,y]=at(h),id=map.get(h),sense=id&&observed?graph.status[id]:null
    const seen=observed?!!decoded.occupied[h]:!!id
    const weakPin=decoded?.uncertain?.includes(h)||sense&&sense.state!=='good'&&sense.state!=='poor'
    const next=!ctx.cueOnly&&h===loc,other=!ctx.cueOnly&&!observed&&showPins.some(k=>h===(actual[k]||w.plan.map[k]))
    const probe=probes.indexOf(h),fault=sense?.state==='poor'||w.conflict?.site===h
    g.rect(x-12.7,y-13,25.4,27,'#fafbf8',5)
    g.rect(x-12.7,y-13.5,25.4,26,'#85969d',5)
    g.rect(x-10,y-9,20,20,'#475560',4)
    g.rect(x-7.2,y-6.7,14.4,14.4,'#12202b',3.5)
    const pen=fault?red:weakPin?gold:seen?good:other?'#1c8c78':weak
    if(seen){
       g.circle(x,y,6,id?.[0]==='V'?pinNo(id)?'#1f3341':red:mat.aluminium,'#ffffff',1)
       if(id?.[0]==='V')g.mid(x,y,pinNo(id)?'−':'+',12,'#ffffff',720)
    }
    if(fault||weakPin||next||other||seen&&observed){
       const tint=fault||weakPin?pen:next?'#00634e':pen
       g.circle(x,y,next?18:15,'none',tint,next?3.6:2)
       if(!seen&&next&&!observed)g.circle(x,y,5,green)
       if(next||fault||weakPin)marked.push([x,y,tint,fault?'!':weakPin?'?':''])
    }
    if(probe>=0){
       g.circle(x,y,15,'#102338',[orange,green,'#9cb6ee'][probe],3)
       g.mid(x,y,['IN','OUT','0'][probe],10.5,[orange,green,'#9cb6ee'][probe],650,true)
    }
    if(!ctx.cueOnly&&!probes.length&&((!observed&&!w.readOnly)||id)){
       const action=observed||w.readOnly?'lab:select:'+id:'lab:socket:'+h
       const text=h+(id?' · '+id+(sense?' · '+sense.state:' inserted'):', place '+lead)
       if(!observed||w.plan.keys.includes(id))controls+=`<button type="button" data-do="${quote(action)}" data-grid="${h}" aria-label="${quote(text)}" title="${quote(text)}" tabindex="${next?0:-1}" style="left:${(x-24)/W*100}%;top:${(y-22)/H*100}%;width:${48/W*100}%;height:${44/H*100}%"></button>`
    }
 }
 for(const p of w.plan.pieces){
    const keys=pinsOf(p)
    if(!keys.every(k=>sockets.includes(actual[k])))continue
    const body=observed?surveyPart(w,p):p
    // A package rendered on evidence must have resolved identity and value.
    if(!body||body.kind==='V')continue
    const positions=keys.map(k=>at(actual[k]))
    if(positions.length>2){
       if(!observed)for(const [i,[x,y]] of positions.entries())g.mid(x,y,i+1,10,'#0c1721',720,true)
       continue
    }
    const [[x0,y0],[x1,y1]]=positions,mx=(x0+x1)*.5,my=(y0+y1)*.5
    const angle=Math.atan2(y1-y0,x1-x0)*180/Math.PI,len=Math.hypot(x1-x0,y1-y0)
    const wire=body.kind==='W'
    if(wire){
       const d=`M${x0} ${y0}C${x0} ${y0-32} ${x1} ${y1-32} ${x1} ${y1}`
       g.path(d,'#254166',8);g.path(d,'#599ceb',5)
    }else{
       g.line(x0,y0+3,x1,y1+3,'#33424c3d',7)
       g.line(x0,y0,x1,y1,'#455966',5.3)
       g.line(x0,y0-1,x1,y1-1,'#f7fafb',2.5)
    }
    if(body.kind==='R')resistorBG(g,mx,my,angle,Math.min(len*.86,105),24,body.value,mat)
    if(body.kind==='C'||body.kind==='L'){
       const polar=body.kind==='C'&&body.polar
       g.add(`<g transform="translate(${mx} ${my}) rotate(${angle})">`)
       g.rect(-22,-13,46,29,'#162a3d3b',7)
       const unknown=observed&&body.kind==='C'&&body.polar==null
       g.rect(-22,-15,44,29,unknown?'#465966':polar?mat.can:mat.ceramic,6,'#384450',1.2)
       if(unknown)g.mid(0,4,'C',15,'#ffffff',700,true)
       if(body.kind==='L')for(let i=-16;i<=16;i+=5)g.line(i,-14,i+2,13,'#743823',2.7)
       if(polar){
          g.rect(10,-14,8,27,'#cad6df',1);g.mid(14,0,'−',13,'#1c2735',700)
          g.mid(-13,0,'+',13,'#f6f7f8',710)
       }
       endE(g)
    }
 }
 for(const [x,y,pen,sign] of marked){
    g.circle(x,y,18,'none',pen,3)
    if(sign){g.circle(x+12,y-13,8,pen,'#ffffff',1.4);g.mid(x+12,y-13,sign,12,'#fff',700)}
 }
 if(observed&&loc&&map.get(loc)===lead&&decoded.occupied[loc]&&!decoded.uncertain?.includes(loc)&&
    !graph.unresolved?.[pinName(lead)]&&Object.values(actual).filter(h=>h===loc).length===1){
    // The socket and its matching row are both marked. Use the observed
    // pin only, never a suggested address from the plan.
    const [x,y]=at(loc)
    const ink=graph.status[lead]?.state==='poor'?'#983217':'#084b3d'
    g.rect(x-24,23,48,31,ink,8,'#fff',1.5)
    g.mid(x,39,loc,17,'#fff',690,true)
    g.add('<path d="M'+(x-5)+' 52h10l-5 7Z" fill="'+ink+'"/>')
    for(const edge of [39,694]){
       g.rect(edge-14,y-15,28,30,ink,7,'#fff',1)
       g.mid(edge,y,loc[0],16,'#fff',690,true)
    }
 }
 if(!ctx.cueOnly&&loc&&!observed&&!actual[lead]&&!w.conflict&&!probes.length){
    // A hollow outline represents a suggestion. It is never part of the
    // observation map, and it never occupies a hole in the electrical model.
    const [x,y]=at(loc)
    const tip=cue%2?'−':'+',label=loc+(part.polar?' '+tip:'')
    g.rect(x-24,23,48,31,'#074938',8,'#e6fff1',1.7)
    g.mid(x,39,label,15,'#f3fff5',670,true)
    g.add('<path d="M'+(x-5)+' 52h10l-5 7Z" fill="#074938"/>')
 }
 if(!ctx.cueOnly&&loc&&!observed&&!actual[lead]&&part.polar){
    const [x,y]=at(loc)
    g.circle(x,y,10,'#073e36')
    g.mid(x,y,cue%2?'−':'+',15,'#ffffff',750)
 }
 if(ctx.cueOnly)for(const [i,hole] of ctx.cueOnly.entries()){
    const [x,y]=at(hole),ink=i?'#9a5211':'#075746'
    g.circle(x,y,19,'#fff',ink,2.6)
    g.circle(x,y,15,ink)
    g.mid(x,y,hole,13,'#fff',700,true)
 }
 g.mid(367,298,w.surface==='mini'?'MINI   /   A – E   ·   1 – 12':'B E N C H G U I D E    /    1 2   S T R I P S',9,'#718083',640,true)
 return `<div class="dg-plan lb-map">${stage(g,W,H,'lab')}${controls}</div>`
}
function pinNumbers(w,p,mode='plan'){
 return `<div class="lb-leads">${pinsOf(p).map((k,i)=>{
    const observed=mode==='observed'
    const blocked=observed&&(w.report.assignment?.status==='unresolved'||w.report.graph.unresolved?.[p.ref])
    const site=blocked?null:observed?w.report.graph.leads[k]:w.placed[k]||w.plan.map[k]
    const where=observed?site||'Unseen':w.placed[k]?'✓ '+site:site
    return `<button type="button" data-do="lab:select:${quote(k)}" aria-pressed="${w.selected===k}" class="${on(w.selected===k)}"><b>${esc(k)}</b> <span>${esc(observed&&p.kind==='C'&&!surveyPart(w,p)?.polar?'Lead '+(i+1):pinRole(p,i))}</span><em>${esc(where)}</em></button>`
 }).join('')}</div>`
}
function planSheet(ctx){
 const {q,w,planned}=ctx,d=w.d
 const heading=lead('Connection plan',d.parts.length+' parts · '+d.nets.length+' networks · '+w.plan.keys.length+' pins')
 const active=q.net||netAtE(w,w.selected)
 const marks=d.nets.map((n,i)=>btn('lab:net:'+n,printableNet(n),'patch',on(active===n)+' dg-chip')).join('')
 const components=w.plan.pieces.map(p=>{
    const id=p.ref===pinName(w.selected)
    const pins=pinsOf(p).map((k,j)=>{
       const net=netAtE(w,k)
       return `<button type="button" class="lb-char ${on(active===net)}" data-do="lab:select:${quote(k)}"><em>${esc(k)}</em><span>${esc(pinRole(p,j))}</span><b>${esc(printableNet(net))}</b><em>${esc(w.plan.map[k])}</em></button>`
    }).join('')
    return `<div class="lb-plan-row ${on(id)}"><div>${icon(({R:'res',C:'cap',W:'wire'})[p.kind]||'board',22)}<b>${esc(p.ref)}</b><small>${esc(partValue(p))}</small></div><div>${pins}</div></div>`
 }).join('')
 return `<div class="lb-paper">${bar(heading,(layoutReady(q)?btn('arrange:open','Compare layouts','grid','dg-out'):'')+btn('lab:tab:Assemble',w.readOnly?'View layout':'Start assembly','right','dg-primary'))}
 <div class="lb-status ${planned?'':'late'}">${icon(planned?'check':'warn')}<span>${planned?'Each planned connection matches the source netlist.':'Resolve the conflicting position before continuing.'}</span></div>
 ${!q.sketch?pathDiagram(d,pinName(w.selected),active,false,ctx.narrow):''}
 ${q.sketch?`<div class="lb-drawing">${gridScene(q.sketch,null,null,pinName(w.selected),false,w)}</div>${btn('lab:editDrawing','Continue drawing','edit','dg-out')}`:''}
 <div class="dg-actions lb-nets">${canExplore(d)&&!ctx.waiting?btn('compare:open','Try a value','tune','dg-out'):''}${fxLink(ctx)}${marks}${d.canSim&&!d.acPractice?btn('probe:open:project','Probe loading','graph','dg-out'):''}</div>${components}
 <details><summary>Normalized circuit</summary><pre>${esc(d.normalized)}</pre></details>
 <details><summary>Original source</summary><pre>${esc(d.source)}</pre></details>
 </div>`
}
function assemblySheet(ctx){
 const {q,s,w,lead:key,part,waiting,planned,physical}=ctx
 if(waiting)return pendingSheet(ctx)
 if(w.readOnly)return evidenceSheet(ctx)
 const filled=w.placed[key],site=filled||w.plan.map[key],done=!pending(w).length&&!w.conflict
 const kind=({V:'source',C:'capacitor',R:'resistor',L:'inductor',W:'wire',E:'ideal amplifier'})[part.kind]||'part'
 const title=w.conflict?'Review '+key+' at '+site:s.probes?'Three unused probe holes':done?'All leads placed':filled?'Selected '+key+' at '+site:'Place '+part.ref+' · lead '+(pinNo(key)+1)+' in '+site
 const note=s.probes?['Input','Output','Return'].map((name,i)=>name+' '+s.probeSites[i]).join(' · '):w.conflict?w.conflict.why:
   done?'The placements are consistent. A separate scan checks contact, connections and identity.':
   partValue(part)+' '+kind+' · '+key+' · '+pinRole(part,pinNo(key))+' · '+printableNet(netAtE(w,key))
 let noProbes=''
 if(done&&!s.probes&&w.d.canSim){
    try{probePoints(w)}catch(e){noProbes=e.message}
 }
 const miniBoard=w.surface==='mini'
 const checkFit=fitD(w)
 const preview=scenePoint(q)
 const controls=w.conflict?btn('lab:place','Use '+w.plan.map[key],'repair','dg-primary'):done?
    btn('lab:inspect','Simulate scan','aperture','dg-primary',!w.d.canSim||w.d.acPractice)+btn('lab:probes',s.probes?'Hide probes':'Probe cues','pin','dg-out',!w.d.canSim||!!noProbes):
    btn('lab:place','Place in '+site,'plus','dg-primary',!!filled)+btn('lab:fill','Fill remaining','grid','dg-out')
 return `<div class="lb-assembly">
    <div class="lb-board">
     <div class="dg-between"><div class="dg-seg">${btn('lab:toggle','Hole map','grid',on(!q.scene),!q.scene)}${btn('lab:toggle','3D guide','box',on(q.scene),q.scene)}</div>
      ${q.scene?`<div class="od-tools">
      ${mini('lab:rotate:-20','left','Rotate left','dg-light')}
      ${btn('lab:flat',q.angle.tilt===90?'Angle':'Top','','dg-light')}
      ${mini('lab:rotate:20','right','Rotate right','dg-light')}
      ${s.probes?'':btn('orbit:closeup',q.closeup?'Full board':'Close up',q.closeup?'minus':'plus','dg-out')}
      ${mini('orbit:home','fit','Reset 3D view','dg-light')}
      </div>`:(!done?btn('arrange:open','Compare layouts','grid','dg-out',!layoutReady(q)):'')}
     </div>
     ${miniBoard?'<div class="mb-bank"><b>170-point mini breadboard</b><span>Use A–E, strips 1–12 · Manual practice</span></div>':''}
     ${q.scene?stationShape(ctx):stripView(ctx)}
     <div class="lb-caption"><span>${Object.keys(w.placed).length} / ${w.plan.keys.length} leads</span><progress aria-label="Leads placed" value="${Object.keys(w.placed).length}" max="${w.plan.keys.length}"></progress><span>${planned?'Equivalent plan':'Placement conflict'}</span>${stripToggle(ctx)}</div>
    </div>
    <div class="lb-work">${bar('<h3>'+esc(preview?'Current plan · '+key+' at '+site:title)+'</h3>',mini('lab:remove','minus','Remove selected lead','dg-out',!filled)+mini('lab:undo','undo','Undo placement','dg-out',!w.undo.length))}
       <p>${esc(note)}</p><div class="dg-actions">${preview?'':controls}</div>
       ${noProbes?`<p class="mb-fit">${esc(noProbes)}</p>`:''}
       ${checkFit.length?`<p class="mb-fit">Check the spacing. ${esc(checkFit.slice(0,3).join(' · '))}. Measure between the bends before choosing a layout.</p>`:''}
       ${pinNumbers(w,part)}
    </div></div>`
}
function evidenceRows(ctx){
 const {w,facts}=ctx
 const entries=w.plan.keys.map(k=>{
    const g=w.report.graph,p=g.status[k]
    const unknown=w.report.assignment?.status==='unresolved'||g.unresolved?.[pinName(k)]
    const observed=!unknown&&facts.full&&g.nodes[k]!=null?'N'+g.nodes[k]:'Unresolved'
    const contact=p?.state==='poor'?'bad':p?.state==='good'?'ok':''
    const value=!unknown&&finite(p?.r)?si(p.r,'Ω',3):'—'
    return `<tr><td>${btn('lab:select:'+k,k,'',on(k===w.selected))}</td><td>${esc(printableNet(netAtE(w,k)))}</td>
      <td>${esc(unknown?'?':g.leads[k]||'Missing')}</td><td class="${contact}">${esc(value)}</td><td>${esc(observed)}</td></tr>`
 })
 return `<div class="dg-table"><table><thead><tr><th>Pin</th><th>Plan</th><th>Seen</th><th>Contact</th><th>Group</th></tr></thead><tbody>${entries.join('')}</tbody></table></div>`
}
function surveyPart(w,p){
 const piece=evidencePartE(w,p)
 if(!piece||p.kind!=='C')return piece
 const sites=pinsOf(p).map(k=>w.report.graph.leads[k])
 const record=reportedE(w)?.bodies.find(v=>v.kind==='C'&&v.ends.length===sites.length&&v.ends.every((h,i)=>h===sites[i]))
 // Ordered ends and an orientation check are not proof of a polarized package.
 return {...piece,polar:typeof record?.polar==='boolean'&&record.orientation===true?record.polar:null}
}
function evidenceSheet(ctx){
 const {w,q,facts,waiting,state}=ctx
 if(waiting)return pendingSheet(ctx)
 if(!facts.current)return absentSheet(ctx)
 const statuses=[['Occupied',facts.occupied+' / '+facts.n,!facts.uncertain&&facts.occupied===facts.n],['Contact',facts.good+' / '+facts.n,!facts.poor&&facts.good===facts.n],['Connectivity',facts.full?facts.matched?'Matches':'Differs':'Unresolved',facts.matched],['Identity',facts.identities+' / '+facts.expected,facts.identities===facts.expected]]
 const body=`<div class="lb-metrics">${statuses.map(([name,result,ok])=>`<div class="${ok?'pass':'needs'}"><span>${esc(name)}</span><strong>${esc(result)}</strong></div>`).join('')}</div>`
 const details=w.plan.pieces.filter(p=>p.kind!=='W').map(p=>{
    const actual=surveyPart(w,p)
    return [p.ref+' · '+partValue(p),actual?partValue(actual)+(actual.kind==='C'&&actual.polar==null?' · package polarity unknown':''):'Unresolved']
 })
 const note=facts.full?'Group numbers come from the observed electrical connections.':'Unknown connections stay blank until the contact and wiring evidence is complete.'
 return `<div class="lb-evidence">
   <div class="lb-board">${measuredChoices(ctx)}</div>
   <div class="lb-work">${body}${evidenceHelp(ctx)}${evidenceRows(ctx)}<p class="dg-sub">${esc(note)}</p>
    <details><summary>Component readings</summary>${pairs(details)}${btn('lab:tab:Tester','Component tester','tune','dg-out')}</details>
    ${facts.netlist?`<details><summary>Reconstructed SPICE</summary><pre>${esc(facts.netlist)}</pre>${btn('lab:save:observed','Save reconstructed SPICE','save','dg-out')}</details>`:
     '<p class="lb-blocked">As-built SPICE is withheld until every necessary observation is resolved.</p>'}
   </div></div>`
}
function pendingSheet(ctx){
 const {w,q}=ctx
 return `<div class="lb-empty">${icon('clock',38)}${lead('The old readings have expired.','Revision '+w.rev+' needs a new observation. Old contacts, identified values and waveforms cannot verify this edit.')}
   ${q.demo?btn('lab:newscan','Replay fresh inspection','aperture','dg-primary'):btn('lab:attach','Choose a fresh survey','folder','dg-primary')}
   ${btn('lab:save:pending','Save pending recheck','save','dg-out')}</div>`
}
function absentSheet(ctx){
 const {w}=ctx
 return `<div class="lb-empty">${icon('aperture',38)}${lead('A plan needs an observation.',w.surface==='mini'?'Place the leads to simulate an inspection. This practice board has no electrical sensing or lamp link.':'Place the leads and simulate a scan, or attach a compatible survey. No component is marked present just because it appears in the source.')}
 <div class="dg-actions">${btn('lab:tab:Assemble','Open assembly','grid','dg-primary')}${canExplore(w.d)?btn('compare:open','Compare predictions','graph','dg-out'):''}${w.surface==='mini'?'':btn('lab:attach','Attach survey','folder','dg-out')}</div></div>`
}

function stationChart(q,z,narrow=false){
 const {i,at,bounds,ref,observed,prior,format,xLabel,unit}=z
 const data=[...bounds.flat(),...ref,...observed,...(prior||[])],mn=Math.min(...data),mx=Math.max(...data)
 const margin=Math.max(1e-6,(mx-mn)*.09),lo=mn-margin,hi=mx+margin
 const W=narrow?360:710,H=narrow?200:236,g=new Canvas(W),left=narrow?43:55,width=W-left-(narrow?22:25)
 const X=j=>left+width*(q.mode==='step'?j/(at.length-1):Math.log(at[j]/at[0])/Math.log(at.at(-1)/at[0]))
 const Y=n=>H-35-(n-lo)/(hi-lo)*(H-57)
 const path=(a,back=false)=>{
   const ps=a.map((v,n)=>round(X(n))+' '+round(Y(v)))
   return (back?ps.reverse():ps).join('L')
 }
 const mean=(lo+hi)/2
 for(const value of [mn,(mn+mean)/2,mean,(mean+mx)/2,mx]){
    g.line(left,Y(value),W-21,Y(value),'#38434f',1,'3 4')
    g.label(left-9,Y(value)+4,round(value,2),11.5,dim,450,'end',true)
 }
 const ticks=q.mode==='step'?(narrow?[0,19,39,59]:[0,9,19,29,39,49,59]):narrow?[0,2,4,6]:at.map((_,n)=>n)
 for(const n of ticks){
    g.line(X(n),17,X(n),H-30,'#374451',1,'3 5')
    g.mid(clip(X(n),38,W-34),H-14,xLabel(n),11.5,dim,500,true)
 }
 g.path('M'+path(bounds.map(v=>v[1]))+'L'+path(bounds.map(v=>v[0]),true)+'Z','none',0,'#71dab735')
 if(prior)g.path('M'+path(prior),orange,2.5,'none','3 5')
 g.path('M'+path(ref),light,1.85,'none','6 4')
 g.path('M'+path(observed),green,2.5)
 if(q.mode!=='step')for(let j=0;j<at.length;j++)g.circle(X(j),Y(observed[j]),3.65,green,'#173731',1.3)
 g.line(X(i),8,X(i),H-28,'#f4cb7b',1.25)
 for(const [arr,c] of [[ref,light],[observed,green],[prior,orange]])if(arr)g.circle(X(i),Y(arr[i]),4.8,c,'#101821',1.8)
 g.mid(26,11,unit,12,dim,510,true)
 const range=`<label class="lb-scrub"><span>${esc(xLabel(i))}</span><input type="range" min="0" max="${at.length-1}" value="${i}" data-range="bench" aria-label="Response sample" aria-valuetext="${quote(spokenSample(z))}"></label>`
 return `<div class="lb-chart" style="--ratio:${W}/${H}">${stage(g,W,H,'labplot')}${range}</div>
   <div class="lb-readout">${[['Model',ref,light],['This record',observed,green],['Before edit',prior,orange]].filter(([,x])=>x).map(([name,a,c])=>`<div style="--line:${c}"><small>${name}</small><b>${esc(format(a[i]))}</b></div>`).join('')}</div>
   <p class="dg-sub">Model band at ${esc(xLabel(i))} · ${esc(format(bounds[i][0]))} to ${esc(format(bounds[i][1]))}. Includes tolerance and comparison allowances.</p>`
}
function stationSignals(ctx){
 const {s,q,w,facts,raw,waiting}=ctx
 if(waiting)return pendingSheet(ctx)
 if(!facts.current)return absentSheet(ctx)
 if(!facts.signals)return `<div class="lb-empty">${icon('warn',36)}${lead('Signal comparison withheld','Resolve the connection, identity and polarity checks first. No usable current response is available.')}${btn('lab:tab:Inspect','Check the leads','left','dg-primary')}</div>`
 const z=prepareSignals(q),stats=ctx.metrics||{}
 if(!z||facts.timed&&stats.status==='unavailable')return `<div class="lb-empty">${lead('Incomplete acquisition',stats.reason||'This capture cannot be compared.')}</div>`
 const r=w.report,load=raw.load,metric=stats[q.mode],c=raw.capture
 const tags=Object.entries(r.checks).map(([k,t])=>`<span class="${t.pass?'ok':'bad'}">${icon(t.pass?'check':'x',15)}${esc(checkLabelE[k])}</span>`).join('')
 const timing=facts.timed?'Channels 1 and 2 sampled strips '+c.pair.join(' and ')+' together per block. '+c.blockTimes.length+' blocks ran sequentially. First to last completion '+(Number(BigInt(c.blockTimes.at(-1))-BigInt(c.blockTimes[0]))/1e9).toFixed(3)+' s.':'Practice simulation without independent acquisition timing.'
 const summary=[['DC model / record',si(r.model.nominal.dc[0],'V',4)+' / '+si(r.samples.dc[0],'V',4)]]
 if(metric)summary.push(['Samples outside band',metric.outside+' / '+metric.count],['Peak absolute difference',round(metric.absDelta,4)+' '+metric.unit])
 if(stats.crossingSeconds&&q.mode==='step'){
    const fmt=x=>finite(x)?si(x,'s',4):'Not reached'
    summary.push(['63% step · model',fmt(stats.crossingSeconds.predicted)],['63% step · record',fmt(stats.crossingSeconds.recorded)])
 }
 return `<div class="lb-paper"><div class="lb-chart-head">${line('Response · r'+w.rev,'graph')}
    ${ctx.map?btn('capture:open','Capture map','clock','dg-out cq-access'):''}
    <div class="dg-seg">${[['step','Step'],['db','Gain'],['phase','Phase']].map(([k,n])=>btn('lab:plot:'+k,n,'',on(q.mode===k))).join('')}</div></div>
   <div class="lb-checks">${tags}${fxLink(ctx)}${ctx.splittable?btn('split:open','Why two circuits fit','patch','dg-out sp-open'):''}</div>
   ${stationChart(q,z,ctx.narrow)}
   ${bar(pairs(summary),metric?btn('lab:peak','Peak difference','aperture','dg-out'):'')}
   <div class="lb-load"><h3>${facts.timed?'Acquisition timing':'Simulation timing'}</h3><p>${esc(timing)}</p>
    <div class="dg-actions">${canExplore(w.d)?btn('compare:open','Try a value','tune','dg-out'):''}${btn('probe:open:project','Compare probe loading','graph','dg-out')}</div>
    <details><summary>Load and calibration assumptions</summary>
     ${pairs([['Series resistance',si(load.series,'Ω')],['Input resistance',si(load.rin,'Ω')],['Input capacitance',si(load.cin,'F')],['Stray capacitance',si(load.stray,'F')]])}
     <p>Gain is relative to the declared source. The comparison uses the receiving circuit in this record. Reported calibration, routing and instrument identity require independent verification. This is a buffered model. A direct scope connection has different loading.</p>
    </details>
   </div>
 </div>`
}
function stationHistory(ctx){
 const {q,s,w,facts,waiting}=ctx
 const z=waiting?w.waitingE.prior:w
 const records=inspectionListF(z)
 if(!records.length)return absentSheet(ctx)
 const rows=records.map(v=>`<li><div class="lb-rev">r${v.rev}</div><div>
    ${bar('<h3>'+esc(v.title)+'</h3>','<small>'+(waiting||!v.current?'Historical':'Current')+'</small>')}
    <p>${esc(v.contact)}</p><p>${esc(v.verdict)}</p>
    ${v.signal?`<div class="hs-repeat">${['DC','Step','Gain','Phase'].map((label,i)=>
       `<span class="${v.results[i]==='Pass'?'ok':'bad'}">${icon(v.results[i]==='Pass'?'check':'x',14)}${label}<b>${v.results[i]}</b></span>`).join('')}</div>`+pairs([['Step at 1 ms',v.point]]):''}
 </div></li>`).join('')
 const text=facts.accepted?'The replacement inspection passed the failed checks and the complete functional comparison.':waiting?'The previous results have expired. Awaiting a new observation.':'A repair needs a new observation on a later revision.'
 return `<div class="lb-paper">${lead('Repair history',text)}<ol class="lb-log">${rows}</ol>
 ${waiting?btn('lab:tab:Inspect','Continue recheck','right','dg-primary'):btn('lab:save:sheet','Save inspection report','save','dg-primary')}</div>`
}
function meterSide(ctx){
 const {q,w}=ctx,p=meterTarget(w),r=currentMeter(q)
 if(!p)return '<p>Choose a circuit with at least one passive part.</p>'
 const notes={R:'Resistance opposes current. An ideal resistor has the same impedance at every frequency.',C:'A capacitor stores charge. Its impedance falls as frequency increases.',L:'An inductor stores energy in a magnetic field. Its impedance rises as frequency increases.'}
 const tips=r?.status==='ambiguous'?'Several paths lead between these pins. Try R1 and compare the result.':
    r?.status==='identified'?notes[r.estimated]:w.readOnly?'Use the record attached to this revision. An earlier sweep cannot identify a part after a repair.':'Select a part and simulate the readings for this layout.'
 return `<div class="lb-callout">${line(p.ref+' on this board','aperture')}<p>${esc(tips)}</p>
    ${pinNumbers(w,p,'observed')}
    <p>${btn('lab:tab:Inspect','Locate on board','grid','dg-out')}</p></div>
    <small>Impedance uses different calibration standards from the voltage receiver. Neither calibration verifies a physical instrument here.</small>`
}
function stationSide(u,ctx){
 const {q,w,s,lead:key,part,facts,waiting,physical,planned}=ctx
 const general=['Plan','Assemble'].includes(q.tab)&&!w.readOnly
 const counts=w.plan.pieces.map(p=>`<div class="lb-item ${on(part.ref===p.ref)}">
   <div><b>${esc(p.ref)}</b><small>${esc(partValue(p))}</small></div>
   ${pinNumbers(w,p)}
 </div>`).join('')
 const body=()=>{
    if(general)return `${q.tab==='Assemble'&&!w.conflict&&!s.probes&&pending(w).length?assemblyPartGuide(ctx):''}<div class="lb-callout">${line(w.d.modelOnly?'Ideal model':'Signal path','board')}
    <p>${w.d.modelOnly?'An ideal controlled source has no physical pinout. These are simulated model terminals.':'Select a pin to locate it. Each numbered column joins five holes. Try another free socket on the same strip.'}</p>
    ${pairs([['Output node',w.d.out||'None'],['Selected pin',key],['Network',printableNet(netAtE(w,key))]])}
    ${canExplore(w.d)&&!waiting&&q.tab==='Assemble'?btn('compare:open','Try a value','tune','dg-out'):''}
    ${designerTransfers(u,w)}</div>
    ${counts}
    ${boardSwitch(u,q)}
    <details><summary>Physical fit limits</summary><p>${w.surface==='mini'?'The mini board model uses a 2.54 mm pitch. Check your own socket grip, strip orientation and part spacing. The lower bank is separate. No hardware is connected.':'The proposed 60-light guide targets 0.38–0.56 mm round leads. Confirm lead diameter and spacing separately. Lamps indicate planned positions. The guide alone cannot establish contact.'}</p></details>`
    if(waiting)return `<div class="lb-callout"><h3>Fresh evidence needed</h3><p>Keep the board unpowered. A file for an earlier revision cannot certify the change.</p></div>`
    if(!facts.current)return btn('lab:tab:Assemble','Place components','grid','dg-primary')
    if(q.tab==='Tester')return meterSide(ctx)
    let [title,why]=benchMessageE(s)
    if(q.demo==='case'&&facts.accepted){
       title='Both faults cleared in simulation'
       why='The contact at E9 now passes. The new record also passes the step, gain and phase checks that failed at revision 7. All four signal checks passed.'
    }else if(q.demo==='case'&&w.rev===7){
       title='The lead is fixed. The output is slow.'
       why='All six contacts pass. Steady voltage also passes, but the output rises too slowly. Compare the part reading with the total capacitance seen by the circuit.'
    }
    const {estimate}=ctx
    const change=q.demo?facts.accepted?(q.tab==='History'?btn('lab:tab:Signals','Compare the signals','graph','dg-primary'):btn('lab:tab:History','See repair history','clock','dg-primary')):btn('lab:edited',q.demo==='case'&&w.rev===6?'Replay reseating R1':'Replay board edit','repair','dg-primary'):
       w.readOnly?btn('lab:edited','Board changed','edit','dg-out'):btn('lab:tab:Assemble','Edit layout','grid','dg-out')
    const fit=estimate?.status==='equivalent'?`<div class="lb-hypothesis"><h3>Equivalent capacitance</h3>
       <strong>${esc(si(estimate.estimate,'F',3))}</strong><p>${esc(si(estimate.range[0],'F',3))} to ${esc(si(estimate.range[1],'F',3))} · design ${esc(si(estimate.design,'F',3))}</p>
       ${pairs([['Part reading',si(w.evidence.readings[estimate.ref],'F',4)],['Tones used',estimate.rows.length+' / 7'],['Peak step residual',si(estimate.peakError,'V',3)]])}
       <small>The frequency response behaves like this much total capacitance. A parallel path can look identical. Confirm the component independently.</small>
       ${q.tab!=='Signals'&&ctx.splittable?btn('split:open','Why two circuits fit','patch','dg-out sp-open'):''}</div>`:''
    const resolved=w.report.assignment?.status!=='unresolved'&&!w.report.graph.unresolved?.[part.ref]
    const actual=resolved?w.report.graph.status[key]:null
    const focus=!actual?'No contact reading':!finite(actual.r)?actual.state:finite(actual.u)?(round(actual.r,3)+' ± '+round(actual.u,3)+' Ω'):si(actual.r,'Ω',3)
    return `<div class="lb-callout"><div class="dg-sender">${brand}BenchGuide</div>
     <h3>${esc(title)}</h3><p>${esc(why)}</p>
     <div class="dg-actions">${change}${!q.demo&&w.readOnly?btn('lab:attach','Add survey','folder','dg-out'):''}</div>
    </div>
    ${fit}
    ${section('Lead detail',pairs([['Lead',key],['Seen at',resolved&&w.report.graph.leads[key]||'Unresolved'],['Contact',focus],['Expected net',printableNet(netAtE(w,key))]])+
       pinNumbers(w,part,'observed'))}
    ${part.kind==='C'&&surveyPart(w,part)?.polar==null?'<p class="sr-info">The record does not establish whether this capacitor is polarized. Verify its markings separately.</p>':''}
    ${physical?'<p>Imported readings are claims in the supplied file. They do not authenticate an instrument or qualify a bench for use.</p>':'<small>Simulated observations only. No physical test ran.</small>'}`
 }
 return `<aside class="dg-aside lb-side" aria-label="Bench guidance"><div class="dg-aside-head">${line(general?'Components':'Next check',general?'tree':'aperture')}<em>r${w.rev}</em></div>
 <div class="lb-scroll" data-scroll="lab-side-${q.tab}-${w.rev}">${body()}</div></aside>`
}
function labProjectList(u){
 const root=contextLab(u),user=[...root.states.values()].filter(q=>q.key.startsWith('file-')||q.key.startsWith('stage-')||q.key.startsWith('drawing-'))
 return `<p>Open a design or follow a recorded example from first fault to recheck.</p>
    ${links([['Open file','lab:open','folder'],['Draw circuit','sketch','edit'],['Station monitor','monitor','aperture'],['Copy designer input '+refLetter(product(u).lane),'lab:design','board']],'dg-out')}
    ${user.length?line('This session')+toolList(user.map(q=>[q.title,'lab:resume:'+q.key,'clock','Revision '+q.core.w.rev]).reverse()):''}
    ${currentLab(u)?.demo?btn('lab:restart','Restart this replay','reset','dg-out'):''}
    ${line('Simulated inspections')}${toolList(replays.map(([k,name,note])=>[name,'lab:launch:'+k,'graph',note]))}
    ${line('Start with a circuit')}${toolList([['Mini breadboard','lab:launch:mini','grid','170 holes · manual practice']])}${toolList(samples.map(([k,name,note])=>[name,'lab:launch:'+k,'grid',note]))}`
}
function labFiles(ctx){
 const {q,w,facts,waiting}=ctx
 if(waiting)return toolList([['Save pending recheck','lab:save:pending','save','Keep the previous record and required next revision.']])
 const files=[['Save this bench','project','Layout, circuit and available inspections.'],['Intended SPICE','netlist','Source components and connectivity.'],['Placement list','parts','Component and pin references.']]
 if(facts.current){
    files.push(['Inspection report','sheet','Read the current and earlier findings.'],['Current survey','survey','Save the supplied or simulated evidence.'])
    if(facts.netlist)files.push(['Reconstructed SPICE','observed','Based on resolved conductor and component readings.'])
    if(facts.signals&&prepareSignals(q))files.push(['Response CSV','readings','Current '+({db:'gain',step:'step',phase:'phase'})[q.mode]+' and model bounds.'])
 }
 return `<p>${esc(q.title)} · r${w.rev}. Review file contents for sensitive information before sharing.</p>${toolList(files.map(([a,b,c])=>[a,'lab:save:'+b,'save',c]))}`
}
function smallBenchHelp(ctx){
 const {w,q,facts,waiting,s}=ctx
 if(!q.demo||!['Assemble','Inspect','Signals'].includes(q.tab)||waiting||!facts.current)return ''
 const title=facts.accepted?'Recheck passed in simulation':facts.finding==='performance'?'DC passes. The signal changes too slowly.':benchMessageE(s)[0]
 const action=facts.accepted?btn('lab:tab:History','See history','clock','dg-out'):btn('lab:edited',facts.poor?'Replay reseat':'Replay edit','repair','dg-primary')
 return `<div class="lb-mobile-action"><b>${esc(title)}</b>${action}</div>`
}
function stationLayout(u){
 const q=currentLab(u),ctx={...assessedLab(q),narrow:u.narrow},{w,state,facts,waiting,physical}=ctx
 // These derived values live only for this render. Each edit or incoming
 // observation starts from a new context. Actions revalidate independently.
 if(facts.timed&&!waiting&&q.tab!=='Tester'){
    ctx.metrics=diagnosticMetrics(w)
    if(ctx.metrics.status==='outside'&&facts.matched)ctx.estimate=equivalentShuntE(w)
    if(q.tab==='Signals'||canSplit(w,ctx.estimate))ctx.map=captureMap(w)
    ctx.splittable=!!splitInputs(w,ctx.estimate,ctx.map)
 }
 const body=({Plan:planSheet,Assemble:assemblySheet,Inspect:evidenceSheet,Signals:stationSignals,Tester:testerSheet,History:stationHistory})[q.tab](ctx)
 const lamps=q.tab==='Assemble'&&lampState(u).eligible?(u.lightState?btn('light:stop',u.lightState==='linked'?'Stop lights':'Cancel link','x','dg-out'):btn('lights','Hole lights','aperture','dg-out')):''
 const back=q.fx?.fromBoard&&fxSession(u)?btn('fx:resume','Back to comparison','left','dg-primary'):''
 const actions=back+btn('lab:drawer','Circuits','grid','dg-light')+lamps+(!q.demo&&!waiting&&w.surface!=='mini'?btn('lab:attach','Attach survey','attach','dg-light'):'')
 return `<div class="dg-shell lb-shell">${labHeader(u,ctx)}
 <div class="dg-split"><main class="dg-center" aria-label="Circuit bench">
   <div class="lb-title">${actions}<span class="dg-grow"></span><span class="lb-tag">${esc(state)}</span></div>
   ${u.compact?smallBenchHelp(ctx):''}
   <div class="lb-scroll" data-scroll="lab-${q.key}-${q.tab}-${w.rev}">${body}</div>
 </main>${stationSide(u,ctx)}</div>
 <footer class="dg-foot"><span class="dg-local"><i></i>${u.lightState==='linked'?'Lamps only':u.lightState?'Link pending':physical?'Record only':'Simulation only'}</span><span>r${w.rev}</span><span class="dg-grow"></span>
 ${btn('lab:leave','Designer','left','dg-flat')}${btn('lab:drawer','Circuits','grid','dg-flat')}
 ${btn('lab:files','Files','save','dg-flat dg-wide')}</footer>
 ${u.modal?dialog(u):''}
 ${u.error||u.notice?`<div class="dg-toast ${u.error?'dg-warn':''}" role="alert">${icon('info')}<span>${esc(u.error||u.notice)}</span>${mini('close-toast','x','Dismiss message')}</div>`:''}
 </div>`
}
