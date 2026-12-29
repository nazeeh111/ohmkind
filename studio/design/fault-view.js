function fxLink(ctx){
 const {w,facts:f}=ctx
 if(!ctx.planned||ctx.waiting||f.current&&(!f.matched||!f.full||!f.timed&&f.finding!=='healthy'))return ''
 try{fxParts(w.d)}catch{return ''}
 return btn('fx:open','Find the fault','aperture','dg-out')
}
const fxPart=(v,id)=>v.bank.parts.find(p=>p.ref===id)
const fxName=r=>r.part?r.part+' value':r.node+' · '+(r.hz?si(r.hz,'Hz',4):'DC')
function fxValue(v,r){
 if(r.part)return si((r.low+r.high)/2,fxUnit(fxPart(v,r.part)),4)
 if(!r.hz)return si(r.volts,'V',4)
 return round(20*Math.log10(Math.max(1e-12,r.volts/v.bank.src.value)),2)+' dB  /  '+round(r.deg,1)+'°'
}
function fxSaved(v){
 const {answer:a,rows}=v
 return `<ol class="fx-trail">${rows.map((r,i)=>`<li class="${a.revisit.includes(i)?'fx-check':''}"><small>${i+1}</small><b>${esc(fxName(r))}</b><span>${esc(fxValue(v,r))}</span></li>`).join('')}</ol>`
}
function fxGuess(v){
 const {choice:c,groups:g}=v.answer
 const part=c.part&&fxPart(v,c.part),unit=part?fxUnit(part):'V'
 const data=c.bands.map(f=>f.map(({at,radius:r})=>{
    const mid=c.hz?fxMag(at):at[0]
    return [c.hz?Math.max(0,mid-r):mid-r,mid+r]
 }))
 const l=Math.min(...data.flat().map(p=>p[0])),h=Math.max(...data.flat().map(p=>p[1]))
 const x=t=>100*(t-l)/Math.max(h-l,1e-24)
 const fmt=t=>si(t,unit,3)
 return `<div class="fx-expect">${line('Possible '+(part?'meter readings':c.hz?'amplitudes':'voltages'),'axis')}
 ${data.map((vals,j)=>{
    const merged=[]
    for(const [a,b] of vals.sort((a,b)=>a[0]-b[0])){
       const m=merged.at(-1)
       if(m&&m[1]>=a)m[1]=Math.max(b,m[1])
       else merged.push([a,b])
    }
    const name=g[j].ref||'As drawn'
    const desc=merged.map(([a,b])=>fmt(a)+' to '+fmt(b)).join(' or ')
    return `<div class="fx-range" role="img" aria-label="${quote(name+', '+desc)}" title="${quote(desc)}"><b>${esc(name)}</b><span>${merged.map(([a,b])=>`<i style="left:${x(a)}%;width:${x(b)-x(a)}%"></i>`).join('')}</span></div>`
 }).join('')}
 <div class="fx-range"><b></b><div><span>${fmt(l)}</span><span>${fmt(h)}</span></div></div>
 <p>${c.apart.length?'Separated pairs'+(c.hz?' using both amplitude and phase':'')+' · '+c.apart.map(pair=>pair.map(i=>esc(g[i].ref||'As drawn')).join(' or ')).join(', '):'These bands overlap. The reading may still narrow the values.'}</p></div>`
}
function fxPlot(v){
 const {before,after,dt}=v.repair,steps=[before.step,after.step]
 const l=Math.min(...steps.flat(),0),h=Math.max(...steps.flat(),1e-12)
 return `<div class="fx-plot"><div>${line('Output after a step','graph')}<small>${si(h,'V')}</small></div>
 <svg viewBox="0 0 400 108" role="img" aria-label="Simulated output, dashed before and solid after the substitution">${steps.map((curve,j)=>`<polyline stroke="${j?'#7ce9c5':'#ffbf7b'}" stroke-width="2.6" fill="none" stroke-dasharray="${j?'none':'6 4'}" points="${curve.map((y,i)=>(4+i*392/59)+','+(4+100*(h-y)/(h-l))).join(' ')}"/>`).join('')}</svg>
 <div><small>${si(l,'V')}</small> <small>Before – – &nbsp; After ━</small><small>${si(60*dt,'s')}</small></div></div>`
}
function fxAdvice(v){
 const {answer:a,repair:s,rows:r}=v,c=a.choice,g=a.groups
 if(s)return [s.pass?'The signal is back.':'The fault is still here.',
    'Replacing '+s.ref+' in the simulation passed '+s.repeat.filter(t=>t.inBand).length+' of '+r.length+' earlier readings and '+Object.values(s.checks).filter(t=>t.pass).length+' of 4 response checks. The original design is unchanged.']
 if(!g.length)return ['These readings disagree.',a.revisit.length?'Check '+(a.revisit.length===1?'line ':'lines ')+a.revisit.map(i=>i+1).join(', ')+'. Leaving one out restores a possible fit. Check units and revision before editing.':'One changed value cannot explain this set. Check the wiring, load model and whether more than one thing changed.']
 if(g.length===1){
    if(!g[0].ref)return ['The design still fits.','These readings fit ordinary part variation. They cannot rule out every wiring or contact problem.']
    const p=fxPart(v,g[0].ref)
    return [p.ref+' is the only match left.','The plan calls for '+partValue(p)+'. '+(v.example?'Try that value and repeat every check.':'Confirm its value independently. An extra path can imitate a changed part.')]
 }
 if(!c)return ['No clear split yet.','The available readings overlap. Check for a hidden path or bring back an unavailable point.']
 const names=g.map(t=>t.ref||'ordinary variation')
 const why=c.worst<g.length?'At most '+c.worst+(c.worst===1?' explanation fits':' explanations fit')+' a new reading under these assumptions.':'This may narrow the range without identifying a single part.'
 return [c.part?'Check '+c.part+' separately.':'Look at '+c.node+(c.hz?' at '+si(c.hz,'Hz',4):' at DC')+'.',
    (c.part?'No accessible signal gives a clear split. A separate value for '+c.part+' adds new information. ':g.length<=3?names.slice(0,-1).join(', ')+' and '+names.at(-1)+' all fit. ':'Several explanations fit. ')+why]
}
function fxNotes(v){
 const b=v.bank,p=passives(b.d)[0]
 return `<div class="fx-enter">
 ${lead('What did you record?','Paste readings from the same circuit and receiver. This is a separate calculation. It cannot create an inspection or release power.')}
 <p>Signal points · ${esc(b.nodes.join(', '))}<br>Parts · ${esc(passives(b.d).map(p=>p.ref).join(', '))}</p>
 <label for="fxNotes">One reading per line</label>
 <textarea data-field="fxNotes" id="fxNotes" rows="5" spellcheck="false" maxlength="4096" placeholder="${quote('ac,'+b.d.out+',100,-6,-58')}">${esc(v.notes)}</textarea>
 ${v.error?`<p role="alert" class="fx-check">${esc(v.error)}</p>`:''}
 <div class="dg-actions">${btn('fx:read','Compare readings','right','dg-primary')}${v.rows.length?btn('fx:cancel','Cancel','','dg-out'):''}</div>
 ${pairs([['AC · Hz, gain in dB, angle in degrees','ac,'+b.d.out+',100,-6,-58'],['DC · volts','dc,'+b.d.out+',0.62'],['Independent part value','part,'+p.ref+','+p.value]])}
 <p>Examples only. AC gain and phase refer to the fixed ${si(b.src.value,'V')} source. A part value must come from an independent check, never a guess from this trace. Use ${esc(fxUnit(p))} for ${esc(p.ref)}. Do not test a connected circuit for impedance.</p></div>`
}
function fxAssumptions(v){
 const {load:t}=v.bank,a=v.answer
 const labels={impedance:'High impedance',level:'Weak signal',loading:'Excess load',unbounded:'Uncertain response',overlap:'Too much overlap',excluded:'Unavailable'}
 return `<details><summary>What can this search tell me?</summary>
 <p>One resistor, capacitor or inductor can be between a tenth and ten times its marked value. The other parts may vary within tolerance. The connections, source and receiver must be the same throughout. A match still needs confirmation. Parallel paths can be indistinguishable.</p>
 <p>Each strip adds ${si(t.stray,'F')} and ${si(t.series,'Ω')} in series with a ${si(t.rin,'Ω')} / ${si(t.cin,'F')} receiver. Allow 20 mV at DC, a joint AC error around 0.5 dB and 5° plus 0.1 mV, and ±5% of an independent part reading.</p>
 <p>Prefer a point below 100 kΩ with limited modeled loading. Compare the worst number left, then how many pairs two checks can separate. Only consider a separate part reading when signals run out. Review saved values only. No instrument is driven.</p>
 ${a?pairs(Object.entries(a.skips).map(([k,n])=>[labels[k],n]).concat(a.choice?.screen?[['Source impedance bound',si(a.choice.screen.ohms,'Ω')],['Modeled disturbance bound',si(a.choice.screen.volts,'V')]]:[])):''}</details>`
}
function fxPanel(u){
 const v=fxSession(u)
 if(!v)return lead('Readings expired','Open the updated circuit before comparing again.')
 const {bank:b,answer:a,example:e,rows:r,record,repair:s}=v,manual=!record&&!e
 if(v.edit)return fxNotes(v)+fxAssumptions(v)
 const {choice:c,groups:g}=a,[title,copy]=fxAdvice(v)
 const focus=c?.part||(g.length===1?g[0].ref:'')
 const diagram=pathDiagram(b.d,focus,c?.node,false,u.narrow,true)
 const primary=e?s?.pass?btn('fx:again','Next mystery','right','dg-primary'):c?
    btn('fx:next',c.part?'Reveal '+c.part+' value':'Reveal reading','aperture','dg-primary'):a.status==='isolated'?
    btn('fx:try:0','Try replacing '+focus,'repair','dg-primary'):btn('fx:again','Next mystery','right','dg-primary'):
    manual?btn('fx:edit','Edit readings','edit','dg-primary'):v.split?btn('split:open','See a hidden path','patch','dg-primary'):''
 const candidates=g.map(({ref,ranges},i)=>{
    const p=fxPart(v,ref),fmt=n=>si(n,fxUnit(p))
    return `<div class="fx-part"><div><b>${esc(ref||'As drawn')}</b>
       <span>${p?esc(ranges.map(([l,h])=>fmt(l)+' – '+fmt(h)).join(' or ')):'Every part within tolerance'}</span></div>
       ${p?mini('fx:locate:'+i,'pin','Show '+ref+' on the board','dg-out'):''}</div>`
 }).join('')
 const label=e?'Practice · Simulated':manual?'Your notes · Unverified':record.origin==='simulated'?'Simulated recording':'Imported recording'
 const scale=`<div class="fx-meta"><span>${label}</span><b>${r.length} ${r.length===1?'reading':'readings'} · ${g.length} left</b></div>`
 return `${scale}<div class="fx-grid"><div>
 <div class="fx-advice" tabindex="-1"><h2>${esc(title)}</h2><p>${esc(copy)}</p>
 <div class="dg-actions">${primary}${c?btn('fx:skip',c.part?'No part reading':'Point unavailable','','dg-out'):''}
 ${v.skip.length?btn('fx:restore','Restore points','reset'):''}</div></div>
 ${s?fxPlot(v):c?fxGuess(v):''}
 ${s?pairs(Object.entries(s.checks).map(([k,t])=>[checkLabelE[k],t.pass?'Pass':'Fail'])):''}
 ${e&&c?`<details><summary>Try a replacement first</summary><div class="dg-actions">${g.map((t,i)=>t.ref?btn('fx:try:'+i,'Try '+t.ref,'repair','dg-out'):'').join('')}</div></details>`:''}
 </div><div>
 ${diagram}
 ${g.length?line('Still possible','patch')+candidates:''}
 ${line(r.length===1?'First reading':'Readings so far','log')}${fxSaved(v)}
 ${!record&&r.length>1?btn('fx:undo','Undo last reading','undo','dg-out'):''}
 </div></div>
 ${fxAssumptions(v)}
 <div class="fx-bottom dg-actions">${btn('fx:export','Save analysis','save','dg-out')}${e?btn('lab:open','Open my circuit','folder','dg-out'):''}<span>Model only · No hardware control</span></div>`
}
