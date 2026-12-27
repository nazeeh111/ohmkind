// Completion times do not prove routing. They must at least admit non-overlapping
// starts. The receiver uses a 405 ms minimum start cadence, <190 ms routes,
// 3 ms before enabling, 5 ms settling and finite blocks of these durations.
const spansE=[20480,20480,100000,100000,100000,20000,20000,4000,4000,4000]
function feasibleTimesE(packets){
 let earliest=null
 for(const c of packets){
    if(!Array.isArray(c?.blockTimes)||c.blockTimes.length!==spansE.length)return false
    for(let i=0;i<spansE.length;i++){
       const text=c.blockTimes[i]
       if(typeof text!=='string'||!/^\d{1,24}$/.test(text))return false
       const t=BigInt(text),lower=t-189999999n
       const next=earliest===null?0n:earliest+405000000n
       earliest=next>lower?next:lower
       // Allow the 2 ns sample-count rounding used by the raw Python converter.
       if(earliest>t-8000000n-BigInt(spansE[i])*1000n+2n)return false
    }
 }
 return true
}
function checkBlockHistoryE(history,raw){
 if(!raw.capture?.blockTimes)return
 const seq=(history||[]).map(q=>q.capture).filter(c=>c?.blockTimes)
 requireBG(feasibleTimesE([...seq,raw.capture]),'The recorded blocks cannot fit the receiver cadence and settling windows.')
}
// The session index is for conflicting *observations*. It never treats a proposed
// part value as evidence. Preview validation is side-effect free. Only a successful
// open commits the history. Distinct fixtures may have the same revision numbers.
function confirmHistoryE(s,w,commit){
 if(!s.e||!w.readOnly)return
 const entries=new Map(),histories=new Map()
 for(const raw of w.observed||[]){
    const index=editKeyE(w.d,raw),mark=stableKey(raw)
    const sequence=histories.get(index)||new Map(s.e.sequences.get(index)||[])
    sequence.set(raw.revision,raw)
    histories.set(index,sequence)
    const links=['revision.'+index+'.'+raw.revision]
    if(raw.capture)links.push('capture.'+stableKey([raw.origin,raw.fixture,raw.capture.serial||null,raw.capture.id]))
    for(let key of links){
       const previous=s.e.records.get(key)??entries.get(key)
       requireBG(!previous||previous===mark,'A record already seen at this revision or capture ID has different contents.')
       entries.set(key,mark)
    }
    if(raw.capture){
       const {e,r}=diagnosisD(w.d,raw)
       requireBG(e.capture&&e.capture.id===raw.capture.id&&r.samples&&Object.keys(r.checks).length===4,
         'Unusable waveform. Check channel order, load, revision, calibration and acquisition timing.')
       requireBG(raw.origin!=='external'||orderedBlocksD(raw.capture)&&r.receiver?.qualified,
         'External waveforms require complete receiver and timing evidence.')
    }
 }
 // Also compare nonadjacent files from the same fixture in this session.
 for(const sequence of histories.values()){
    const history=[]
    for(const raw of [...sequence.values()].sort((a,b)=>a.revision-b.revision)){
       checkSequenceD(history,raw,true);history.push(raw)
    }
 }
 if(commit){
    for(const [key,mark] of entries)s.e.records.set(key,mark)
    for(const [key,sequence] of histories)s.e.sequences.set(key,sequence)
 }
}
function stationReviewE(s,m){
 if(!s.e||!m.work)return
 const next={w:m.work}
 try{
    checkProjectFloorE(s,next,false)
    m.previous=m.work=next.w
 }catch(err){
    m.work=null;m.active=false
    throw err
 }
}
function capHintE(w,id){
 // The measured partition always determines the two nodes. Preserve documented
 // nonpolar behavior separately from the measured geometry. Older observations
 // may not carry a polarity type, so state the basis in the deck header.
 const name=w.evidence?.profile?.localLabels
 const body=reportedE(w)?.bodies.find(b=>(name?.[b.ref]||b.ref)===id)
 if(typeof body?.polar==='boolean')return body.polar
 const part=w.d.parts.find(p=>p.ref===id&&p.kind==='C')
 return part?.polar
}
