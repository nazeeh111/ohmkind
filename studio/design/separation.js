// Locate useful evidence in a pair of *simulations*. Never choose a new
// stimulus, change hardware settings, accept a repair or alter the record.
// Reuse the exact response bounds and allowances used for diagnosis.
function comparisonLoading(d,load){
 const parts=d.parts.filter(p=>p.tol>0),out=d.out
 const corners=2**parts.length
 const q={dcV:0,stepV:0,ohms:0,frequencies:tones.map(()=>true)}
 for(let mask=-1;mask<corners;mask++){
    const test=mask<0?d:withValues(d,Object.fromEntries(parts.map((p,i)=>[p.ref,p.value*(1+(mask>>i&1?1:-1)*p.tol)])))
    const m=mna(test.parts),pos=m.names.indexOf(out)
    const bare={m,targets:{[out]:pos},output:out}
    const tapped=loadedModel(test,load),index=tapped.m.names.indexOf(out),tap=tapped.targets[out]
    // factor() pivots in place. The transient still needs the untouched matrix.
    const dc=s=>factor(s.m.base.map(row=>row.slice()))(s.m.drive.slice())
    const expected=dc(bare)[pos],attached=dc(tapped)
    q.dcV=Math.max(q.dcV,Math.abs(expected-attached[index]),Math.abs(expected-attached[tap]))
    const drive=transitionD(bare,50e-6),sample=transitionD(tapped,50e-6,1024,true)
    for(let k=0;k<60;k++){
       const a=drive(1),b=sample(1)
       q.stepV=Math.max(q.stepV,Math.abs(a-b[index]),Math.abs(a-b[tap]))
    }
    const source=mna(test.parts.map(p=>p.kind==='V'?{...p,value:0}:p))
    source.drive[pos]=1
    q.ohms=Math.max(q.ohms,mod(ac(source,0)[pos]))
    for(const [i,r] of probeRows(test,load).entries()){
       q.ohms=Math.max(q.ohms,r.z)
       if(r.reason!=='inside')q.frequencies[i]=false
    }
 }
 requireBG([q.dcV,q.stepV,q.ohms].every(finite),'A modeled probe response is unavailable.')
 return q
}
function rangeGap(a,b,circular=false){
 // Translate the second interval to the nearest turn, then check the
 // gap. With either arc at least half a turn, do not choose a phase.
 const mid=x=>(x[0]+x[1])/2
 if(![...a,...b].every(finite)||a[0]>a[1]||b[0]>b[1])return null
 if(circular){
    if(a[1]-a[0]>=180||b[1]-b[0]>=180)return null
    const shift=360*Math.round((mid(a)-mid(b))/360)
    b=b.map(n=>n+shift)
 }
 return {original:a.slice(),proposed:b.slice(),gap:Math.max(b[0]-a[1],a[0]-b[1])}
}
function compareChecks(source,m){
 const base={...source.d,out:m.node},load=source.load
 const vs=base.parts.find(p=>p.kind==='V'),vary=base.parts.filter(p=>p.tol>0)
 const study={modelOnly:true,hardwarePermit:false,node:m.node,selected:null,reading:null}
 const stop=(reason,detail)=>({...study,reason,detail})
 if(vary.length>5||!vs||vs.value<=0||vs.tol>0||!canExplore(base))
    return stop('scope','Use one fixed input and up to five parts with tolerances.')
 const next=withValues(base,{[m.part.ref]:m.value})
 study.corners=2**vary.length
 try{
    const loads=[comparisonLoading(base,load),comparisonLoading(next,load)]
    const max=k=>Math.max(...loads.map(l=>l[k]))
    study.loading={dcVolts:max('dcV'),stepVolts:max('stepV'),sourceOhms:max('ohms'),
         frequencyIncluded:tones.map((_,i)=>loads.every(t=>t.frequencies[i]))}
    if(study.loading.sourceOhms>100000*(1+1e-10))
       return stop('impedance','The modeled source exceeds 100 kΩ in at least one sample. The receiver study stops there.')
    const [a,b]=[envelope(base,load),envelope(next,load)]
    const gainRef=20*Math.log10(vs.value)
    // Prefer a steady reading, then one step response, then a frequency
    // point. Compare margins only within a single physical quantity.
    const rows=[]
    for(const key of ['dc','step','db','phase']){
       const mode=key==='db'?'gain':key
       const row={mode,considered:a.bounds[key].length,eligible:0,separate:0,best:null}
       for(const [i,left] of a.bounds[key].entries()){
          if(key==='dc'?study.loading.dcVolts>.02:
             key==='step'?study.loading.stepVolts>.05*Math.abs(vs.value):
             !study.loading.frequencyIncluded[i]||key==='phase'&&(m.before.phase[i]===null||m.after.phase[i]===null))continue
          const adjust=values=>values.map(x=>x-(key==='db'?gainRef:0))
          const result=rangeGap(adjust(left),adjust(b.bounds[key][i]),key==='phase')
          if(!result)continue
          row.eligible++
          if(result.gap<=1e-10)continue
          row.separate++
          if(!row.best||result.gap>row.best.gap+1e-10){
             row.best={mode,index:i,...result,unit:key==='db'?'dB':key==='phase'?'°':'V',
                seconds:key==='step'?(i+1)*50e-6:null,hz:key==='db'||key==='phase'?tones[i]:null}
          }
       }
       rows.push(row)
    }
    study.checks=rows
    const first=rows.find(t=>t.best)
    if(!first)return rows.some(t=>t.eligible)?
       stop('overlap','The usable ranges overlap. These samples cannot reliably separate the values.'):
       stop('loading','Probe loading or low signal level rules out these samples.')
    return {...study,reason:'separated',selected:first.best}
 }catch{
    return stop('unresolved','The unprobed circuit or a tolerance limit could not be solved. No sample was chosen.')
 }
}
function recordedPoint(u,v,test){
 // Only an existing sample of the right circuit, output, load, clock and
 // revision can be displayed. A model of an internal tap is not a reading.
 if(!test||!v.source.recorded||v.from!=='bench'||!u.lab?.active)return null
 const q=currentLab(u)
 if(!q)return null
 const w=q.core.w
 if(w.waitingE||w.d.out!==v.m.node||v.source.binding!==exploreSource(u,'bench').binding||
    !captureMap(w)||w.report.model.dt!==50e-6)return null
 const key=test.mode==='gain'?'db':test.mode
 const raw=reportedE(w)
 let value=w.report.samples[key][test.index]
 if(key==='db')value-=20*Math.log10(w.d.parts.find(t=>t.kind==='V').value)
 if(!finite(value))return null
 const includes=([l,h])=>{
    const coordinate=key==='phase'?value+360*Math.round(((l+h)/2-value)/360):value
    return coordinate>=l&&coordinate<=h
 }
 return {origin:raw.origin,revision:w.rev,value,
   inOriginal:includes(test.original),inProposed:includes(test.proposed)}
}
function currentSeparation(u,v){
 if(!v.separation||!u||u.modal!=='experiment'||u.comparison!==v)return null
 let src
 try{src=exploreSource(u,v.from)}catch{return null}
 if(src.binding!==v.source.binding)return null
 const reading=recordedPoint(u,v,v.separation.selected)
 return {...v.separation,reading}
}
function showCheck(v){
 const report=compareChecks(v.source,v.m)
 v.separation=report
 if(report.selected&&report.selected.mode!=='dc'){
    v.mode=report.selected.mode;v.index=report.selected.index
 }
}

