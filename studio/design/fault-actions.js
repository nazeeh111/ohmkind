// Explicit pasted notes are a separate experiment. They never create
// station evidence, assert that a component is isolated or permit power.
function fxParse(d,text,load=defaultLoad,previous=null,limit=32){
 const {nodes,parts,src}=fxParts(d)
 const lines=text.trim().split(/\r?\n/).filter(s=>s.trim())
 requireBG(text.length<=4096&&lines.length>0&&lines.length<=limit,'Add 1 to '+limit+' readings, one per line.')
 const keys=new Set(),extra=[]
 const rows=lines.map((s,i)=>{
    const cells=s.split(',').map(x=>x.trim()),[tag,key,a,b,c]=cells,label='Line '+(i+1)+'. '
    const number=x=>{
       requireBG(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(x)&&finite(+x),label+'Use a number without units.')
       return +x
    }
    const unique=k=>{requireBG(!keys.has(k),label+'Replace the earlier reading for this point.');keys.add(k)}
    if(tag==='part'&&cells.length===3){
       const p=parts.find(p=>p.ref===key&&p.kind!=='E')
       requireBG(p,label+'Choose a resistor, capacitor or inductor from this circuit.')
       unique('p/'+key)
       const v=inkValue({tool:p.kind,value:a})
       requireBG(v>=1e-16&&v<=1e14,label+'Value out of range.')
       return {part:key,low:v*.95,high:v*1.05}
    }
    const dc=tag==='dc'
    requireBG(dc&&cells.length===3||['ac','volts'].includes(tag)&&cells.length===5,label+'Use ac,point,Hz,dB,degrees or dc,point,volts or part,ID,value.')
    requireBG(nodes.includes(key),label+'Choose a signal point from the list.')
    const hz=dc?0:number(a),deg=dc?0:number(c),v=number(dc?a:b)
    requireBG(dc?Math.abs(v)<=100:hz>=1&&hz<=10000&&Math.abs(deg)<=360&&(tag==='volts'?v>0&&v<=100:v>=-180&&v<=60),
       label+'Check frequency (1–10000 Hz), gain (−180 to 60 dB), phase (±360°) or DC (±100 V).')
    unique('v/'+key+'/'+hz)
    if(!fxHz.includes(hz))extra.push(hz)
    return {node:key,hz,volts:dc||tag==='volts'?v:src.value*10**(v/20),deg}
 })
 const bank=previous&&previous.d===d&&previous.load===load&&extra.every(hz=>previous.tests.some(t=>t.hz===hz))&&
    previous.tests.every(t=>fxHz.includes(t.hz)||extra.includes(t.hz))?previous:fxBank(d,load,extra)
 for(const r of rows)if(!r.part)r.test=bank.tests.findIndex(t=>r.node===t.node&&r.hz===t.hz)
 return {bank,rows}
}
const fxKey=t=>t.part?'part/'+t.part:'net/'+t.node
function fxBlocked(bank,rows){
 for(const [index,r] of rows.entries()){
    if(r.part)continue
    const why=followObstacle(bank,r)||(r.hz&&r.volts<.001?'weak':'')
    if(why)return {line:index+1,point:fxName(r),why,detail:({
       level:'The model cannot guarantee at least 1 mV here across tolerances, even if this reading is larger.',
       weak:'The saved amplitude is below 1 mV.',
       impedance:'The model cannot bound source impedance below 100 kΩ here.',
       loading:'The receiver could change this signal by more than the allowed error.'
    })[why]||'This signal has no reliable bound in the model.'}
 }
}
function fxReport(bank,rows,skip=[],answer=fxAnalyze(bank,rows,skip)){
 const {status,choice:c,joint,revisit,skips,groups}=answer,review=fxBlocked(bank,rows)
 return {format:'BenchGuide-isolation-1',modelOnly:true,hardwarePermit:false,repairEvidence:false,
    assumption:'One passive at 0.1–10 times nominal or within tolerance. Same topology, input, loads and values throughout. Other causes can imitate a match.',
    units:'V, Hz, degrees, ohms, F, H. AC volts are absolute magnitude. Part rows use SI bounds.',
    load:bank.load,source:bank.src.value,output:bank.d.out,rows,skip,review,status:review?'review':status,
    candidates:review?[]:groups.map(({ref,ranges})=>({ref,ranges})),joint,revisitLines:revisit.map(i=>i+1),skips,
    next:!review&&c?{point:c.part||c.node,kind:c.part?'part':c.hz?'ac':'dc',hz:c.hz,
       distinct:c.apart.map(p=>p.map(i=>groups[i].ref)),remainingBound:c.worst,screen:c.screen,bands:c.bands}:null}
}
function fxStamp(q){
 const w=q.core.w,raw=reportedE(w)
 return JSON.stringify([w.rev,w.waitingE,w.d.normalized,w.evidence?.readings,w.d.parts,w.d.nets,w.d.out,w.plan.map,w.placed,w.conflict,w.surface,
    w.report?.graph,w.report?.samples,w.evidence?.capture,raw?.capture,raw?.load,
    raw?.origin,raw?.fixture,raw?.revision,raw?.bodies,raw?.cold,raw?.frames?.at(-1)?.seq,raw?.contacts,raw?.pairs])
}
function fxSession(u){
 const q=currentLab(u),v=q?.fx
 if(!u.lab?.active||!v||v.board!==q.core.w||v.stamp!==fxStamp(q)||v.record&&!captureMap(v.board))return null
 return v
}
function fxRun(v,rows,skip=[],bank=v.bank){
 if(v.assumed){
    // A prospective trial belongs to the exact evidence that generated it.
    for(const k of ['played','plan','cap','repairTrial','memo'])delete v.assumed[k]
 }
 const answer=rows.length?fxAnalyze(bank,rows,skip):null
 const probing=v.probing
 const prior=v.answer&&v.rows.length+1===rows.length&&v.rows.every((r,i)=>JSON.stringify(r)===JSON.stringify(rows[i]))?v.answer:null
 const removed=prior?prior.groups.filter(g=>!answer.groups.some(q=>q.ref===g.ref)).map(g=>g.ref||'ordinary tolerance'):[]
 Object.assign(v,{answer,bank,rows,skip,removed,review:fxBlocked(bank,rows),theory:null,follow:null,followDraft:null,workshop:null,duo:null,pairResult:null,fromBoard:null,probing:null,repair:null,error:'',edit:false})
 if(prior&&probing)pairContinue(v,probing)
}
function fxRead(bank,c,model){
 if(c.part){
    const value=model.parts.find(p=>p.ref===c.part).value
    return {part:c.part,low:value*.95,high:value*1.05}
 }
 const {test,node,hz}=c,sys=loadedModel(model,bank.load)
 const [x,y]=ac(sys.m,hz)[sys.targets[node]]
 return {test,node,hz,volts:hz?Math.hypot(x,y):x,deg:hz?Math.atan2(y,x)*180/Math.PI:0}
}
// Generate only the requested observation with the independent real block
// solver. The inverse search never receives the altered design.
function fxPractice(v,index){
 const b=v.bank,p=passives(b.d)[index]
 requireBG(p,'Choose an available practice case.')
 const model=withValues(b.d,{[p.ref]:p.value*(index%2?.4:2.2)})
 const test=b.tests.findIndex(t=>t.node===b.d.out&&t.hz===100)
 const rows=[fxRead(b,{...b.tests[test],test},model)]
 fxRun(v,rows)
 v.example={index,model}
}
function fxOpen(u,practice=false){
 const q=currentLab(u)
 requireBG(u.lab?.active&&q,'Open a circuit first.')
 const {w,facts,raw,waiting,planned}=assessedLab(q)
 requireBG(planned&&!waiting,'Resolve the layout and recheck the edited circuit first.')
 const record=facts.current&&facts.timed&&facts.full&&facts.matched&&!facts.poor&&captureMap(w)
 requireBG(!facts.current||record||facts.finding==='healthy'&&facts.full&&facts.matched&&!facts.timed,
    'Resolve contact, wiring and identity first. Timed readings must match both channels and the current revision.')
 const bank=fxBank(w.d,record?raw.load:defaultLoad)
 const v={board:w,stamp:fxStamp(q),bank,record,notes:'',example:null}
 if(record){
    const s=w.report.samples
    const rows=[0,...tones].map((hz,i)=>{
       const test=bank.tests.findIndex(t=>t.node===w.d.out&&t.hz===hz)
       return {test,node:w.d.out,hz,volts:hz?10**(s.db[i-1]/20):s.dc[0],deg:hz?s.phase[i-1]:0}
    })
    fxRun(v,rows)
    v.split=!!splitResponse(w)
    v.sweeps=[]
    if(w.readOnly)for(const p of passives(w.d)){
       const m=meterResult(q,p.ref)
       if(m.status==='identified'&&m.estimated===p.kind&&m.bound<=.05&&m.revision===w.rev&&m.origin===raw.origin){
          v.sweeps.push({part:p.ref,low:m.range[0],high:m.range[1],source:'sweep',route:m.route,origin:m.origin})
       }
    }
 }else if(practice)fxPractice(v,0)
 else {fxRun(v,[]);fxFields(v)}
 q.fx=v
 return v
}
function fxRetest(v,p){
 const {d,load}=v.bank,trial=withValues(v.example.model,{[p.ref]:p.value})
 const model=envelope(d,load),after=prediction(trial,load),checks=scoreTrace(model,after)
 const before=prediction(v.example.model,load),earlier=scoreTrace(model,before)
 const responseFailed=Object.values(earlier).some(t=>!t.pass)
 const demonstrated=responseFailed||!v.answer.groups.some(g=>g.ref===null)
 const repeat=v.rows.map(row=>{
    const r=fxRead(v.bank,row,trial)
    const fit=followFit(v.bank,r)
    return {reading:r,inBand:fit==='within',fit}
 })
 const covered=repeat.every(t=>t.fit!=='unsuitable')
 const pass=demonstrated&&covered&&repeat.every(t=>t.inBand)&&Object.values(checks).every(t=>t.pass)&&
    fxJoint(v.bank,v.bank.boxes[0],repeat.map(t=>t.reading))
 return {ref:p.ref,before,after,dt:model.dt,earlier,checks,repeat,demonstrated,responseFailed,covered,pass}
}
function fxShowBoard(u,v,button){
 // A trip to the plan is reversible only for the same analysis and revision.
 v.fromBoard={duo:v.duo,button}
 v.duo=null;u.modal='';u.fxJump=false
}
function fxAction(u,op,z){
 if(op==='recheck')return followPractice(u)
 if(op==='balance')return pairExample(u)
 if(op==='choose')return readingDemo(u)
 if(op==='dispute')return pairDispute(u)
 if(op==='open'||op==='demo'){
    if(op==='demo'){
       const root=contextLab(u),key='stage-mystery'
       if(!root.states.has(key)){
          const s=createE(),stage=initial()
          openFileD(stage,benchFixtures.multistage,'mystery.cir','out')
          startBenchE(s,stage);openStation(u,newStation(key,s,'Two-stage mystery'))
       }else openStation(u,root.states.get(key))
    }
    if(!fxSession(u))fxOpen(u,op==='demo')
    else fxSession(u).fromBoard=null
    u.modal='diagnosis';u.running=false;u.error='';return
 }
 const v=fxSession(u)
 if(op==='resume'){
    requireBG(!u.modal&&v?.fromBoard,'This circuit has changed. Start a new comparison on this revision.')
    v.duo=v.fromBoard.duo
    u.fxReturn=v.fromBoard.button;v.fromBoard=null
    u.modal='diagnosis';u.running=false;u.error='';return
 }
 requireBG(u.modal==='diagnosis'&&v,'This circuit has changed. Start a new comparison on this revision.')
 const {bank:b,rows:r,answer:a,example:e,record}=v,c=a?.choice
 const manual=!record&&!e
 if(v.assumed){
    if(['clue','setCap','simulateCap','rewindCap','repairCap'].includes(op)&&!v.edit){
       jointTest(v,op,z);u.fxJump=op==='clue'
       if(op==='simulateCap'||op==='repairCap')u.jointFocus=op
       return
    }
    requireBG(['edit','add','cancel','export','undo','unassign'].includes(op),'Use the joint comparison for these recordings.')
    if(op==='undo')requireBG(r.length>Math.max(...v.assumed.positions)+1,'Keep the assigned recordings together.')
    if(op==='unassign')requireBG(v.assumed.previous&&r.length===Math.max(...v.assumed.positions)+1,'Undo added readings first. The original waveforms are separate from this saved analysis.')
    if(op==='edit'){v.assumed.played=null;v.assumed.repairTrial=null}
 }
 if(op==='unassign'&&manual&&v.assumed&&!v.edit&&!v.follow&&!v.duo&&!v.theory){
    currentLab(u).fx=v.assumed.previous;u.fxJump=true;return
 }
 if(op==='blocked'&&v.review&&manual){
    fxFields(v);v.list=true;u.fxLine=v.review.line;u.fxJump=true;return
 }
 if(op==='overview'&&!v.duo&&manual&&r.length&&!v.edit&&!v.tone&&!v.follow&&!v.theory&&!v.review)pairOpen(v)
 if(['overview','onePair','usePoint','switchPoint','exclude','unskip','allSaved','reveal','spot','pinMap','bands','showMap'].includes(op))return readingAct(u,v,op,z)
 if(['pairs','choosePair','pairPoint','locatePair','restorePart','closePair','passPair','takePair','returnPoints','samplePair','undoPair'].includes(op))return pairActions(u,v,op,z)
 if(op==='trial'&&v.follow?.trial)followTrial(v,z)
 else if(op==='curve'&&v.follow?.result&&!v.follow.trial){
    const t=v.follow,i=(t.curve||0)+(z==='prev'?-1:1)
    requireBG(['prev','next'].includes(z)&&followCurves(t.result)[i],'Choose a matched pair.')
    t.curve=i
 }else if(op==='after'&&manual&&a&&!v.edit){
    v.follow=v.followDraft||{text:'',sheet:followRows(v,'')}
 }else if(['check','bulk','grid','pair'].includes(op)&&manual&&v.follow&&!v.follow.result&&!v.tone){
    followEdit(v,op,z)
 }else if(op==='revise'&&v.follow&&!v.follow.trial){
    const t=v.follow
    t.result=null
    if(t.sheet)t.sheet=followRows(v,t.text)
 }
 else if(op==='prior'&&v.follow&&!v.tone){v.followDraft=v.follow;v.follow=null}
 else if(op==='reuse'&&record){
    requireBG(v.sweeps.length&&!r.some(t=>t.part),'This record has no additional qualified sweep.')
    for(const t of v.sweeps){
       const m=meterResult(currentLab(u),t.part)
       requireBG(m.status==='identified'&&m.range[0]===t.low&&m.range[1]===t.high&&t.route===m.route,'The stored sweep changed.')
    }
    fxRun(v,[...r,...v.sweeps],v.skip)
 }else if(op==='signals'&&record&&r.some(t=>t.part))fxRun(v,r.filter(t=>!t.part))
 else if(op==='challenge'&&/^\d$/.test(z)&&a?.groups[+z]?.ref&&!v.edit){
    const g=a.groups[+z]
    v.theory={ref:g.ref,fit:fxChallenge(b,r,g),after:false}
 }else if(op==='back'&&v.theory)v.theory=null
 else if(op==='swap'&&v.theory?.fit)v.theory.after=!v.theory.after
 else if(op==='practice'&&manual&&v.edit&&!r.length){
    fxPractice(v,Math.floor(Math.random()*passives(b.d).length))
    v.custom=true;v.draft=v.form
 }else if(op==='notes'&&e&&v.custom){
    v.example=null;fxRun(v,[]);fxFields(v);v.form=v.draft
 }else if(op==='next'&&e&&c)fxRun(v,[...r,fxRead(b,c,e.model)],v.skip)
 else if(op==='again'&&e)fxPractice(v,(e.index+1)%passives(b.d).length)
 else if(op==='try'&&e&&/^\d$/.test(z)&&a.groups[+z]?.ref){
    v.repair=fxRetest(v,b.parts.find(p=>p.ref===a.groups[+z].ref))
 }else if(op==='skip'&&c)fxRun(v,r,[...v.skip,fxKey(c)])
 else if(op==='restore'&&v.skip.length)fxRun(v,r)
 else if(op==='undo'&&r.length>1&&!record){
    fxRun(v,r.slice(0,-1))
    if(manual)v.saved=v.notes=v.notes.trim().split(/\r?\n/).filter(s=>s.trim()).slice(0,-1).join('\n')
 }else if(op==='locate'&&a.groups[+z]?.ref){
    const q=currentLab(u),pin=a.groups[+z].ref+'.1'
    if(record)labAction(u,'follow',pin)
    else {labFocus(q,pin);labAction(u,'tab','Assemble')}
    fxShowBoard(u,v,'fx:locate:'+z);return
 }else if(op==='edit'&&manual){
    fxFields(v)
    if(v.assumed){
       const p=passives(b.d).find(q=>q.ref==='C1'&&!r.some(t=>t.part===q.ref))||passives(b.d).find(q=>!r.some(t=>t.part===q.ref))
       if(p)Object.assign(v.form,{mode:'part',id:p.ref})
    }
 }
 else if(op==='list'&&manual&&v.edit){v.list=true;v.error=''}
 else if(op==='form'&&manual&&v.edit){v.list=false;v.error=''}
 else if(op==='cancel'&&manual&&r.length){v.edit=false;v.error='';v.notes=v.saved;if(v.probing)v.duo=v.probing.back;v.probing=null}
 else if((op==='read'||op==='add')&&manual&&v.edit){
    try{
       if(op==='add'&&!fxAdd(v))return
       const {bank,rows}=fxParse(b.d,v.notes,b.load,b)
       fxRun(v,rows,v.skip,bank);v.saved=v.notes
    }catch(err){v.error=err.message}
 }else if(op==='export'&&a&&!v.edit){
    const payload={...fxReport(b,r,v.skip,a),revision:v.board.rev,repair:v.repair,
       ...(v.assumed?jointExport(v):{}),
       twoParts:v.duo?v.pairResult:undefined,readingPlan:v.duo?.plan?.result,
       alternative:v.theory?{...v.theory,parts:b.d.parts}:undefined,
       input:manual?{netlist:b.d.normalized,output:b.d.out,notes:v.saved,example:!!v.generated,probeRows:v.assumed?.positions,
          pairView:v.duo?{...pairSave(v),plan:v.duo.plan?{skip:[...new Set([...v.skip,...v.duo.plan.skip])],index:v.duo.plan.index}:undefined}:undefined,follow:v.follow?.result?v.follow.text:undefined}:undefined,
       comparison:v.follow?.result,
       gainBasis:manual?'Gain notes are relative to the declared source. Buffered pairs are scaled to that drive. Notes do not retain the original sample amplitudes.':undefined,
       origin:record?'timed record · '+reportedE(v.board).origin:e?'practice':v.generated?'example and notes':'unverified notes'}
    return {file:{filename:'benchguide-search.json',mime:'application/json',body:JSON.stringify(payload,null,2)+'\n'}}
 }else throw Error('Choose an available reading or comparison.')
 u.fxJump=op!=='trial'&&op!=='curve'
}
