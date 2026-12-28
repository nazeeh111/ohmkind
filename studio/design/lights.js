// This is an indicator bridge, independent of observations and the AD2.
// It reuses the guide-only BG4 grammar and expires when leaving assembly.
function lampState(u){
 const root=u.lab,q=root?.active?currentLab(u):null
 const disabled=why=>({q,sites:[],why,eligible:false})
 if(!q||q.tab!=='Assemble')return disabled('Open the assembly of a planned circuit to preview its hole lights.')
 const s=q.core,w=s.w
 if(w.readOnly||w.waitingE||w.d.modelOnly||w.d.acPractice||w.surface==='mini'||w.conflict||u.s.live||s.camera?.running)
    return disabled('Indicators require a separate guide layout with resolved, physical pin roles.')
 if(!w.d.canSim||w.d.parts.some(p=>p.kind==='V'&&(!finite(p.value)||p.value<=0||p.value>3)))
    return disabled('Use a supported low-voltage plan.')
 if(!provePlan(w.d,w.plan.map)||!w.plan.keys.includes(w.selected)||Object.entries(w.placed).some(([k,h])=>w.plan.map[k]!==h))
    return disabled('Check the connections before showing cues.')
 const sites=guideSites({w,page:'build',probes:s.probes,probeSites:s.probeSites})
 if(!sites?.length||sites.length>4||sites.some(h=>!sockets.includes(h))||new Set(sites).size!==sites.length)
    return disabled('Check the indicated holes.')
 if(s.probes&&!same(sites,probePoints(w)))return disabled('Refresh the probe cues.')
 const part=activePart(w)
 const labels=sites.map((h,i)=>{
    if(s.probes)return ['Input','Output','Return'][i]
    const k=pinsOf(part).find(k=>w.plan.map[k]===h)
    return k+' · '+pinRole(part,pinNo(k))
 })
 return {q,w,eligible:true,sites,labels}
}
function lampPanel(u){
 const v=lampState(u),available=typeof navigator!=='undefined'&&!!navigator.serial?.requestPort
 const active=!!u.lightState
 if(!v.eligible)return `<p>${esc(v.why)}</p>`
 const labels=v.sites.map((h,i)=>[v.labels[i],h+(i?' · pulse':' · steady')])
 const dots=sockets.map(h=>{
    const n=v.sites.indexOf(h)
    return `<i class="${n===0?'primary':n>0?'secondary':''}" style="grid-row:${1+rowOf(h)};grid-column:${column(h)}" title="${h}">${n<0?'':h}</i>`
 }).join('')
 return `<p>The selected socket stays lit. The other ends pulse. A light is a placement cue only. It cannot report contact or authorize power.</p>
   <div class="lt-matrix" aria-hidden="true">${dots}</div>${pairs(labels)}
   <div class="pr-finding pr-fail">${line('Guide only','warn')}<p>Keep the circuit unpowered, all sources absent and instruments disconnected. Only use an independently reviewed lighting guide. The prototype is unverified.</p></div>
   ${active?btn('light:stop','Stop and disconnect','x','dg-out'):btn('light:connect','Choose BG4 guide','wire','dg-out',!available)}
   <small>${available?'A browser prompt lets you choose a serial port. The app waits for a BG4 heartbeat before sending lamp addresses. Leaving assembly ends the link.':'This browser does not offer Web Serial. You can still preview all 60 indicators.'}</small>`
}
function bindLights(u,visible,paint,now=()=>performance.now()){
 let session=null
 const valid=p=>session===p&&visible()&&!document.hidden&&(!u.modal||u.modal==='lights')&&
   u.lab?.active&&currentLab(u)===p.q&&p.q.core.w===p.w&&lampState(u).eligible
 async function stop(){
    const p=session
    session=null;u.lightState=''
    if(p)await p.client.close()
 }
 function sync(){
    if(!session)return
    try{if(valid(session))return}catch{}
    stop()
 }
 async function connect(){
    requireBG(!session&&u.modal==='lights','Choose a guide from the indicator preview.')
    const v=lampState(u)
    requireBG(v.eligible&&visible()&&!document.hidden,'Return to a valid guide layout.')
    const p={q:v.q,w:v.w}
    const peer={live:false,alert:'',note:'',
       get w(){return p.w},
       get page(){return valid(p)?'build':'inactive'},
       get probes(){return !!p.q.core.probes},
       get probeSites(){return p.q.core.probeSites},
       acceptLampSelection:()=>valid(p)}
    const changed=()=>{
       if(session!==p)return
       if(peer.alert){
          session=null;u.lightState='';u.error=peer.alert
       }else if(!valid(p)){stop();return}
       else if(peer.live){u.lightState='linked';u.modal='';u.notice='Lamp positions only. Contact and power are unverified.'}
       else u.lightState='waiting'
       paint()
    }
    p.client=lampLink(peer,changed,now)
    session=p;u.lightState='choosing'
    try{
       const choice=p.client.connect()
       paint()
       await choice
       sync()
    }catch(err){
       if(session===p){
          await stop()
          if(err.name!=='NotFoundError'&&err.name!=='AbortError')u.error=err.message||'Guide unavailable.'
          paint()
       }
    }
 }
 async function tick(){
    sync()
    if(session)await session.client.send()
 }
 return {connect,sync,stop,tick}
}
