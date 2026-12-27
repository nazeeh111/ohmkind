// Synthetic cold measurements are generated from the observed graph of the current practice build.
// No test can ask an external station to drive the device or remove its source.
function passiveChoice(w){
 const options=w.d.parts.filter(p=>'RLC'.includes(p.kind))
 const picked=options.find(p=>p.ref===pinName(w.selected))||options.find(p=>p.kind==='C')||options[0]
 return {options,picked}
}
function practiceSweep(w,ref){
 requireBG(!w.readOnly,'Recorded builds need a separate sweep from the same board revision. Open the recorded sweep to inspect it.')
 const e=w.evidence
 requireBG(e&&e.revision===w.rev&&w.report?.revision===w.rev,'Check this practice build first. A change to any lead cancels the previous measurement.')
 const g=reconstructEvidence(e)
 requireBG(w.report.finding!=='short'&&w.report.finding!=='possible-short','A possible supply bridge blocks this test. Check both supply terminals first.')
 requireBG(g.full&&g.unnamed.length===0&&w.plan.keys.every(k=>g.status[k]?.state==='good'),'A lead is absent or its contact is uncertain. Fix the connection before interpreting impedance.')
 requireBG(!['wiring','polarity','identity'].includes(w.report.finding),'Resolve the observed wiring or identity conflict first.')
 requireBG(!Object.values(g.parts).some(p=>p.kind==='E'),'An active stage is connected. Its off-state behavior is unknown, so passive subtraction is unsafe.')
 const p=g.parts[ref]
 requireBG(p&&'RLC'.includes(p.kind),'Select a resistor, capacitor or inductor.')
 const target=[p.pins[1].site,p.pins[2].site],nodes=k=>[1,2].map(i=>'N'+k.pins[i].node)
 const port=nodes(p),route=target.join('–')
 requireBG(port[0]!==port[1],'Both terminals are on the same conductor. The part cannot be isolated electrically.')
 const record={origin:'synthetic practice model',revision:w.rev,ref,route,port,passive:true,returnVerified:true,isolated:true,
    deenergized:true,discharged:true,sourceRemoved:true,uncertainty:.002,network:[],samples:[]}
 const fixture=[]
 for(let [id,part] of Object.entries(g.parts)){
   if(part.kind==='V'||part.kind==='W')continue
   requireBG('RLC'.includes(part.kind),'Unmodeled branch in the cold circuit.')
   const ends=nodes(part)
   requireBG(ends[0]!==ends[1],'There is a bypassed element. Review the connections first.')
   const physical=w.device.values[id]
   requireBG(finite(physical)&&physical>0,'Missing practice fixture value.')
   fixture.push({nets:ends,kind:part.kind,value:physical})
   if(id!==ref){
     // Only the other branches' independent readings are available to the estimator.
     const tol=part.kind==='R'?.01:.05
     record.network.push({ref:id,nets:ends,kind:part.kind,value:part.value,tol})
   }
 }
 requireBG(record.network.length<=6,'At most six known surrounding branches can be evaluated.')
 // Compute terminal current for the WHOLE disconnected passive island, with fixture parasitics.
 // The identifier receives complex ratios and standards, never the target value or its type.
 for(const hz of [100,300,1000,3000]){
    const y=background(fixture,...port,hz)
    const ohms=[10,100,1000,10000,100000].sort((a,b)=>Math.abs(Math.log(mod(y)*a))-Math.abs(Math.log(mod(y)*b)))[0]
    function ratio([a,b]){
       const [i,q]=divide([.994,-.001],[1+ohms*a,ohms*(b+2*Math.PI*hz*80e-12)])
       return [i+.00035,q-.0001]
    }
    let [u,v]=ratio(y)
    const raw=[u+Math.sin(hz+w.rev)*.000025,v+Math.cos(hz+w.rev)*.000025]
    record.samples.push({mode:'rlc',route,hz,standardHz:hz,ohms,open:ratio([0,0]),short:[.00035,-.0001],
        load:ratio([1/ohms,0]),check:ratio([1/(1.5*ohms),0]),known:[1.5*ohms,0],raw})
 }
 return record
}
function resolveSweep(s){
 if(s.testKey!=='Board')return s.testKey==='External'?s.external:KIT.impedances[s.testKey]
 const {picked}=passiveChoice(s.w)
 requireBG(picked,'There is no passive test candidate in this circuit.')
 return practiceSweep(s.w,picked.ref)
}
function simulateSelected(s){
 const {picked}=passiveChoice(s.w)
 requireBG(picked&&!s.live&&!s.w.readOnly,'Select a passive component on a practice build.')
 s.testKey='Board'
 setPin(s,picked.ref+'.1')
 jump(s,'tester')
}
