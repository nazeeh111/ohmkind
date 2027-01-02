// Build the inspection schematic from the qualified graph and its own
// measured values. The plan is only consulted to enable an existing UI
// selection, never to fill a missing pin or label a connection.
function measuredCircuit(w){
 const facts=benchFactsE(w)
 if(w.waitingE||!facts.current||!facts.netlist||facts.revision!==w.rev)return null
 const graph=w.report.graph,raw=reportedE(w)
 const parts=[],groups=new Map(),pins=new Map()
 const entries=Object.entries(graph.parts)
 const supplies=entries.filter(([,p])=>p.kind==='V')
 if(supplies.length!==1)return null
 const ground=supplies[0][1].pins[2]?.node
 if(ground==null)return null
 const rows=facts.netlist.split('\n').filter(line=>line&&!/^[*.]/.test(line))
 const byRef=new Map(rows.map(row=>[row.split(' ')[0],row]))
 for(const [ref,b] of entries){
    const count=b.kind==='E'?4:2
    const ends=[],nets=[]
    for(let i=1;i<=count;i++){
       const lead=ref+'.'+i,pin=b.pins[i]
       if(!pin||pin.node==null||pin.contact!=='good'||graph.nodes[lead]!==pin.node||
          graph.status[lead]?.state!=='good'||graph.leads[lead]!==pin.site)return null
       const net=pin.node===ground?'0':'N'+pin.node
       const point={ref,lead,site:pin.site,node:pin.node,net}
       if(!groups.has(net))groups.set(net,[])
       groups.get(net).push(point);pins.set(lead,point)
       nets.push(net);ends.push(pin.site)
    }
    if(b.kind==='W'){
       if(nets[0]!==nets[1])return null
       continue
    }
    if(typeof b.value!=='number'||!finite(b.value))return null
    const name=ref[0]===b.kind?ref:b.kind+'_'+ref
    const line=byRef.get(name)?.split(';')[0].trim().split(/\s+/)
    if(!line||line.length!==count+2||line.at(-1)!==b.value.toExponential(12)||
       !nets.every((node,j)=>line[j+1]===node))return null
    byRef.delete(name)
    const stated=raw.bodies.find(v=>v.kind===b.kind&&v.ends.length===ends.length&&v.ends.every((h,i)=>ends[i]===h))
    const polar=b.kind==='V'||b.kind==='E'||(b.kind==='C'&&stated?.polar===true&&stated.orientation===true)
    parts.push({ref,kind:b.kind,nets,value:b.value,polar})
 }
 if(byRef.size||!parts.length)return null
 return {observed:true,parts,nets:[...groups.keys()],groups,pins,ground}
}
function measuredSheet(ctx){
 const {w,lead,facts,narrow}=ctx
 const actual=measuredCircuit(w)
 if(!actual){
    const title=facts.poor?'A lead is present but has poor contact':'Some connections are still unknown'
    const note=facts.poor?'An occupied socket is not enough to connect a pin. Open the board to locate the contact marked with an exclamation point.':
       'A complete circuit needs usable contacts, conductor groups and component readings from the same revision. The intended connection plan stays separate.'
    return `<div class="ab-missing">${icon('warn',30)}${leadMessage(title,note)}${btn('lab:viz:pins','Find on board','grid','dg-out')}</div>`
 }
 const active=actual.pins.get(lead)?.net||''
 const rows=[...actual.groups].map(([name,points])=>`<div class="ab-row ${on(name===active)}">
    <strong>${esc(name==='0'?'Return':name)}</strong><div>${points.map(p=>btn('lab:follow:'+p.lead,p.lead+' · '+p.site,'',on(lead===p.lead)+' dg-out',!w.plan.keys.includes(p.lead))).join('')}</div>
 </div>`).join('')
 const drawing=pathDiagram(actual,pinName(lead),active,false,narrow)
 const note='Select a pin to find it on the board. Each group comes from the recorded connections. The negative supply terminal defines the return. Verify physical polarity separately.'
 return `<div class="ab-net">
  ${drawing||'<p>Follow the observed conductor groups below. This network has branches outside the simple diagram.</p>'}
  <div class="ab-nets">${rows}</div>
  <p>${note}</p>
 </div>`
}
function leadMessage(title,note){return `<div><h3>${esc(title)}</h3><p>${esc(note)}</p></div>`}
function measuredChoices(ctx){
 const {w,q,facts}=ctx
 const point=facts.full?measuredCircuit(w)?.pins.get(w.selected):null
 const group=point?.net
 const title=point?point.lead+' at '+point.site+' · '+(group==='0'?'return':group):'Select an observed lead'
 const hint=facts.uncertain?facts.uncertain+' uncertain sites':facts.occupied+' occupied'
 const text=facts.poor?facts.poor+' poor contact'+(facts.poor===1?'':'s'):title
 return `<div class="lb-observed">
    <div class="dg-between"><div class="dg-seg">
      ${btn('lab:viz:pins','Board','grid',on(q.viz==='pins'),q.viz==='pins')}
      ${btn('lab:viz:measured','As built','patch',on(q.viz==='measured'),q.viz==='measured')}
    </div>${facts.signals?btn('lab:tab:Signals','View signals','graph','dg-out'):''}</div>
    ${q.viz==='measured'?measuredSheet(ctx):stripView({...ctx,q:{...q,tab:'Inspect'}})}
    <div class="lb-caption"><span>${esc(hint)} · r${w.rev}</span><span>${esc(text)}</span>${stripToggle(ctx)}</div>
 </div>`
}
function evidenceHelp(ctx){
 const {w,facts}=ctx
 const message=facts.current&&facts.accepted?'The new observation also passed the earlier failures and the functional response checks.':
   !facts.full?'Until contact and conductor evidence is complete, this board has no confirmed electrical map.':
   !facts.matched?'The observed groups differ from the intended wiring.':
   !facts.netlist?'A connection match still needs resolved part identities and values.':
   'The observed wiring can now be shown. A matching connection pattern alone cannot establish performance.'
 return `<details class="ab-help"><summary>What do the four checks mean?</summary><dl>
  <div><dt>Occupied</dt><dd>Which sockets appear to have a lead? An image alone cannot show whether it makes contact.</dd></div>
  <div><dt>Contact</dt><dd>Does each lead have a usable electrical connection? A lead can look seated and still fail this check.</dd></div>
  <div><dt>Connectivity</dt><dd>Do independent continuity readings group the pins the same way as the plan? The hole numbers may differ.</dd></div>
  <div><dt>Identity</dt><dd>How many components have a resolved type and a numeric reading? Compare their values and polarity separately.</dd></div>
 </dl><p>${esc(message)}</p></details>`
}
function designerTransfers(u,w){
 if(!validLabCircuitE(w.d))return ''
 const f=product(u),options=[]
 for(let i=0;i<f.d.lanes.length;i++){
   let next
   try{next=importLaneF(f.d,i,w.d)}catch{continue}
   if(!same(next,f.d))options.push(btn('lab:moveTo:'+i,'Preview on input '+refLetter(i),'tune','dg-out'))
 }
 return options.length?`<div class="dg-actions">${options.join('')}</div>`:'<small>These values match the designer inputs.</small>'
}

