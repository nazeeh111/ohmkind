// A layout preview has planned positions only. Compare geometries without
// altering the assembly, active indicators or the independent measurements.
const arrangeKinds=[
 ['current','Current','Where the next pin goes today.'],
 ['room','More space','Favor straight parts and fewer crossings.'],
 ['short','Compact','Use fewer columns and keep lead spans short.']
]
function arrangementKey(q){
 const w=q.core.w
 return JSON.stringify([q.key,w.rev,w.variant,w.surface,w.plan.map,w.placed,w.selected,w.d.normalized,w.d.out])
}
function layoutReady(q){
 const w=q?.core.w
 return !!(w&&!w.readOnly&&!w.waitingE&&!w.report&&!w.evidence&&!q.core.probes&&!w.conflict&&pending(w).length&&
    provePlan(w.d,w.plan.map)&&Object.entries(w.placed).every(([k,h])=>w.plan.map[k]===h))
}
function outlinePlan(w,map){
 const pitch=w.surface==='mini'?2.54:5.08
 const pins=w.plan.keys,points=pins.map(k=>map[k]),cs=points.map(column)
 const edges=[]
 let skew=0,span=0,nearest=Infinity,resistor=Infinity,cross=0,crowd=0,blocked=0
 const x=k=>column(map[k])*pitch,y=k=>rowOf(map[k])*2.54
 const count=new Map()
 for(const i of cs)count.set(i,(count.get(i)||0)+1)
 for(const part of w.plan.pieces){
    if(!['R','C','L','W'].includes(part.kind))continue
    const [a,b]=pinsOf(part)
    const edge={x:x(a),y:y(a),u:x(b),v:y(b)}
    const length=Math.hypot(edge.x-edge.u,edge.y-edge.v)
    if(part.kind==='R')resistor=Math.min(resistor,length)
    if(part.kind!=='W'){
       skew+=edge.y===edge.v?0:1
       nearest=Math.min(nearest,length)
    }
    span+=length
    edges.push(edge)
 }
 // Count straight-line intersections and projections over other occupied
 // holes. A crossing is visual clutter, never a claim of electrical contact.
 const side=(e,a,b)=>(e.u-e.x)*(b-e.y)-(e.v-e.y)*(a-e.x)
 const passes=(e,f)=>side(e,f.x,f.y)*side(e,f.u,f.v)<-1e-8
 for(let i=0;i<edges.length;i++){
    const e=edges[i],n=(e.u-e.x)**2+(e.v-e.y)**2
    for(let j=0;j<i;j++){
       const f=edges[j]
       if(passes(e,f)&&passes(f,e))cross++
       if(Math.hypot(e.x+e.u-f.x-f.u,e.y+e.v-f.y-f.v)<9.5)crowd++
    }
    for(const pin of pins){
       const a=x(pin),b=y(pin),p=((a-e.x)*(e.u-e.x)+(b-e.y)*(e.v-e.y))/n
       if(p>.001&&p<.999&&Math.abs(side(e,a,b))<1.45*Math.sqrt(n))blocked++
    }
 }
 return {strips:count.size,width:Math.max(...cs)-Math.min(...cs)+1,span:+span.toFixed(2),
    resistor:finite(resistor)?+resistor.toFixed(2):null,crossings:cross,blocked,crowd,slants:skew,shortest:finite(nearest)?+nearest.toFixed(2):null}
}
// Distances come from the 2.54 mm grid. Searching with a minimum
// first improves the tightest spacing, then compares the readable plans.
const resistorLimits=[0,7.62,10.16,12.7]
function meetsSpacing(m,min){return m.resistor===null||m.resistor>=min}
function layoutCost(m,kind,min){
 const gap=meetsSpacing(m,min)?0:min-m.resistor
 const clearance=(gap?100000+gap*5000:0)+m.blocked*85+m.crossings*35+m.crowd*18
 if(kind==='short')return clearance+7*m.width+.6*m.span+m.slants*1.2
 const pitchLimit=m.shortest==null?0:Math.max(0,10-m.shortest)
 return 1.6*clearance+pitchLimit*4+m.slants*6+m.span*.23+m.width*.38
}
function layoutCandidate(w,kind,min){
 requireBG(['short','room'].includes(kind),'Choose a layout style.')
 const pins=w.plan.keys,held=w.placed
 const fixed=new Set(Object.values(held))
 const locked=new Set([...fixed].map(column))
 const open=pins.filter(k=>!held[k])
 const recognize=map=>({map,metrics:outlinePlan(w,map)})
 let chosen=recognize({...w.plan.map})
 let best=layoutCost(chosen.metrics,kind,min)
 function consider(map){
    const item=recognize(map)
    const cost=layoutCost(item.metrics,kind,min)
    if(cost<best-.00001){chosen=item;best=cost}
 }
 // A valid user layout can distribute one net over different segments
 // than the default planner. Keep that layout as the first valid seed.
 for(const v of [0,1]){
    try{consider(anchoredLayoutBG(w.d,held,v,w.plan).map)}catch{}
 }
 const cap=pins.length>18?2:5
 for(let pass=0;pass<cap;pass++){
    const map=chosen.map
    const used=Object.fromEntries(pins.map(k=>[map[k],k]))
    // Exchanges within one strip and permutations of whole strips keep
    // equivalence. No occupied position may move in a preview.
    for(const k of open){
       for(const slot of stripPins(column(map[k]))){
          if(slot===map[k]||fixed.has(slot))continue
          const trial={...map,[k]:slot},other=used[slot]
          if(other)trial[other]=map[k]
          consider(trial)
       }
    }
    for(const a of new Set(open.map(k=>column(map[k])))){
       if(locked.has(a))continue
       for(let b=1;b<=12;b++){
          if(a===b||locked.has(b))continue
          const trial={...map}
          for(const key of open){
             const here=column(map[key])
             if(here===a||here===b)trial[key]=map[key][0]+(here===a?b:a)
          }
          consider(trial)
       }
    }
    if(chosen.map===map)break
 }
 const map=chosen.map
 requireBG(provePlan(w.d,map)&&Object.entries(held).every(([k,h])=>map[k]===h),'No equivalent layout with these fixed leads.')
 return map
}
function arrangeOption(w,kind,map){
 const metrics=outlinePlan(w,map)
 const changed=w.plan.keys.filter(k=>map[k]!==w.plan.map[k])
 const future={...w,plan:{...w.plan,map}}
 let probes=null
 if(w.d.canSim&&!w.d.modelOnly&&!w.d.acPractice)try{probes=probePoints(future)}catch{}
 return {kind,map,changed,metrics,probes}
}
function arrangeStart(u,min=0,part='',rulers=new Map()){
 const q=currentLab(u)
 requireBG(u.lab?.active&&layoutReady(q),'Finish the placement conflict or open a plan with unplaced leads.')
 const w=q.core.w,options=[arrangeOption(w,'current',{...w.plan.map})]
 requireBG(resistorLimits.includes(min)&&(!min||options[0].metrics.resistor!==null),'Choose a minimum resistor spacing.')
 const add=(kind,map)=>{
    if(options.some(v=>w.plan.keys.every(k=>map[k]===v.map[k])))return
    const item=arrangeOption(w,kind,map)
    if(meetsSpacing(item.metrics,min))options.push(item)
 }
 for(const kind of ['room','short']){
    add(kind,layoutCandidate(w,kind,min))
 }
 for(const flavor of [1,0]){
    if(options.length>=3)break
    let map
    try{map=anchoredLayoutBG(w.d,w.placed,flavor,w.plan).map}catch{continue}
    add('alternate',map)
 }
 const index=!meetsSpacing(options[0].metrics,min)&&options.length>1?1:0
 u.arrange={q,stamp:arrangementKey(q),options,index,focus:part||pinName(w.selected),min,rulers}
 u.modal='arrange';u.running=false
}
function arrangeValid(u){
 const a=u.arrange,q=currentLab(u)
 return !!(a&&u.lab?.active&&u.modal==='arrange'&&a.q===q&&layoutReady(q)&&a.stamp===arrangementKey(q))
}
function arrangeAction(u,op,arg){
 if(op==='open')return arrangeStart(u,currentLab(u)?.minimum||0)
 requireBG(arrangeValid(u),'This plan changed. Reopen layout comparison.')
 const a=u.arrange,q=a.q,w=q.core.w
 if(op==='package')return sizingChoose(a,arg)
 if(op==='room'){
    const needed=sizingLimit(a),info=sizingData(a)
    requireBG(needed&&info,'Check the diameter and spacing first.')
    arrangeStart(u,needed,info.part.ref,a.rulers)
    u.arrange.index=u.arrange.options.findIndex(v=>meetsSpacing(v.metrics,needed))
    if(u.arrange.index<0)u.arrange.index=0
    u.returnToMap=true
    return
 }
 if(op==='space'){
    requireBG(/^[0-3]$/.test(arg),'Choose a minimum resistor spacing.')
    return arrangeStart(u,resistorLimits[Number(arg)],a.focus,a.rulers)
 }
 if(op==='choose'){
    requireBG(/^[0-2]$/.test(arg)&&a.options[arg],'Choose an available layout.')
    a.index=Number(arg);return
 }
 if(op==='focus'){
    requireBG(w.plan.pieces.some(p=>p.ref===arg),'Choose a part from the plan.')
    a.focus=arg;return
 }
 const option=a.options[a.index]
 requireBG(op==='apply'&&a.index>0&&option.changed.length,'Choose a different layout first.')
 const map={...option.map}
 requireBG(provePlan(w.d,map)&&Object.entries(w.placed).every(([k,h])=>map[k]===h),'That preview no longer preserves the connections.')
 const metrics=outlinePlan(w,map)
 requireBG(resistorLimits.includes(a.min)&&meetsSpacing(metrics,a.min),'This plan needs more room for the resistor leads.')
 requireBG(JSON.stringify(metrics)===JSON.stringify(option.metrics)&&option.changed.every(k=>map[k]!==w.plan.map[k]),'The preview changed. Reopen layout comparison.')
 remember(w)
 w.plan={...w.plan,map,span:metrics.width}
 w.variant=option.kind==='short'?1:0
 q.minimum=a.min
 invalidate(w,'Planned positions changed. Inserted leads stayed fixed.')
 const pair=w.plan.keys.filter(k=>pinName(k)===a.focus&&!w.placed[k])
 labFocus(q,pair[0]||pending(w)[0])
 q.received=null;q.scene=false;q.strip=false;q.tab='Assemble'
 u.modal='';u.arrange=null;u.top=true
 u.notice='Layout updated. '+option.changed.length+' suggested holes changed. Undo restores the previous plan.'
}
function layoutMap(w,option,focus,small){
 const map=option.map,columns=Object.values(map).map(column)
 // Keep every used column on screen. Only empty margins are cropped.
 const from=small?Math.max(1,Math.min(...columns)-1):1
 const to=small?Math.min(12,Math.max(...columns)+1):12
 const W=104+48*(to-from),H=284,g=new Canvas(W)
 const points=Object.fromEntries(w.plan.keys.map(k=>[map[k],k]))
 const at=h=>[53+48*(column(h)-from),67+42*rowOf(h)]
 const ink='#0b644f',tint='#cae8da',pale='#53696a'
 g.rect(5,12,W-10,266,'#77958c',18)
 g.rect(5,6,W-10,264,'#f4f6ef',18,'#f8fff9',1.6)
 const group=pinsOf(w.plan.pieces.find(t=>t.ref===focus)).map(k=>column(map[k]))
 for(let n=from;n<=to;n++){
    const i=group.includes(n),[x]=at('A'+n)
    g.rect(x-17,46,34,210,i?tint:'#e2e7e1',10,i?'#9ecabc':'#cbd3d0',1)
    if(i)g.rect(x-16,14,32,27,ink,8)
    g.mid(x,27,n,15,i?'#ffffff':pale,630,true)
    g.line(x,66,x,237,i?'#83b09e':'#b2bfbb',3)
 }
 for(const letter of 'ABCDE'){
    const [,y]=at(letter+'1')
    for(const x of [19,W-19])g.mid(x,y,letter,13,pale,600,true)
 }
 for(const h of sockets){
    if(column(h)<from||column(h)>to)continue
    const [x,y]=at(h)
    g.rect(x-9,y-9,18,19,'#82928f',5,'#fff',1.2)
    g.rect(x-6,y-6,12,13,'#3b4d4b',3)
 }
 // These paths indicate spans between terminals. Never draw a source
 // body or invent a package across the four ideal amplifier terminals.
 const pieces=w.plan.pieces.slice().sort((a,b)=>Number(a.ref===focus)-Number(b.ref===focus))
 for(const part of pieces){
    const ks=pinsOf(part),chosen=part.ref===focus
    if(ks.length!==2||part.kind==='V')continue
    const [a,b]=ks.map(k=>at(map[k]))
    const fixed=ks.every(k=>w.placed[k])
    g.line(...a,...b,'#f6fcf9',8)
    g.line(...a,...b,chosen?ink:'#577993',chosen?4.5:3.5,fixed?'':'6 4')
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>=77&&part.ref.length<=4){
       g.rect(mx-20,my-11,40,22,chosen?ink:'#435f73',5,'#fff',1.5)
       g.mid(mx,my,part.ref,14,'#fff',640,true)
    }
 }
 for(const [h,key] of Object.entries(points)){
    const [x,y]=at(h),p=pieces.find(piece=>piece.ref===pinName(key))
    const active=p.ref===focus,c=active?ink:'#415f72'
    const placed=!!w.placed[key]
    if(active)g.circle(x,y,17,'none',c,2)
    g.circle(x,y,11,placed?c:'#f6fffb',c,2.7)
    if(p.polar||p.kind==='V'||p.kind==='E'){
       const role=p.kind==='E'?String(pinNo(key)+1):(pinNo(key)===0?'+':'−')
       g.mid(x,y,role,15,placed?'#fff':c,680,true)
    }else if(placed)g.circle(x,y,3,'#f4f9ff')
 }
 return stage(g,W,H,'layout-preview')
}
function layoutName(option,i,options){
 const title=arrangeKinds.find(t=>t[0]===option.kind)?.[1]
 if(title)return title
 return options.filter(t=>t.kind==='alternate').length>1?'Alternative '+i:'Alternative'
}
function arrangePanel(u){
 if(!arrangeValid(u))return '<p>The circuit changed. Close the preview and reopen it from the current layout.</p>'
 const a=u.arrange,{options,index,focus}=a,w=a.q.core.w
 const v=options[index],m=v.metrics,old=options[0].metrics
 const locks=Object.keys(w.placed).length,part=w.plan.pieces.find(t=>t.ref===focus)
 const heading=layoutName(v,index,options)
 const places=pinsOf(part).map(k=>[k+' · '+pinRole(part,pinNo(k)),w.placed[k]?v.map[k]+' · fixed':
   w.plan.map[k]===v.map[k]?v.map[k]+' · planned':w.plan.map[k]+' → '+v.map[k]])
 const change=(key,unit='')=>{
    const n=m[key],previous=old[key]
    return (previous===n?'':previous+' → ')+n+unit
 }
 const total=v.changed.length
 const fits=meetsSpacing(m,a.min)
 const why=!fits&&options.length===1?'No layout in this search reaches '+a.min+' mm for every resistor. Keep the current plan or try a different minimum.':
   !fits?'The current plan falls short of your minimum. Preview a different layout to see the extra space.':
   v.kind==='short'?'Favors fewer columns and shorter lead spans. Check whether the parts fit this spacing.':
   v.kind==='room'?'Favors straight leads, fewer crossings and more space between terminals.':
   v.kind==='alternate'?'A different arrangement with the same circuit connections.':
   options.length===1?'This search found no other layout with the same fixed leads and spacing.':'Try a layout. Each keeps the same electrical connections.'
 const probes=v.probes?['Input','Output','Return'].map((name,i)=>name+' '+v.probes[i]).join(' · '):null
 const name=({R:'Resistor',C:'Capacitor',L:'Inductor',V:'Source markers',E:'Ideal amplifier',W:'Jumper'})[part.kind]
 return `<div class="ar-choices" role="group" aria-label="Layout style">${options.map((item,i)=>`<button class="dg-b dg-out" type="button" aria-pressed="${i===index}" data-do="arrange:choose:${i}">${esc(layoutName(item,i,options))}</button>`).join('')}</div>
  <div class="ar-work">
   <div>
    <div class="ar-map">
       <div><b>${w.surface==='mini'?'Mini board':'Guide board'}</b><span>${icon('check',15)} Connections match</span></div>
       ${layoutMap(w,v,focus,u.narrow)}
       <div class="ar-key"><span><i></i> Suggested</span><span><i></i> Fixed · ${locks}</span><span>${esc(focus)} · ${esc(pinsOf(part).map(k=>v.map[k]).join(' to '))}</span></div>
    </div>
    <div class="ar-details">
      <div class="ar-focus" role="group" aria-label="Highlight a part">${w.plan.pieces.map(p=>`<button class="dg-b dg-out" type="button" aria-pressed="${p.ref===focus}" data-do="arrange:focus:${quote(p.ref)}">${esc(p.ref)}</button>`).join('')}</div>
      <b>${esc(name+' · '+part.ref+' · '+partValue(part))}</b>
      ${pairs(places)}
      ${sizingPanel(a)}
    </div>
   </div>
   <div class="ar-why">
    <h3>${esc(heading)} layout</h3><p>${esc(why)}</p>
    ${m.resistor==null?'':`<div class="ar-fit">
       <b>Minimum resistor spacing · mm</b>
       <div role="group" aria-label="Minimum between the two leads of each resistor, in millimeters">${resistorLimits.map((mm,n)=>`<button class="dg-b dg-out" type="button" data-do="arrange:space:${n}" aria-label="${mm?mm+' mm':'No minimum'}" aria-pressed="${a.min===mm}">${mm||'Any'}</button>`).join('')}</div>
       <span class="${fits?'':'ar-tight'}">Closest pair · <b>${change('resistor',' mm')}</b>${fits?'':' · too close'}</span>
    </div>`}
    ${pairs([['Columns across',change('width')],['Total span',change('span',' mm')],['Crossings',change('crossings')],['Leads under a span',change('blocked')]])}
    ${probes?`<p class="ar-probe">Suggested probe holes<br><b>${esc(probes)}</b></p>`:w.d.canSim&&!w.d.modelOnly?'<p>No clear set of three probe holes was found.</p>':''}
    <details><summary>How these layouts compare</summary>
      ${m.resistor==null?'':'<p>For a resistor with leads at opposite ends, measure between the intended bends in millimeters. Pick a minimum at least that large for this search. Any removes the spacing limit. The current plan stays visible for comparison.</p>'}
      <p>Total span is the sum of straight distances between planned resistor, capacitor, inductor and jumper terminals. Crossings describe the drawing. A crossing makes no electrical connection.</p>
      <p>Estimates use ${w.surface==='mini'?'2.54':'5.08'} mm column spacing and 2.54 mm row spacing. The search tries a limited set of swaps. The probe check excludes occupied holes and holes within 1.45 mm of the interior of a straight part or jumper span. Check the body, probe size and bends separately. Signal interference and physical fit have not been tested.</p>
    </details>
    ${boardSwitch(u,a.q)}
   </div>
  </div>
  <div class="ar-review" role="status">${!fits?'Resistor spacing below '+a.min+' mm. ':''}${total?total+' suggested holes change.':'Current plan.'} ${locks?locks+' fixed.':'No leads placed yet.'} ${esc(focus)} · ${esc(pinsOf(part).map(k=>v.map[k]).join(' and '))}</div>`
}
function arrangeFooter(u){
 if(!arrangeValid(u))return ''
 const a=u.arrange,v=a.options[a.index]
 return `<div class="ar-footer">${btn('close','Keep current','','dg-out')}${btn('arrange:apply','Use this layout','right','dg-primary',!v.changed.length||!meetsSpacing(v.metrics,a.min))}</div>`
}
