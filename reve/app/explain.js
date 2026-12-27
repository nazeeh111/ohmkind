// Estimate an *equivalent shunt* from complex gain only. Exclude DC and all 60
// transient samples from fitting. A good fit cannot identify a physical part.
function equivalentShuntE(w){
 const info=benchFactsE(w),raw=reportedE(w),r=w.report,d=w.d
 const unknown=reason=>({status:'ambiguous',reason})
 if(!info.current||!info.signals||!info.timed||!info.matched||!info.netlist||!r.receiver?.qualified||
    !['healthy','performance','capacitance'].includes(r.finding))return unknown('A complete matched survey and timed receiver record are required.')
 if(!validLabCircuitE(d))return unknown('Use a 1 V single-resistor, single-capacitor low-pass circuit.')
 const {r:part,c}=partsE(d),read=w.evidence.readings[part.ref],load=raw.load
 if(!finite(read)||read<=0||!validLoad(load))return unknown('Missing resistance or load.')
 const ys=1/load.rin,rs=load.series,rows=[]
 // H = 1 / [(1 + Rs·Y)(1 + jwR(C + stray)) + R·Y], Y = 1/Rin + jwCin.
 for(const [i,f] of tones.entries()){
   const gain=10**(r.samples.db[i]/20),angle=r.samples.phase[i]*Math.PI/180
   if(gain<.03||gain>.95)continue
   const omega=2*Math.PI*f,yi=load.cin*omega
   const ar=1+rs*ys,ai=rs*yi
   const solve=R=>{
     const a=Math.cos(angle)/gain-ar-R*ys,b=-Math.sin(angle)/gain-ai-R*yi
     const scale=1/(R*(ar*ar+ai*ai))
     const cap=(b*ar-a*ai)*scale/omega-load.stray
     const leakage=(a*ar+b*ai)*scale
     return {cap,loss:Math.abs(leakage/(omega*cap))}
   }
   const q=solve(read)
   if(!finite(q.cap)||q.cap<=0||!finite(q.loss)||q.loss>.08)return unknown('The tones are inconsistent with a simple capacitor.')
   rows.push({hz:f,cap:q.cap,loss:q.loss,low:solve(1.01*read).cap,high:solve(.99*read).cap})
 }
 if(rows.length<2)return unknown('Fewer than two well-resolved tones. Several responses could fit.')
 const caps=rows.map(q=>q.cap).sort((a,b)=>a-b),i=Math.floor(caps.length/2)
 const estimate=(caps[i]+caps[Math.floor((caps.length-1)/2)])/2
 if((caps.at(-1)-caps[0])/estimate>.08)return unknown('Different tones disagree about the capacitance.')
 const candidate=withValues(d,{[part.ref]:read,[c.ref]:estimate}),test=prediction(candidate,load,raw.dt)
 const dcError=Math.abs(test.dc[0]-r.samples.dc[0]),peakError=Math.max(...test.step.map((v,i)=>Math.abs(v-r.samples.step[i])))
 if(!finite(dcError)||!finite(peakError)||dcError>.02||peakError>.03)return unknown('The frequency estimate failed an independent check against DC or the whole step.')
 // Even the weak or near-unity tones excluded from estimation can falsify it.
 const dbError=Math.max(...test.db.map((v,i)=>Math.abs(v-r.samples.db[i])))
 const phaseError=Math.max(...test.phase.map((v,i)=>Math.abs(radDiff(v,r.samples.phase[i]))))
 if(!finite(dbError)||!finite(phaseError)||dbError>.5||phaseError>5)return unknown('At least one gain or phase reading contradicts the estimate.')
 const range=[Math.min(...rows.map(q=>q.low)),Math.max(...rows.map(q=>q.high))]
 if(range[0]<=0)return unknown('Resistance variation prevents a positive estimate.')
 const excess=range[0]>c.value*1.08,deficit=range[1]<c.value*.92
 return {status:'equivalent',estimate,range,excess,deficit,design:c.value,ref:c.ref,rows,dcError,peakError,dbError,phaseError,predicted:test,
    explanation:excess?'The signal acts as if there is extra capacitance. Check the capacitor marking and the parallel load. Both can look the same at this output.':
       deficit?'There appears to be less capacitance than planned. The waveform cannot distinguish the part from its connections.':
       'The effective capacitance looks close to the plan. This does not confirm the part’s identity.'}
}
function fitPanelE(g,s,x,y,w){
 const t=inkE,b=benchE(s),q=equivalentShuntE(s.w)
 if(q.status!=='equivalent'){
    if(!b.detail)return y
    return messageE(g,x,y+4,w,'No unique fit',q.reason)+6
 }
 const title=si(q.estimate,'F')+' equivalent'
 y=messageE(g,x,y+8,w,title,'Design '+q.ref+' · '+si(q.design,'F')+'. '+q.explanation)+12
 buttonE(g,x,y,w,'e-bench:hypothesis',b.hypothesis?'Hide the estimate':'Show the estimate','normal','graph')
 pressE(g,b.hypothesis);y+=50
 if(b.hypothesis){
    y=g.para(x,y+19,w,q.rows.length+' usable tones estimate '+si(q.range[0],'F')+' to '+si(q.range[1],'F')+' with ±1% resistance in a single RC low-pass model. All seven tones agree within the gain and phase limits. The largest error on 60 separate step samples is '+si(q.peakError,'V')+'. This range covers that sensitivity only.',14,21,t.ink)+6
 }
 return y
}
