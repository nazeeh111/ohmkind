// Different parts can produce the same transfer. Keep sets of possible
// values, not a ranking by closest nominal trace. No I/O, device decisions,
// or access to hidden part assignments in this module.
const fxHz=[0,...tones]
const fxRatio=Math.hypot(10**(.5/20)-Math.cos(Math.PI/36),Math.sin(Math.PI/36))
const fxUnit=p=>({R:'Ω',C:'F',L:'H'})[p.kind]
const fxMag=z=>Math.hypot(z[0],z[1])
const fxDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const fxMul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]]
function fxDiv(a,b){
 const k=b[0]*b[0]+b[1]*b[1]
 return [(a[0]*b[0]+a[1]*b[1])/k,(a[1]*b[0]-a[0]*b[1])/k]
}
function fxParts(d){
 const src=d.parts.find(p=>p.kind==='V')
 const parts=d.parts.filter(p=>'RCLE'.includes(p.kind))
 requireBG(canExplore(d)&&src?.value>0&&src.value<=2&&!src.tol&&src.nets[1]==='0'&&
   d.parts.filter(p=>p.kind==='V').length===1,'Use one fixed, grounded source between 0 and 2 V in the simulation.')
 requireBG(parts.length<=6&&parts.every(p=>finite(p.tol)&&p.tol>=0&&p.tol<1&&finite(p.value)&&
    (p.kind==='E'||p.value>0)),'This search supports up to six resistors, capacitors, inductors or ideal gain stages. Isolate one stage first.')
 const nodes=d.nets.filter(n=>n!=='0'&&n!==src.nets[0])
 requireBG(nodes.includes(d.out),'Select a separate output.')
 return {parts,nodes,src}
}
// Complex elimination with row pivoting. Solve the driven response and,
// for the bare circuit, one unit-current column per possible probe node.
// Keep the determinant to bound whole intervals between tolerance corners.
function fxSolve(m,hz,indices=[]){
 const n=m.n,w=n+indices.length+1
 const rows=Array.from({length:n},(_,i)=>{
    const r=new Float64Array(2*w)
    for(let j=0;j<n;j++){
       r[2*j]=m.base[i][j];r[2*j+1]=m.dynamic[i][j]*(2*Math.PI*hz)
    }
    r[2*n]=m.drive[i];return r
 })
 for(const [j,k] of indices.entries())rows[k][2*(n+1+j)]=1
 let det=[1,0]
 for(let i=0;i<n;i++){
    let k=i,v=0
    for(let j=i;j<n;j++){
       const t=rows[j],z=t[2*i]**2+t[2*i+1]**2
       if(z>v){k=j;v=z}
    }
    requireBG(finite(v)&&v>1e-46,'A tolerance limit is singular. Review the return paths and ideal sources.')
    const a=rows[k]
    if(i!==k){rows[k]=rows[i];rows[i]=a;det=[-det[0],-det[1]]}
    const x=a[2*i],y=a[2*i+1]
    det=fxMul(det,[x,y])
    for(let j=2*i+2;j<2*w;j+=2){
       const re=a[j],im=a[j+1]
       a[j]=(re*x+im*y)/v;a[j+1]=(im*x-re*y)/v
    }
    for(let l=0;l<n;l++){
       if(l===i)continue
       const b=rows[l],p=b[2*i],q=b[2*i+1]
       if(p===0&&q===0)continue
       for(let j=2*i+2;j<2*w;j+=2){
          const c=a[j],e=a[j+1]
          b[j]-=p*c-q*e;b[j+1]-=p*e+q*c
       }
    }
 }
 requireBG(finite(fxMag(det))&&fxMag(det)>1e-110,'The network is too ill-conditioned to compare.')
 const read=(index,j=0)=>[rows[index][2*(n+j)],rows[index][2*(n+j)+1]]
 return {det,read}
}
function fxCorner(d,nodes,load,frequencies=fxHz){
 const a=mna(d.parts),b=loadedModel(d,load),ids=nodes.map(n=>a.names.indexOf(n))
 const target=nodes.map(n=>b.targets[n]),src=nodes.map(n=>b.m.names.indexOf(n))
 const responses=[]
 for(const hz of frequencies){
    const before=fxSolve(a,hz,ids),after=fxSolve(b.m,hz)
    for(let i=0;i<nodes.length;i++){
       const key=ids[i],t=target[i]
       requireBG(key>=0&&Number.isInteger(t),'This measurement point has no resolved model.')
       const v={b:before.det,t:after.det,n:fxMul(before.det,before.read(key)),
          a:fxMul(after.det,after.read(src[i])),y:fxMul(after.det,after.read(t))}
       for(let k=0;k<ids.length;k++)v['z'+k]=fxMul(before.det,before.read(key,k+1))
       responses.push(v)
    }
 }
 return responses
}
// Each passive or ideal controlled-source parameter is a rank-one
// matrix update (use conductance for R). Both the determinant and the
// replaced-column determinant in Cramer's rule are multi-affine. At any
// interior setting both are convex combinations with the SAME weights.
function fxBand(rows,field,den){
 let dr=0,di=0,ar=0,ai=0
 for(const r of rows){
   dr+=r[den][0];di+=r[den][1];ar+=r[field][0];ai+=r[field][1]
 }
 const length=Math.hypot(dr,di)
 if(!(length>0&&finite(length)))return null
 const at=fxDiv([ar,ai],[dr,di])
 const x=dr/length,y=di/length
 let radius=0
 for(const r of rows){
    const [p,q]=r[den],v=r[field]
    const projected=p*x+q*y
    if(projected<=Math.hypot(p,q)*1e-8)return null
    const re=v[0]-at[0]*p+at[1]*q,im=v[1]-at[0]*q-at[1]*p
    radius=Math.max(radius,Math.hypot(re,im)/projected)
 }
 radius=radius*(1+1e-9)+1e-10*(1+fxMag(at))
 return finite(radius)&&at.every(finite)?{at,radius}:null
}
function fxLimits(p){
 const v=p.value,t=p.tol
 return [v*(1-t),v*(1+t)].sort((a,b)=>a-b)
}
function fxMix(a,b,f){
 const row={}
 for(const key of Object.keys(a)){
    const x=a[key],y=b[key]
    row[key]=[(1-f)*x[0]+f*y[0],(1-f)*x[1]+f*y[1]]
 }
 return row
}
// Evaluate only the outer endpoints for each suspect. Interpolate the
// two determinants separately, never the nonlinear voltage ratio.
function fxBank(d,load=defaultLoad,custom=[]){
 const {src,parts,nodes}=fxParts(d)
 requireBG(validLoad(load),'No usable receiver model.')
 const frequencies=[...new Set([...fxHz,...custom])]
 requireBG(frequencies.length<=16&&frequencies.every(f=>f===0||finite(f)&&f>=1&&f<=10000),'Add up to eight new frequencies from 1 Hz to 10 kHz.')
 const tests=frequencies.flatMap(hz=>nodes.map(node=>({node,hz})))
 const base=parts.map(fxLimits),passive=parts.filter(p=>p.kind!=='E')
 const axes=parts.map((p,i)=>p.tol?i:null).filter(i=>i!=null)
 const corners=(j,value)=>{
    const rest=axes.filter(i=>i!==j)
    return Array.from({length:2**rest.length},(_,mask)=>{
       const vals=Object.fromEntries(rest.map((i,k)=>[parts[i].ref,base[i][(mask>>k)&1]]))
       if(j>=0)vals[parts[j].ref]=value
       return fxCorner(withValues(d,vals),nodes,load,frequencies)
    })
 }
 const family=[{ref:null,parts:base,columns:corners(-1),axis:-1}]
 for(const p of passive){
    const j=parts.indexOf(p)
    const lo=p.value*.1,hi=p.value*10
    const fraction=p.kind==='R'?v=>(1/lo-1/v)/(1/lo-1/hi):v=>(v-lo)/(hi-lo)
    family.push({ref:p.ref,axis:j,low:corners(j,lo),high:corners(j,hi),fraction})
 }
 const groups=groupPins(d).groups
 const taps=nodes.map(node=>groups.filter(g=>g.n===node).length)
 const bank={d,parts,src,nodes,tests,family,load,taps}
 bank.boxes=[{family:0,range:null,bands:[]}]
 for(const [k,f] of family.entries()){
    if(!k)continue
    const v=parts[f.axis].value,[a,b]=base[f.axis]
    for(const [lo,hi] of [[v*.1,a],[b,10*v]]){
       if(hi<=lo)continue
       const steps=20
       for(let i=0;i<steps;i++)bank.boxes.push({family:k,range:[lo*(hi/lo)**(i/steps),lo*(hi/lo)**((i+1)/steps)],bands:[]})
    }
 }
 return bank
}
function fxRows(bank,box,t){
 const model=bank.family[box.family]
 if(!box.family)return model.columns.map(p=>p[t])
 return box.range.flatMap(v=>{
    const f=clip(model.fraction(v),0,1)
    return model.low.map((row,j)=>fxMix(row[t],model.high[j][t],f))
 })
}
function fxGet(bank,box,k){
 if(box.bands[k]===undefined)box.bands[k]=fxBand(fxRows(bank,box,k),'y','t')
 return box.bands[k]
}
function fxCoordinate(row){
 if(row.hz===0)return [row.volts,0]
 const angle=row.deg*Math.PI/180
 return [row.volts*Math.cos(angle),row.volts*Math.sin(angle)]
}
function fxError(hz,volts){return hz===0 ? .02 : volts*fxRatio+.0001}
function fxAlive(bank,box,row){
 const model=bank.family[box.family]
 if(row.part){
    const p=bank.parts.find(p=>p.ref===row.part)
    const [lo,hi]=model.ref===p.ref?box.range:fxLimits(p)
    return hi>=row.low&&lo<=row.high
 }
 const b=fxGet(bank,box,row.test)
 return !b||fxDistance(b.at,fxCoordinate(row))<=b.radius+fxError(row.hz,Math.abs(row.volts))
}
// Measurements of one build share the same unknown component values.
// For a direction u, each vertex contributes
// dot(u, N - reading*D) - allowance*abs(D). For a feasible point its
// multilinear average cannot be positive (triangle inequality). A sum
// of such tests positive at ALL vertices is an exclusion certificate.
// Failure to find one in the bounded search leaves the box in contention.
function fxJoint(bank,box,readings){
 const columns=[]
 for(const row of readings){
    if(row.part)continue
    const [a,b]=fxCoordinate(row),margin=fxError(row.hz,Math.abs(row.volts))
    const terms=fxRows(bank,box,row.test).map(({t:[p,q],y:[u,v]})=>
       [u-a*p+b*q,v-a*q-b*p,Math.hypot(p,q)*margin])
    const unit=Math.max(...terms.map(v=>v[2]))
    if(!finite(unit)||unit<=0)return true
    columns.push(terms.map(t=>t.map(v=>v/unit)))
 }
 if(!columns.length)return true
 const weights=new Float64Array(columns[0].length)
 let index=0
 for(let step=0;step<32;step++){
    let best=0,axis
    for(const col of columns){
       const [x,y,r]=col[index],gap=Math.hypot(x,y)-r
       if(gap>best){best=gap;axis=col}
    }
    if(!axis)return true
    const [x,y]=axis[index],norm=Math.hypot(x,y)
    let low=Infinity
    for(let j=0;j<weights.length;j++){
       const [p,q,r]=axis[j]
       weights[j]+=(x*p+y*q)/norm-r
       if(weights[j]<low){low=weights[j];index=j}
    }
    if(low>1e-6*(step+1))return false
 }
 return true
}
function fxRegions(bank,rows,retry=true){
 const active=[],sole=rows.map(()=>new Set())
 let joint=0
 for(const box of bank.boxes){
    let miss=-1
    for(const [i,row] of rows.entries()){
       if(!fxAlive(bank,box,row)){
          if(miss>=0){miss=-2;break}
          miss=i
       }
    }
    if(miss===-1){if(fxJoint(bank,box,rows))active.push(box);else joint++}
    else if(miss>=0)sole[miss].add(box.family)
 }
 const groups=bank.family.map((model,i)=>{
    const boxes=active.filter(b=>b.family===i)
    const ranges=[]
    if(model.ref)for(const {range:[l,h]} of boxes){
       const last=ranges.at(-1)
       if(last&&l<=last[1]*(1+1e-9))last[1]=h
       else ranges.push([l,h])
    }
    return {ref:model.ref,index:i,ranges,boxes}
 }).filter(g=>g.boxes.length)
 if(!active.length&&retry){
    for(let i=0;i<rows.length;i++){
       const reduced=rows.filter((_,j)=>j!==i)
       sole[i]=new Set(bank.boxes.filter(b=>reduced.every(r=>fxAlive(bank,b,r))&&fxJoint(bank,b,reduced)).map(b=>b.family))
    }
 }
 return {groups,sole,joint}
}

