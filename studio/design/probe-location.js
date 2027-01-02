// Compare one or more paired sine captures with all accessible signal
// points, in both channel orders. No instrument access. Only the voltage
// ratio is used. The assumed reference is the circuit's voltage source.
function portRatio(load,hz){
 return [1+load.series/load.rin,2*Math.PI*hz*load.series*load.cin]
}
function portShape(bank,node,hz,reverse){
 const result=fxDiscs(bank,[{boxes:[bank.boxes[0]]}],bank.tests.findIndex(t=>t.node===node&&t.hz===hz))
 if(!result.bands)return null
 const disk=result.bands[0][0],k=portRatio(bank.load,hz).map(z=>z/bank.src.value)
 const at=fxMul(disk.at,k),r=disk.radius*fxMag(k)
 const [x,y]=at,d=x*x+y*y-r*r
 if(reverse&&!(d>0))return null
 // Reciprocal of a disk not containing the origin is a disk. Conjugate
 // the center and use the same denominator for the center and radius.
 const a=reverse?[x/d,-y/d]:at,radius=reverse?r/d:r
 if(!a.every(finite)||!finite(radius))return null
 return {at:a,radius,peak:fxMag(a),phase:Math.atan2(a[1],a[0])*180/Math.PI}
}
function portNext(bank,rows,points){
 if(points.length<2)return null
 let best
 for(const hz of tones){
    if(rows.some(r=>Math.abs(r.hz-hz)<1e-6*hz))continue
    const bands=points.map(p=>portShape(bank,p.node,hz,p.reverse))
    if(!bands.every(Boolean))continue
    const splits=[]
    for(const [i,a] of bands.entries())for(let j=0;j<i;j++){
       const b=bands[j],sum=a.radius+b.radius
       const gap=fxDistance(a.at,b.at)-sum
       if(gap>1e-7*sum)splits.push({i,j,margin:gap/sum})
    }
    if(!splits.length)continue
    const margin=Math.min(...splits.map(t=>t.margin))
    if(!best||splits.length>best.count||splits.length===best.count&&margin>best.margin)
       best={hz,count:splits.length,margin,bands}
 }
 return best||null
}
function portStudy(base,rows){
 requireBG(rows.length&&rows.length<=6&&rows.every(p=>p.hz>=1&&p.hz<=10000&&finite(p.db)&&finite(p.phase)),
   'Use one to six clean sine recordings from the same pair of points.')
 requireBG(rows.every((p,i)=>rows.slice(0,i).every(r=>Math.abs(p.hz-r.hz)>1e-6*p.hz)),
   'Use another frequency. That tone is already in this comparison.')
 const {d,load}=base
 const bank=rows.every(p=>base.tests.some(t=>t.hz===p.hz))?base:fxBank(d,load,rows.map(p=>p.hz))
 const possibilities=[],unknown=[],outside=[]
 for(const node of bank.nodes){
    const codes=rows.map(p=>bank.tests.findIndex(t=>t.hz===p.hz&&t.node===node))
    const reason=codes.map(test=>followObstacle(bank,{test})).find(Boolean)
    if(reason){unknown.push({node,reason});continue}
    for(const reverse of [false,true]){
       const tests=rows.map((p,i)=>{
          const {db,phase}=toneRatio(portOrdered(p,reverse),load)
          return {node,hz:p.hz,test:codes[i],volts:bank.src.value*10**(db/20),deg:phase}
       })
       const fits=tests.every(r=>fxAlive(bank,bank.boxes[0],r))&&fxJoint(bank,bank.boxes[0],tests)
       const item={node,reverse,reference:reverse?2:1}
       if(fits)possibilities.push(item)
       else outside.push(item)
    }
 }
 const status=unknown.length?'limited':possibilities.length===1?'conditional':possibilities.length?'ambiguous':'unexplained'
 const next=unknown.length||rows.length>=6?null:portNext(bank,rows,possibilities)
 return {format:'BenchGuide-point-1',status,possibilities,unknown,outside,next,
   points:bank.nodes,source:bank.src.nets[0],load,
   observations:rows.map(p=>({hz:p.hz,pairs:p.count,db:p.db,phase:p.phase,ch1:p.input.peak,ch2:p.output.peak})),
   assumption:'One channel is the buffered source. Same two points and probe order, each pair simultaneous. Nominal circuit within tolerance. No range or calibration guarantee.',
   physical:false,hardwarePermit:false,repairEvidence:false}
}

// One concrete counterexample suffices to defeat a confident location
// claim. Do not remove an assignment if this limited search finds none.
function portOrdered(p,reverse){
 return reverse?{...p,input:p.output,output:p.input,db:-p.db,phase:-p.phase}:p
}
function portRivals(b,files,report){
 const bank=files.every(p=>b.tests.some(t=>t.hz===p.hz))?b:fxBank(b.d,b.load,files.map(p=>p.hz))
 const examples=[]
 for(const a of report.outside){
    const rows=files.map(p=>{
       const {node}=a,hz=p.hz
       const {db,phase}=toneRatio(portOrdered(p,a.reverse),b.load)
       return {node,hz,test:bank.tests.findIndex(t=>t.node===node&&t.hz===hz),volts:b.src.value*10**(db/20),deg:phase}
    })
    for(const g of fxRegions(bank,rows,false).groups){
       if(!g.ref)continue
       const fit=fxWitness(bank,rows,g)
       if(fit)examples.push({...a,ref:fit.ref,value:fit.value,nominal:fit.nominal,relative:fit.relative})
    }
 }
 return examples
}
