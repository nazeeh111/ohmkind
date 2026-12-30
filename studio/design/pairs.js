// Counterexamples, not a second classifier. No receiver or board action.
// Keep the original search and every observation unchanged. The returned
// values must explain ALL rows together with the same component values.
function pairConflict(b,rows,answer){
 if(answer.groups.length)return null
 const possible=ids=>b.boxes.some(box=>{
    const lines=ids.map(i=>rows[i])
    return lines.every(t=>fxAlive(b,box,t))&&fxJoint(b,box,lines)
 })
 // An irreducible conflict under the numerical exclusion test. There may
 // be several and this need not be the smallest one. Retest after shrinking
 // because the finite joint exclusion routine is order-sensitive.
 let ids=rows.map((_,i)=>i),again=true
 while(again&&ids.length){
    again=false
    for(let j=ids.length-1;j>=0;j--){
       const trial=ids.filter((_,k)=>k!==j)
       if(!possible(trial)){ids=trial;again=true}
    }
 }
 return {lines:ids.map(i=>i+1),revisit:answer.revisit.map(i=>i+1)}
}
function pairError(r,x,y){
 if(!r.hz)return Math.abs(x-r.volts)/.02
 const v=Math.hypot(x,y)
 if(v<.001||r.volts<.001)return Infinity
 const gain=Math.abs(20*Math.log10(v/r.volts))
 const angle=Math.abs(radDiff(Math.atan2(y,x)*180/Math.PI,r.deg))
 return Math.max(gain/.5,angle/5)
}
function pairRanges(p,rows){
 const r=rows.find(t=>t.part===p.ref),v=p.value,t=p.tol+1e-7
 return [[.1,Math.min(.8,1-t)],[Math.max(1.25,1+t),10]]
    .map(([a,b])=>[Math.max(v*a,r?.low||0),Math.min(v*b,r?.high||Infinity)]).filter(([a,b])=>b>=a)
}
function pairWitness(b,rows,parts){
 const signals=rows.filter(t=>!t.part)
 const [p,q]=parts
 const px=pairRanges(p,rows),qy=pairRanges(q,rows)
 if(!px.length||!qy.length||!signals.length)return null
 for(const r of rows)if(r.part&&!parts.some(t=>t.ref===r.part)){
    const v=b.parts.find(t=>t.ref===r.part).value
    if(!(v>=r.low&&v<=r.high))return null
 }
 const model=(x,y)=>withValues(b.d,{[p.ref]:x,[q.ref]:y})
 // Each determinant is affine in each individual stamp, including
 // conductance (1/R). Interpolate numerator and denominator separately.
 const corners=[.1,10].flatMap(i=>[.1,10].map(j=>{
    const m=loadedModel(model(p.value*i,q.value*j),b.load)
    const solves=new Map()
    return signals.map(r=>{
       if(!solves.has(r.hz))solves.set(r.hz,fxSolve(m.m,r.hz))
       const s=solves.get(r.hz)
       return [...s.det,...fxMul(s.det,s.read(m.targets[r.node]))]
    })
 }))
 const fraction=(t,v)=>t.kind==='R'?(10-t.value/v)/9.9:(v/t.value-.1)/9.9
 let best=Infinity,peak
 for(const [x0,x1] of px)for(const [y0,y1] of qy){
    let error=Infinity,winner
    function attempt(u,v){
       const x=clip(x0*(x1/x0)**u,x0,x1),y=clip(y0*(y1/y0)**v,y0,y1)
       const l=fraction(p,x),h=fraction(q,y)
       const w=[(1-l)*(1-h),(1-l)*h,l*(1-h),l*h]
       let loss=0
       for(let i=0;i<signals.length;i++){
          let a=0,b=0,c=0,d=0
          for(let k=0;k<4;k++){
             const row=corners[k][i],e=w[k]
             a+=row[0]*e;b+=row[1]*e;c+=row[2]*e;d+=row[3]*e
          }
          const n=a*a+b*b
          if(!(n>0))return
          loss=Math.max(loss,pairError(signals[i],(a*c+b*d)/n,(a*d-b*c)/n))
          if(!(loss<error))return
       }
       error=loss;winner={u,v,x,y}
    }
    for(let i=0;i<=10;i++)for(let j=0;j<=10;j++)attempt(i/10,j/10)
    if(!winner)continue
    let step=.06
    for(let k=0;k<28;k++){
       const {u,v}=winner,prior=error
       for(const i of [-1,0,1])for(const j of [-1,0,1])if(i||j)attempt(clip(u+step*i,0,1),clip(v+step*j,0,1))
       if(error===prior)step/=2
    }
    if(error<best){peak=winner;best=error}
 }
 if(!(best<=1))return null
 // Confirm independently with the real block solver, and check the actual
 // candidate's loaded and bare responses. A failed search excludes nothing.
 const d=model(peak.x,peak.y),m=loadedModel(d,b.load)
 const responses=signals.map(r=>ac(m.m,r.hz)[m.targets[r.node]])
 const worst=Math.max(...signals.map((r,i)=>pairError(r,...responses[i])))
 if(!finite(worst)||worst>1)return null
 const cols=fxCorner(d,b.nodes,b.load,[...new Set(b.tests.map(t=>t.hz))])
 const one={...b,family:[{columns:[cols]}],boxes:[{family:0,bands:[]}]}
 if(signals.some(r=>followObstacle(one,r)))return null
 const values={[p.ref]:peak.x,[q.ref]:peak.y}
 const check=parts.filter(t=>!rows.some(r=>r.part===t.ref))
    .sort((a,c)=>Math.abs(Math.log(values[c.ref]/c.value))-Math.abs(Math.log(values[a.ref]/a.value)))[0]
 return {values,worst,independent:check?.ref||null}
}
function pairStudy(b,rows,answer=fxAnalyze(b,rows)){
 const list=passives(b.d),examples=[]
 const conflict=pairConflict(b,rows,answer)
 const result={examples,conflict,screened:false,attempted:0,inconclusive:0,exhaustive:false,physical:false,
    repairEvidence:false,hardwarePermit:false}
 if(!rows.some(t=>!t.part)||rows.some(t=>followObstacle(b,t)||t.hz&&t.volts<.001)){
    result.screened=true;return result
 }
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    result.attempted++
    try{
       const hit=pairWitness(b,rows,[list[i],list[j]])
       if(hit)examples.push(hit)
    }catch{result.inconclusive++}
 }
 return result
}
