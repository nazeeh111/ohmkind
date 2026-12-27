// The bench is a second view of the current Studio project. A loaded file is a
// historical observation. The viewer makes no physical requests.
const checkLabelE={dc:'Steady voltage',step:'Step response',db:'Gain by frequency',phase:'Phase'}
function benchE(s){
 const e=s.e
 if(!e.bay||e.bay.w!==s.w){
    e.bay={w:s.w,tab:s.w.report||s.w.waitingE?'evidence':'plan',mode:'step',pending:s.w.waitingE?.prior||null,demo:s.w.waitingE?.demo||'',detail:false,focus:19}
 }
 return e.bay
}
function startBenchE(s,u=null,tab='plan'){
 if(u){
    installStudioE(s,u);s.e.active=true
    s.e.bay=null
 }
 const e=s.e
 e.used=true
 closeMenuE(s,true)
 showMenuE(s,'bench')
 const b=benchE(s)
 b.tab=tab
 return b
}
function deckKeyE(d){return stableKey([d.normalized,d.out,d.parts.map(p=>[p.ref,p.kind,p.polar,p.acOnly||false])])}
function reportedE(w){
 const r=w.report,raw=w.observed?.at(-1)
 return r?.revision===w.rev&&raw?.revision===w.rev&&w.evidence?.revision===w.rev?raw:null
}
function benchFactsE(w){
 const r=w.report,raw=reportedE(w),g=r?.graph,n=w.plan.keys.length
 const planned=provePlan(w.d,w.plan.map)
 const expected=w.d.parts.length
 if(!raw)return {planned,n,expected,current:false,origin:'none',occupied:null,known:0,good:0,poor:0,full:false,identities:0,accepted:false,signals:false,netlist:null}
 const proof=w.evidence
 const occupied=Object.keys(proof.decoded.occupied).length,uncertain=proof.decoded.uncertain.length
 const good=Object.values(g.status).filter(v=>v.state==='good').length
 const poor=Object.values(g.status).filter(v=>v.state==='poor').length
 const known=Object.keys(g.leads).length
 const identities=w.d.parts.filter(p=>g.kinds[p.ref]===p.kind&&finite(proof.readings[p.ref])&&!g.unresolved?.[p.ref]).length
 const full=!!(g.full&&proof.profile?.cold&&!g.unnamed.length&&good===n&&known===n&&
    !uncertain&&w.plan.keys.every(k=>g.nodes[k]!=null&&g.status[k]?.state==='good'))
 let netlist=null
 if(full&&identities===expected&&r.assignment?.status!=='unresolved'){
   try{netlist=observedDeck(w)}catch{}
 }
 const stable=!!(proof.capture&&r.samples&&Object.keys(r.checks).length===4)
 const timed=!!(stable&&orderedBlocksD(raw.capture))
 const matched=!!(full&&mapNets(w.d.parts,g.nodes)&&w.plan.jumpers.every(p=>{
   const [a,b]=pinsOf(p);return g.nodes[a]===g.nodes[b]&&g.nodes[a]===mapNets(w.d.parts,g.nodes).get(p.nets[0])
 }))
 const accepted=!!(w.trace?.accepted&&w.trace.to===w.rev&&r.finding==='healthy'&&stable&&matched&&
    (raw.origin==='simulated'||timed&&r.receiver?.qualified)&&Object.values(r.checks).every(t=>t.pass))
 return {planned,n,expected,current:true,origin:raw.origin,occupied,uncertain,known,good,poor,full,matched,identities,accepted,signals:stable,timed,netlist,
   finding:r.finding,id:proof.capture?.id||null,revision:w.rev,fixture:raw.fixture}
}
function inspectIntakeE(s,text){
 const b=benchE(s),old=b.pending||s.w
 const obj=JSON.parse(text)
 requireBG(obj?.format==='BenchGuide-D-survey'&&obj.raw,'Choose a converted inspection or a station survey. Open a design through Open.')
 const d=parseBench(obj.source,'Inspection',obj.out)
 requireBG(deckKeyE(old.d)===deckKeyE(d),'This survey belongs to another design, polarity or output. Use Open to start a separate project.')
 const rev=obj.raw.revision
 requireBG(!b.pending||rev>=s.w.rev,'These readings predate your edit. Keep the circuit disconnected.')
 const candidate=importedSurvey({w:old.readOnly?old:{readOnly:false},e:s.e},obj)
 const raw=obj.raw,facts=benchFactsE(candidate)
 if(raw.capture){
   requireBG(facts.signals&&facts.id===raw.capture.id,'Unusable waveform. Check the station revision, trace order, load, route and calibration.')
   requireBG(raw.origin!=='external'||facts.timed&&candidate.report.receiver?.qualified,'External records require receiver and block evidence.')
 }
 if(old.readOnly)requireBG(old.observed?.length<24,'Save this series and open a new independent inspection. One review holds at most 24 records.')
 return candidate
}
function addSurveyE(s,text,example=null){
 const b=benchE(s),candidate=inspectIntakeE(s,text)
 if(example&&(example===recordingsE.after||example===KIT.after)&&text===JSON.stringify(example))candidate.exampleStartE=true
 checkProjectFloorE(s,{w:candidate})
 const was=b.pending||s.w,prior=was.readOnly?reportedE(was):null
 b.pending=null;b.w=candidate;s.alert=''
 s.w=candidate;s.kit=null;s.undo=[];s.drawing=null;s.baseline=null;s.camera=null
 s.asBuilt=true;s.probes=false;s.mark=null;s.repair=false;s.choice=null;s.valueText=null
 b.tab='evidence';b.mode='step';b.focus=19;b.detail=false;b.hypothesis=false
 s.e.token++
 s.note=prior?'Checked fresh evidence for revision '+candidate.rev+'.':'Opened an independent observation. Its origin is '+candidate.observed.at(-1).origin+'.'
 return benchFactsE(candidate)
}
function markEditE(s){
 const b=benchE(s),w=s.w
 requireBG(!b.pending&&w.readOnly&&reportedE(w),'Choose a current, recorded board first.')
 const next=waitingBoardE(w,b.demo)
 rememberEditE(s,next)
 b.pending=w;b.w=next;b.tab='evidence';b.detail=false
 s.e.savedView=null;s.w=next;s.page='import';s.draft='';s.fileName='';s.asBuilt=false;s.undo=[];s.baseline=null;s.probes=false;s.bank=null;s.mark=null;s.camera=null
 s.view={yaw:-17,tilt:49,zoom:1.03};s.explode=false
 s.e.token++
}
function benchMessageE(s){
 const w=s.w,b=benchE(s),info=benchFactsE(w)
 if(b.pending)return ['Readings expired','The earlier board changed. Position, contact, wiring, identity and signal checks all need fresh observations.','warn']
 if(!info.current)return ['Waiting for evidence','A valid plan tells us where the leads should go. An inspection tells us what is actually connected.']
 if(info.accepted)return [info.origin==='simulated'?'Repair passed in simulation':'Recheck passed in this record',
    'Revision '+w.trace.from+' failed. New observations on revision '+w.rev+' passed structure, identity, steady voltage, step response, gain and phase.','ok']
 const r=w.report
 if(info.finding==='performance')return ['Response outside the band',r.checks.dc?.pass?
    'Steady voltage passes. The changing signal differs from the loaded model. Check the load and timing. A waveform alone cannot identify a bad part.':
    'The measured behavior differs from the model. Review part values, loading and calibration before choosing a repair.','warn']
 if(info.finding==='healthy')return ['This record agrees','The supplied data match the loaded model. This is a comparison of records. It cannot establish physical safety.','ok']
 if(info.finding==='unknown'||info.finding==='stale'||info.finding==='possible-short')return [gatesD[info.finding],r.reason||'Check the connections and supply a new, complete record.','warn']
 const q=explanationD(w)
 return [q[0],q[1],'warn']
}
function replayE(s,key){
 requireBG(['contact','ad2'].includes(key),'Choose a replay.')
 const first=key==='ad2'?recordingsE.before:KIT.before
 const u=initial()
 openFileD(u,JSON.stringify(first),'first.json')
 u.w.exampleStartE=true
 const b=startBenchE(s,u,'evidence')
 b.demo=key
 return b
}
function followDemoE(s){
 const b=benchE(s)
 requireBG(b.demo&&b.pending,'Mark the edit before checking the next revision.')
 const next=b.demo==='ad2'?recordingsE.after:KIT.after
 addSurveyE(s,JSON.stringify(next),next)
 b.demo=''
}
function benchActionE(s,k,v){
 const w=s.w,b=benchE(s),e=s.e
 if(k==='e-btab'){
    requireBG(['plan','evidence','scope','files'].includes(v),'Choose a bench view.')
    b.tab=v;e.token++;return
 }
 if(k==='e-bmap'){b.show=v==='holes'?'holes':'shape';return}
 if(k==='e-bmode'){
    requireBG(['step','db','phase'].includes(v),'Choose a signal view.')
    b.mode=v;b.focus=v==='step'?19:2;return
 }
 if(k==='e-bpoint'){
    requireBG(['next','prev'].includes(v)&&reportedE(w)&&w.report.samples,'Load a complete capture first.')
    b.focus=clip(b.focus+(v==='next'?1:-1),0,w.report.samples[b.mode].length-1);return
 }
 if(k==='e-bpin'){
    requireBG(w.plan.keys.includes(v),'Choose a planned lead.')
    selectLead(s,v);return
 }
 if(k==='e-bsave'){
    if(v==='pending'&&s.w.waitingE)return {filename:'BenchGuide-recheck.json',mime:'application/json',body:JSON.stringify(pendingDataE(s))}
    requireBG(!b.pending,'Wait for fresh evidence or start a new plan.')
    if(v==='sheet')return {filename:'BenchGuide-bench.html',mime:'text/html',body:benchPaperE(s)}
    requireBG(['project','observed','parts','netlist','survey','report'].includes(v),'Choose a project download.')
    if(v==='observed')requireBG(benchFactsE(w).netlist,'The as-built circuit is incomplete.')
    if(v==='survey')requireBG(reportedE(w),'No current observations.')
    return downloadData(s,v)
 }
 if(k==='e-bench'){
    switch(v){
       case 'ad2':case 'contact':replayE(s,v);break
       case 'edit':markEditE(s);break
       case 'fresh':followDemoE(s);break
       case 'details':b.detail=!b.detail;break
       case 'hypothesis':b.hypothesis=!b.hypothesis;break
       case 'lab':{
          const lab=currentE(s),u=restoreD(clone(exportD(lab.s)))
          jump(u,'studio')
          startBenchE(s,u);break}
       case 'file':{
          const offer=e.offer
          requireBG(offer?.type==='studio'&&offer.state?.page!=='logic','Check a design or project first.')
          const u=offer.state
          startBenchE(s,u,u.w.report||u.w.waitingE?'evidence':'plan')
          e.offer=null;e.input=e.filename='';break}
       case 'assemble':
          requireBG(!w.readOnly&&!b.pending&&!w.conflict,'Use a fresh practice board to simulate placement.')
          for(const p of pending(w))place(w,p,w.plan.map[p])
          break
       case 'inspect':
          requireBG(!w.readOnly&&!b.pending&&!w.conflict&&!pending(w).length,'Complete this practice layout first.')
          if(!reportedE(w))inspectD(w)
          b.tab='evidence';e.token++;break
       case 'build':case 'station':case 'camera':case 'hardware':case 'history':case 'editor':case 'test':case 'studio':case 'loading':
          requireBG(!b.pending||v==='station','Load a new observation before opening the edited build in Studio.')
          installStudioE(s)
          visit(s,v);break
       default:throw Error('Choose a bench action.')
    }
    return
 }
 throw Error('Choose a bench tool.')
}
