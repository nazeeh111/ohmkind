// Passive component analysis. A practice sweep is generated only for a
// simulation. A recording must carry its own calibrated sweep on this route.
// The estimator receives the background network and raw ratios, not the
// target value, identifier or type. Compare with the design only afterwards.
const meterLabel={R:'Resistance',C:'Capacitance',L:'Inductance'}
const meterUnits={R:'Ω',C:'F',L:'H'}
function meterParts(w){return w.d.parts.filter(p=>Object.hasOwn(meterLabel,p.kind))}
function meterTarget(w){
 const items=meterParts(w)
 return items.find(p=>p.ref===pinName(w.selected))||items.find(p=>p.kind==='C')||items[0]
}
function meterResult(q,ref){
 const {w,raw,facts,waiting}=assessedLab(q)
 const withheld=reason=>({status:'withheld',reason,ref,revision:w.rev})
 if(waiting||!facts.current||!raw)return withheld('Inspect this revision before comparing impedance.')
 const p=meterParts(w).find(v=>v.ref===ref)
 if(!p)return withheld('Choose a resistor, capacitor or inductor.')
 if(!coldEvidence(raw.cold,w.rev))return withheld('The record lacks evidence for isolation, source removal, discharge, rebound or inactive stimuli.')
 if(!facts.full||!facts.matched||['short','possible-short','wiring','polarity','contact'].includes(facts.finding))
    return withheld('Resolve missing leads, contact, wiring and polarity before interpreting impedance.')
 if(w.d.parts.some(v=>v.kind==='E')||raw.bodies.some(v=>v.kind==='E'))
    return withheld('An active stage is connected. The model cannot predict its impedance with power removed.')
 const pins=pinsOf(p),sites=pins.map(k=>w.report.graph.leads[k])
 if(sites.length!==2||!sites.every(h=>sockets.includes(h)))return withheld('Two resolved, distinct terminals are needed.')
 const route=sites.join('–')
 let record,verified=false
 try{
    if(w.readOnly){
       const body=raw.bodies.find(b=>b.ends.join('–')===route)
       if(!body?.sweep||body.source!=='sweep')return withheld('This inspection contains no calibrated sweep for '+ref+'. A value read from a label or inferred from a waveform cannot replace it.')
       record=body.sweep
       // Re-run the D evidence reducer, including its independent network,
       // fixture, board sequence and same-route tests. Do not trust a report
       // that merely claims a successful measurement.
       const reduced=measureD(raw)
       verified=finite(reduced.readings[body.ref])&&body.kind===p.kind&&
          record.fixture===raw.fixture&&record.boardSeq===raw.frames.at(-1).seq&&record.origin===raw.origin
    }else{
       if(raw.origin!=='simulated')return withheld('Only a practice circuit can generate a simulated sweep.')
       record=practiceSweep(w,ref)
       record.reboundChecked=raw.cold.reboundChecked
       record.stimuliDisconnected=raw.cold.stimuliDisconnected
       verified=true
    }
    if(record.revision!==w.rev||record.route!==route)return withheld('Check the revision and both terminals of the sweep.')
    const {network,samples,port,uncertainty,isolated,deenergized,discharged,sourceRemoved,
       returnVerified,passive,reboundChecked,stimuliDisconnected}=record
    const input={network,samples,port,route,uncertainty,isolated,deenergized,discharged,sourceRemoved,
       returnVerified,passive,reboundChecked,stimuliDisconnected}
    const result=identifyD(input)
    if(result.status!=='identified')return {status:'ambiguous',reason:result.reason,ref,revision:w.rev}
    if(!verified)return withheld('The supplied sweep could not be linked to the component, fixture, neighboring parts and board revision.')
    const estimates=result.data.map(({hz,terminal,corrected,relative})=>({
       hz,terminal,corrected,terminalMagnitude:mod(terminal),correctedMagnitude:mod(corrected),relative
    }))
    const delta=result.kind===p.kind?result.value/p.value-1:null
    const limit=p.tol,range=[result.value*(1-result.bound),result.value*(1+result.bound)]
    const lo=p.value*(1-limit),hi=p.value*(1+limit)
    const decision=delta==null?'Different type':range[0]>hi||range[1]<lo?'Outside design tolerance':
       range[0]>=lo&&range[1]<=hi?'Within design tolerance':'Overlaps a tolerance limit'
    return {status:'identified',ref,revision:w.rev,origin:raw.origin,route,port,estimated:result.kind,
       value:result.value,range,bound:result.bound,error:result.error,estimates,
       expected:p.value,expectedKind:p.kind,limit,decision,delta,network:network.map(b=>b.ref),hardwareVerified:false}
 }catch(err){return withheld(err.message||'This record cannot support a measurement.')}
}
function readMeter(q,ref){
 const w=q.core.w
 const report=meterResult(q,ref)
 q.meter={w,ref,rev:w.rev,raw:reportedE(w),report}
 return report
}
function currentMeter(q){
 const m=q.meter,w=q.core.w
 if(!m||m.w!==w||w.waitingE||m.rev!==w.rev||!reportedE(w)||m.raw!==reportedE(w)||m.ref!==meterTarget(w)?.ref)return null
 return m.report
}
function meterDownload(q){
 const cached=currentMeter(q)
 requireBG(cached?.status==='identified','A current, unambiguous sweep is required.')
 const report=meterResult(q,cached.ref)
 requireBG(same(report,cached),'The readings changed. Recheck this part.')
 return {filename:'benchguide-'+cached.ref+'-r'+cached.revision+'-impedance.json',mime:'application/json',
   body:JSON.stringify({format:'BenchGuide-impedance-report-1',scope:'Analysis only. This file cannot verify a board.',...report},null,2)+'\n'}
}
function meterTable(r){
 const top=Math.max(...r.estimates.flatMap(row=>[row.terminalMagnitude,row.correctedMagnitude]))
 const bar=(value,c)=>`<span style="width:${Math.max(.6,100*value/top)}%;background:${c}"></span>`
 return `<div class="mt-plots">
   <div class="mt-row mt-first"><span>Frequency</span><span>At the pins</span><span>Part alone</span></div>
   ${r.estimates.map(z=>`<div class="mt-row"><strong>${esc(si(z.hz,'Hz'))}</strong>
    <div>${esc(si(z.terminalMagnitude,'Ω',4))}${bar(z.terminalMagnitude,'#b198ee')}</div>
    <div>${esc(si(z.correctedMagnitude,'Ω',4))}${bar(z.correctedMagnitude,green)}</div></div>`).join('')}
   </div>`
}
function testerSheet(ctx){
 const {w,q,facts,waiting}=ctx
 if(waiting)return pendingSheet(ctx)
 if(!facts.current)return absentSheet(ctx)
 const picked=meterTarget(w),r=currentMeter(q)
 if(!picked)return `<div class="lb-empty">${lead('No passive parts','Choose a circuit with a resistor, capacitor or inductor.')}</div>`
 const ge=w.report.graph.leads,route=pinsOf(picked).map(k=>ge[k]||'?').join(' → ')
 const unit=meterUnits[picked.kind]
 const header=`${bar(lead('Component tester',w.readOnly?'Inspect a calibrated sweep supplied with the record.':'Explore what can be identified without removing a simulated part.'),btn('lab:tab:Inspect','Show leads','grid','dg-out'))}
   <div class="mt-choose">${meterParts(w).map(p=>btn('lab:select:'+p.ref+'.1',p.ref,p.kind==='R'?'res':p.kind==='C'?'cap':'axis',on(p===picked))).join('')}</div>
   <div class="mt-source">${bar(`<div><b>${esc(picked.ref)} · ${esc(route)}</b><small>Planned ${esc(si(picked.value,unit,4))} · ±${round(picked.tol*100,2)}%</small></div>`,btn('lab:measure',w.readOnly?'Analyze record':'Simulate sweep','graph','dg-primary'))}</div>`
 let body=''
 if(!r)body=`<div class="mt-placeholder">${icon('graph',32)}${line('What do these two pins reveal?')}
   <p>The current between them can flow through several parts. The tester checks a range of frequencies, subtracts known paths and tries three models. It withholds the value when the models overlap or the uncertainty is too high.</p></div>`
 else if(r.status!=='identified'){
    body=`<div class="mt-result mt-warn">${line(r.status==='ambiguous'?'Ambiguous measurement':'No usable measurement','warn')}
     <p>${esc(r.reason)}</p><small>No component value is inferred. The original circuit is unchanged.</small></div>`
 }else{
    const units=meterUnits[r.estimated]
    body=`<div class="mt-result"><span>${esc(meterLabel[r.estimated])} · ${r.origin==='simulated'?'Simulated':'From supplied data'} · r${r.revision}</span>
      <h2>${esc(si(r.value,units,4))}</h2>
      <p>${esc(r.decision)}${r.delta==null?'':' · '+(r.delta>0?'+':'')+round(r.delta*100,3)+'% from nominal'}</p>
      ${pairs([['Estimated range',r.range.map(n=>si(n,units,4)).join(' – ')],['Modeled error bound',round(r.bound*100,2)+'%'],['Known branches',r.network.join(', ')||'None']])}
     </div>
     ${meterTable(r)}
     <small>Impedance magnitude in ohms. Both columns use the same linear scale. Neighboring branches are subtracted using magnitude and phase together.</small>
     ${btn('lab:save:meter','Save analysis','save','dg-out')}`
 }
 return `<div class="lb-paper">${header}${body}
    <details><summary>How the tester decides</summary>
      <p>Each route and frequency needs open, short and reference readings plus an independent check standard. The fit must resolve a single R, L or C model with a modeled bound of at most 5%. Tolerance corners are sampled for known neighbors. Unknown parallel paths can make values indistinguishable.</p>
      <p>Simulation assumes an isolated, discharged passive network with the source removed. A recording needs explicit evidence for those conditions. This page cannot establish physical safety or connect to an instrument.</p>
    </details></div>`
}
