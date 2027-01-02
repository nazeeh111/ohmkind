// Keep probe assignment as a nuisance variable. The nominal screen and
// concrete examples are deliberately NOT used as the list of candidates.
function jointFits(observations){
 requireBG(Array.isArray(observations)&&observations.length>=1&&observations.length<=6,'Check the number of probe recordings.')
 return observations.map(({hz,pairs:count,db,phase,ch1,ch2})=>{
    requireBG([hz,count,db,phase,ch1,ch2].every(finite)&&hz>=1&&hz<=10000&&Number.isInteger(count)&&count>=48&&count<=16384&&
       Math.abs(phase)<=180.000001&&Math.min(ch1,ch2)>=.001&&Math.max(ch1,ch2)<=201&&
       Math.abs(db-20*Math.log10(ch2/ch1))<1e-7,'The paired amplitudes or channel ratio changed. Check the original recordings.')
    return {hz,count,db,phase,input:{peak:ch1},output:{peak:ch2}}
 })
}
function restoreJoint(bank,notes,raw){
 const {node,reference,reverse}=raw.assignment||{}
 requireBG(bank.nodes.includes(node)&&[1,2].includes(reference)&&reverse===(reference===2),'Missing probe reference.')
 const files=jointFits(raw.comparison?.observations)
 const lines=notes.trim().split(/\r?\n/).filter(t=>t.trim())
 const positions=files.map(f=>lines.indexOf(toneLine(portOrdered(f,reverse),node,bank.load)))
 requireBG(positions.every(i=>i>=0)&&new Set(positions).size===files.length,'The assigned readings changed. Reopen the original recordings.')
 // Recompute under the supplied circuit. Never trust saved causes, scores,
 // nominal status, prospective interventions or ground truth.
 return {point:{node,reference,reverse},positions,comparison:portStudy(bank,files)}
}
function jointReport(base,observations,independent=[]){
 const files=jointFits(observations)
 const frequencies=[...files,...independent.filter(r=>r.hz)].map(q=>q.hz)
 const b=frequencies.every(h=>base.tests.some(t=>t.hz===h))?base:fxBank(base.d,base.load,frequencies)
 const test=(node,hz)=>b.tests.findIndex(t=>t.node===node&&t.hz===hz)
 const extra=independent.map(r=>r.part?r:{...r,test:test(r.node,r.hz)})
 // The text netlist uses eleven significant digits. Keep boundary
 // intersections conservative across 100n and 1.0000000000e-7 parses.
 const bounded=extra.map(q=>q.part?{...q,low:q.low*(1-1e-10),high:q.high*(1+1e-10)}:q)
 const all=[]
 for(const node of b.nodes)for(const reference of [1,2]){
    const reverse=reference===2
    const rows=files.map(f=>{
       const {db,phase}=toneRatio(portOrdered(f,reverse),b.load)
       return {node,hz:f.hz,test:test(node,f.hz),volts:b.src.value*10**(db/20),deg:phase}
    })
    const data=rows.concat(bounded),stop=fxBlocked(b,data)
    const groups=stop?[]:fxRegions(b,data,false).groups
    const causes=groups.map(q=>({ref:q.ref,ranges:q.ranges.map(t=>t.map(x=>+x.toPrecision(11)))}))
    all.push({node,reference,reverse,causes,stop:stop?.why||null})
 }
 const valid=all.filter(q=>q.causes.length)
 const refs=[...new Set(valid.flatMap(q=>q.causes.map(c=>c.ref)))]
 const limited=all.some(q=>q.stop)
 const cause=limited||refs.length!==1?null:refs[0]
 const status=limited?'limited':!valid.length?'unexplained':cause?'isolated':refs.length===1?'nominal':'ambiguous'
 const assignment=!limited&&valid.length===1?{node:valid[0].node,reference:valid[0].reference}:null
 return {status,cause,refs,assignment,all,independent:extra,physical:false,hardwarePermit:false,repairEvidence:false}
}
function jointCurrent(v){
 const a=v.assumed
 const independent=v.rows.filter((_,i)=>!a.positions.includes(i))
 const key=JSON.stringify([a.comparison.observations,independent])
 if(!a.memo||a.memo.key!==key)a.memo={key,result:jointReport(v.bank,a.comparison.observations,independent)}
 return a.memo.result
}
function jointExport(v){
 const {point,comparison,positions}=v.assumed
 const result=jointCurrent(v)
 return {status:result.status,probeAssumption:{assignment:point,comparison,positions},jointDiagnosis:result,simulation:v.assumed.played?{modelOnly:true,test:jointBranch(v,result),value:v.assumed.played,repair:v.assumed.repairTrial,hardwarePermit:false}:undefined,
    candidates:result.status==='limited'?[]:result.refs.map(ref=>({ref})),next:null,revisitLines:[],
    review:result.status==='limited'?{why:'Some channel assignments cannot be screened.'}:null,
    assumption:'All signal points and both channel orders. One channel on the buffered source. Same circuit, same ordered pair. Zero or one changed passive. Survivors are outer bounds.'}
}
// A controlled intervention in the simulator. At the observed node of a
// directly driven shunt RC branch, the loaded response magnitude equals
// K / hypot(1+R G, w (RC+R Cp)). Bound RC with the original measurement,
// then predict the same channel after an additional parallel capacitance.
// This is prospective. Never relabel files from an experiment performed
// before the intervention or treat this as a physical test prescription.
function branchTrial(bank,report,observation,node,addedNF){
 if(!finite(addedNF)||addedNF<0||report.status==='limited')return null
 const valid=report.all.filter(q=>q.causes.length)
 if(valid.length<2||!valid.every(q=>q.reference===valid[0].reference))return null
 const point=valid.find(q=>q.node===node)
 if(!point)return null
 const items=bank.parts.filter(p=>p.nets.includes(node))
 const r=items.find(p=>p.kind==='R'&&p.nets.includes(bank.src.nets[0]))
 const c=items.find(p=>p.kind==='C'&&p.nets.includes('0'))
 // Other signals must be independent of the changed node. Exclude
 // controlled sources, extra terminals, duplicate strip taps and feedback.
 if(!r||!c||items.length!==2||bank.parts.some(p=>p.kind==='E')||bank.taps[bank.nodes.indexOf(node)]!==1)return null
 const f=jointFits([observation])[0],load=bank.load,w=2*Math.PI*f.hz
 const {db}=toneRatio(portOrdered(f,point.reverse),load)
 const v=bank.src.value*10**(db/20),err=fxError(f.hz,v)
 const divider=portRatio(load,f.hz),k=bank.src.value/fxMag(divider)
 const [g,s]=fxDiv([1/load.rin,w*load.cin],divider),cp=load.stray+s/w
 const tau=(volts,R)=>Math.sqrt(Math.max(0,(k/volts)**2-(1+R*g)**2))/w-R*cp
 if(v<=err)return null
 const lo=Math.max(0,tau(v+err,10*r.value)),hi=tau(v-err,.1*r.value)
 if(!(hi>=lo&&lo>0))return null
 const delta=addedNF*1e-9
 const bands=[]
 for(const q of valid){
    if(q!==point){
       // An isolated branch does not change. Both observations have error.
       bands.push({node:q.node,reason:'other',low:(v-err-.0001)/(1+fxRatio),high:(v+err+.0001)/(1-fxRatio)})
       continue
    }
    for(const a of q.causes){
       const [rl,rh]=fxLimits(r),[cl,ch]=fxLimits(c)
       const changed=a.ref===r.ref
       const r0=changed?Math.max(.1*r.value,lo/ch):rl
       const r1=changed?Math.min(10*r.value,hi/cl):rh
       if(!(r1>=r0))return null
       const value=(R,T,D)=>k/Math.hypot(1+R*g,w*(T+R*(cp+D)))
       const low=(value(r1,hi,1.05*delta)-.0001)/(1+fxRatio)
       const high=(value(r0,lo,.95*delta)+.0001)/(1-fxRatio)
       bands.push({node,reason:a.ref||'within',low,high})
    }
 }
 if(bands.some(t=>!finite(t.low)||!finite(t.high)||t.low<.001||t.high<t.low))return null
 bands.sort((a,b)=>a.low-b.low)
 const gap=Math.min(...bands.slice(1).map((p,i)=>p.low-bands[i].high))
 return {node,hz:f.hz,reference:point.reference,addTo:c.ref,addedNF,bands,gap,separate:gap>1e-8,modelOnly:true,hardwarePermit:false}
}
function branchPlan(bank,report,observations){
 // Minimize the extra capacitance first, then prefer a wider gap.
 const proposals=[]
 for(const node of bank.nodes)for(const f of observations)for(const value of [47,100,220,470,1000]){
    const trial=branchTrial(bank,report,f,node,value)
    if(trial?.separate)proposals.push(trial)
 }
 return proposals.sort((a,b)=>a.addedNF-b.addedNF||b.gap-a.gap)[0]||null
}

