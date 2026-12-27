// A studio view onto the reviewed E observation machine. The example
// histories and the two-fault case have their own stores. Neither is installed over a person's bench.
const examplesBySessionF=new WeakMap()
function hasSurveyF(s){
 return !!(s.e.used&&(s.w.waitingE||reportedE(s.w)))
}
function recordSourceF(s){
 const f=s.e.product
 if(!f.recordSource)f.recordSource=hasSurveyF(s)?'bench':'ad2'
 if(f.recordSource==='bench')return s
 if(!examplesBySessionF.has(s.e))examplesBySessionF.set(s.e,{})
 const sessions=examplesBySessionF.get(s.e)
 const k=f.recordSource
 requireBG(['ad2','contact','case'].includes(k),'Select an example or a saved bench.')
 if(!sessions[k]){
    const u=createE()
    if(k==='case')beginCaseF(u)
    else replayE(u,k)
    sessions[k]=u
 }
 return sessions[k]
}
function recordActionsF(s,id){
 const f=s.e.product,[k,v]=id.split(':')
 if(k==='f-inspect-file'){
    requireBG(f.page==='load'&&f.offer?.type==='bench'&&f.offer.checked?.type==='studio'&&f.offer.checked.state.w.readOnly,'Choose an observation first.')
    acceptFileF(s)
    benchActionE(s,'e-bench','file')
    returnProductF(s)
    f.recordView='signals';f.offer=null
    goF(f,'records');f.recordSource='bench';f.prior=['home','lab']
    return
 }
 requireBG(f.page==='records','Open Bench records first.')
 if(k==='f-series'){
    requireBG(['bench','ad2','contact','case'].includes(v)&&(v!=='bench'||hasSurveyF(s)),'Open a recorded project before choosing this tab.')
    f.recordSource=v;f.recordView='';f.epoch++
    return
 }
 if(k==='f-record-view'){
    requireBG(['pins','signals','nets','history'].includes(v),'Select an observation view.')
    if(v==='history')requireBG(inspectionListF(recordSourceF(s).w).length>1,'Use a current record with a previous inspection.')
    f.recordView=v
    return
 }
 const u=recordSourceF(s),w=u.w,b=benchE(u),facts=benchFactsE(w)
 if(k==='f-revision'){
    requireBG(f.recordView==='history'&&inspectionListF(w).some(q=>String(q.rev)===v),'Choose a revision from this history.')
    b.reviewRev=Number(v)
    return
 }
 if(k==='f-fit-evidence'){
    requireBG(facts.signals&&equivalentShuntE(w).status==='equivalent','This response does not support a single RC estimate.')
    b.hypothesis=!b.hypothesis
    return
 }
 if(k==='f-reset-series'){
    requireBG(u!==s&&!b.pending&&facts.accepted,'This action restarts a completed example only.')
    delete examplesBySessionF.get(s.e)[f.recordSource]
    f.recordView='';f.epoch++;return
 }
 if(k==='f-survey'){
    if(v==='edit'){
       requireBG(w.readOnly&&facts.current&&(!facts.accepted||u===s),'Select current evidence first.')
       markEditE(u);f.epoch++
    }else if(v==='fresh'){
       requireBG(u!==s&&b.pending,'A real bench needs a fresh independent file.')
       if(f.recordSource==='case')nextCaseF(u)
       else followDemoE(u)
       f.recordView=u.w.observed.length>=3?'history':'signals';f.epoch++
    }else throw Error('Choose a supported observation step.')
    return
 }
 if(k==='e-bsave'){
    requireBG(['survey','sheet','project','pending','observed'].includes(v),'Choose a supported file.')
    if(b.pending)requireBG(v==='pending','The board changed. Save the pending recheck while waiting for new evidence.')
    return benchActionE(u,k,v)
 }
 requireBG(facts.current&&['e-bmode','e-bpoint','e-bpin'].includes(k),'These controls require a current record.')
 if(k!=='e-bpin')requireBG(facts.signals,'No current waveform for this board.')
 return benchActionE(u,k,v)
}
function readNextF(s,bytes,name){
 const u=recordSourceF(s)
 requireBG(u===s&&s.w.readOnly&&s.w.waitingE,'Choose a pending user inspection first.')
 const info=addSurveyE(s,decodeInput(bytes,name))
 s.e.product.recordView=info.signals?'signals':'pins'
 s.e.product.epoch++
}
function recordTabsF(g,s,x,y,w){
 const f=s.e.product
 const short=w<(hasSurveyF(s)?468:344)
 const choices=[['f-series:ad2',short?'AD2':'AD2 demo','','AD2 demo'],['f-series:contact',short?'Contact':'Contact demo','','Contact demo'],['f-series:case','Two faults','','Two faults on one board']]
 if(hasSurveyF(s))choices.unshift(['f-series:bench',short?'Mine':'My bench','','My bench'])
 return tabsBarF(g,x,y,w,choices,'f-series:'+f.recordSource)+13
}
function receiptActionF(g,s,u,x,y,w){
 const b=benchE(u),info=benchFactsE(u.w)
 if(b.pending){
    if(u!==s)y=actionButtonF(g,x,y,w,'f-survey:fresh','Replay the new inspection','main','testsF')
    else y=actionButtonF(g,x,y,w,'file-open','Choose a fresh inspection','main','folder')
    return y+8
 }
 if(!info.current)return actionButtonF(g,x,y,w,'f-page:open','Open a bench record','main','folder')
 if(u===s&&u.w.readOnly&&!info.accepted)return actionButtonF(g,x,y,w,'f-survey:edit','The board changed','main','edit')+8
 if(u!==s&&!info.accepted){
    const move=s.e.product.recordSource==='case'?(u.w.rev===6?'Replay reseating R1':'Replay the second repair'):'Replay the board edit'
    return actionButtonF(g,x,y,w,'f-survey:edit',move,'main','edit')+8
 }
 if(info.accepted)return actionButtonF(g,x,y,w,'e-bsave:sheet','Save repair report','main','save')+8
 return y
}
function receiptCopiesF(g,s,u,x,y,w){
 const info=benchFactsE(u.w)
 if(benchE(u).pending)return actionButtonF(g,x,y,w,'e-bsave:pending','Save pending recheck','normal','save')
 if(!info.current)return y
 if(info.accepted&&u===s&&u.w.readOnly)y=actionButtonF(g,x,y,w,'f-survey:edit','The board changed','normal','edit')
 if(!info.accepted)y=actionButtonF(g,x,y,w,'e-bsave:sheet','Save inspection report','normal','save')
 y=actionButtonF(g,x,y+4,w,'e-bsave:project','Save this bench','normal','folder')
 if(info.netlist)y=actionButtonF(g,x,y+4,w,'e-bsave:observed','Save as-built SPICE','link','save')
 if(u!==s&&info.accepted)y=actionButtonF(g,x,y,w,'f-reset-series','Restart this example','link','undoF')
 return y
}
// Reconstruct the linked inspection from its own observations. Old results
// never fill an empty cell in the current board or earn a verification.
function earlierSurveyF(z){
 const now=reportedE(z),link=z.trace
 if(!now||!link||link.to!==z.rev||!(link.from<link.to))return null
 // The recheck decision follows the original failure. A before/after plot
 // compares neighboring inspections, without skipping an inconclusive row.
 const first=z.observed.find(r=>r.revision===link.from),raw=z.observed.at(-2)
 return first&&raw&&first.revision<=raw.revision&&raw.revision<now.revision&&
   [first,raw].every(r=>r.origin===now.origin&&r.fixture===now.fixture)?raw:null
}
function comparableCaptureF(z,raw){
 const current=reportedE(z)
 if(!raw||!current?.capture||!raw.capture||raw!==earlierSurveyF(z))return false
 if(raw.capture.profile!==current.capture.profile||raw.dt!==current.dt||raw.capture.serial!==current.capture.serial)return false
 if(JSON.stringify(raw.capture.pair)!==JSON.stringify(current.capture.pair))return false
 return ['series','rin','cin','stray'].every(k=>finite(current.load?.[k])&&current.load[k]===raw.load?.[k])
}
function leadRecordF(r,k){
 if(r.assignment?.status==='unresolved'||r.graph.unresolved?.[pinName(k)])return 'Unidentified'
 const h=r.graph.leads[k],q=r.graph.status[k]
 if(!h)return 'No lead seen'
 const value=finite(q?.r)?' · '+si(q.r,'Ω',3)+(finite(q.u)?' ± '+si(q.u,'Ω',2):''):''
 return h+' · '+(q?.state||'unconfirmed')+value
}
function repairDeltaF(z){
 const raw=earlierSurveyF(z)
 if(!raw)return null
 const now=z.report,before=diagnosisD(z.d,raw).r
 const rows=[]
 for(let k of z.plan.keys){
    const changed=before.graph.leads[k]!==now.graph.leads[k]||before.graph.status[k]?.state!==now.graph.status[k]?.state
    if(!changed)continue
    const a=leadRecordF(before,k),b=leadRecordF(now,k)
    if(a!==b)rows.push([k,a,b])
 }
 const message=!before.samples?'No earlier response was available on revision '+raw.revision+'. The recheck uses fresh samples.':
    !comparableCaptureF(z,raw)?'Load, route or sampling changed. Earlier signals stay separate.':
    z.trace.accepted?'The two responses share a load and sampling grid.':'The attempted change still needs a successful recheck.'
 const paired=!!(z.trace.accepted&&before.samples&&now.samples&&comparableCaptureF(z,raw))
 return {rows,message,from:raw.revision,to:z.rev,step:paired?[before.samples.step[19],now.samples.step[19]]:null}
}
function historyNoteF(z,h2,p,table){
 const q=repairDeltaF(z),rows=inspectionListF(z)
 const trail=rows.length<2?'':h2('Inspection history')+p('Previous inspections explain what changed. Only the current revision can verify a repair.')+table(historyColumnsF,rows.map(historyFieldsF))
 if(!q)return trail
 return trail+h2('Before edit · revision '+q.from+' to '+q.to)+p(q.message)+(q.rows.length?table(['Lead','Before edit','Fresh inspection'],q.rows):'')
}
function receiptSummaryF(g,u,x,y,w){
 const z=u.w,t=toneF,i=benchFactsE(z)
 y=titleBarF(g,x,y,w,'Current evidence','Rev '+z.rev)
 if(!i.current)return teeF(g,x,y,w,'No observations apply to this revision. A plan alone cannot verify any of these checks.',15,440,t.muted)
 const rows=[
    ['Visible positions',i.occupied+' of '+i.n],
    ['Electrical contact',i.good+' good'+(i.poor?' · '+i.poor+' poor':'')],
    ['Connectivity',i.matched?'Matches plan':i.full?'Different':'Unresolved'],
    ['Part identities',i.identities+' of '+i.expected]
 ]
 for(let [name,value] of rows)y=statLineF(g,x,y,w,name,value,t.ink)
 if(i.signals){
    y=ruleLineF(g,x,y,w,11)
    for(const [key,item] of Object.entries(z.report.checks)){
       y=statLineF(g,x,y,w,checkLabelE[key],item.pass?'Passed':'Failed',item.pass?t.teal:t.amber)
    }
    y=statLineF(g,x,y,w,'DC output',si(z.report.samples.dc[0],'V',4))
 }
 const delta=repairDeltaF(z)
 if(delta){
    y=ruleLineF(g,x,y,w,11)
    y=titleBarF(g,x,y,w,'What changed','Rev '+delta.from+' → '+delta.to)
    for(let [lead,old,current] of delta.rows){
       y=teeF(g,x,y,w,'Before · '+lead+' at '+old,15,530,t.amber)+4
       y=teeF(g,x,y,w,'Now · '+lead+' at '+current,15,530,t.ink)+9
    }
    if(delta.step)y=statLineF(g,x,y,w,'Step at 1 ms',delta.step.map(v=>v.toFixed(3)+' V').join(' → '),t.teal)
    y=teeF(g,x,y,w,delta.message,14,440,t.muted)
 }
 return y
}
function netComparisonF(g,z,x,y,w){
 const r=z.report,t=toneF,info=benchFactsE(z)
 y=titleBarF(g,x,y,w,'Intended and observed','Pin by pin')
 y=teeF(g,x,y,w,'N numbers come from reported conductor groups. Two leads on the same conductor have the same N number.',14,420,t.muted)+8
 for(let k of z.plan.keys){
    const intended=printableNet(netAtE(z,k)),actual=r.graph.nodes[k]
    const visible=info.full&&!r.graph.unresolved?.[pinName(k)]&&r.assignment?.status!=='unresolved'&&actual!=null
    y=statLineF(g,x,y,w,k+' · '+intended,visible?'N'+actual:'Unresolved',visible?t.teal:t.amber)
 }
 y+=10
 if(!info.netlist)return noteF(g,x,y,w,'As-built SPICE withheld','The record needs complete contact, wiring and part evidence. No missing connections are copied from the design.','bad')
 const lines=info.netlist.split('\n').filter(l=>l&&!l.startsWith('*'))
 y=titleBarF(g,x,y,w,'As-built SPICE')
 const width=Math.max(12,Math.floor((w-34)/(13*.62)))
 const rows=lines.flatMap(str=>str.match(new RegExp('.{1,'+width+'}','g'))||[])
 g.rect(x,y,w,rows.length*22+25,shellG.stage,11)
 rows.forEach((line,i)=>g.label(x+15,y+27+i*22,line,13,'#f8f6ea',500,'start',true))
 return y+rows.length*22+38
}
function recordDetailsF(g,s,u,x,y,w){
 const f=s.e.product,z=u.w,i=benchFactsE(z),t=toneF,raw=reportedE(z),b=benchE(u)
 if(!i.current){
    y=titleBarF(g,x,y,w,'Waiting for a new inspection')
    y=teeF(g,x,y,w,'The old contacts, wiring and signal trace now belong to the history. Only a newer inspection of this same board can complete the check.',16,420,t.muted)+12
    return noteF(g,x,y,w,'Keep power disconnected','Use a verified measurement setup for any physical work. This viewer accepts files only.')
 }
 const items=[['f-record-view:pins','Leads'],['f-record-view:nets','Nets']]
 if(z.observed?.length>=2)items.push(['f-record-view:history','History'])
 if(i.signals)items.unshift(['f-record-view:signals','Signals'])
 const show=items.some(([key])=>key==='f-record-view:'+f.recordView)?'f-record-view:'+f.recordView:items[0][0]
 y=tabsBarF(g,x,y,w,items,show)+14
 if(show==='f-record-view:history')return drawHistoryF(g,u,x,y,w)
 if(show==='f-record-view:nets')return netComparisonF(g,z,x,y,w)
 if(show==='f-record-view:pins'){
    const n=g.buttons.length
    y=benchBoardE(g,{...u,ohmPractice:true},x,y,w,true)
    g.buttons.length=n
    return benchPinsE(g,u,x,y,w,true)
 }
 y=titleBarF(g,x,y,w,b.mode==='step'?'Step response':b.mode==='db'?'Frequency gain':'Phase',i.timed?'Paired samples':'Practice')
 y=tabsBarF(g,x,y,w,[['e-bmode:step','Step'],['e-bmode:db','Gain'],['e-bmode:phase','Phase']],'e-bmode:'+b.mode)+39
 y=benchGraphE(g,u,x,y,w)+12
 if(z.report.finding==='performance'){
    const a=equivalentShuntE(z)
    if(a.status==='equivalent'){
       y=noteF(g,x,y,w,si(a.estimate,'F')+' equivalent capacitance','The plan calls for '+si(a.design,'F')+'. '+a.explanation)+5
       y=actionButtonF(g,x,y,w,'f-fit-evidence',b.hypothesis?'Hide estimated curve':'Compare estimated curve','normal','scope')
       if(b.hypothesis)y=teeF(g,x,y+6,w,'The seven frequencies agree on a single RC equivalent. Allowing ±1% for R gives '+si(a.range[0],'F')+' to '+si(a.range[1],'F')+'. Peak difference on the 60 separate step samples is '+si(a.peakError,'V')+'. Other circuit models could explain the same response.',14,420,t.muted,7)
       y+=10
    }else y=noteF(g,x,y,w,'No unique fit',a.reason)+10
 }
 if(i.timed){
    const c=raw.capture
    const elapsed=Number(BigInt(c.blockTimes.at(-1))-BigInt(c.blockTimes[0]))/1e9
    y=noteF(g,x,y,w,'One probe pair at a time','Channels 1 and 2 sample strips '+c.pair.join(' and ')+' together. The ten blocks run in sequence. First to last timestamp, '+elapsed.toFixed(3)+' s.')+10
 }else y=teeF(g,x,y,w,'This example has no independent block timing.',14,440,t.muted)+10
 const load=raw.load
 if(load)y=teeF(g,x,y,w,'Model load · '+si(load.series,'Ω')+' series, '+si(load.rin,'Ω')+' input, '+si(load.cin,'F')+' input capacitance and '+si(load.stray,'F')+' stray per strip.',14,450,t.muted,5)
 return y
}
function recordsPageF(g,s,z,y){
 const u=recordSourceF(s),f=s.e.product,info=benchFactsE(u.w),t=toneF,b=benchE(u)
 const origin=u!==s?'Simulated example':info.current?info.origin==='simulated'?'Imported simulation':'External record':'Pending recheck'
 y=recordTabsF(g,s,z.x,y,Math.min(z.iw,570))
 y=titleBarF(g,z.x,y,z.iw,u.w.d.name,origin)+6
 const [title,body,state]=caseMessageF(s,u)
 const intro=(x,y,w)=>{
    y=noteF(g,x,y,w,title,body,state==='warn'?'bad':state==='ok'?'ok':'plain')+8
    return receiptActionF(g,s,u,x,y,w)+4
 }
 const controls=(x,y,w)=>{
    y=receiptCopiesF(g,s,u,x,y,w)
    y=actionButtonF(g,x,y+6,w,'f-page:open','Open another record','link','folder')
    return y
 }
 if(!z.split){
    y=intro(z.x,y,z.iw)
    if(!info.current)y=controls(z.x,y,z.iw)+6
    y=recordDetailsF(g,s,u,z.x,y,z.iw)+12
    y=receiptSummaryF(g,u,z.x,y,z.iw)+9
    if(info.current)y=controls(z.x,y,z.iw)
 }else y=splitF(g,z,y,(x,y,w)=>recordDetailsF(g,s,u,x,y,w),(x,y,w)=>{
    y=intro(x,y,w)
    y=receiptSummaryF(g,u,x,y,w)+12
    return controls(x,y,w)
 })
 return teeF(g,z.x,ruleLineF(g,z.x,y,z.iw),z.iw,'Bench records stay separate from '+f.d.name+'. A record can document an inspection. It cannot authorize power.',14,440,t.muted,5)
}
function receiptReadingF(s,table,p){
 const u=recordSourceF(s),z=u.w,i=benchFactsE(z)
 const [title,why]=caseMessageF(s,u)
 let out=p(z.d.name+'. Board revision '+z.rev+'. '+title+'. '+why)
 if(!i.current)return out
 out+=p('Origin '+i.origin+'. '+i.occupied+' occupied, '+i.good+' good contacts, '+i.poor+' poor. '+i.identities+' known parts.')
 if(z.observed?.length>=2)out+=table('Inspection history',historyColumnsF,inspectionListF(z).map(historyFieldsF))
 out+=table('Conductor groups',['Lead','Plan','Observed'],z.plan.keys.map(k=>[k,printableNet(netAtE(z,k)),i.netlist?'N'+z.report.graph.nodes[k]:'Unresolved']))
 const delta=repairDeltaF(z)
 if(delta){
   out+=p('Comparison with revision '+delta.from+'. '+delta.message)
   if(delta.rows.length)out+=table('Changed contact or placement',['Lead','Before edit','Now'],delta.rows)
 }
 if(i.signals){
   const b=benchE(u),q=benchTraceE(z,b.mode,b.focus)
   if(b.hypothesis&&equivalentShuntE(z).status==='equivalent')out+=p('Single RC model estimate '+si(equivalentShuntE(z).estimate,'F')+'. The waveform cannot establish the physical part identity.')
   out+=p(q.xLabel(q.i)+'. Expected '+q.format(q.ref[q.i])+'. Observed '+q.format(q.observed[q.i])+'.'+(q.prior?' Before edit '+q.format(q.prior[q.i])+'.':''))
 }
 return out
}
