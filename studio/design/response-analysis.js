// Compare the qualified record with its own loaded model. Never substitute a
// previous revision, an unloaded prediction or an estimate fitted to the data.
function diagnosticMetrics(w){
 const unavailable=reason=>({status:'unavailable',reason,dc:null,step:null,db:null,phase:null,crossing:null,crossingSeconds:null})
 const incomplete='A complete timed capture and a qualified receiver on the same board revision are required.'
 const invalid='The record and loaded prediction need matching samples, bounds, times and frequencies.'
 let facts
 try{facts=benchFactsE(w)}catch{return unavailable(incomplete)}
 if(w.waitingE||!facts.current)return unavailable('No current recording. Check this revision again after an edit.')
 const r=w.report,e=w.evidence,raw=reportedE(w),cap=raw.capture,model=r.model
 if(!facts.signals||!facts.timed||!facts.matched||!facts.netlist||r.receiver?.qualified!==true||
    !['healthy','performance','capacitance','identity'].includes(facts.finding)||
    typeof facts.id!=='string'||!facts.id.trim()||facts.id!==cap?.id||cap.revision!==w.rev||cap.calibrated!==true||
    e.capture.origin!==facts.origin||e.capture.simultaneous!==true||e.capture.sequential!==true||
    cap.simultaneous!==true||cap.sequential!==true||cap.activePairs!==1||cap.profile!=='D-input-referred'||
    cap.binding!==bindingD(w.d,raw)||e.capture.basis!==basis(w.d,e))return unavailable(incomplete)
 // The acquisition pair is outside the pre-acquisition binding. A valid time
 // sequence alone does not establish which two strips were recorded.
 const supply=w.d.parts.find(p=>p.kind==='V')
 if(!supply||cap.pair[0]!==r.graph.nodes[supply.ref+'.1']||
    cap.pair[1]!==mapNets(w.d.parts,r.graph.nodes)?.get(w.d.out))return unavailable(incomplete)
 if(!model?.load||!validLoad(model.load)||!finite(model.dt)||model.dt<=0||model.dt!==raw.dt||model.dt!==e.dt||
    Object.keys(defaultLoad).some(k=>model.load[k]!==raw.load?.[k]||model.load[k]!==e.load?.[k])||
    !Array.isArray(model.freq)||model.freq.length!==tones.length||tones.some((hz,i)=>model.freq[i]!==hz))return unavailable(invalid)

 // The largest absolute difference and the largest excursion beyond a
 // tolerance band can occur at different samples. Count excursions separately.
 function compare(key,count,unit){
   const ref=model.nominal?.[key],values=r.samples[key],bounds=model.bounds?.[key]
   const capture=cap.samples?.[key],evidence=e.capture.samples?.[key]
   if(![ref,values,bounds,capture,evidence].every(v=>Array.isArray(v)&&v.length===count))return null
   let worst=null,outside=0
   for(let i=0;i<count;i++){
     const predicted=ref[i],recorded=values[i],band=bounds[i]
     if(!finite(predicted)||!finite(recorded)||capture[i]!==recorded||evidence[i]!==recorded||
        !Array.isArray(band)||band.length!==2)return null
     const [low,high]=band
     if(!finite(low)||!finite(high)||low>predicted||high<predicted)return null
     const delta=key==='phase'?radDiff(recorded,predicted):recorded-predicted
     const aligned=key==='phase'?predicted+delta:recorded
     const absDelta=Math.abs(delta),excess=Math.max(0,low-aligned,aligned-high)
     if(!finite(absDelta)||!finite(excess))return null
     if(excess>0)outside++
     if(!worst||absDelta>worst.absDelta)worst={index:i,predicted,recorded,delta,absDelta,low,high,excess,
        count,unit,seconds:key==='step'?(i+1)*model.dt:null,hz:key==='db'||key==='phase'?model.freq[i]:null}
   }
   if(r.checks[key]?.pass!==(outside===0))return null
   return {...worst,outside}
 }
 const dc=compare('dc',1,'V'),step=compare('step',60,'V'),db=compare('db',tones.length,'dB'),phase=compare('phase',tones.length,'°')
 if(!dc||!step||!db||!phase)return unavailable(invalid)

 // Each trace uses its own steady voltage. The first sample is at dt, not
 // zero. Interpolate only a single, observed crossing between adjacent points.
 function crossingTime(samples){
   const level=samples.dc[0]*(1-Math.exp(-1)),curve=samples.step
   if(level<=0||curve[0]>=level)return null
   let time=null
   for(let i=1;i<curve.length;i++){
     if(curve[i]<level){
       if(time!==null)return null
     }else if(time===null){
       time=(i+(level-curve[i-1])/(curve[i]-curve[i-1]))*model.dt
     }
   }
   return time
 }
 const predicted=crossingTime(model.nominal),recorded=crossingTime(r.samples)
 const crossing=predicted===null||recorded===null?null:{predicted,recorded,delta:recorded-predicted,unit:'s'}
 const outside=dc.outside+step.outside+db.outside+phase.outside
 const reason=outside?(dc.outside?'The steady voltage differs from the loaded model.':'Steady voltage is in bounds, but the changing signal differs.')+
    ' The samples alone cannot establish the cause.':'All recorded samples fall within the loaded model’s bounds.'
 return {status:outside?'outside':'inside',reason,dc,step,db,phase,crossing,crossingSeconds:{predicted,recorded}}
}
