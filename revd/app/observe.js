// Occupancy is inferred before design matching. Indexes in the evidence graph are local array
// indexes only. No electrical ID plugs, color keys or board positions identify components.
function snapshotD(frames,revision){
 requireBG(Array.isArray(frames)&&frames.length===3,'Three registered optical frames are needed.')
 for(let j=0;j<3;j++){
    const f=frames[j]
    requireBG(Number.isSafeInteger(f.seq)&&f.seq>0&&Number.isSafeInteger(f.ms)&&f.ms>=0&&f.revision===revision&&
      (!j||f.seq===frames[j-1].seq+1&&f.ms>frames[j-1].ms)&&frames[2].ms-f.ms<=250,
      'The camera frames are out of order, stale or from different revisions.')
    requireBG(f.scores?.length===60&&f.scores.every(v=>finite(v)&&v>=0&&v<=1),'Incomplete 60-hole observation.')
 }
 const occupied={},uncertain=[]
 sockets.forEach((h,i)=>{
   if(frames.every(f=>f.scores[i]>=.72))occupied[h]=true
   else if(!frames.every(f=>f.scores[i]<=.28)){occupied[h]=true;uncertain.push(h)}
 })
 return {occupied,uncertain}
}
function coldEvidence(p,revision){
 return p?.revision===revision&&p.isolated===true&&p.off===true&&p.discharged===true&&p.reboundChecked===true&&p.sourceRemoved===true&&p.stimuliDisconnected===true
}
function measureD(raw){
 const {frames,revision,bodies,load,cold,contacts,pairs,dt}=raw
 requireBG(['external','simulated'].includes(raw.origin)&&typeof raw.fixture==='string'&&raw.fixture.trim().length>0&&raw.fixture.length<129,'Specify one fixture and the observation origin.')
 requireBG(Number.isSafeInteger(revision)&&revision>0,'A build revision is required.')
 const decoded={...snapshotD(frames,revision),found:{}},inventory=[],readings={},members=new Set(),used=new Set()
 requireBG(Array.isArray(bodies)&&bodies.length<=32,'Provide independent component and lead observations.')
 requireBG(load&&validLoad(load)&&dt===50e-6,'A D receiver profile and 50 µs response samples are required.')
 requireBG(load.series>=4653&&load.series<=4747&&load.rin>=5e8&&load.rin<=1e11&&load.cin>=2e-12&&load.cin<=8.5e-12&&load.stray>=.5e-12&&load.stray<=2.2e-12,'The receiver load is outside the modeled D range.')
 for(const body of bodies){
   const {ref,kind,ends,value,source,orientation}=body
   requireBG(typeof ref==='string'&&safeRef(ref)===ref&&!members.has(ref)&&['R','C','L','V','E','W'].includes(kind)&&Array.isArray(ends)&&ends.length===(kind==='E'?4:2),'Repeated or unrecognized component in the independent record.')
   requireBG(body.revision===revision&&['marking','inspection','sweep','simulation'].includes(source),'Part observations need an origin and matching revision.')
   requireBG(raw.origin==='simulated'||source!=='simulation','Simulated observations cannot be combined with external measurements.')
   requireBG(kind==='W'||value==null||finite(value)&&(value>0||kind==='E'),'Invalid component reading.')
   members.add(ref)
   if(body.sweep){
      requireBG(source==='sweep'&&coldEvidence(cold,revision)&&body.sweep.revision===revision&&body.sweep.route===ends.join('–'),'The impedance record is stale or on another route.')
      // Defer identification until the other observed branches have been reconstructed.
   }else if(source!=='sweep'&&finite(value))readings[ref]=value
   for(let i=0;i<ends.length;i++){
      const site=ends[i],id=inventory.length+1
      inventory.push({ref,kind,pin:i+1,id})
      if(site==null)continue
      requireBG(sockets.includes(site)&&!used.has(site),'Each observed lead needs a unique physical hole.')
      used.add(site)
      if(!decoded.occupied[site])throw Error('The visible lead and recorded hole disagree at '+site+'.')
      if(decoded.uncertain.includes(site))continue
      if(['C','V','E'].includes(kind)&&orientation!==true){
        decoded.uncertain.push(site);continue
      }
      decoded.found[id]=site
   }
 }
 requireBG(inventory.length<=60,'The survey exceeds 60 lead observations.')
 const qualified=coldEvidence(cold,revision)
 const verified=qualifiedContacts(raw,decoded.occupied)
 const okPairs=qualified&&pairs?.revision===revision&&pairs?.compensated===true
 const profile={kind:'D',fixture:raw.fixture,optical:frames.map(v=>v.seq),cold:qualified}
 const e={revision,decoded,inventory,contacts:verified,pairs:okPairs?pairs.ohms:{},readings,load,dt,profile}
 if(bodies.some(p=>p.sweep))verifyBackgroundD(raw,e)
 return e
}
function codeD(value){
 // Plain-text change detector. This is not an authentication or interlock.
 return stableKey(value)
}
function bindingD(d,raw){
 const {capture,...rest}=raw
 return codeD({design:d.normalized,output:d.out,raw:rest})
}
function diagnosisD(d,raw){
 if(raw.positionOnly)requireBG(raw.positionOnly===true&&!raw.capture&&raw.cold==null&&raw.pairs==null&&!Object.keys(raw.contacts||{}).length,'Position data cannot carry electrical results.')
 const e=measureD(raw),cap=raw.capture
 const assignment=raw.anonymous===true?assignBodiesD(d,e,raw):null
 if(assignment?.status==='unresolved'){
    const g=assignment.graph
    const r={revision:raw.revision,checks:{},graph:g,assignment:{status:assignment.status},reason:assignment.why,finding:'unknown'}
    possibleBridgeD(raw,r)
    return {r,e}
 }
 const measured=raw.origin==='external'||!!(cap?.blockTimes||cap?.pair||cap?.serial)
 const timing=!measured||orderedBlocksD(cap)
 if(timing&&cap&&cap.revision===raw.revision&&cap.binding===bindingD(d,raw)&&cap.profile==='D-input-referred'&&
    cap.calibrated===true&&cap.simultaneous===true&&cap.sequential===true&&cap.activePairs===1&&typeof cap.id==='string'&&cap.id.trim()){
    e.capture={id:cap.id,origin:raw.origin,simultaneous:true,sequential:true,basis:basis(d,e),samples:cap.samples}
 }
 const r=assess(d,e)
 if(assignment)r.assignment=assignment
 r.receiver=receiverProfile(d,r.graph,e)
 r.loadedAgreement=Object.keys(r.checks).length===4?Object.values(r.checks).every(t=>t.pass):null
 r.graph.unresolved=Object.fromEntries(raw.bodies.filter(b=>b.ends.some(h=>h&&e.decoded.uncertain.includes(h))).map(b=>[b.ref,b.ends]))
 possibleBridgeD(raw,r)
 if(raw.positionOnly){
    r.finding='unknown';r.reason='Position snapshot only. Labels come from inspection. Contact, connectivity and identity still need independent checks.'
    return {r,e}
 }
 if((r.receiver.unmodeled||measured&&!r.receiver.qualified)&&['healthy','performance','stale'].includes(r.finding)){
   r.finding='unknown';r.reason=r.receiver.why;return {r,e}
 }
 if(e.capture&&cap.pair){
   const source=d.parts.find(p=>p.kind==='V')
   const net=mapNets(d.parts,r.graph.nodes)
   if(!d.canSim||!net||r.graph.nodes[source.ref+'.1']!==cap.pair[0]||net.get(d.out)!==cap.pair[1]){
     delete e.capture
     const check=assess(d,e);check.receiver=r.receiver;check.graph.unresolved=r.graph.unresolved;possibleBridgeD(raw,check);return {r:check,e}
   }
 }
 if(['healthy','performance','stale'].includes(r.finding)){
   for(let p of d.parts){
     const value=e.readings[p.ref]
     if(!finite(value)){r.finding='unknown';r.reason='Missing independent identity or value for '+p.ref;r.pin=p.ref+'.1';break}
     if(Math.abs(value/p.value-1)>p.tol+1e-9){
       r.finding=p.kind==='C'?'capacitance':'identity';r.pin=p.ref+'.1';break
     }
   }
 }
 return {r,e}
}
function makeRawD(w,id){
 const occupied=new Set(Object.values(w.placed)),revision=w.rev
 const frames=[0,1,2].map(i=>({seq:(revision-1)*3+i+1,ms:150*revision+50*i,revision,
    scores:sockets.map((h,j)=>(occupied.has(h)?.94:.06)+.018*Math.cos(i*1.3+j*2))}))
 const bodies=w.plan.pieces.map(p=>({ref:p.ref,kind:p.kind,ends:pinsOf(p).map(k=>w.placed[k]||null),
    value:w.device.values[p.ref]??0,orientation:true,revision,source:'simulation'}))
 const contacts={}
 for(let [k,h] of Object.entries(w.placed))contacts[h]={...specimenContact(w.device.poor.includes(k)?12.4:.23),revision,
   origin:'simulated',fixture:'D synthetic fixture',boardSeq:frames[2].seq,pickup:'split',hole:h,id:'practice-'+revision+'-'+h}
 const uf=unionFind()
 for(let [a,b] of w.device.links)uf.link(a,b)
 for(const j of bodies.filter(q=>q.kind==='W'&&q.ends.every(Boolean)))uf.link(...j.ends.map(column))
 const ohms={}
 for(let i=1;i<=12;i++)for(let j=i+1;j<=12;j++)ohms[pairKey(i,j)]=uf.find(i)===uf.find(j)?.23:1e6
 const cold={revision,isolated:true,off:true,discharged:true,reboundChecked:true,sourceRemoved:true,stimuliDisconnected:true}
 const raw={origin:'simulated',fixture:'D synthetic fixture',revision,frames,bodies,contacts,cold,pairs:{revision,compensated:true,ohms},load:{...defaultLoad},dt:50e-6}
 const structure=diagnosisD(w.d,raw).r
 if(['stale','capacitance','identity'].includes(structure.finding)&&w.d.canSim&&w.d.parts.filter(p=>p.tol).length<=6){
    const samples=prediction(withValues(w.d,w.device.values),raw.load,raw.dt,4096)
    for(const k of Object.keys(samples))samples[k]=samples[k].map((v,i)=>{
        const z=Math.sin(i+revision*1.2),gain=w.device.gain
        return k==='phase'?v+.04*z:k==='db'?v+20*Math.log10(gain)+.004*z:v*gain+.0004*z
    })
    raw.capture={id:id||'D-'+revision+'-'+w.attempts.length,revision,binding:bindingD(w.d,raw),profile:'D-input-referred',calibrated:true,
       activePairs:1,simultaneous:true,sequential:true,samples}
 }
 return raw
}
function reviewD(w,raw,align=false){
 const {e,r}=diagnosisD(w.d,raw)
 requireBG(raw.revision===w.rev,'Record and build revisions differ.')
 checkSequenceD(w.observed,raw,w.readOnly)
 if(align){
   w.placed=alignedLeadsD(w,r)
   try{w.plan=adapt(w.d,w.placed,w.plan)}catch{}
 }
 const before=w.failureD
 w.report=r;w.evidence=e;w.stage='inspect';if(w.plan.keys.includes(faultPin(w)))w.selected=faultPin(w)
 w.attempts.push({revision:w.rev,finding:r.finding,checks:r.checks})
 w.observed=(w.observed||[]).concat([raw]).slice(-24)
 if(before&&w.rev>before.revision){
   const b=diagnosisD(w.d,before)
   // Both evidence sets have now passed the D diagnosis path. Preserve those
   // assessments, including its impedance, source and possible-short gates.
   const failed=Object.keys(b.r.checks).filter(k=>!b.r.checks[k].pass)
   const check={failed,repeat:['structure','identity','dc','step','db','phase'],from:before.revision,to:raw.revision}
   check.accepted=!!(!['healthy','stale','unknown','possible-short'].includes(b.r.finding)&&r.finding==='healthy'&&
      before.revision<raw.revision&&e.capture?.id&&e.capture.id!==b.e.capture?.id&&
      Object.keys(r.checks).length===4&&Object.values(r.checks).every(t=>t.pass)&&
      raw.fixture===before.fixture&&raw.origin===before.origin)
   check.before=b.r.finding;check.after=r.finding
   w.trace=check;w.history.push(check)
   if(check.accepted)delete w.failureD
 }
 if(!w.failureD&&!['healthy','unknown','possible-short','stale'].includes(r.finding))w.failureD=raw
 return r
}
function inspectD(w){
 requireBG(!w.readOnly,'Load a new independent survey to verify a recorded build.')
 const record=makeRawD(w)
 return reviewD(w,record)
}
function importedSurvey(s,obj){
 const d=parseBench(obj.source,String(obj.title||'Observation'),obj.out)
 requireBG(!d.acPractice,'AC-only sources cannot verify a recorded step.')
 const w=makeProject(d),raw=obj.raw
 requireBG(raw.origin==='simulated'||raw.origin==='external','Survey origin is required.')
 if(s.w.readOnly&&w.d.normalized===s.w.d.normalized&&s.w.d.out===d.out){
   const prior=s.w.observed.at(-1)
   requireBG(prior?.fixture===raw.fixture&&prior?.origin===raw.origin,'This record comes from a different fixture. Open it as a separate project.')
   requireBG(raw.frames[0].seq>prior.frames.at(-1).seq&&raw.frames[0].ms>prior.frames.at(-1).ms,'The new observation reuses old camera frames.')
   requireBG(raw.revision>s.w.rev,'A new observation must have a later revision.')
   requireBG(!raw.capture?.id||!s.w.observed.some(v=>v.capture?.id===raw.capture.id),'This acquisition has already been used.')
   for(const k of ['observed','failureD','history','attempts','events'])if(s.w[k])w[k]=clone(s.w[k])
 }
 w.rev=raw.revision;w.readOnly=true
 reviewD(w,raw,true)
 return w
}
function practiceCase(s,f){
 const w=exercise(s.w.d,f)
 if(s.w.surface==='mini'){w.surface='mini';distributeD(w,true)}
 inspectD(w);return w
}
function explanationD(w){
 const r=w.report,k=faultPin(w),ref=pinName(k),site=w.placed[k]||w.plan.map[k],p=w.d.parts.find(q=>q.ref===ref)
 if(!r)return ['Reading needed','Check this build before selecting a repair.','Inspect']
 const data={
   healthy:[w.trace?.accepted?'Repair verified':'All checks passed',w.readOnly?'This record agrees with the loaded model. Confirm safety independently.':'The simulated connections, values and output agree with the design.','Explore another fault'],
   contact:['Reseat '+k+' at '+site,'A lead is visible. Its independent contact reading is '+si(r.graph.status[k]?.r,'Ω')+'. A poor joint can interrupt the signal.','Reseat lead'],
   capacitance:['Check '+ref+' at '+site,'The reading is '+si(r.graph.parts[ref]?.value,'F')+'. The design calls for '+(p?partValue(p):'a different value')+'. '+(r.checks.dc?.pass?'DC still passes. The charging time reveals the error.':'The wrong value changes the response.'),'Choose a capacitor'],
   wiring:['Check '+k+' at '+site,(r.candidates?.length>1?'Several repairs fit. ':'')+'This lead is on a different conductor. Try '+w.plan.map[k]+' to restore the intended connection.','Move to '+w.plan.map[k]],
   occupancy:['Missing '+k,'There is no visible lead at '+site+'. Inspect the disconnected build before replacing it.','Insert at '+site],
   short:['Stop at the supply','A conducting path joins the supply and return. Leave the board unpowered. Trace the bridge before rechecking.','Remove bridge'],
   'possible-short':['Possible supply short','Leave all sources disconnected. Confirm the two positions and check the missing contact evidence.','Review readings'],
   polarity:[ref+' is reversed','The marked end is connected to the opposite net. Check both terminal markings with power disconnected.','Reverse '+ref],
   performance:['Unexpected attenuation','Wiring and component readings agree. Check the recorded input, load and calibration. This practice fixture can simulate a gain loss.','Restore simulated load'],
   identity:['Review the part','The recorded identity or value differs from the design. Confirm the marking first.','Replace '+ref],
   stale:['Fresh response required','The old readings are no longer valid. Repeat the original measurement on this revision.','Review evidence'],
   unknown:['More evidence needed',r.reason||'At least one observation is unresolved. Keep the build unpowered.','See evidence']
 }
 return data[r.finding]
}
function identifyD(record){
 const required=['deenergized','discharged','sourceRemoved','reboundChecked','stimuliDisconnected']
 if(required.some(k=>record?.[k]!==true))return {status:'ambiguous',reason:'Missing source removal, discharge, rebound or isolation evidence. No test is permitted.'}
 return identify(record)
}
