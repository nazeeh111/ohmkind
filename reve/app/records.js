// File consistency only. The redundant data is visible, editable and unauthenticated.
// It covers the complete acquisitions in addition to D's pre-acquisition binding.
function reviewCopyE(data){
 const records=data.surveys||[data.raw]
 if(!records.length)return data
 const copy=clone(data)
 copy.recordVersionE=1
 copy.recordCopyE=stableKey([copy.source,copy.out,copy.surveys||[copy.raw]])
 return copy
}
function checkCopyE(data){
 if(!data||!Object.hasOwn(data,'recordCopyE')&&!Object.hasOwn(data,'recordVersionE'))return
 requireBG(data.recordVersionE===1&&typeof data.recordCopyE==='string'&&
    data.recordCopyE===stableKey([data.source,data.out,data.surveys||[data.raw]]),
    'The saved inspection or acquisition changed. Open an intact copy or collect fresh evidence.')
}
function editKeyE(d,raw){return stableKey([deckKeyE(d),raw.origin,raw.fixture])}
function waitingBoardE(w,demo=''){
 const raw=reportedE(w)
 requireBG(w.readOnly&&raw&&Number.isSafeInteger(w.rev+1),'A recorded board with a valid revision is required.')
 const next=makeProject(w.d,w.variant)
 next.rev=w.rev+1;next.surface=w.surface;next.plan.map=clone(w.plan.map)
 next.events=[{revision:next.rev,text:'Board edit declared. Waiting for a new independent inspection.'}]
 next.readOnly=true
 next.waitingE={prior:w,floor:next.rev,key:editKeyE(w.d,raw),demo}
 return next
}
function rememberEditE(s,w=s.w){
 const gap=w.waitingE
 if(!s.e||!gap)return
 const old=s.e.floors.get(gap.key)
 requireBG(!old||old.floor<=gap.floor,'A more recent board edit is already pending.')
 s.e.floors.set(gap.key,gap)
}
function intakeRootE(s,obj,d){
 checkCopyE(obj)
 const key=editKeyE(d,obj.raw),gap=s.w?.waitingE||s.e?.floors.get(key)
 if(!gap)return s
 requireBG(gap.key===key,'Return to the edited fixture with the same circuit, output and record origin.')
 requireBG(obj.raw.revision>=gap.floor,'These readings predate the edit. Open the next inspection.')
 const current=s.w?.d?reportedE(s.w):null
 if(current&&s.w.readOnly&&editKeyE(s.w.d,current)===key&&s.w.rev>=gap.floor)return s
 return {w:gap.prior}
}
function pendingDataE(s){
 const gap=s.w.waitingE
 return {format:'BenchGuide-E-pending-1',revision:gap.floor,previous:exportD({...s,w:gap.prior})}
}
function pendingProjectE(data){
 requireBG(data.previous?.format==='BenchGuide-D-1','Expected a recorded project.')
 const s=restoreD(data.previous)
 requireBG(s.w.readOnly&&!s.w.waitingE&&s.w.rev+1===data.revision,'Invalid edit history.')
 s.w=waitingBoardE(s.w)
 s.asBuilt=false;s.page='import';s.draft=''
 return s
}
function checkProjectFloorE(s,next,commit=true){
 const w=next.w
 if(!s.e||!w.readOnly||w.exampleStartE)return
 if(w.waitingE){
   confirmHistoryE(s,w.waitingE.prior,false)
   if(commit){rememberEditE(s,w);confirmHistoryE(s,w.waitingE.prior,true)}
   return
 }
 const raw=reportedE(w)
 requireBG(raw,'A recorded project is missing its inspection.')
 const key=editKeyE(w.d,raw),gap=s.e.floors.get(key)
 if(gap){
    requireBG(raw.revision>=gap.floor,'This project is older than a declared edit.')
    const prior=reportedE(gap.prior)
    const saved=w.observed.find(t=>t.revision===prior.revision)
    if(!saved){
       // A newer survey stored as a project must also satisfy cross-file continuity.
       next.w=importedSurvey({w:gap.prior},{format:'BenchGuide-D-survey',title:w.d.name,source:w.d.source,out:w.d.out,raw})
    }else requireBG(stableKey(saved)===stableKey(prior),'Saved history conflicts with the earlier inspection.')
 }
 confirmHistoryE(s,next.w,commit)
}