// Show a separate part key with the planned pair of sockets. Do not
// render an absent part as though it was sitting in the board.
function assemblyPartGuide(ctx){
 const {w,part:p,lead}=ctx
 const g=new Canvas(288),mat=materialsBG(g)
 const keys=pinsOf(p),sites=keys.map(k=>w.placed[k]||w.plan.map[k])
 const model=p.kind==='E',jumper=p.kind==='W'
 const title=({R:'Resistor',C:p.polar?'Capacitor · modeled polarity':'Capacitor',L:'Inductor',W:'Jumper',V:'Virtual source',E:'Ideal amplifier'})[p.kind]||'Part'
 const note=({R:'Either way around. The resistor limits current.',
   C:p.polar?'Pin 1 is positive in the plan. The model alone cannot confirm a stripe or polarity on the actual part.':'This model is nonpolar. Either end can go first.',
   L:'This modeled inductor has no polarity. It resists rapid changes in current.',
   W:'The wire joins two strips. Its color does not affect the circuit.',
   E:'This controlled source has model terminals only. No package pinout is assigned.',
   V:'These are reference points in the simulation. Leave real supplies and instruments disconnected.'})[p.kind]
 const xs=model?[31,105,182,256]:[41,247]
 const strand=(d,c='#5d777e',glow='#edf6f8')=>{g.path(d,c,5);g.path(d,glow,1.45)}
 if(model){
   g.path('M107 8L107 47L180 27Z','#064b42',2.5,'#badfcf')
   g.mid(132,31,'×'+Number(p.value.toPrecision(3)),13,'#144337',690,true)
   for(let i=0;i<4;i++)g.mid(xs[i],71,['OUT +','OUT −','IN +','IN −'][i],13,'#142d2a',580,true)
 }else if(p.kind==='V'){
   for(let j=0;j<2;j++){
      const pen=j?'#213643':'#b83e2a'
      strand('M'+(j?168:120)+' -4Q'+xs[j]+' 8 '+xs[j]+' 51',pen,j?'#769194':'#ffb196')
      g.rect(xs[j]-5,44,10,20,pen,3)
      g.rect(xs[j]-2,63,4,14,mat.aluminium,1)
      g.mid(xs[j]+(j?-24:24),51,j?'−':'+',22,pen,700)
   }
   g.mid(144,41,partValue(p),17,'#264a42',620,true)
   g.mid(144,61,'SIMULATION',11,'#405a50',590,true)
 }else if(p.kind==='C'){
   strand('M41 76Q41 49 125 45M247 76Q247 49 163 45')
   if(p.polar){
      g.rect(108,7,72,49,mat.can,7,'#293747',1.3)
      g.rect(156,8,16,46,'#d1d7e0',2,'#8193a6',1)
      g.mid(164,35,'−',18,'#172e45',730)
      g.mid(128,36,'+',18,'#fff',650)
      g.mid(65,38,'+',22,'#166442',720)
      g.mid(222,38,'−',22,'#274139',720)
   }else{
      g.rect(112,14,64,42,mat.ceramic,11,'#805e3a',1.3)
      g.line(122,20,164,20,'#ffffff6b',2)
   }
 }else if(jumper){
    strand('M41 77V48Q41 20 72 20H215Q247 20 247 48V77','#255c8e','#8ac4f4')
 }else{
   strand('M41 77V54Q41 36 59 36H229Q247 36 247 54V77')
   if(p.kind==='R')resistorBG(g,144,36,0,163,29,p.value,mat)
   if(p.kind==='L'){
      g.rect(87,19,114,34,'#41615b',8,'#223b40',2)
      for(let j=0;j<13;j++){
        const x=96+7.5*j
        g.path('M'+x+' 16l5 39','#8d4829',6)
        g.path('M'+x+' 16l5 39','#ffbf77',2)
      }
   }
 }
 for(const [i,k] of keys.entries()){
   const x=xs[i],color=k===lead?'#075f4e':'#e1eae5'
   g.rect(x-25,81,50,25,color,7,k===lead?'#075f4e':'#7d9b8d',1.1)
   g.mid(x,98,sites[i],15,k===lead?'#fff':'#203d35',640,true)
 }
 return `<div class="ab-key">
   <div><b>${esc(title)} · ${esc(p.ref)}</b><strong>${esc(partValue(p))}</strong></div>
   <div class="ab-part">${stage(g,288,113,'leadkey')}</div>
   <p>${esc(note)}</p>
 </div>`
}
