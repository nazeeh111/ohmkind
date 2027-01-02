// First contact with the actual simulator. A preview owns an isolated
// project so changing a sensor here cannot edit an open design or record.
const stories=[
 ['device','Design','Plant alarm','Try a sensor','Plant alarm','See when a plant needs water. The flag should rise only when the soil is dry and the room is bright.','Open this design','board'],
 ['build','Assemble','First circuit','Move a lead','Move a pin. Keep the circuit.','Build a filter from an LTspice file. The five sockets in a column share a metal strip. Move the pin and watch the next cue follow.','Start assembly','grid'],
 ['fault','Repair','Loose connection','Find a fault','Six leads. Five contacts.','A lead can sit in a socket without making a good connection. Find the loose one, then see what the next test reveals.','Inspect the fault','aperture'],
 ['signal','Diagnose','Signal mystery','Compare a signal','One wrong part.','A filter passes its steady voltage check. Switch to a changing signal and the hidden fault appears. Find it in two more readings.','Solve the mystery','graph']
]
// The fourth start-screen experiment uses the mystery's first changed
// network. It owns neither a measurement record nor an editable project.
function signalCard(dc){
 const d=parseBench(benchFixtures.multistage,'mystery.cir','out')
 const hz=dc?0:100,p=d.parts.find(q=>q.ref==='R1')
 const pair=[d,withValues(d,{R1:p.value*2.2})].map(m=>{
    const sys=loadedModel(m,defaultLoad),z=ac(sys.m,hz)[sys.targets[m.out]]
    return {mag:fxMag(z),phase:Math.atan2(z[1],z[0])}
 })
 const wires=['#79e4bc','#ffc477']
 const samples=pair.map(({mag,phase},k)=>Array.from({length:241},(_,i)=>{
    const v=hz?mag*Math.sin(i*Math.PI/60+phase):mag
    return (32+i*2)+','+(dc?167-v*79:124-v*100).toFixed(1)
 }).join(' '))
 const values=pair.map(r=>si(r.mag,'V',3))
 const art=`<svg viewBox="0 0 562 254" xmlns="http://www.w3.org/2000/svg">
 <defs><pattern id="benchmes" x="32" y="45" width="24" height="20" patternUnits="userSpaceOnUse"><path d="M24 0H0V20" fill="none" stroke="#355457"/></pattern></defs>
 <rect y="7" width="562" height="247" rx="25" fill="#344d4c"/>
 <rect width="562" height="246" rx="25" fill="#112728" stroke="#5c7171" stroke-width="4"/>
 <rect x="24" y="43" width="496" height="156" fill="url(#benchmes)"/><path d="M31 123H514" stroke="#5b7470" stroke-dasharray="3 4"/>
 <circle cx="533" cy="25" r="5" fill="#89e6ac"/><text x="30" y="28" fill="#b5ccca" font-size="16" font-weight="600">OUTPUT    /    ${dc?'DC':'100 Hz'}</text>
 ${wires.map((color,k)=>`<polyline points="${samples[k]}" stroke="${color}" stroke-dasharray="${k?'8 5':'none'}" stroke-width="4" stroke-linejoin="round" fill="none"/>
 <text x="${k?290:30}" y="224" fill="${color}" font-size="19" font-weight="630">${k?'Recorded':'Expected'} · ${values[k]}</text>`).join('')}
 </svg>`
 const match=Math.abs(pair[0].mag-pair[1].mag)<.02
 return {art,state:match?'Looks right':'Signal too small',on:match,data:['Two filters',dc?'DC':'100 Hz'],
    detail:dc?'Both round to '+values[0]+'. Try the 100 Hz wave.':'A '+values[0]+' signal fell to '+values[1]+'. Which part changed?'}
}
function tableDevice(u){
 const s=createF('fern')
 openBG(s,'')
 const temp=fresh(s),f=product(temp)
 // The two toggles only change the illustrated stretch of the recording.
 // A custom stimulus has no independent desired trace.
 if(u.wet||u.shade){
   const data=parseDriveF(starterCsvF(f.d),f.d),text=[csvColumnsF(f.d)]
   for(const row of data.points){
     const v=row.input.slice()
     if(row.ms>=810&&row.ms<2210){
        if(u.wet)v[0]=.70
        if(u.shade)v[1]=.10
     }
     text.push([row.ms,...v].join(','))
   }
   loadDriveF(f,text.join('\n')+'\n','Plant alarm experiment')
   setAtF(f,149)
 }
 return temp
}
function homeStudy(u,id){
 if(id==='signal')return signalCard(!u.alternating)
 const temp=id==='device'?tableDevice(u):fresh(createF('fern'))
 if(id==='device'){
    temp.width=900;temp.height=452;temp.pose=u.overhead?{yaw:0,tilt:85,zoom:1.04}:{yaw:-17,tilt:51,zoom:1.10}
    const f=product(temp),q=pointNowF(f)
    stateBG(f).labels=false
    return {art:artwork(temp),state:q.on?'Flag up':'Flag down',on:q.on,
      detail:q.on?'Dry soil and enough light. Both conditions hold.':u.wet?'The soil is wet, so the alarm stays off.':'The soil is dry, but the alarm waits for daylight.',
      data:['Soil '+unitF(f.d.lanes[0],q.drive[0]),'Light '+unitF(f.d.lanes[1],q.drive[1])]}
 }
 launchStation(temp,id==='build'?'passive':'case')
 const q=currentLab(temp)
 if(id==='build'){
    q.tab='Assemble'
    editLab(q,'place');editLab(q,'place')
    if(u.sideHole)editLab(q,'socket','E7')
    else labFocus(q,'C1.1')
 }else if(u.pinReview)labFocus(q,'R1.2')
 const ctx=assessedLab(q),w=ctx.w
 const art=labMap(ctx).match(/<svg [\s\S]*?<\/svg>/)[0]
 if(id==='build')return {art,state:u.sideHole?'Same connection':'Choose a socket',on:!!u.sideHole,
    detail:u.sideHole?'E7 shares the strip with D7. The next pin moves to E9.':'C1 is the capacitor. Its first pin can also use E7.',
    data:['C1 · 100 nF','Next '+w.plan.map[w.selected]]}
 const k=w.selected,r=w.report.graph.status[k],h=w.report.graph.leads[k]
 return {art,state:r.state==='good'?'Good contact':'Poor contact',on:r.state==='good',
   detail:r.state==='good'?'The second lead has good contact. Compare it with the other end.':'The first lead is occupied but has too much resistance.',
   data:[k+' · '+h,si(r.r,'Ω',3)]}
}
function openTable(u){
 const f=product(u)
 if(!u.wet&&!u.shade&&!u.chat.length&&f.rev===1&&same(f.d,presetF('fern'))&&fernInputBG(f)&&!pendingEdit(u)&&inspect(f,u.build.wires).complete){
    u.modal='';u.focus=u.drawer=u.collapsed=false
    showView(u,'system');u.panel='guide'
    if(u.overhead){u.pose={yaw:0,tilt:85,zoom:1};u.orbited=true}
    return
 }
 requireBG(!pendingEdit(u),'Finish or discard the preview in your design first.')
 const changed=u.wet||u.shade
 const incoming=product(tableDevice(u))
 projectSwitch(u,incoming)
 if(u.overhead){u.pose={yaw:0,tilt:85,zoom:1};u.orbited=true}
 if(changed)say(u,'Your sensor choices are in the recording at 1.5 s. Change the inputs or follow a signal into the circuit.',[['Try inputs','inputs'],['See the circuit','page:Schematic']])
}
function enterStory(u,id){
 if(id==='device'){
    const f=product(u)
    if(f.rev===1&&same(f.d,presetF('fern'))&&fernInputBG(f)&&!pendingEdit(u)&&inspect(f,u.build.wires).complete){
       u.modal='';u.focus=u.drawer=u.collapsed=false
       action(u,'error');u.top=true;return
    }
    return action(u,'preset:fern')
 }
 requireBG(['build','fault'].includes(id),'Choose a listed example.')
 launchStation(u,id==='build'?'passive':'case')
 const q=currentLab(u)
 if(id==='build'){
    q.tab='Assemble'
    if(!Object.keys(q.core.w.placed).length){
       if(u.sideHole){editLab(q,'place');editLab(q,'place');editLab(q,'socket','E7')}
       else labFocus(q,'R1.1')
    }
 }else if(assessedLab(q).facts.accepted)labAction(u,'restart')
}
function tableAction(u,id){
 requireBG(u.modal==='start','Open the project table first.')
 if(id==='studio')return openTable(u)
 if(id==='propose'){
    const s=u.idea?.trim()||'A fan above 28 °C'
    u.idea=s
    u.ideaError=''
    try{newIdea(u,s);ask(u,s)}
    catch(err){u.ideaError=String(err.message||err)}
    return
 }
 if(id==='fan'||id==='door'){
    u.idea=id==='fan'?'A fan when the room gets above 28 °C':'Turn on a light when the door opens in the dark'
    u.ideaError=''
    return
 }
 if(id==='steady'||id==='wave'){u.alternating=id==='wave';return}
 requireBG(['wet','shade','sideHole','pinReview','overhead'].includes(id),'Use the listed controls.')
 u[id]=!u[id]
}
function railArt(id){
 const art={
   signal:'<g transform="rotate(-9 40 26)"><rect x="5" y="6" rx="7" width="70" height="42" fill="#486560"/><rect x="5" y="3" width="70" height="41" rx="7" fill="#112728"/><path d="M13 24q7-25 14 0t14 0 14 0 14 0" stroke="#72e2ae" stroke-width="2.4" fill="none"/><path d="M13 24q7-12 14 0t14 0 14 0 14 0" stroke="#ffc674" stroke-width="2.2" fill="none"/></g>',
   device:'<g transform="rotate(-14 40 26)"><rect x="8" y="6" width="64" height="42" rx="4" fill="#185343"/><rect x="8" y="4" width="64" height="41" rx="4" fill="#257663"/><path d="M16 14h15l9 10h23M16 36h14l11-12V11h23M51 23v13h12" stroke="#65a993" stroke-width="1.7" fill="none"/><path d="M14 14h5m-5 21h5M61 14h5m-5 21h5" stroke="#122a26" stroke-width="9"/><path d="M14 14h5m-5 21h5M61 14h5m-5 21h5" stroke="#eec172" stroke-width="4" stroke-dasharray="2 1"/><rect x="22" y="12" width="15" height="6" rx="2" fill="#acdce2"/><path d="M25 12v6m4-6v6m4-6v6" stroke="#96452e" stroke-width="2"/><circle cx="46" cy="30" r="8" fill="#152a39"/><circle cx="46" cy="27" r="7" fill="#d2e1e5" stroke="#386069"/><path d="M42 23l8 8m0-8-8 8" stroke="#718389"/></g>',
   build:'<g transform="rotate(-11 40 26)"><rect x="4" y="9" width="72" height="37" rx="5" fill="#849897"/><rect x="4" y="6" width="72" height="37" rx="5" fill="#fcfaf3" stroke="#c2c8c3"/><path d="M10 13h61m-61 8h61m-61 8h61m-61 8h61" stroke="#465652" stroke-dasharray="3 4.5" stroke-width="3"/><path d="M18 20v-5Q18 1 31 2H48Q62 2 62 14V30" fill="none" stroke="#ce5b34" stroke-width="4" stroke-linecap="round"/><path d="M26 29h22" stroke="#646565" stroke-width="2"/><rect x="30" y="25" width="14" height="8" rx="3" fill="#e3b465" stroke="#ab6a36"/></g>',
   fault:'<g transform="rotate(-10 40 25)"><rect x="12" y="4" width="57" height="45" rx="7" fill="#253a3b"/><rect x="12" y="2" width="57" height="44" rx="6" fill="#e9b056"/><rect x="17" y="7" width="47" height="24" rx="4" fill="#142b2d"/><path d="M20 24h11l4-12 6 14 7-9 6 4h7" stroke="#a4edd0" stroke-width="2" fill="none"/><circle cx="57" cy="38" r="5" fill="#223636"/><path d="M19 38h17" stroke="#764b1d" stroke-width="5" stroke-dasharray="2 2"/></g>'
 }
 return `<svg viewBox="0 0 80 52" width="76" height="50" aria-hidden="true">${art[id]}</svg>`
}
// Cache a few static example illustrations, never a project, measurement,
// proposal, typed input or port. A project opened from the table is always
// re-created with the normal simulation and import checks.
const exampleCards=new Map()
function exampleCard(u,id){
 const options=id==='signal'?[u.alternating]:id==='device'?[u.wet,u.shade,u.overhead]:[id==='build'?u.sideHole:u.pinReview]
 const key=id+options.map(b=>b?'1':'0').join('')
 if(exampleCards.has(key))return exampleCards.get(key)
 const card=homeStudy(u,id)
 const art=card.art.replace(/(?:id="|url\(#|(?:xlink:)?href="#)([\w:-]+)/g,(s,key)=>s.slice(0,-key.length)+'hs-'+key).replace(/ data-aim="[^"]*"/g,'')
 const current={...card,art}
 if(exampleCards.size===4)exampleCards.delete(exampleCards.keys().next().value)
 exampleCards.set(key,current)
 return current
}
function studioHome(u){
 const story=stories.find(q=>q[0]===u.story)||stories[0]
 const [id,category,,hint,title,desc,cta]=story
 const signal=id==='signal',device=id==='device',build=id==='build',v=exampleCard(u,id)
 // Defs inside a preview must never change the artwork beneath it.
 const art=v.art
 const toggles=signal?[['steady','Steady voltage'],['wave','100 Hz wave']]:device?[['wet',u.wet?'Dry the soil':'Water the soil'],['shade',u.shade?'Let in light':'Block the light']]:
   build?[['sideHole',u.sideHole?'Try D7 instead':'Try E7 instead']]:[['pinReview',u.pinReview?'Check first lead':'Check other lead']]
 const circuit=!!currentLab(u)
 const active=product(u)
 const continuing=active.rev>1||u.older.length||u.chat.length||pendingEdit(u)
 return `<div class="hs-home" data-scroll="modal:start">
   <header class="hs-top">
      <div class="hs-word">${brand}<strong>BenchGuide</strong></div>
      <span class="hs-sim"><i></i> Electronics simulator</span><span class="dg-grow"></span>
      ${btn('open','Open file','folder','hs-file')}${btn('sketch','Draw a circuit','edit','hs-draw')}${btn('close',continuing?'Resume design':'Designer','right','hs-editor')}
   </header>
   <div class="hs-in">
     <div class="hs-hero">
      <div class="hs-intro">
       <div class="hs-index"><span>0${stories.indexOf(story)+1}</span><span>${category}</span>${hint}</div>
       <h2 id="dg-title">${esc(title)}<span>${device?'.':''}</span></h2>
       <p>${esc(desc)}</p>
       <div class="hs-enter">${btn(signal?'fx:demo':device?'table:studio':'begin:'+id,build&&u.sideHole?'Continue assembly':cta,'right','hs-go')}
       ${signal?btn('fx:choose','Plan a test','axis','hs-more'):device?btn('begin:device','Inspect timing','graph','hs-more'):build?btn('lab:open','Import a circuit','folder','hs-more'):btn('monitor','Station monitor','graph','hs-more')}</div>
      </div>
      <div class="hs-stage ${id}">
       <div class="hs-pad" aria-hidden="true"></div>
       <div class="hs-instrument"><span class="hs-power ${v.on?'lit':''}"><i></i>${esc(v.state)}</span>${device?btn('table:overhead',u.overhead?'3D view':'Top view','box','hs-orbit'):''}<span>${esc(v.data.join('  /  '))}</span></div>
       <div class="hs-drawing" aria-hidden="true">${art}</div>
       <div class="hs-touch">${toggles.map(([k,label])=>btn('table:'+k,label,device||signal?'':'pin',on(signal?(k==='wave')===!!u.alternating:u[k]))).join('')}</div>
       <div class="hs-change" role="status">${esc(v.detail)}</div>
      </div>
     </div>
     <div class="hs-tabs" role="group" aria-label="Explore the examples">${stories.map(([k,c,n],i)=>`<button type="button" data-do="story:${k}" aria-pressed="${k===id}"><span class="hs-icon">${railArt(k)}</span><span><small>0${i+1} · ${c}</small>${n}</span>${icon(k===id?'check':'next',16)}</button>`).join('')}</div>
     <div class="hs-start">
        <div><h3>Start your own project</h3><p>Describe a device with one or two sensors.</p></div>
        <div class="hs-new"><div class="hs-prompt">${inp('idea','Describe your device',u.idea||'','maxlength="200" placeholder="A fan above 28 °C"')}${btn('table:propose','Preview','right','hs-send')}</div>
        ${u.ideaError?`<div class="hs-try" role="alert"><p>${esc(u.ideaError)}</p>${btn('table:fan','Try a fan','tune')}${btn('table:door','Try a door light','graph')}</div>`:''}
        <div class="hs-hints">${signal?btn('tone:desk','Read a CSV','graph'):''}${btn('new','All examples','grid')}${btn('lab:open','Import LTspice or SPICE','folder')}${btn('sketch','Draw','edit','hs-small')}${btn('lab:drawer',circuit?'Open circuits':'Circuit bench','aperture')}${signal?btn('tone:probeLesson','Find the probes','pin'):btn('cu:example:A','Trace a PCB','patch')}</div>
        </div>
     </div>
     <div class="hs-end"><span>Runs in your browser · No hardware needed</span>${btn('tools','All tools','grid')}</div>
   </div>
 </div>`
}
