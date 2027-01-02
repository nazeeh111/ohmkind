// One non-driving bench for imported projects, separate from the virtual
// controller and its patch diagram. All captures pass the existing D/E
// importer and revision checks. No DOM control here opens an instrument.
const benchTabs=['Plan','Assemble','Inspect','Signals','Tester','History']
const samples=[
 ['passive','RC filter','LTspice drawing · 3 components'],
 ['active','Buffered filter','SPICE · ideal controlled source'],
 ['multistage','Two-stage filter','SPICE · 5 components'],
 ['coil','Inductor test','SPICE · 10 mH inductor and series resistor']
]
const replays=[
 ['case','Two faults, one board','Three inspections · bad contact, slow response and repair'],
 ['ad2','A signal that passes DC','WaveForms SDK simulation · compare revisions 7 and 8'],
 ['contact','A lead that looks seated','6 occupied holes · 5 good contacts']
]
function contextLab(u){
 if(!u.lab)u.lab={active:false,states:new Map(),key:'',seq:0,attachment:false}
 return u.lab
}
function currentLab(u){
 const root=contextLab(u)
 return root.states.get(root.key)||null
}
function openStation(u,entry,tab){
 const root=contextLab(u)
 pauseF(product(u));u.running=false;u.focus=u.drawer=false;u.modal=''
 root.active=true;root.attachment=false;root.key=entry.key
 entry.inspected=null
 root.states.set(entry.key,entry)
 if(tab)entry.tab=tab
 u.top=true;u.error='';u.notice=''
}
function newStation(key,core,title,demo='',tab='Plan'){
 const c=benchFactsE(core.w)
 const fault=c.current&&c.finding!=='healthy'?faultPin(core.w):null
 if(fault&&core.w.plan.keys.includes(fault))core.w.selected=fault
  let sketch=null
 // Earlier workspaces may contain a matching drawing. Only expose a
 // validated, round-trippable drawing to the editable grid.
 if(core.drawing){
    try{
       const doc=checkDrawing(core.drawing)
       if(compileGrid(doc).normalized===core.w.d.normalized)sketch=clone(doc)
    }catch{}
 }
 return {key,core,title,demo,tab,sketch,pick:null,scene:false,strip:false,
   mode:'step',index:19,net:'',viz:'pins',suppress:false,
   angle:{yaw:-17,tilt:51,zoom:1.045},received:null}
}
// A mini breadboard uses the first twelve five-hole strips of one bank.
// It has no connection to the guide serial port or any survey attachment.
// Switching surfaces creates a separate workspace with no placed parts.
function boardCopyReady(u,q){
 const w=q?.core.w
 return !!(u.lab?.active&&q===currentLab(u)&&w&&!q.demo&&!w.readOnly&&!w.waitingE&&
    !u.lightState&&!u.s.live&&!q.core.live&&!q.core.camera?.running&&provePlan(w.d,w.plan.map))
}
function miniWorkspace(core,stage,key,title){
 const w=stage.w
 requireBG(!Object.keys(w.placed).length&&!w.report&&!w.evidence&&!w.readOnly&&!w.waitingE,
    'Start a separate, empty practice board.')
 requireBG(new Set(Object.values(w.plan.map).map(column)).size>=2,'The mini board needs at least two strips.')
 w.surface='mini'
 distributeD(w,true)
 requireBG(provePlan(w.d,w.plan.map),'The separated strips changed the circuit.')
 startBenchE(core,stage)
 const q=newStation(key,core,title,'','Assemble')
 q.scene=true
 return q
}
function otherBoard(u){
 const q=currentLab(u)
 requireBG(boardCopyReady(u,q),'Use an editable plan with the guide disconnected.')
 const root=contextLab(u),w=q.core.w,mini=w.surface==='mini'
 const saved=root.states.get(q.otherKey)
 if(saved&&saved.otherKey===q.key&&saved.core.w.d.normalized===w.d.normalized&&saved.core.w.d.out===w.d.out){
    u.arrange=null
    return openStation(u,saved)
 }
 const s=createE(),stage=initial(),key='stage-'+(root.seq+1)
 // Keep the original design, including explicit polarity and synthesized
 // jumper requirements. Never copy placements, identity or measurements.
 enter(stage,makeProject(clone(w.d)))
 let next
 if(mini){
    stage.w.surface='guide'
    startBenchE(s,stage)
    next=newStation(key,s,q.title.replace(/ · Mini$/,'')+' · Guide','','Assemble')
 }else next=miniWorkspace(s,stage,key,q.title.replace(/ · Guide$/,'')+' · Mini')
 requireBG(provePlan(next.core.w.d,next.core.w.plan.map)&&next.core.w.d.normalized===w.d.normalized&&
    next.core.w.d.out===w.d.out,'The new surface changed the planned circuit.')
 next.otherKey=q.key;q.otherKey=key
 u.arrange=null;root.seq++
 openStation(u,next)
 u.notice='Opened a separate layout. The earlier board is still available in Circuits.'
}
function boardSwitch(u,q){
 if(!boardCopyReady(u,q))return ''
 const mini=q.core.w.surface==='mini'
 const saved=u.lab.states.has(q.otherKey)
 const title=(saved?'Return to ':'Try a ')+(mini?'guide board':'mini board')
 return btn('lab:surface',title,'grid','dg-light',false,saved?'Open the earlier layout':'Start a separate layout without moving any placed leads')
}
function launchStation(u,name){
 const root=contextLab(u)
 if(!name&&currentLab(u))return openStation(u,currentLab(u))
 name=name||'case'
 if(root.states.has(name))return openStation(u,root.states.get(name))
 if(name==='mini'){
    const s=createE(),stage=initial()
    openFileD(stage,benchFixtures.passive,'passive.asc','out')
    openStation(u,miniWorkspace(s,stage,'mini','RC filter · Mini'));return
 }
 const s=createE(),entry=replays.find(p=>p[0]===name)
 if(entry){
    if(name==='case')beginCaseF(s)
    else replayE(s,name)
    openStation(u,newStation(name,s,entry[1],name,name==='ad2'?'Signals':'Inspect'))
 }else{
    const source=samples.find(v=>v[0]===name)
    requireBG(source,'Choose a listed example.')
    const st=initial()
    const sourceText=name==='coil'?'* Inductor test\nV1 in 0 1\nR1 in out 100\nL1 out 0 10m\n.end\n':benchFixtures[name]
    openFileD(st,sourceText,name+(name==='passive'?'.asc':'.cir'),'out')
    startBenchE(s,st)
    openStation(u,newStation(name,s,source[1]))
 }
}
function stationFromDesign(u){
 const root=contextLab(u),f=product(u),id=f.lane,text=deckF(f.d.lanes[id])
 // Capture a proposed stage as a separate circuit. No successful inspection
 // or observation is transferred from another fixture.
 const old=[...root.states.values()].find(m=>m.from===f&&m.lane===id&&m.source===text&&m.rev===f.rev)
 if(old){openStation(u,old);return}
 const s=createE(),st=initial(),title=f.d.name+' · input '+refLetter(id)
 openFileD(st,text,'input-'+refLetter(id)+'.cir','out')
 const unit=currentE(practiceF(f)).s.w
 if(!unit.conflict&&provePlan(st.w.d,unit.plan.map)){
    st.w.plan=copyF(unit.plan);st.w.placed=copyF(unit.placed);st.w.selected=unit.selected
 }
 startBenchE(s,st)
 const q=newStation('stage-'+ ++root.seq,s,title,'','Assemble')
 Object.assign(q,{from:f,lane:id,source:text,rev:f.rev})
 openStation(u,q)
}
function startLabImport(u,attach=false){
 const root=contextLab(u)
 requireBG(!attach||currentLab(u)?.core.w.surface!=='mini','Mini breadboards support manual practice only. Open a survey separately.')
 root.attachment=attach
 u.issue=null;u.imported=null;u.paste='';u.outNode='';u.modal='open'
}
function isCircuitInput(text,data){
 if(!data)return !/^\$(date|version|timescale|var|comment|scope)\b/.test(text)
 return ['BenchGuide-isolation-1','BenchGuide-D-1','BenchGuide-D-survey','BenchGuide-E-pending-1','BenchGuide-C-1'].includes(data.format)
}
function attachmentKey(entry){
 if(!entry)return ''
 const w=entry.core.w
 return stampF([entry.key,w.rev,w.readOnly,!!w.waitingE,deckKeyE(w.d)])
}
function prepareCircuit(u,raw,name,data=null){
 const root=contextLab(u),q=currentLab(u)
 const bind=root.attachment
 if(bind){
    requireBG(q&&!q.demo&&q.core.w.surface!=='mini'&&data?.format==='BenchGuide-D-survey','Attach a converted survey to your own circuit. Examples use only their supplied replays.')
    const candidate=inspectIntakeE(q.core,raw)
    checkProjectFloorE(q.core,{w:candidate},false)
    return {kind:'attach',raw,name,identity:attachmentKey(q),candidate}
 }
 const s=createE(),st=initial()
 // The session remembers declared board edits even when another project is
 // selected. Never reuse a staged file to bypass an earlier revision floor.
 const archive=root.files||(root.files=createE())
 for(const k of ['floors','sequences','records'])if(archive.e[k] instanceof Map)s.e[k]=archive.e[k]
 let resume
 if(data?.format==='BenchGuide-isolation-1'){
    const source=data.input
    requireBG(data.modelOnly===true&&data.hardwarePermit===false&&data.repairEvidence===false&&
          source&&typeof source.netlist==='string'&&typeof source.notes==='string'&&typeof source.output==='string',
          'Use a saved manual analysis. Simulated exercises and recordings cannot be imported as notes.')
    const d=parseBench(source.netlist,'Reopened notes',source.output)
    requireBG(d.normalized===source.netlist&&d.out===source.output,'The normalized plan or output changed.')
    resume={...fxParse(d,source.notes),notes:source.notes,example:source.example===true}
    if(data.probeAssumption!==undefined||source.probeRows!==undefined){
       requireBG(data.probeAssumption&&source.pairView===undefined&&source.follow===undefined,'Use the original assignment and its notes.')
       resume.assumed=restoreJoint(resume.bank,source.notes,data.probeAssumption)
       if(source.probeRows!==undefined)requireBG(JSON.stringify(source.probeRows)===JSON.stringify(resume.assumed.positions),'Check the saved probe rows.')
    }
    if(source.pairView&&typeof source.pairView==='object'&&source.follow===undefined)resume.pairView=source.pairView
    if(source.follow!==undefined){
       requireBG(typeof source.follow==='string','Check the after readings.')
       resume.follow={text:source.follow,result:followCompare({...resume,answer:fxRegions(resume.bank,resume.rows)},source.follow)}
    }
    enter(st,makeProject(d))
 }else if(data?.format==='BenchGuide-E-pending-1')Object.assign(st,pendingProjectE(data))
 else if(data?.format==='BenchGuide-D-survey'){
    const d=parseBench(data.source,data.title||'Inspection',data.out)
    const key=editKeyE(d,data.raw)
    const previous=[...root.states.values()].find(t=>{
       if(t.demo)return false
       const w=t.core.w,prior=w.waitingE?.prior||w,r=reportedE(prior)
       return prior.readOnly&&r&&editKeyE(prior.d,r)===key
    })
    if(previous){
       const candidate=inspectIntakeE(previous.core,raw)
       checkProjectFloorE(previous.core,{w:candidate},false)
       return {kind:'attach',raw,name,existing:previous.key,identity:attachmentKey(previous),candidate}
    }
    const base=initial()
    enter(base,makeProject(d));startBenchE(s,base)
    const candidate=inspectIntakeE(s,raw)
    enter(st,candidate)
 }else openFileD(st,raw,name==='Pasted text'?'Pasted circuit.cir':name,u.outNode?.trim()||'')
 requireBG(st.w?.plan&&provePlan(st.w.d,st.w.plan.map),'The intended pin connections could not be preserved.')
 requireBG(st.w.surface!=='mini'||(!st.w.readOnly&&!st.w.waitingE&&reportedE(st.w)?.origin!=='external'),
     'Open the observation separately. A mini breadboard has no survey connection.')
 checkProjectFloorE(s,st,false)
 return {kind:'circuit',raw,name,core:s,candidate:st.w,stage:st,resume}
}
function confirmCircuit(u,offer){
 const root=contextLab(u)
 if(offer.kind==='attach'){
    const q=offer.existing?root.states.get(offer.existing):currentLab(u)
    requireBG(q&&q.core.w.surface!=='mini'&&attachmentKey(q)===offer.identity,'The bench changed. Review this file again.')
    addSurveyE(q.core,offer.raw)
    q.index=19;q.mode='step';q.net='';q.viz='pins';q.scene=false;q.strip=false
    openStation(u,q,'Inspect')
 }else{
    const w=offer.candidate
    requireBG(w===offer.stage.w&&provePlan(w.d,w.plan.map),'Review the source circuit again.')
    let incoming
    if(u.transfer){
       const bridge=u.transfer,active=fxSession(u)
       requireBG(active&&active===bridge.v&&active.tone?.answer===bridge.answer&&active.tone.seq===bridge.seq&&
          !w.readOnly&&!w.conflict&&!w.waitingE&&!w.observed?.length,'The recording or plan has changed. Review both again.')
       incoming={...active.tone,desk:false}
       fxParts(w.d)
    }
    startBenchE(offer.core,offer.stage,w.readOnly?'evidence':'plan')
    const key='file-'+ ++root.seq
    const title=offer.name==='Pasted text'&&!w.readOnly?w.d.format+' circuit '+root.seq:w.d.name||'My circuit'
    const q=newStation(key,offer.core,title,'',w.readOnly?'Inspect':'Plan')
    openStation(u,q)
    if(incoming||offer.resume){
       u.transfer=null
       const v=fxOpen(u)
       if(incoming)v.tone=incoming
       else{
          const {rows,notes,bank,example}=offer.resume
          v.saved=v.notes=notes;v.generated=example
          fxRun(v,rows,[],bank);v.follow=offer.resume.follow;v.assumed=offer.resume.assumed
          if(offer.resume.pairView){
             const info=offer.resume.pairView
             pairResume(v,info)
             if(info.plan){
                const keys=new Set([...bank.nodes.map(n=>'net/'+n),...passives(bank.d).map(p=>'part/'+p.ref)])
                const skip=Array.isArray(info.plan.skip)?[...keys].filter(k=>info.plan.skip.includes(k)):[]
                readingStart(v,skip,info.plan.index===1?1:0)
             }
          }
       }
       u.modal='diagnosis'
    }
 }
 u.imported=null;u.paste='';root.attachment=false
}
function resetImport(u){
 u.issue=null;u.imported=null
 if(u.modal==='reviewFile')u.modal='open'
}
function labPart(w,k){
 return w.plan.pieces.find(p=>pinsOf(p).includes(k))
}
function assessedLab(q){
 const s=q.core,w=s.w,raw=reportedE(w),facts=benchFactsE(w),waiting=!!w.waitingE
 const lead=w.selected,part=labPart(w,lead)
 const physical=raw?.origin==='external'
 const planned=!!facts.planned&&!w.conflict
 const next=w.conflict?.key||pending(w)[0]
 const state=waiting?'Readings expired':physical?'Imported record':facts.current?'Simulated survey':w.d.modelOnly?'Model only':'Unpowered plan'
 const agree=!!(facts.current&&facts.matched&&facts.identities===facts.expected)
 return {q,s,w,lead,part,raw,facts,waiting,planned,next,state,physical,agree}
}
function prepareSignals(q){
 const info=benchFactsE(q.core.w)
 if(!info.signals||info.timed&&diagnosticMetrics(q.core.w).status==='unavailable')return null
 const trace=benchTraceE(q.core.w,q.mode,q.index)
 const earlier=earlierSurveyF(q.core.w)
 if(!comparableCaptureF(q.core.w,earlier)||!q.core.w.trace?.accepted)trace.prior=null
 else{
    const prior=diagnosisD(q.core.w.d,earlier).r.samples?.[q.mode]
    trace.prior=prior?.length===trace.observed.length?prior.map((v,i)=>q.mode==='phase'?trace.ref[i]+radDiff(v,trace.ref[i]):v):null
 }
 if(q.mode==='db'){
    // The solver stores dBV. Display and export gain relative to the
    // declared source, consistently with the substitution view.
    const source=q.core.w.d.parts.find(p=>p.kind==='V')
    const offset=20*Math.log10(source.value)
    const gain=row=>row.map(v=>v-offset)
    trace.ref=gain(trace.ref);trace.observed=gain(trace.observed)
    trace.bounds=trace.bounds.map(gain)
    if(trace.prior)trace.prior=gain(trace.prior)
 }
 return trace
}
function labFocus(q,key){
 const s=q.core,w=s.w
 requireBG(w.plan.keys.includes(key),'Select a known pin.')
 w.selected=key;q.net='';s.probes=false;q.inspected=null
}
function editLab(q,op,value){
 const s=q.core,w=s.w
 requireBG(!w.readOnly&&!w.waitingE,'This is a recording. Declare a board edit and attach a fresh inspection.')
 q.inspected=null
 const lead=w.selected,group=pinsOf(activePart(w)),rev=w.rev
 if(op==='probes'){
    requireBG(!pending(w).length&&provePlan(w.d,w.plan.map)&&!w.conflict,'Complete a consistent layout before locating probes.')
    if(!s.probes)s.probeSites=probePoints(w)
    s.probes=!s.probes;return
 }
 s.probes=false
 if(op==='socket'){
    requireBG(sockets.includes(value),'Choose a labeled socket on the board.')
    const filled=w.plan.keys.find(k=>w.placed[k]===value)
    if(filled){labFocus(q,filled);return}
    place(w,lead,value)
 }else if(op==='place')place(w,lead,w.plan.map[lead])
 else if(op==='remove')removeLead(w,lead)
 else if(op==='undo')undoEvent(w)
 else if(op==='replan')adjustLayout(w,w.variant?0:1)
 else if(op==='fill')benchActionE(s,'e-bench','assemble')
 else throw Error('Choose a placement tool.')
 if(w.conflict)w.selected=w.conflict.key
 else if(['socket','place'].includes(op)&&w.placed[lead])w.selected=group.find(k=>!w.placed[k])||pending(w)[0]||lead
 if(w.rev!==rev){q.received=null;q.net='';q.tab='Assemble'}
}
function inspectLab(q){
 const {s,w,waiting,planned}=assessedLab(q)
 requireBG(!waiting&&!w.readOnly&&planned&&pending(w).length===0,'Resolve the placements before simulating an inspection.')
 requireBG(w.d.canSim&&!w.d.acPractice,'A model with one grounded source and a separate output is required for this simulated comparison.')
 benchActionE(s,'e-bench','inspect')
 q.tab='Inspect';q.viz='pins';q.scene=false;q.strip=false;s.probes=false
}
function markStation(q){
 requireBG(q.core.w.readOnly&&reportedE(q.core.w),'There is no current recording to expire.')
 markEditE(q.core)
 q.net='';q.viz='pins';q.scene=false;q.strip=false;q.tab='Inspect';q.pick=null;q.received=null
}
function recheckStation(q){
 const {s,waiting}=assessedLab(q)
 requireBG(q.demo&&waiting,'Attach a new independent record to continue.')
 if(q.demo==='case')nextCaseF(s)
 else followDemoE(s)
 const w=s.w,facts=benchFactsE(w)
 q.mode='step';q.index=19;q.tab=facts.signals?'Signals':'Inspect'
 if(!facts.accepted&&w.plan.keys.includes(faultPin(w)))w.selected=faultPin(w)
}
function labSave(q,kind){
 const {s,w,facts,waiting}=assessedLab(q)
 requireBG(!waiting||kind==='pending','Save the pending check. Earlier evidence has expired.')
 if(kind==='meter')return meterDownload(q)
 if(kind==='observed')requireBG(facts.current&&facts.netlist,'The record has insufficient independent evidence to export an as-built netlist.')
 if(kind==='sheet'||kind==='survey')requireBG(facts.current,'No valid current survey.')
 if(kind==='readings'){
    const z=prepareSignals(q)
    requireBG(z,'No current response can be exported.')
    const t=[[q.mode==='step'?'time_s':'frequency_Hz','model_'+q.mode,'lower','upper','recorded',...(z.prior?['previous']:[])]]
    z.at.forEach((v,i)=>t.push([v,z.ref[i],...z.bounds[i],z.observed[i],...(z.prior?[z.prior[i]]:[])]))
    return {body:t.map(row=>row.join(',')).join('\n')+'\n',mime:'text/csv',filename:'benchguide-'+q.mode+'-r'+w.rev+'.csv'}
 }
 return benchActionE(s,'e-bsave',kind)
}
function labAction(u,task,arg){
 const root=contextLab(u)
 u.running=false
 if(task==='tester'){
    launchStation(u,'passive')
    const q=currentLab(u),w=q.core.w
    if(!w.readOnly&&w.rev===1&&!w.conflict&&!Object.keys(w.placed).length){editLab(q,'fill');inspectLab(q)}
    q.tab='Tester';u.top=true;return
 }
 if(task==='launch'){launchStation(u,arg);return}
 if(task==='restart'){
    const entry=currentLab(u)
    requireBG(entry?.demo&&replays.some(([id])=>id===entry.key),'Only the three simulated replays can restart.')
    root.states.delete(entry.key);launchStation(u,entry.key);return
 }
 if(task==='drawer'){u.modal='circuits';return}
 if(task==='leave'){root.active=false;root.attachment=false;u.drawer=u.focus=false;u.modal='';return}
 if(task==='open'||task==='attach'){startLabImport(u,task==='attach');return}
 if(task==='design'){stationFromDesign(u);return}
 if(task==='surface'){otherBoard(u);return}
 if(task==='resume'){
    const q=root.states.get(arg)
    requireBG(q,'That project is no longer open.')
    openStation(u,q);return
 }
 const q=currentLab(u)
 requireBG(q&&root.active,'Open a circuit before using bench controls.')
 const {s,w,facts}=assessedLab(q)
 switch(task){
   case 'strip':case 'stripPick':stripAction(q,task,arg);u.top=true;break
   case 'follow':{
      const observed=measuredCircuit(w)
      requireBG(observed?.pins.has(arg)&&w.plan.keys.includes(arg),'Choose an identified component lead from this inspection.')
      labFocus(q,arg);q.viz='pins';q.strip=false;q.tab='Inspect';u.top=true;break
   }
   case 'viz':
      requireBG(['measured','pins'].includes(arg)&&facts.current&&!w.waitingE,'A current inspection is required.')
      q.viz=arg;q.strip=false;break
   case 'tab':requireBG(benchTabs.includes(arg),'Choose a bench tab.');q.tab=arg;q.inspected=null;q.scene=false;q.strip=false;s.probes=false;u.top=true;u.modal='';break
   case 'files':u.modal='labfiles';break
   case 'editDrawing':requireBG(q.sketch,'Open a drawn circuit first.');if(!same(ink(u).edit.doc,q.sketch))replaceDrawing(u,q.sketch);u.modal='sketch';break
   case 'save':return {file:labSave(q,arg)}
   case 'toggle':q.inspected=null;q.strip=false;q.scene=!q.scene;break
   case 'rotate':requireBG(sceneReady(q)&&['-20','20'].includes(arg),'Choose a rotation.');q.angle.yaw=(q.angle.yaw+Number(arg))%360;break
   case 'flat':q.angle.tilt=q.angle.tilt===90?51:90;break
   case 'select':labFocus(q,arg);break
   case 'net':q.net=q.net===arg?'':arg;break
   case 'place':case 'fill':case 'socket':case 'undo':case 'remove':case 'replan':case 'probes':
      editLab(q,task,arg);if(s.probes||!pending(w).length||w.conflict)q.strip=false;break
   case 'measure':{
      const p=meterTarget(w)
      requireBG(p&&q.tab==='Tester'&&facts.current,'Choose a component on an inspected circuit.')
      labFocus(q,p.ref+'.1');readMeter(q,p.ref);break
   }
   case 'inspect':inspectLab(q);u.top=true;break
   case 'edited':requireBG(!q.demo||!facts.accepted,'This replay is complete. Start the example again to repeat the repair.');markStation(q);u.top=true;break
   case 'newscan':recheckStation(q);u.top=true;break
   case 'plot':
      requireBG(facts.signals&&['step','phase','db'].includes(arg),'Choose a recorded response.')
      q.mode=arg;q.index=arg==='step'?19:2;break
   case 'point':
      requireBG(facts.signals,'No current waveform.')
      q.index=clip(q.index+Number(arg),0,w.report.samples[q.mode].length-1);break
   case 'peak':{
      const v=diagnosticMetrics(w)
      requireBG(v[q.mode],'A complete comparison is required.')
      q.index=v[q.mode].index;break
   }
   case 'moveTo':{
      const f=product(u),next=importLaneF(f.d,Number(arg),w.d)
      requestTrial(u,next,'Use the filter from this circuit','edit','The proposed values come from the intended circuit. No observation or approval transfers.')
      root.active=false;showPage(u,'Schematic');reveal(u);break
   }
   default:throw Error('Unknown bench control.')
 }
}
