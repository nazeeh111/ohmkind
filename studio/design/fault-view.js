function fxLink(ctx){
 const {w,facts:f}=ctx
 if(!ctx.planned||ctx.waiting||f.current&&(!f.matched||!f.full||!f.timed&&f.finding!=='healthy'))return ''
 try{fxParts(w.d)}catch{return ''}
 return btn('fx:open','Find the fault','aperture','dg-out')
}
const fxPart=(v,id)=>v.bank.parts.find(p=>p.ref===id)
const fxName=r=>r.part?r.part+(r.source?' · '+r.route:' value'):r.node+' · '+(r.hz?si(r.hz,'Hz',4):'DC')
function fxValue(v,r){
 if(r.part)return si((r.low+r.high)/2,fxUnit(fxPart(v,r.part)),4)
 if(!r.hz)return si(r.volts,'V',4)
 return round(20*Math.log10(Math.max(1e-12,r.volts/v.bank.src.value)),2)+' dB  /  '+round(r.deg,1)+'°'
}
function fxSaved(v){
 const {answer:a,rows,repair}=v
 return `<ol class="fx-trail">${rows.map((original,i)=>{
    const test=repair?.repeat[i],r=test?.reading||original
    return `<li class="${test?test.inBand?'good':'fx-check':a.revisit.includes(i)?'fx-check':''}"><small>${test?test.fit==='unsuitable'?'Review':test.inBand?'Pass':'Fail':i+1}</small><b>${esc(fxName(r))}</b><span>${esc(fxValue(v,r))}</span></li>`}).join('')}</ol>`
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
 return `<div class="fx-expect">${line(part?'Possible '+c.part+' readings':'Possible '+(c.hz?'amplitudes':'voltages')+' at '+c.node,'axis')}
 ${data.map((vals,j)=>{
    const merged=[]
    for(const [a,b] of vals.sort((a,b)=>a[0]-b[0])){
       const m=merged.at(-1)
       if(m&&m[1]>=a)m[1]=Math.max(b,m[1])
       else merged.push([a,b])
    }
    const name=g[j].ref||'As drawn'
    const desc=merged.map(([a,b])=>fmt(a)+' to '+fmt(b)).join(' or ')
    return `<div class="fx-range" role="img" aria-label="${quote(name+', '+desc)}" title="${quote(desc)}"><b>${g[j].ref?'If ':''}${esc(name)}</b><span>${merged.map(([a,b])=>`<i style="left:${x(a)}%;width:${x(b)-x(a)}%"></i>`).join('')}</span></div>`
 }).join('')}
 <div class="fx-range"><b></b><div><span>${fmt(l)}</span><span>${fmt(h)}</span></div></div>
 <p>${c.apart.length?(c.hz?'Gain and phase can tell apart ':'This can tell apart ')+c.apart.map(pair=>pair.map(i=>esc(g[i].ref||'As drawn')).join(' from ')).join(', '):'These bands overlap. The reading may still narrow the values.'}</p></div>`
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
 if(v.review&&!v.example)return ['Review line '+v.review.line+' · '+v.review.point,v.review.detail]
 if(s&&!s.covered)return ['Check the receiver first.','A repeated reading falls outside the modeled limits for this receiver. A repair is inconclusive.']
 if(s&&!s.demonstrated)return ['No failure to verify.','All original checks already allowed normal behavior. The output alone may never reveal a change on another branch. A separate value can help.']
 if(s)return [s.pass?s.responseFailed?'The signal is back.':'The earlier checks now pass.':'The fault is still here.',
    'Replacing '+s.ref+' in the simulation passed '+s.repeat.filter(t=>t.inBand).length+' of '+r.length+' earlier readings and '+Object.values(s.checks).filter(t=>t.pass).length+' of 4 response checks. The original design is unchanged.']
 if(v.pairResult?.examples.length&&g.length===1&&!v.example)return [g[0].ref?g[0].ref+' fits under the one-change assumption.':'The design still fits.','A two-part example also fits. Compare the alternatives before deciding which value to check.']
 if(!g.length)return ['These readings disagree.',a.revisit.length?'Check '+(a.revisit.length===1?'line ':'lines ')+a.revisit.map(i=>i+1).join(', ')+'. Leaving one out restores a possible fit. Check units and revision before editing.':'One changed value cannot explain this set. Check the wiring, load model and whether more than one thing changed.']
 if(g.length===1){
    if(!g[0].ref)return ['The design still fits.','These readings fit ordinary part variation. They cannot rule out every wiring or contact problem.']
    const p=fxPart(v,g[0].ref)
    return [p.ref+' is the only match if one part changed.','The plan calls for '+partValue(p)+'. '+(v.example?'Try that value and repeat every check.':'Confirm its value independently. An extra path can imitate a changed part.')]
 }
 if(!c)return ['No clear split yet.','The available readings overlap. Check for a hidden path or bring back an unavailable point.']
 const names=g.map(t=>t.ref||'ordinary variation')
 const why=c.worst<g.length?c.worst===1?'One more reading can separate them.':'This narrows the list to '+c.worst+' or fewer.':'This may narrow the range without identifying a single part.'
 return [c.part?'Check '+c.part+' separately.':v.example&&!v.custom&&c.node==='mid'?'Test between the stages.':'Check '+c.node+(c.hz?' at '+si(c.hz,'Hz',4):' at DC')+'.',
    (c.part?'Signals alone can’t separate the remaining possibilities. ':'')+
    (c.part?'':v.example&&!v.custom&&c.node==='mid'?'The point marked mid joins the two filters. In the simulation, check it at '+(c.hz?si(c.hz,'Hz',4):'DC')+'. ':g.length<=3?names.slice(0,-1).join(', ')+' and '+names.at(-1)+' all fit. ':'Several explanations fit. ')+why]
}
function fxEntry(v){
 const b=v.bank,t=v.form,c=v.assumed?null:v.probing?.choice||v.answer?.choice,hz=t.mode==='ac'||t.mode==='volts',part=t.mode==='part'
 const edit=(k,title,example,decimal=true)=>`<label>${esc(title)}${inp('fx-'+k,title,t[k]||'','placeholder="'+quote(example)+'" maxlength="36"'+(decimal?' inputmode="decimal"':''))}</label>`
 const unit=part?fxUnit(fxPart(v,t.id)):null
 const points=part?passives(b.d).map(p=>[p.ref,p.ref+' · '+partValue(p)]):b.nodes.map(n=>[n,n])
 return `<div class="fx-enter">
 ${lead('What did you record?',v.assumed?'Use an independent record. This reading will be checked against every possible connection.':c?'The suggested point is filled in. You can choose another if you have a different reading.':'Use saved readings from the same circuit and receiver. You can also try a simulated fault on this design.')}
 <div class="fx-fields"><label>Type of reading${sel('fx:mode','Reading type',t.mode,[['ac','AC gain and phase'],['volts','AC amplitude and phase'],['dc','DC voltage'],['part','Independent part value']])}</label>
 <label>${part?'Part':'Signal point'}${sel(part?'fx:id':'fx:node',part?'Part':'Signal point',part?t.id:t.node,points)}</label>
 ${hz?edit('hz','Frequency (Hz)','100 or 3 kHz',false):''}
 ${edit('level',part?'Value ('+unit+')':t.mode==='ac'?'Gain (dB)':hz?'Peak voltage (V)':'Voltage (V)',part?'Include the prefix':t.mode==='ac'?'−6 dB':'0.5 or 500 mV',false)}
 ${hz?edit('phase','Phase (°)','−58',false):''}</div>
 <p>${part?'Only use an independent value. Examples include 10kΩ, 100nF and 10mH. Do not measure impedance on a connected board.':hz?'Compare with the '+si(b.src.value,'V')+' input. Use a minus sign when the output lags.'+(t.mode==='volts'?' Enter the peak, such as 0.5 V or 500 mV.':''):'Use the steady voltage relative to the return.'}</p>
 ${v.error?`<p class="fx-check" role="alert">${esc(v.error)}</p>`:''}
 <div class="dg-actions">${btn('fx:add','Add reading','right','dg-primary')}${v.assumed?'':btn('fx:list',v.rows.length?'Edit list':'Paste readings','edit','dg-out')+btn('tone:open','Read two waveforms','graph','dg-out')}
 ${v.rows.length?btn('fx:cancel','Cancel','','dg-out'):btn('fx:practice','Try a mystery here','aperture','dg-out')}</div>
 ${v.rows.length?fxSaved(v):''}</div>`
}
function fxFields(v){
 const c=v.answer?.choice
 v.list=false;v.edit=true;v.error=''
 v.form={mode:c?.part?'part':c?.hz===0?'dc':'ac',hz:c?.hz||100,node:c?.node||v.bank.d.out,id:c?.part||passives(v.bank.d)[0].ref}
}
// Keep the saved format numeric. Only normalize unambiguous suffixes
// on individual form fields, never raw CSV columns or a component value.
function fxScalar(text,mode){
 const plain=String(text??'').trim().replaceAll('−','-')
 const match=plain.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([^\d\s]*)$/i)
 const units={hz:{Hz:1,kHz:1000},ac:{dB:1},volts:{V:1,mV:.001,uV:1e-6,'µV':1e-6,'μV':1e-6},phase:{'°':1,deg:1}}
 const scales=units[mode]
 if(!match||match[2]&&!Object.hasOwn(scales,match[2]))throw Error('Use '+Object.keys(scales).join(', ')+' or a number in the labeled units.')
 if(!match[2])return plain
 const n=Number(match[1])*scales[match[2]]
 requireBG(finite(n)&&!(n===0&&Number(match[1])!==0),'Value out of range.')
 return String(n)
}
function fxAdd(v){
 const t=v.form,level=(t.level||'').trim()
 const data=t.mode==='part'?['part',t.id,level]:t.mode==='dc'?['dc',t.node,level]:
    [t.mode,t.node,t.hz,level,t.phase||'']
 if(!level||/[\r\n,]/.test(level)||data.some(d=>/[\r\n,]/.test(d))){v.error='Enter a single value. Use a dot for decimals.';return false}
 if(t.mode!=='part'){
    if(t.mode==='dc')data[2]=fxScalar(level,'volts')
    else{
       data[2]=fxScalar(t.hz,'hz')
       data[3]=fxScalar(level,t.mode)
       data[4]=fxScalar(t.phase,'phase')
    }
 }
 const line=data.join(',').replace(/−/g,'-')
 v.notes=[v.saved||'',line].filter(Boolean).join('\n')
 return true
}
function fxNear(v,c){
 if(!c)return ''
 const w=v.board
 const pins=c.part?pinsOf(fxPart(v,c.part)):w.plan.keys.filter(k=>netAtE(w,k)===c.node)
 const observed=v.record&&measuredCircuit(w)
 return `<p class="fx-near">${observed?'Recorded':'Plan'} · ${pins.map(k=>esc(k+' at '+(observed?observed.pins.get(k)?.site||'?':w.plan.map[k]))).join(' · ')}</p>`
}
function fxNotes(v){
 const b=v.bank,p=passives(b.d)[0]
 return `<div class="fx-enter">
 ${lead('What did you record?','Paste readings from the same circuit and receiver. This is a separate calculation. It cannot create an inspection or release power.')}
 <p>Signal points · ${esc(b.nodes.join(', '))}<br>Parts · ${esc(passives(b.d).map(p=>p.ref).join(', '))}</p>
 <label for="fxNotes">One reading per line</label>
 <textarea data-field="fxNotes" id="fxNotes" rows="5" spellcheck="false" maxlength="4096" placeholder="${quote('ac,'+b.d.out+',100,-6,-58')}">${esc(v.notes)}</textarea>
 ${v.error?`<p role="alert" class="fx-check">${esc(v.error)}</p>`:''}
 <div class="dg-actions">${btn('fx:read','Compare readings','right','dg-primary')}${!v.rows.length&&!v.notes.trim()?btn('fx:form','One reading','left','dg-out'):''}${v.rows.length?btn('fx:cancel','Cancel','','dg-out'):''}</div>
 ${pairs([['AC · Hz, gain in dB, angle in degrees','ac,'+b.d.out+',100,-6,-58'],['DC · volts','dc,'+b.d.out+',0.62'],['Independent part value','part,'+p.ref+','+p.value]])}
 <p>Examples only. AC gain and phase refer to the fixed ${si(b.src.value,'V')} source. A part value must come from an independent check, never a guess from this trace. Use ${esc(fxUnit(p))} for ${esc(p.ref)}. Do not test a connected circuit for impedance.</p></div>`
}
function fxAssumptions(v){
 const {load:t}=v.bank,a=v.answer
 const labels={impedance:'High impedance',level:'Weak signal',loading:'Excess load',unbounded:'Uncertain response',overlap:'Too much overlap',excluded:'Unavailable'}
 return `<details><summary>What can this search tell me?</summary>
 <p>One resistor, capacitor or inductor can be between a tenth and ten times its marked value. The other parts may vary within tolerance. The connections, source and receiver must be the same throughout. A match still needs confirmation. Parallel paths can be indistinguishable.</p>
 <p>Each strip adds ${si(t.stray,'F')} and ${si(t.series,'Ω')} in series with a ${si(t.rin,'Ω')} / ${si(t.cin,'F')} receiver. Allow 20 mV at DC, a joint AC error around 0.5 dB and 5° plus 0.1 mV, and ±5% of a typed value. Saved sweeps retain their own uncertainty.</p>
 <p>Prefer a point below 100 kΩ with limited modeled loading. Compare the worst number left, then how many pairs two checks can separate. Only consider a separate part reading when signals run out. Review saved values only. No instrument is driven.</p>
 ${a?pairs(Object.entries(a.skips).map(([k,n])=>[labels[k],n]).concat(a.choice?.screen?[['Source impedance bound',si(a.choice.screen.ohms,'Ω')],['Modeled disturbance bound',si(a.choice.screen.volts,'V')]]:[])):''}</details>`
}
function fxProofDiagram(p,alt,replaced){
 const ink='#284f4b',color='#ac5623',unit=({R:'Ω',C:'F',L:'H'})[p.kind]
 const g=new Canvas(302)
 const symbol=(x,y,v,ref,c)=>{
    g.rect(x-55,y-24,110,48,'#fcfcfa',8,c,1.5)
    g.mid(x,y-3,ref,14,c,660,true)
    g.mid(x,y+15,si(v,unit,4),14,c,560,true)
 }
 if(alt&&p.parallel){
    for(const x of [43,259]){
       g.line(x===43?18:284,65,x,65,ink,2.5)
       g.line(x,31,x,99,ink,2.5)
       g.circle(x,65,4,ink)
    }
    for(const y of [31,99])g.line(43,y,259,y,ink,2.5)
 }else g.line(18,65,284,65,ink,2.5)
 for(const x of [18,284])g.circle(x,65,5,ink)
 symbol(alt&&!p.parallel?79:151,alt&&p.parallel?31:65,alt||replaced?p.nominal:p.value,p.ref,ink)
 if(alt)symbol(p.parallel?151:223,p.parallel?99:65,p.extra,'Extra '+p.kind,color)
 return `<div class="fx-sketch" aria-hidden="true">${stage(g,302,130,alt?'extra':'alone')}</div>`
}
function fxTheory(v){
 const t=v.theory,p=t.fit,back=btn('fx:back','Back to readings','left','dg-out')
 if(!p)return `<div class="fx-advice" tabindex="-1">${lead('No example found for '+t.ref,'This check varies one value while keeping its neighbors fixed. A lack of examples cannot rule out hidden paths.')}${back}</div>`
 const {strongest:q,ref,kind,direct}=p,u=({R:'Ω',C:'F',L:'H'})[kind],after=t.after
 const show=z=>q.hz?si(fxMag(z),'V',4)+' · '+round(Math.atan2(z[1],z[0])*180/Math.PI,1)+'°':si(z[0],'V',4)
 const phrase=direct==='different'?'The independent value you entered rules out B.':direct==='both'?'Even the independent reading covers both values.':'An independent value for '+ref+' could help tell these apart.'
 const changed=q.gap>1e-6,alt=p.parallel?'parallel':'series'
 const title=after?changed?'Only one signal changes.':'Even this change is hard to see.':'Two circuits, the same signal.'
 return `<div class="fx-advice" tabindex="-1">${lead(title,after?'A returns to the design value. B still has the extra component. These are simulated responses.':
    'One explanation is a changed '+ref+'. Another is the marked value with an extra component in '+alt+'. Both connect “'+p.terminals.join('” to “')+'”.')}
 <div class="fx-twins">${[false,true].map(b=>`<div>
 ${line(b?'B · Extra component':'A · '+(after?'New':'Changed')+' part')}
 ${fxProofDiagram(p,b,after)}
 <p>${esc(ref)} · ${si(b||after?p.nominal:p.value,u,4)}${b?' + '+si(p.extra,u,4)+' in '+alt:''}</p>
 <b>${esc(show(b?q.two:after?q.after:q.one))}</b></div>`).join('')}</div>
 <p>${esc(fxName(q))} · ${p.peak<1e-9?'Before replacement, both models agree to within 1 nV at all '+p.count+' points.':'Maximum difference before replacement · '+si(p.peak,'V',3)+' across '+p.count+' points.'} ${esc(phrase)}</p>
 <div class="dg-actions">${btn('fx:swap',after?'Undo comparison':'Replace '+ref+' in both','repair','dg-primary')}${back}${btn('fx:export','Save both models','save','dg-out')}</div>
 <details><summary>Why are the signals identical?</summary>
 <p>Both networks have the same ideal impedance at their terminals. All receivers stay in place. The extra component is an illustration, with no added stray load at an internal join. Neighbor values are fixed for this fit. ${p.dcReduction?'At DC the pair is reduced to an ideal '+p.dcReduction+'.':''} This cannot verify a physical repair or prove which circuit you have.</p>
 <p>Simulated only. Leave the board disconnected and unpowered. No impedance stimulus is authorized.</p></details></div>`
}
function fxPanel(u){
 const v=fxSession(u)
 if(!v)return lead('Readings expired','Open the updated circuit before comparing again.')
 const {bank:b,answer:a,example:e,rows:r,record,repair:s}=v,manual=!record&&!e
 if(v.assumed)return v.edit?fxEntry(v):jointPanel(v)
 if(v.review&&!v.edit&&!v.tone&&!v.follow&&!e){
    return `<div class="fx-advice fr-panel" tabindex="-1">${lead(...fxAdvice(v))}
    <p>Keep the circuit disconnected. Check the units, receiver and saved signal point before drawing a conclusion. All readings are still here.</p>
    <div class="dg-actions">${manual?btn('fx:blocked','Review this line','edit','dg-primary'):''}${btn('fx:export','Save for review','save','dg-out')}</div>
    ${fxSaved(v)}</div>`
 }
 if(v.duo)return pairPanel(v)
 if(v.tone)return toneShow(v)
 if(v.follow)return followNotes(v)
 if(v.theory)return fxTheory(v)
 if(v.edit)return (v.list?fxNotes(v):fxEntry(v))+fxAssumptions(v)
 const {choice:c,groups:g}=a,[title,copy]=fxAdvice(v)
 const focus=c?.part||(g.length===1?g[0].ref:'')
 const diagram=pathDiagram(b.d,focus,c?.node,false,u.narrow,'search')
 const primary=e?s?.pass?btn('fx:again','Next mystery','right','dg-primary'):c?
    btn('fx:next',c.part?'Reveal '+c.part+' value':'Reveal reading','aperture','dg-primary'):a.status==='isolated'?
    btn('fx:try:0','Try replacing '+focus,'repair','dg-primary'):btn('fx:again','Next mystery','right','dg-primary'):
    manual?btn('fx:edit',c?'Add a reading':'Review readings','edit','dg-primary'):v.split?btn('split:open','See a hidden path','patch','dg-primary'):''
 const candidates=g.map(({ref,ranges},i)=>{
    const p=fxPart(v,ref),fmt=n=>si(n,fxUnit(p))
    return `<div class="fx-part"><div><b>${esc(ref||'As drawn')}</b>
       <span>${p?esc(ranges.map(([l,h])=>fmt(l)+' – '+fmt(h)).join(' or ')):'Every part within tolerance'}</span></div>
       ${p?mini('fx:locate:'+i,'pin','Show '+ref+' on the board','dg-out'):''}</div>`
 }).join('')
 const label=e?'Simulation · Find one changed part':manual?v.generated?'Example · Unverified':'Your notes · Unverified':record.origin==='simulated'?'Simulated recording':'Imported recording'
 const scale=`<div class="fx-meta"><span>${label}</span><b>${r.length} ${r.length===1?'reading':'readings'} · ${g.length} ${g.length===1?'possibility':'possibilities'}</b></div>`
 return `${scale}<div class="fx-grid"><div>
 <div class="fx-advice" tabindex="-1"><h2>${esc(title)}</h2>${!s&&g.length&&v.removed.length?`<p class="fx-near">${esc(fxName(r.at(-1))+' rules out '+v.removed.join(', ')+'.')}</p>`:''}<p>${esc(copy)}</p>${s?'':fxNear(v,c)}
 <div class="dg-actions">${primary}${manual?btn('fx:overview','Plan next readings','axis','dg-out'):''}${manual?btn('fx:after',v.followDraft?'Continue recheck':'Compare a repair','repair','dg-out'):''}${c?btn('fx:skip',c.part?'No part reading':'Point unavailable','','dg-out'):''}
 ${v.skip.length?btn('fx:restore','Restore points','reset'):''}</div></div>
 ${record?v.sweeps.length?(r.some(t=>t.part)?btn('fx:signals','Signals only','undo','dg-out fx-turn'):
    btn('fx:reuse',v.sweeps.length===1?'Include '+v.sweeps[0].part+' sweep':'Include saved sweeps','graph','dg-out fx-turn')):
    c?.part?`<p>No qualified sweep for ${esc(c.part)} in this record. Markings alone cannot settle it.</p>`:'':''}
 ${s?fxPlot(v):c?fxGuess(v):''}
 ${!s&&e&&r[0].hz?`<div class="fx-note"><div><span>Expected at ${esc(fxName(r[0]))}</span><b>${esc(fxValue(v,fxRead(b,r[0],b.d)))}</b></div><div><span>Recorded</span><b>${esc(fxValue(v,r[0]))}</b></div></div>`:''}
 ${manual&&passives(b.d).length>=2?btn('fx:pairs','Could two parts explain it?','graph','dg-out fx-turn'):''}
 ${a.status==='isolated'?btn('fx:challenge:0','What else could cause this?','help','dg-out fx-turn'):''}
 ${s?pairs(Object.entries(s.checks).map(([k,t])=>[checkLabelE[k],(s.earlier[k].pass?'Pass':'Fail')+' → '+(t.pass?'Pass':'Fail')])):''}
 ${e&&c?`<details><summary>Try a replacement first</summary><div class="dg-actions">${g.map((t,i)=>t.ref?btn('fx:try:'+i,'Try '+t.ref,'repair','dg-out'):'').join('')}</div></details>`:''}
 </div><div>
 ${diagram}
 ${g.length?line(s?'Before the test':'Still possible','patch')+candidates:''}
 ${line(s?'Readings after replacement':r.length===1?'First reading':'Readings so far','log')}${fxSaved(v)}
 ${!record&&r.length>1?btn('fx:undo','Undo last reading','undo','dg-out'):''}
 </div></div>
 ${fxAssumptions(v)}
 <div class="fx-bottom dg-actions">${btn('fx:export',manual?'Save notes and circuit':'Save analysis','save','dg-out')}${e?v.custom?btn('fx:notes','Back to my notes','left','dg-out'):btn('lab:open','Open my circuit','folder','dg-out'):''}<span>Model only · No hardware control</span></div>`
}
