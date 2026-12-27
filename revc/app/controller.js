function initial(){
 const w=makeProject(parseDesign(KIT.decks.passive,kitNames.passive))
 return {w,page:'bench',kit:'passive',asBuilt:false,tech:false,choice:0,alert:'',symPage:0,mode:'step',probes:false,goal:330,
    testKey:'Capacitor in circuit',draft:'',output:'',fileName:'',live:false,backPage:'bench'}
}
function jump(s,page){s.page=page;s.bank=null;s.probes=false;s.symPage=0}
function enter(s,w,kit=null){
 if(s.testKey==='Board')s.testKey='Capacitor in circuit'
 s.w=w;s.kit=kit;s.asBuilt=!!w.readOnly;s.choice=0;s.mode='step';s.tuneRef=null
 jump(s,w.report?'inspect':'bench')
}
function setPin(s,k){
 const w=s.w
 requireBG(w.plan.keys.includes(k),'Select a valid lead.')
 w.selected=k;s.bank=null;s.probes=false
}
function practiceDesign(d){return parseDesign(d.normalized,d.name,d.out||'')}
function exportData(s){
 if(s.page==='tester')return resolveSweep(s)
 const w=s.w
 if(w.frozen)return w.frozen
 if(s.live)return saveObservation(w)
 return {format:'BenchGuide-C-1',source:w.d.source,title:w.d.name,out:w.d.out,plan:w.plan.map,
     revision:w.rev,placed:w.placed,revisionLog:w.events,attempts:w.attempts,repairs:w.history,
     lastMeasurement:w.evidence,priorFailure:w.before,readOnly:w.readOnly,virtual:w.readOnly?null:w.device,
     archive:w.archive||[],mode:s.live?'indicator':'practice'}
}
function readSession(v){
 const d=parseDesign(v.source,String(v.title||'Imported session'),v.out||'')
 const w=makeProject(d)
 requireBG(provePlan(d,v.plan),'Saved layout is not electrically equivalent.')
 const kv=Object.entries(v.placed)
 requireBG(kv.every(([k,h])=>w.plan.keys.includes(k)&&sockets.includes(h))&&new Set(Object.values(v.placed)).size===kv.length,'Invalid saved placement.')
 requireBG(Number.isSafeInteger(v.revision)&&v.revision>0,'Invalid build revision.')
 w.rev=v.revision;w.plan.map=v.plan;w.placed=v.placed;w.readOnly=!!v.readOnly||v.mode==='indicator'
 requireBG(!(w.readOnly&&d.acPractice),'AC-only projects support simulated practice records only.')
 w.events=(v.revisionLog||[]).filter(e=>Number.isInteger(e.revision)&&typeof e.text==='string').slice(-120)
 w.attempts=[];w.history=[];w.archive=[]
 if(!w.readOnly&&v.virtual){
   const data=v.virtual
   requireBG(data.gain>0&&finite(data.gain)&&data.gain<=2&&Array.isArray(data.poor)&&data.poor.every(k=>w.plan.keys.includes(k))&&
     data.links.every(q=>q.length===2&&q.every(i=>Number.isInteger(i)&&i>=1&&i<=12))&&
     d.parts.every(p=>finite(data.values[p.ref])&&data.values[p.ref]>0),'Invalid virtual component data.')
   w.device=data
 }
 const records=[...(v.archive||[])]
 if(v.lastMeasurement){
   requireBG(v.lastMeasurement.revision===w.rev,'Last measurement does not match this revision.')
   if(records.at(-1)?.revision===w.rev)requireBG(stableKey(records.at(-1))===stableKey(v.lastMeasurement),'Conflicting evidence at the latest revision.')
   else records.push(v.lastMeasurement)
 }else requireBG(!records.some(e=>e.revision===w.rev),'Current evidence is incomplete.')
 requireBG(records.length<=120,'Too many records in this session.')
 const seenAcquisitions=new Set()
 let before=null,prior=null
 for(const e of records){
    requireBG(e.revision<=w.rev&&(!prior||e.revision>=prior.revision),'Measurements out of revision order.')
    if(prior&&prior.revision===e.revision)requireBG(basis(d,e)===basis(d,prior),'Conflicting observations in the same revision.')
    if(e.capture?.id){
       requireBG(!seenAcquisitions.has(e.capture.id),'Repeated acquisition in this session.')
       seenAcquisitions.add(e.capture.id)
    }
    prior=e
    const r=assess(d,e)
    w.archive.push(e);w.attempts.push({revision:e.revision,finding:r.finding,checks:r.checks})
    if(before&&before.revision<e.revision){
       const trace=verifyRepair(d,before,e)
       w.history.push(trace)
       if(trace.accepted)before=null
    }
    if(!before&&!['healthy','unknown','stale'].includes(r.finding))before=e
    if(e.revision===w.rev){
      requireBG(stableKey(r.graph.leads)===stableKey(w.placed),'The imported pin positions have changed since the capture.')
      if(!w.readOnly){
        requireBG(v.virtual,'A practice record needs its virtual fixture.')
        const fresh=observation(w)
        requireBG(basis(d,fresh)===basis(d,e)&&stableKey(fresh.capture?.samples)===stableKey(e.capture?.samples),
          'The saved build changed after measurement. Reopen the original record or make a fresh inspection.')
      }
      w.evidence=e;w.report=r
    }
 }
 w.before=before
 if(w.report&&w.history.at(-1)?.accepted&&w.history.at(-1).to===w.rev)w.trace=w.history.at(-1)
 if(w.report){w.selected=faultPin(w);w.stage='inspect'}else selectNext(w)
 return w
}
function imported(s){
 const text=s.draft.trim()
 if(text.startsWith('{')){
    const data=JSON.parse(text)
    if(Array.isArray(data.samples)&&data.port){
       s.testKey='External';s.external=data;jump(s,'tester');return
    }
    if(data.format==='BenchGuide-C-snapshot'){enter(s,readObservation(data));return}
    if(data.format==='BenchGuide-C-1'){enter(s,readSession(data));return}
    if(data.format==='BenchGuide-C-evidence'){
       const d=parseDesign(data.source,String(data.title||'Sensor record'),data.out||'')
       const w=makeProject(d)
       requireBG(!d.acPractice,'AC-only sources cannot qualify external DC or step evidence.')
       const e=data.evidence
       const r=assess(d,e)
       w.placed=r.graph.leads;w.evidence=e;w.readOnly=true;w.rev=r.revision;w.report=r;w.stage='inspect'
       w.attempts.push({revision:w.rev,finding:r.finding,checks:r.checks})
       try{w.plan=adapt(d,w.placed,w.plan)}catch{}
       w.selected=faultPin(w)
       if(s.w.readOnly&&s.w.evidence&&s.w.d.normalized===w.d.normalized&&s.w.d.out===d.out){
          requireBG(w.rev>s.w.rev,'For a recheck use a revision newer than the most recent record.')
          const b=s.w.before||s.w.evidence
          const past=s.w.archive?.length?s.w.archive:[s.w.evidence]
          requireBG(!e.capture?.id||!past.some(v=>v.capture?.id===e.capture.id),'This acquisition has already been used.')
          w.trace=verifyRepair(d,b,w.evidence)
          w.before=w.trace.accepted?null:!['healthy','unknown','stale','possible-short'].includes(assess(d,b).finding)?b:w.evidence
          w.history=[...s.w.history,w.trace]
          w.archive=[...past,w.evidence]
          w.attempts=[...s.w.attempts,...w.attempts]
       }
       enter(s,w);return
    }
    throw Error('Use a BenchGuide C session, a C evidence file or an impedance record. Use the Python records editor for earlier cases.')
 }
 const d=parseDesign(text,s.fileName?.split('.').slice(0,-1).join('.')||'Imported circuit',s.output.trim())
 enter(s,makeProject(d))
}
function probes(s){
 const w=s.w,d=w.d,supply=d.parts.find(p=>p.kind==='V')
 requireBG(supply&&d.out&&d.canSim,'Select one source, a distinct output and node 0 first.')
 const candidates=[supply.nets[0],d.out,'0']
 const map=Object.fromEntries(w.plan.keys.map(k=>[k,w.placed[k]||w.plan.map[k]]))
 const used=Object.values(map)
 s.probeSites=candidates.map(n=>{
   const matching=d.parts.flatMap(p=>pinsOf(p).filter((_,i)=>p.nets[i]===n)).map(k=>column(map[k]))
   const free=matching.flatMap(c=>stripPins(c)).find(h=>!used.includes(h))
   requireBG(free,'No free socket on '+printableNet(n)+'. Use a separate, reviewed tap.');return free
 })
 s.probes=true;s.bank=null
}
function handle(s,id,value){
 const [k,arg]=id.split(':'),w=s.w
 if(k!=='tour')s.playing=false
 s.alert=''
 try{
   if(s.live&&['projects','examples','import','layout','reset','load','remove','fix','place','correct','undo','apply-tune','copy','examples-pick','projects-pick'].includes(k))throw Error('Disconnect the tag reader before switching or editing a practice design.')
   switch(k){
   case 'tour':{
      requireBG(!s.live,'Disconnect the guide before viewing a replay.')
      if(arg==='start'){jump(s,'tour');s.playing=false;s.tourDesign=false;tourAt(s,0)}
      else if(arg==='auto'){if(s.tourIndex===9)tourAt(s,0);s.playing=!s.playing}
      else {const i=arg==='next'?(s.tourIndex+1)%10:Math.max(0,s.tourIndex-1);tourAt(s,i);if(i===9)s.playing=false}
      break
   }
   case 'dismiss':break
   case 'nav':jump(s,arg==='bench'&&w.stage==='inspect'&&w.report?'inspect':arg);break
   case 'projects':case 'import':case 'examples':case 'device':case 'level':case 'lesson':
      s.backPage=['projects','examples','import','device','level'].includes(s.page)?'bench':s.page
      jump(s,k);break
   case 'cancel':jump(s,s.backPage==='repair'&&w.report?'repair':s.backPage||'bench');break
   case 'projects-pick':enter(s,makeProject(parseDesign(KIT.decks[arg],kitNames[arg])),arg);break
   case 'examples-pick':{
      const fresh=exercise(w.d,arg)
      testBuild(fresh);enter(s,fresh,s.kit);break
   }
   case 'level-pick':s.tech=arg==='technical';jump(s,s.backPage||'bench');break
   case 'mode':s.mode=arg;break
   case 'schema':if(s.page==='tour')s.tourDesign=arg==='design';else s.asBuilt=arg==='actual';s.symPage=0;break
   case 'sym-page':s.symPage=(s.symPage+1)%Math.ceil(w.plan.pieces.length/4);break
   case 'bank':s.bank=Number(arg);break
   case 'probes':if(s.probes)s.probes=false;else probes(s);break
   case 'part':{
      const p=w.plan.pieces.find(p=>p.ref===arg)
      setPin(s,pinsOf(p).find(k=>!w.placed[k])||pinsOf(p)[0]);break
   }
   case 'pin':setPin(s,arg);break
   case 'socket':{
      const key=Object.keys(w.placed).find(k=>w.placed[k]===arg)
      if(key){setPin(s,key);break}
      if(s.probes){s.probes=false;break}
      if(s.page!=='bench'||s.live||w.readOnly)throw Error('This view is read only. Use the assembly guide to change the practice build.')
      place(w,w.selected,arg);s.bank=null;break
   }
   case 'place':place(w,w.selected,w.plan.map[w.selected]);s.probes=false;s.bank=null;break
   case 'correct':{const a=w.conflict.key;place(w,a,w.plan.map[a]);s.bank=null;break}
   case 'resume':selectNext(w);s.bank=null;break
   case 'remove':removeLead(w,w.selected);s.probes=false;break
   case 'undo':undoEvent(w);s.probes=false;s.bank=null;break
   case 'layout':adjustLayout(w,w.variant?0:1);jump(s,'bench');break
   case 'inspect':
     if(!w.readOnly&&!s.live)testBuild(w)
     requireBG(w.report,'No electrical evidence. Import a new record to inspect this revision.')
     jump(s,'inspect');s.mode='step';break
   case 'back-build':w.stage='build';jump(s,'bench');break
   case 'repair':w.selected=faultPin(w);s.choice=0;jump(s,'repair');break
   case 'choose':s.choice=Number(arg);break
   case 'fix':{
      const t=w.d.parts.find(p=>p.ref===pinName(faultPin(w)))
      fix(w,t?.value*(s.choice||0));jump(s,'inspect');break
   }
   case 'copy':case 'reset':enter(s,makeProject(w.d),s.kit);break
   case 'board-test':simulateSelected(s);break
   case 'next-passive':{
     const {options,picked}=passiveChoice(w)
     requireBG(picked&&!s.live&&!w.readOnly,'Choose a practice circuit first.')
     setPin(s,options[(options.indexOf(picked)+1)%options.length].ref+'.1')
     simulateSelected(s);break
   }
   case 'try-value':useTesterValue(s);break
   case 'test':s.testKey=Object.keys(KIT.impedances)[Number(arg)];break
   case 'sample':s.fileName='Example.cir';s.draft='V1 in 0 1\nR1 in out 10k\nC1 out 0 100n\n.end';s.output='out';break
   case 'load':imported(s);break
   case 'goal':{
     const goal=Number(value)
     requireBG(finite(goal)&&goal>=10&&goal<=10000,'Use a cutoff between 10 and 10,000 Hz.')
     s.goal=goal;break
   }
   case 'next-tune':{
     const a=w.d.parts.filter(p=>'RC'.includes(p.kind)).map(p=>p.ref)
     s.tuneRef=a[(a.indexOf(s.tuneRef||a.find(k=>k[0]==='C')||a[0])+1)%a.length];break
   }
   case 'apply-tune':{
     requireBG(s.candidate?.better,'No improvement available.')
     const d=s.candidate.alt,source=d.parts.map(netlistLine).join('\n')
     const next=makeProject(parseDesign(source,w.d.name+' · variant',w.d.out))
     next.rev=w.rev+1
     next.events.push({revision:next.rev,text:'New design. '+s.candidate.ref+' now '+si(s.candidate.value,UNITS[s.candidate.ref[0]])+'. Verify the rebuilt circuit with fresh observations.'})
     enter(s,next);break
   }
   default:throw Error('Unknown control.')
   }
 }catch(e){s.alert=e.message}
}