// The solver never sees the demo build. Only explicit reveal actions can
// call this forward model, and the original files stay untouched.
function jointLesson(v){
 return !!v.assumed?.previous?.tone?.twins
}
function jointBranch(v,result){
 const a=v.assumed,files=a.comparison.observations
 if(!a.plan||a.plan.forRows!==v.rows)a.plan={forRows:v.rows,best:branchPlan(v.bank,result,files)}
 const best=a.plan.best
 if(!best)return null
 const observation=files.find(q=>q.hz===best.hz)
 return branchTrial(v.bank,result,observation,best.node,a.cap??best.addedNF)
}
function jointTest(v,op,arg){
 const a=v.assumed,lesson=jointLesson(v),result=jointCurrent(v)
 if(op==='clue'&&lesson&&result.independent.every(r=>r.part==='C1')&&['100','150','220','2000','reset'].includes(arg)){
    const old=a.previous.tone.locator.captures
    const lines=old.map(p=>toneLine(portOrdered(p,a.point.reverse),a.point.node,v.bank.load))
    if(arg!=='reset')lines.push('part,C1,'+arg+'n')
    const notes=lines.join('\n'),{bank,rows}=fxParse(v.bank.d,notes,v.bank.load,v.bank)
    fxRun(v,rows,[],bank)
    v.saved=v.notes=notes
    // The record is independent of the archived channel order.
 }else if(op==='setCap'&&['47','100','220','470','1000'].includes(arg)&&jointBranch(v,result)){
    a.cap=+arg;a.played=null;a.repairTrial=null
 }else if(op==='simulateCap'&&lesson&&!result.independent.length){
    const b=v.bank,p=jointBranch(v,result)
    requireBG(p&&p.node==='blue'&&p.addTo==='C1','This hypothetical build has no matching simulation.')
    const original=withValues(b.d,{C1:220e-9})
    const changed=withValues(original,{C1:(220+p.addedNF)*1e-9})
    const before=fxRead(b,p,original),after=fxRead(b,p,changed)
    const hits=p.bands.filter(q=>after.volts>=q.low&&after.volts<=q.high)
    a.played={before:before.volts,after:after.volts,hits}
 }else if(op==='repairCap'&&lesson&&a.played?.hits.length===1&&a.played.hits[0].reason==='C1'){
    // Remove the artificial test capacitor first. Repair only the
    // simulated blue branch and revisit DC plus both original tones.
    const b=v.bank,model=withValues(b.d,{C1:220e-9})
    const fixed=withValues(model,{C1:fxPart(v,'C1').value})
    a.repairTrial=[0,...a.comparison.observations.map(t=>t.hz)].map(hz=>{
       const node='blue',test=b.tests.findIndex(t=>t.node===node&&t.hz===hz)
       const point={node,hz,test},before=fxRead(b,point,model),after=fxRead(b,point,fixed)
       return {hz,before:before.volts,after:after.volts,beforeFit:followFit(b,before),afterFit:followFit(b,after)}
    })
 }else if(op==='rewindCap'){a.played=null;a.repairTrial=null;delete a.cap}
 else throw Error('Open a matching simulated test first.')
}
function jointDecision(result){
 const q=result.assignment
 if(result.status==='limited')return ['Stop. Some points cannot be checked.','The receiver or signal level prevents a complete comparison. Review the unchecked rows.']
 if(result.status==='unexplained')return ['Stop. The readings disagree.','No connection survived. Recheck the revision, units and channel settings. More than one fault is possible.']
 const who=q?'Only CH'+(3-q.reference)+' at '+q.node+' remains under these assumptions.':'The recordings still allow more than one connection.'
 if(result.cause)return [result.cause+' is the only remaining part.',who+' This assumes at most one changed passive part.']
 if(result.status==='nominal')return ['The drawing still fits.',who+' No changed part is required.']
 return [q?'One connection, several possible causes.':'Which part changed?',(result.refs.includes(null)?'The marked parts still fit. ':'Several changes fit. ')+who]
}
function jointBands(v,trial){
 if(!trial)return ''
 const a=v.assumed,y=a.played,lesson=jointLesson(v)
 const {addedNF,bands,gap,separate,node,hz,addTo}=trial
 const scale=Math.max(...bands.map(q=>q.high))*1.06,x=n=>round(100*n/scale,3)+'%'
 const label=q=>q.node+' · '+(q.reason==='other'?'unchanged signal':q.reason==='within'?'as drawn':q.reason)
 const rows=bands.map(q=>`<div class="jt-band"><div><b>${esc(label(q))}</b>
 <span>${Math.floor(q.low*10000)/10} – ${Math.ceil(q.high*10000)/10} mV</span></div>
 <div class="jt-track"><i style="left:${x(q.low)};width:${x(q.high-q.low)}"></i>${y?`<em style="left:${x(y.after)}"></em>`:''}</div></div>`).join('')
 const note=separate?'The closest ranges have a gap of '+si(gap,'V',3)+'.':'Ranges overlap. Some results would still leave a tie.'
 const show=y?`<div class="jt-verdict" tabindex="-1" role="status"><b>${si(y.before,'V',4)} → ${si(y.after,'V',4)}</b>
 <p>${y.hits.length===1?esc('Only '+label(y.hits[0])+' covers this simulated reading.'):y.hits.length?'More than one range fits.':'Outside every range. Stop and check the model.'}</p>
 ${lesson&&y.hits.length===1?'Only this new experiment identifies the simulated probe. The original files still lack that information.':''}</div>`:''
 const choices=lesson?`<div role="group" aria-label="Extra capacitance in simulation" class="jt-switch">${[...new Set([100,220,470,a.plan.best.addedNF])].sort((a,b)=>a-b).map(n=>`<button type="button" data-do="fx:setCap:${n}" aria-pressed="${n===addedNF}">+${n} nF</button>`).join('')}</div>`:''
 const repaired=a.repairTrial?`<div class="jt-restore" tabindex="-1" role="status">
 <h3>Blue with C1 restored to 100 nF</h3>
 <p>Test capacitor removed. ${a.repairTrial[0].beforeFit==='within'&&a.repairTrial.slice(1).every(q=>q.beforeFit==='outside')&&a.repairTrial.every(q=>q.afterFit==='within')?'DC missed the fault. Both changing signals now match the drawing.':'Review the individual checks before drawing a conclusion.'}</p>
 ${a.repairTrial.map(t=>`<div class="jt-row"><b>${t.hz?si(t.hz,'Hz'):'DC'}</b><span>${si(t.before,'V',4)} → ${si(t.after,'V',4)}</span>
 <small>${t.beforeFit==='within'?'Pass':t.beforeFit==='outside'?'Fail':'Unchecked'} → ${t.afterFit==='within'?'Pass':t.afterFit==='outside'?'Fail':'Unchecked'}</small></div>`).join('')}
 </div>`:y?.hits.length===1&&y.hits[0].reason==='C1'?btn('fx:repairCap','Simulate the repair','repair','dg-primary'):''
 const run=lesson&&v.rows.length===a.positions.length?(y?btn('fx:rewindCap','Reset simulation','undo','dg-out'):btn('fx:simulateCap','Run virtual test','play','dg-primary')):''
 return `<section class="jt-test">
 <div class="jt-kicker">New simulation · ${esc(si(hz,'Hz',4))}</div>
 <h3>Make the signals split</h3>
 <p>In a fresh simulation the probes stay put. We add ${addedNF} nF across ${esc(addTo)} on ${esc(node)}. Compare the resulting peaks.</p>
 ${choices}${rows}
 <p class="jt-gap">${esc(note)}</p>${lesson&&!run?`<p>Choose <b>No record</b> to run the original simulation again.</p>`:''}${show}${repaired}${run}
 <details><summary>How was this test chosen?</summary><p>For an independent resistor and capacitor branch, we estimate the range of resistance × capacitance from the signal at this frequency. We try 47, 100, 220, 470 and 1,000 nF, allowing ±5% on the extra capacitor. The smallest separating option wins, then the widest gap.</p>
 <p>Bars use one scale from zero. They bound the peak after receiver correction at the design input. An unchanged branch can hide a fault elsewhere. No live hardware action is available.</p></details>
 </section>`
}
function jointPanel(v){
 const a=v.assumed,r=jointCurrent(v),[title,caption]=jointDecision(r)
 const trial=jointBranch(v,r),lesson=jointLesson(v)
 const count=r.all.filter(p=>p.causes.length).length
 const row=p=>`<div class="jt-row"><b>CH${3-p.reference} · ${esc(p.node)}</b><span>${p.stop?'Unchecked · '+esc(p.stop):p.causes.length?p.causes.map(x=>esc(x.ref||'As drawn')).join('  ·  '):'Excluded'}</span></div>`
 const part=r.independent.find(q=>q.part==='C1')
 const why=lesson&&part&&r.cause==='C1'&&count===2&&part.low<=220e-9&&part.high>=220e-9?`<p class="jt-why">The separate reading puts C1 at ${si(part.low,'F',4)} to ${si(part.high,'F',4)}. The drawing allows 95 to 105 nF. At 220 nF both branches can be identical. Even a full sweep could leave the old probe label unknown.</p>`:''
 const selected=part?String(+((part.low+part.high)*.5e9).toPrecision(6)):'reset'
 const clue=lesson&&v.rows.length===a.positions.length+(part?1:0)?`<section class="jt-clue"><h3>What does the part record say?</h3>
 <p>${selected==='reset'?'C1 is marked 100 nF. Reveal its separate record, or try a different value.':selected==='220'?'The simulated record gives 220 nF, with a ±5% allowance.':'This is a hypothetical value. The original signals stay the same.'}</p>
 <div class="jt-switch" role="group" aria-label="Simulated C1 record">${[['reset','No record'],['220',selected==='220'?'220 nF':'Reveal C1'],['100','100 nF'],['150','150 nF']].map(([id,s])=>`<button type="button" data-do="fx:clue:${id}" aria-pressed="${selected===id}">${s}</button>`).join('')}</div>
 ${why}</section>`:''
 const assigned=r.assignment||r.all.find(p=>p.causes.length&&p.node===a.point.node&&p.reference===a.point.reference)||r.all.find(p=>p.causes.length)
 const table=r.all.filter(p=>p.causes.length||p.stop)
 const ruled=r.all.filter(p=>!p.stop&&!p.causes.length)
 const verdict=r.status==='limited'?'Unchecked':!count?'No match':r.assignment?portCaption(r.assignment):count+' connections remain'
 const back=a.previous&&v.rows.length===Math.max(...a.positions)+1?btn('fx:unassign','Back to recordings','left','dg-out'):''
 return `<div class="jt-panel fx-advice" tabindex="-1">
 <div class="fx-meta"><span>${v.generated?'Simulation':'Unverified notes'} · All connections</span><b>${a.positions.length} ${a.positions.length===1?'recording':'recordings'}</b></div>
 ${lead(title,caption)}
 <div class="jt-grid"><div>
 <div class="jt-kicker">Original recording · possible causes</div><h3>${esc(verdict)}</h3>
 ${table.map(row).join('')}
 ${lesson&&count===2&&!part?`<p>On blue, either R1 or C1 could explain the delay. On gold, the drawing itself fits.</p>`:''}
 ${ruled.length?`<details><summary>${ruled.length} excluded connections</summary>${ruled.map(row).join('')}</details>`:''}
 ${clue}
 ${assigned?`<details><summary>Show ${esc(assigned.node)} on the board</summary>${portMap(v,assigned)}</details>`:''}
 <details><summary>Readings and assumptions</summary>
 <p>For display, the saved ratios use ${esc(portCaption(a.point))}. We recheck every signal point in both orders. Each remaining name is a possibility, not a confirmed fault. “As drawn” includes ordinary tolerance.</p>
 ${fxSaved(v)}<p>One buffered channel sees the source. The other observes the same point in each recording. The model allows one passive value from 0.1 to 10 times its marking. Independent part readings allow ±5%.</p></details>
 </div><div>${trial?jointBands(v,trial):`<section class="jt-test"><h3>What can settle this?</h3><p>${r.status==='unexplained'||r.status==='limited'?'Review the original files before making a decision.':!r.assignment?'Use a separate record of where the probe was connected. The available predictions do not separate these locations.':'Check the component value against an independent record. A matching signal alone does not prove a cause.'}</p>${assigned?portMap(v,assigned):''}</section>`}</div></div>
 <div class="dg-actions">${btn('fx:edit','Add a reading','plus','dg-out')}${btn('fx:export','Save comparison','save','dg-out')}${back}
 ${v.rows.length>Math.max(...a.positions)+1?btn('fx:undo','Undo last reading','undo','dg-out'):''}</div>
 <small>Simulation only. The circuit drawing and original recordings stay unchanged.</small></div>`
}
