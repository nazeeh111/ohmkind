// Drive the cancellation exercise only with samples. The alternate search
// never receives the hidden model or the expected outcome.
function pairExample(u){
 const root=contextLab(u),s=createE(),stage=initial()
 openFileD(stage,benchFixtures.passive,'filter.asc','out')
 startBenchE(s,stage)
 let n=1
 while(root.states.has('stage-pair-'+n))n++
 openStation(u,newStation('stage-pair-'+n,s,'Example · Two wrong parts'))
 const v=fxOpen(u),b=v.bank
 const hidden=withValues(b.d,{R1:22000,C1:47e-9})
 const lines=[0,100,1000].map(hz=>{
    const r=fxRead(b,{node:b.d.out,hz},hidden)
    return hz?['volts',r.node,hz,r.volts,r.deg].join(','):'dc,out,'+r.volts
 })
 v.notes=v.saved=[...lines,'part,R1,22k'].join('\n');v.generated=true
 const {rows}=fxParse(b.d,v.notes,b.load,b)
 fxRun(v,rows)
 u.modal='diagnosis';pairOpen(v);v.duo.demo=true;u.fxJump=true
}
function pairOpen(v){
 if(!v.pairResult)v.pairResult=pairStudy(v.bank,v.rows,v.answer)
 v.duo={index:0,mask:0,signal:0}
}
function pairActions(u,v,op,k){
 const t=v.duo,study=v.pairResult,p=study?.examples[t?.index]
 if(op==='pairs'&&!v.example&&!v.record&&v.rows.length&&!v.edit&&!v.follow&&!v.theory&&!v.tone)pairOpen(v)
 else if(op==='closePair'&&t)v.duo=null
 else if(op==='choosePair'&&t&&/^\d{1,2}$/.test(k)&&study.examples[+k]){
    t.index=+k;t.mask=0
 }else if(op==='restorePart'&&p&&/^[0-3]$/.test(k))t.mask=+k
 else if(op==='pairPoint'&&p&&/^\d{1,2}$/.test(k)&&v.rows.filter(r=>r.hz)[+k])t.signal=+k
 else if(op==='locatePair'&&p&&/^[01]$/.test(k)){
    const ref=Object.keys(p.values)[+k]
    labFocus(currentLab(u),ref+'.1');labAction(u,'tab','Assemble')
    v.duo=null;u.modal='';return
 }else throw Error('Review the two-part comparison first.')
 u.fxJump=true
}
function pairPreview(b,rows,values,mask){
 const changed=Object.fromEntries(Object.entries(values).filter((_,i)=>!(mask>>i&1)))
 const d=withValues(b.d,changed)
 const checks=rows.filter(r=>!r.part).map(r=>{
    const after=fxRead(b,r,d)
    const status=followFit(b,after)
    return {before:r,after,status}
 })
 return {checks,outside:checks.filter(t=>t.status!=='within').length}
}
function pairPanel(v){
 const {pairResult:s,bank:b,board:w,duo:t}=v,hit=s.examples[t.index]
 const dispute=s.conflict,ids=dispute?.lines||[]
 const intro=ids.length?`<details${hit?'':' open'}><summary>Why one changed part falls short</summary>
 <p>Even these readings together rule out a single changed part in the model. Check units, the revision and the connections. A bad note could also explain a conflict.</p>
 ${pairs(ids.map(i=>['Line '+i+' · '+fxName(v.rows[i-1]),fxValue(v,v.rows[i-1])]))}
 <p>${dispute.revisit.length?'Recheck '+(dispute.revisit.length===1?'line ':'lines ')+dispute.revisit.join(', ')+'. Omitting any one of these lines restores a possible fit.':'Removing one line alone cannot restore a match.'} Nothing was removed.</p></details>`:''
 const footer=`<div class="dg-actions">${btn('fx:closePair','Back to readings','left','dg-out')}${btn('fx:export','Save comparison','save','dg-out')}</div>
 <details><summary>How far can I trust this?</summary><p>One concrete example per pair at most. Each value can be 0.1 to 0.8 or 1.25 to 10 times its marking, outside tolerance. The other values stay at their markings. A separate solver rechecks each fit. Only the same receiver, input and wiring are modeled. Missing pairs are still possible. ${s.inconclusive?s.inconclusive+' attempts could not be evaluated. ':''}No physical fault or repair is confirmed. Leave hardware disconnected.</p></details>`
 const open=`<div class="fx-advice fr-panel pr-panel" tabindex="-1"><div class="fx-meta"><span>${v.generated?'Simulated example':'Unverified notes'} · Two changes</span><b>${s.examples.length} ${s.examples.length===1?'example':'examples'}</b></div>`
 if(!hit)return open+lead(s.screened?'Check the measurement setup.':'No two-part example found.',s.screened?'This search needs usable signals. Check the receiver, signal strength and loading.':'That does not rule out a second change. Check the model and wiring before changing parts.')+intro+footer+'</div>'
 const refs=Object.keys(hit.values),names=refs.join(' and ')
 const controls=(mask,label)=>`<button type="button" class="dg-b" data-do="fx:restorePart:${mask}" aria-pressed="${t.mask===mask}"><span>${esc(label)}</span></button>`
 const result=pairPreview(b,v.rows,hit.values,t.mask)
 const ac=followCurves(result)
 const harm=result.outside
 const title=t.demo?!t.mask?'Two wrong parts can hide each other.':t.mask===3?'Both values are back.':harm?'Changing one makes it worse.':'The signal still fits.':names+' could fit together.'
 const explanation=t.demo?'A larger resistance slows charging. Less capacitance speeds it up. Try restoring one part, then both.': 'One possible explanation for all '+v.rows.length+' readings. A fit cannot tell which parts are physically present.'
 const pager=(key,choices,index)=>choices.length>1?`<div class="fr-paging">${btn('fx:'+key+':'+(index-1),'Previous','left','dg-out',index===0)}<span>${index+1} of ${choices.length} ${key==='choosePair'?'pairs':'tones'}</span>${btn('fx:'+key+':'+(index+1),'Next','right','dg-out',index+1===choices.length)}</div>`:''
 const parts=refs.map((ref,i)=>{
    const p=fxPart(v,ref),part=si(hit.values[ref],fxUnit(p),4)
    const holes=[1,2].map(n=>w.plan.map[ref+'.'+n]).filter(Boolean)
    return `<div><b>${esc(ref)}</b><span>Possible ${esc(part)} · Marked ${esc(partValue(p))}</span>${holes.length===2?btn('fx:locatePair:'+i,holes.join(' · '),'pin','dg-out',false,'Locate '+ref+' on the plan'):''}</div>`
 }).join('')
 const check=refs.find(ref=>ref===hit.independent&&!v.skip.includes('part/'+ref))||refs.find(ref=>!v.rows.some(r=>r.part===ref)&&!v.skip.includes('part/'+ref))
 const next=check?'An independent '+check+' reading could challenge this example. Compare '+si(hit.values[check],fxUnit(fxPart(v,check)),4)+' with its marking of '+partValue(fxPart(v,check))+'.':'Review both part readings and the wiring independently.'
 return open+lead(title,explanation)+`<div class="pr-parts">${parts}</div>
 ${pager('choosePair',s.examples,t.index)}
 <h3>Restore marked values in the model</h3>
 <div class="fr-options" role="group" aria-label="Restore marked values">${controls(0,'Neither')}${controls(1,refs[0])}${controls(2,refs[1])}${controls(3,'Both')}</div>
 <p class="pr-summary ${harm?'fx-check':'fr-ok'}">${harm?harm+' of '+result.checks.length+' signals outside the design range.':'All '+result.checks.length+' signals inside the modeled ranges.'} Component values need a separate check.</p>
 ${ac.length?followPlot(v,{result,curve:t.signal,paired:true}):pairs(result.checks.map(r=>[fxName(r.before),fxValue(v,r.after)]))}
 <p>${esc(next)}</p>${intro}${footer}</div>`
}