// For a whole box, bound ΔV = -Z_bare Y_taps V_loaded. Include every
// non-ground strip, including split nets. An ideal source fixes its own
// voltage, hence the tap there cannot change any node.
function fxScreen(bank,box,k){
 const {load,nodes,taps,tests}=bank,n=nodes.length,i=k%n,base=k-i
 const {hz}=tests[k],w=2*Math.PI*hz
 const adm=[1/load.rin,w*load.cin]
 const ratio=fxDiv([1,0],[1+load.series*adm[0],w*load.series*load.cin])
 const [re,im]=fxMul(adm,ratio)
 const shunt=Math.hypot(re,im+w*load.stray)
 const rows=fxRows(bank,box,k)
 const bare=fxBand(rows,'n','b')
 if(!bare)return 'unbounded'
 if(!box.nodes)box.nodes=[]
 let disturbance=0,impedance=0,output=0
 for(let j=0;j<n;j++){
    const t=base+j
    if(box.nodes[t]===undefined)box.nodes[t]=fxBand(t===k?rows:fxRows(bank,box,t),'a','t')
    const v=box.nodes[t],z=fxBand(rows,'z'+j,'b')
    if(!v||!z)return 'unbounded'
    const ohms=fxMag(z.at)+z.radius,level=fxMag(v.at)+v.radius
    if(i===j){impedance=ohms;output=level}
    disturbance+=ohms*level*shunt*taps[j]
 }
 if(impedance>1e5*(1+1e-8))return 'impedance'
 disturbance+=output*Math.hypot(1-ratio[0],ratio[1])
 const minimum=fxMag(bare.at)-bare.radius
 if(hz&&minimum<.001)return 'level'
 if(disturbance>(hz?minimum*(1-10**(-.5/20)):.02))return 'loading'
 return {ohms:impedance,volts:disturbance}
}
// Outer discs include every voltage the receiver could report under the
// stated gain, phase and voltage allowances. Pairwise disjoint discs
// rule out a shared outcome. Intersections alone never prove a match.
function fxDiscs(bank,groups,k){
 const hz=bank.tests[k].hz,screen={ohms:0,volts:0}
 const bands=[]
 for(const g of groups){
    const discs=[]
    for(const box of g.boxes){
       const b=fxGet(bank,box,k)
       if(!b)return {reason:'unbounded'}
       if(!box.screen)box.screen=[]
       const s=box.screen[k]??(box.screen[k]=fxScreen(bank,box,k))
       if(typeof s==='string')return {reason:s}
       screen.ohms=Math.max(screen.ohms,s.ohms);screen.volts=Math.max(screen.volts,s.volts)
       const top=fxMag(b.at)+b.radius
       const radius=b.radius+(hz?fxError(hz,top)/(1-fxRatio):.02)
       discs.push({at:b.at,radius})
    }
    bands.push(discs)
 }
 return {bands,screen}
}
function fxFamilies(groups,part){
 const [a,b]=fxLimits(part)
 return groups.map(g=>(g.ref===part.ref?g.ranges:[[a,b]]).map(([l,h])=>{
    // Independent value check, ±5% of the indicated value, with outward
    // rounding. The entered value is never treated as calibrated evidence.
    const lo=l/1.05,hi=h/.95
    return {at:[(lo+hi)/2,0],radius:(hi-lo)/2}
 }))
}
function fxProjection(bands){
 // A common outcome must lie in every retained projected interval.
 // Count equal endpoints conservatively as intersecting. This fallback
 // separates possible ranges even if no pair of entire families splits.
 let best=1,total=0
 const flat=bands.flat()
 for(const transform of [v=>v[0],v=>v[1],fxMag]){
    const events=[]
    for(const b of flat){
       const v=transform(b.at)
       events.push([v-b.radius,1],[v+b.radius,-1])
    }
    events.sort((a,b)=>a[0]-b[0]||b[1]-a[1])
    let count=0,worst=0
    for(const [,delta] of events){count+=delta;worst=Math.max(count,worst)}
    best=Math.min(best,worst/flat.length)
 }
 return 1-best
}
function fxScore(groups,bands){
 const apart=[],clashes=groups.map(()=>0)
 let margin=Infinity
 for(let i=0;i<groups.length;i++)for(let j=0;j<i;j++){
    let room=Infinity
    for(const a of bands[i])for(const b of bands[j]){
       const r=a.radius+b.radius
       room=Math.min(room,(fxDistance(a.at,b.at)-r)/Math.max(r,1e-14))
    }
    if(room>1e-7){
       clashes[i]|=1<<j;clashes[j]|=1<<i
       apart.push([j,i]);margin=Math.min(margin,room)
    }
 }
 // Maximum clique in the unresolved-pair graph bounds the number of
 // families a single unknown outcome could leave. At most seven vertices.
 let worst=1
 for(let mask=1;mask<(1<<groups.length);mask++){
    let size=0
    for(let i=0;i<groups.length;i++)if(mask>>i&1){
       if(mask&clashes[i]){size=0;break}
       size++
    }
    worst=Math.max(worst,size)
 }
 return {worst,apart,prune:fxProjection(bands),margin:apart.length?margin:0}
}
function fxNext(bank,groups,rows,excluded){
 const all=[],skips={}
 const skip=tag=>{skips[tag]=(skips[tag]||0)+1}
 if(groups.length<2)return {choice:null,skips,all}
 for(const [i,t] of bank.tests.entries()){
    if(rows.some(r=>r.test===i))continue
    if(excluded.includes('net/'+t.node)){skip('excluded');continue}
    const {reason,screen,bands}=fxDiscs(bank,groups,i)
    if(reason){skip(reason);continue}
    const score=fxScore(groups,bands)
    if(!score.apart.length&&(!groups.some(g=>!g.ref)||score.prune<.15)){skip('overlap');continue}
    all.push({...t,test:i,bands,screen,...score})
 }
 // Exhaust the noninvasive signal choices before asking for a separately
 // verified value. This code never drives a probe or an impedance route.
 if(!all.length)for(const p of passives(bank.d)){
    if(rows.some(r=>r.part===p.ref)||excluded.includes('part/'+p.ref))continue
    const bands=fxFamilies(groups,p),score=fxScore(groups,bands)
    if(score.apart.length||score.prune>=.2)all.push({part:p.ref,bands,...score})
 }
 const pairs=groups.length*(groups.length-1)/2
 for(const t of all){
    t.cover=t.apart.length
    const own=new Set(t.apart.map(p=>p.join('/')))
    for(const s of all){
       if(s===t)continue
       t.cover=Math.max(t.cover,own.size+s.apart.filter(p=>!own.has(p.join('/'))).length)
       if(t.cover===pairs)break
    }
 }
 all.sort((a,b)=>a.worst-b.worst||b.cover-a.cover||b.apart.length-a.apart.length||
    +(a.hz>0)- +(b.hz>0)||b.margin-a.margin||b.prune-a.prune||(a.hz||0)-(b.hz||0))
 return {choice:all[0]||null,skips,all}
}
function fxAnalyze(bank,rows,excluded=[]){
 const {groups,sole,joint}=fxRegions(bank,rows)
 const revisit=groups.length?[]:sole.flatMap((refs,i)=>refs.size?[i]:[])
 const status=!groups.length?'unexplained':groups.length>1?'ambiguous':groups[0].ref?'isolated':'nominal'
 return {groups,status,revisit,joint,...fxNext(bank,groups,rows,excluded)}
}
