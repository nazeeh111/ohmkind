// Practice on a separate copy of the user's input stage. The observation path
// sees simulated frames and electrical samples, never the requested diagnosis.
function challengeF(f){
 const u=practiceF(f),l=currentE(u)
 const pair=f.boards[f.lane],q=pair.challenge
 if(q&&(q.origin!==l.s.w.rev||q.revision!==f.rev))pair.challenge=null
 return pair.challenge
}
function trainingF(f){
 const u=practiceF(f),q=challengeF(f)
 // Reuse E's gated repairs without changing the live assembly tab.
 return {...u,e:{...u.e,labs:{lamp:{...currentE(u),tab:'repair',issue:q}}}}
}
function challengeNewF(f,name){
 const l=currentE(practiceF(f)),base=l.s.w
 requireBG(mysteryListE(l).some(row=>row[0]===name),'Choose a symptom available for this input.')
 requireBG(!base.conflict,'Resolve the placement conflict first.')
 const w=exercise(base.d,name,base),u=initial()
 inspectD(w)
 enter(u,w)
 u.view={...l.s.view};u.ohmPractice=true
 const k=faultPin(w),h=w.placed[k]||w.plan.map[k]
 const q={name,s:u,revision:f.rev,origin:base.rev,events:[],stage:'look',attempts:0,reveals:[],initial:w.report.finding,
    lead:k,hole:h,checks:null,mode:'db',at:0}
 if(w.report.samples)q.at=worstSampleF(w.report,'db')
 f.boards[f.lane].challenge=q
 return q
}
function worstSampleF(r,kind){
 const diff=r.samples[kind].map((n,i)=>Math.abs(kind==='phase'?radDiff(n,r.model.nominal[kind][i]):n-r.model.nominal[kind][i]))
 return diff.indexOf(Math.max(...diff))
}
function trailF(f,q){
 const w=q.s.w
 requireBG(q.stage==='done'&&w.trace?.accepted&&w.report?.revision===w.rev&&q.checks,'Finish the repair and repeat the checks first.')
 return {format:'Ohmkind-repair-1',origin:'simulated',hardware:false,design:f.d,revision:f.rev,lane:addressF(f.lane),
    exercise:q.name,practiceRevision:q.origin,observedBoard:exportD(q.s),initial:q.initial,events:q.events,
    failedAndRepeated:w.history,recheck:w.trace,deviceGoals:q.checks,asBuilt:benchFactsE(w).netlist}
}
function challengeActionF(s,id){
 const f=s.e.product,[k,v]=id.split(':')
 if(k==='f-fault'){
    challengeNewF(f,v)
    if(f.page!=='debug')goF(f,'debug')
    return
 }
 requireBG(f.page==='debug','Open a fault exercise first.')
 const q=challengeF(f)
 requireBG(q,'Choose a symptom first.')
 const w=q.s.w
 if(k==='f-other'){f.boards[f.lane].challenge=null;return}
 if(k==='f-trail')return {filename:'ohmkind-repair-'+addressF(f.lane)+'-r'+f.rev+'.json',mime:'application/json',body:JSON.stringify(trailF(f,q),null,2)+'\n'}
 if(k==='f-find'){
    requireBG(q.stage==='look','This symptom has already been identified.')
    // Pick the least intrusive supported observation that can distinguish
    // this synthetic case. Never request a powered test for a structural fault.
    const pick=cluesE(w).test
    requireBG(pick!=='signal'||benchFactsE(w).signals,'No response is available. Keep the circuit unpowered.')
    return repairActionE(trainingF(f),'e-reveal',pick)
 }
 if(k==='f-probe'||k==='e-bpoint'){
    requireBG(['done','found'].includes(q.stage)&&benchFactsE(w).signals,'Run a fresh signal check first.')
    if(k==='f-probe'){
       requireBG(['step','db','phase'].includes(v),'Choose a supported signal.')
       q.mode=v;q.at=worstSampleF(w.report,v)
    }else q.at=clip(q.at+(v==='prev'?-1:1),0,w.report.samples[q.mode].length-1)
    return
 }
 if(k==='orbit')return
 requireBG(['e-reveal','e-fix','e-recheck'].includes(k),'Choose a repair step.')
 repairActionE(trainingF(f),k,v)
 if(k==='e-recheck'&&q.stage==='done'){
    q.checks=verifyLogicF(f.d)
    if(!w.observed[0].capture)q.at=worstSampleF(w.report,q.mode)
 }
}
function diagnosticChoicesF(g,s,z,y){
 const f=s.e.product,lab=currentE(practiceF(f)),t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=laneRowF(g,x,y,w,f)
    y=titleBarF(g,x,y,w,'What went wrong?','Input '+addressF(f.lane))
    const rows=mysteryListE(lab)
    for(let [key,title,body,icon] of rows){
       y=listChoiceF(g,x,y,w,'f-fault:'+key,title,body,icon)
       g.line(x,y,x+w,y,t.rule)
    }
    return y
 },(x,y,w)=>{
    y=drawPlanF(g,f,x,y,w)+12
    y=titleBarF(g,x,y,w,'A copy of your circuit')
    y=teeF(g,x,y,w,'Choose a symptom. You’ll investigate a simulated fault on a separate copy of your layout. Empty positions are filled from your plan.',15,400,t.muted)+16
    y=noteF(g,x,y,w,'What counts as a repair?','Find the cause, make one change, then repeat the failed and functional checks with fresh evidence.')
    return actionButtonF(g,x,y+11,w,'f-page:practice','See my layout','normal','pinF')
 })
}
function caseEvidenceF(g,s,x,y,w,q){
 const t=toneF,f=s.e.product,u=q.s,b=u.w,r=b.report
 const label=addressF(f.lane)+' · '+inputsF[f.d.lanes[f.lane].id].title
 y=titleBarF(g,x,y,w,label,'Board rev '+b.rev)
 y=boardViewE(g,practiceF(f),u,x,y+2,w,true)
 s.view={...u.view};s.sceneRegion=u.sceneRegion
 const h=b.placed[b.selected]||b.plan.map[b.selected]
 const loc=b.selected+'   /   '+h
 y=titleBarF(g,x,y+3,w,q.stage==='done'?'Rechecked layout':'Look at '+h,loc)
 y=teeF(g,x,y-1,w,'Drag to turn the practice board. '+(f.lane===1?'Here, R1 and C1 represent R2 and C2 on input B.':'Red + marks the input and dark − marks the return.'),14,400,t.muted)+8
 return y
}
function evidenceListF(g,s,x,y,w,q){
 const b=q.s.w,t=toneF,r=b.report
 if(q.stage==='edited')return noteF(g,x,y,w,'Readings expired','The board changed. The last observation is preserved in the history and cannot verify the repair.','bad')
 if(q.stage==='look')return y
 const info=benchFactsE(b)
 y=titleBarF(g,x,y,w,'Evidence','Simulation')
 y=evidenceRowsE(g,b,x,y,w)+15
 if(!info.signals){
    return noteF(g,x,y,w,'No live stimulus','The virtual bench withheld the response test. Resolve the structural issue before a signal can be used.')
 }
 const active='f-probe:'+q.mode
 y=tabsBarF(g,x,y,w,[['f-probe:step','Step'],['f-probe:db','Gain'],['f-probe:phase','Phase']],active)+40
 const bay={w:b,mode:q.mode,focus:q.at}
 return benchGraphE(g,{w:b,e:{bay}},x,y,w)
}
function evidenceGuideF(g,s,x,y,w,q){
 const f=s.e.product,b=q.s.w,r=b.report,t=toneF
 const ex=mysteriesE.find(p=>p[0]===q.name)
 let at=y
 if(q.stage==='look'){
    at=titleBarF(g,x,at,w,ex[1])
    at=teeF(g,x,at,w,ex[2],15,420,t.ink)+11
    at=actionButtonF(g,x,at,w,'f-find','Show a useful check','orange','probe')
    at=teeF(g,x,at+10,w,'Or inspect the evidence',15,550,t.ink)+7
    const clues=cluesE(b)
    for(let [key,label] of [['look','Placement and polarity'],['contact','Electrical contact'],['wiring','Wire paths'],['signal','Signal response']]){
       const used=q.reveals.includes(key)
       at=actionButtonF(g,x,at,w,'e-reveal:'+key,label,used?'selected':'normal',used?'tickF':'',label+(used?'. '+clues[key]:''))
       if(q.last===key)at=teeF(g,x,at+4,w,clues[key],14,400,t.muted)+11
    }
    at=teeF(g,x,at+10,w,'Only simulated observations are available. Keep real circuits unpowered.',14,420,t.muted)+11
 }else if(q.stage==='found'){
    const [title,text,label]=explanationD(b)
    at=noteF(g,x,at,w,title,text,'bad')+16
    if(q.attempts)at=teeF(g,x,at,w,'That change didn’t fix it. Compare the observed value with the plan again.',14,500,t.amber)+13
    if(q.attempts>=15)at=teeF(g,x,at,w,'Start a new exercise for a fresh set of readings.',15,500)+12
    else if(['capacitance','identity'].includes(r.finding)){
       const p=b.d.parts.find(p=>p.ref===pinName(faultPin(b)))
       at=titleBarF(g,x,at,w,'Choose a replacement')
       for(let scale of [.1,1,10])at=actionButtonF(g,x,at,w,'e-fix:'+scale,'Use '+partValue({...p,value:p.value*scale}),'normal')
    }else if(!['unknown','possible-short','stale','healthy'].includes(r.finding)){
       at=actionButtonF(g,x,at,w,'e-fix:apply',label,'main','wrench','Simulate repair. '+label)
    }
    at=teeF(g,x,at+8,w,'A change clears the active readings. Repeat the checks to see if the repair worked.',14,400,t.muted)+9
 }else if(q.stage==='edited'){
    at=titleBarF(g,x,at,w,'Did that fix it?')
    at=teeF(g,x,at,w,'Recheck contact, wiring and part identity. If those pass, compare steady voltage, step, gain and phase against the expected range.',15,400,t.muted)+12
    at=actionButtonF(g,x,at,w,'e-recheck','Repeat all checks','main','testsF')
 }else{
    at=noteF(g,x,at,w,'Repair verified in simulation','A fresh observation on board revision '+b.rev+' matches the plan and passes all four response checks.','ok')+16
    const logic=q.checks
    at=titleBarF(g,x,at,w,'Device timing',(logic.total-logic.problems)+' of '+logic.total)
    at=teeF(g,x,at,w,logic.passed?'The design also passed its timing tests in simulation.':'The wiring now matches the design. The device still misses a timing goal.',15,450,t.muted)+11
    at=actionButtonF(g,x,at,w,'f-trail','Save repair trace','main','save')
    at=actionButtonF(g,x,at,w,'f-test','Review device tests','normal','testsF')
    at=actionButtonF(g,x,at,w,'f-page:home','Back to the device','link','leftF')
 }
 return actionButtonF(g,x,at+10,w,'f-other','Other symptoms','link','nextF')
}
function debugPageF(g,s,z,y){
 const f=s.e.product,q=challengeF(f)
 if(!q)return diagnosticChoicesF(g,s,z,y)
 const col=z.split?z.main:z.iw,rows={look:0,found:1,edited:2,done:3},i=rows[q.stage]
 for(const [j,label] of ['Inspect','Repair','Recheck','Result'].entries()){
    const step=z.iw/4,x=z.x+j*step,c=j<=i?toneF.teal:toneF.muted
    g.rect(x,y,step-5,4,j<=i?toneF.teal:toneF.edge,2)
    g.label(x,y+26,label,z.mobile?13:14,c,i===j?600:450)
 }
 y+=46
 const a=caseEvidenceF(g,s,z.x,y,col,q)
 if(!z.split){
    const b=evidenceGuideF(g,s,z.x,a+5,z.iw,q)
    return evidenceListF(g,s,z.x,b+14,z.iw,q)
 }
 const bottom=evidenceListF(g,s,z.x,a+8,z.main,q),right=evidenceGuideF(g,s,z.rx,y,z.side,q)
 const end=Math.max(bottom,right)
 g.line(z.rx-z.gutter/2,y,z.rx-z.gutter/2,end,toneF.edge)
 return end
}
function challengeReadingF(f){
 const q=challengeF(f)
 if(!q)return '<h2>Choose a symptom</h2><p>Practice on a simulated copy of input '+addressF(f.lane)+'. The original stays unchanged.</p>'
 const w=q.s.w
 const state=({look:'Inspect',found:'Repair',edited:'Recheck required. Readings expired.',done:'Repaired in simulation'})[q.stage]
 let text='<h2>'+esc(state)+'</h2><p>Practice copy. Input '+addressF(f.lane)+'. Highlighted lead '+esc(w.selected)+' at '+esc(w.placed[w.selected]||w.plan.map[w.selected])+'.</p>'
 if(q.stage==='found'||q.stage==='done'){
   const data=benchFactsE(w)
   text+='<p>'+data.occupied+' visible leads, '+data.good+' good contacts, '+data.poor+' poor contacts. '+data.identities+' part identities.</p>'
   if(data.signals)text+='<p>'+Object.entries(w.report.checks).map(([key,v])=>esc(checkLabelE[key])+(v.pass?' passed':' failed')).join('. ')+'.</p>'
 }
 return text
}