const checkNames={dc:'Steady voltage',step:'Step',gain:'Gain',phase:'Phase'}
function checkTime(p){
 return p.mode==='dc'?checkNames.dc:checkNames[p.mode]+' at '+(p.mode==='step'?si(p.seconds,'s',3):si(p.hz,'Hz',3))
}
function checkValue(n,p){
 if(p.unit==='V')return si(n,'V',4)
 return Number(n.toPrecision(4))+(p.unit==='°'?'°':' dB')
}
function rangeBands(p){
 const rows=[['Original',p.original],['Proposed',p.proposed]]
 const lo=Math.min(p.original[0],p.proposed[0]),hi=Math.max(p.original[1],p.proposed[1])
 return `<div class="cg-bands">${rows.map(([name,[a,b]])=>`<div>
    <span>${name}</span><span>${esc(checkValue(a,p))} to ${esc(checkValue(b,p))}</span>
    <i aria-hidden="true"><b style="left:${(a-lo)/(hi-lo)*100}%;width:${(b-a)/(hi-lo)*100}%"></b></i>
 </div>`).join('')}</div>`
}
function separatedPanel(u,v){
 const t=currentSeparation(u,v)
 if(!t){
    return `<div class="cg-prompt"><p class="cp-teach" role="status">${esc(experimentExplanation(v))}</p>
       ${btn('compare:separate','Find a clear sample','aperture','dg-out cg-find')}</div>`
 }
 const p=t.selected,r=t.reading
 const counts=t.checks?.map(row=>[checkNames[row.mode],row.separate+' clear · '+row.eligible+' of '+row.considered+' usable'])
 const line1=p?checkTime(p)+' · '+checkValue(p.gap,p)+' gap':'No clear sample'
 const words=p?({
    dc:'The steady readings separate. The graph above still shows the selected response.',
    step:'A steady reading cannot separate these models here. This is the widest gap in the usable step samples.',
    gain:'The earlier checks are inconclusive or unavailable. The signal strengths separate here.',
    phase:'The levels alone do not give a usable distinction. The signal timing can.'
 })[p.mode]:t.detail
 const call=r?`<p class="cg-record">${r.origin==='simulated'?'Simulated':'Imported'} reading · r${r.revision} · ${esc(checkValue(r.value,p))}. It falls in ${r.inOriginal?'the original range':r.inProposed?'the proposed range':'neither range'}. One point cannot identify a part.</p>`:''
 return `<div class="cg-answer" tabindex="-1" role="region" aria-label="Sample comparison">
   <div class="cg-head"><strong>${esc(line1)}</strong>${mini('compare:unpick','x','Hide sample comparison')}</div>
   ${p?rangeBands(p):''}
   <p>${esc(words)}</p>${call}
   <details><summary>How the ranges were checked</summary>
     <p>Predictions only. BenchGuide looks at DC, then step, gain and phase. It keeps the widest gap in the first usable check with separate ranges. It never drives an instrument.</p>
     ${counts?pairs(counts):''}
     ${t.loading?pairs([['Peak DC loading',si(t.loading.dcVolts,'V')],['Peak step loading',si(t.loading.stepVolts,'V')],['Highest source impedance',si(t.loading.sourceOhms,'Ω')]]):''}
     ${t.corners?`<p>Each model uses its nominal values and ${t.corners} tolerance combinations. Ranges include ±20 mV for DC, ±5% of the input for steps, ±0.5 dB for gain and ±5° for phase. The comparison checks loading at the circuit and the receiver input. Intermediate values, noise and the real instrument may differ.</p>`:''}
     <p>A reading appears only for a compatible current record of this output. Review contact, identity and the complete response separately.</p>
   </details>
 </div>`
}
