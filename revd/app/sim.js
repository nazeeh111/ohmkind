// Linear small-signal prediction. Modified nodal analysis in SI. Backward Euler for zero-state steps.
const defaultLoad={series:4700,rin:1e9,cin:8e-12,stray:1.8e-12}
const tones=[10,30,100,300,1000,3000,10000]
const sq=x=>x*x, finite=x=>typeof x==='number'&&Number.isFinite(x)
const zeros=n=>new Float64Array(n)
const table=n=>Array.from({length:n},()=>zeros(n))
function factor(a){
 const n=a.length,p=[]
 for(let i=0;i<n;i++){
    let k=i
    for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j
    requireBG(Math.abs(a[k][i])>1e-20,'The circuit has a floating node or conflicting sources. Check the return path.')
    p.push(k);[a[i],a[k]]=[a[k],a[i]]
    for(let j=i+1;j<n;j++){
      const g=a[j][i]/a[i][i]
      a[j][i]=g
      if(g)for(let l=i+1;l<n;l++)a[j][l]-=g*a[i][l]
    }
 }
 return b=>{
   for(let i=0;i<n;i++)if(p[i]!==i)[b[i],b[p[i]]]=[b[p[i]],b[i]]
   for(let i=0;i<n;i++)for(let j=0;j<i;j++)b[i]-=a[i][j]*b[j]
   for(let i=n-1;i>=0;i--){
      for(let j=i+1;j<n;j++)b[i]-=a[i][j]*b[j]
      b[i]/=a[i][i]
      requireBG(finite(b[i]),'Numerical range exceeded. Review the model.')
   }
   return b
 }
}
function mna(parts){
 let names=[...new Set(parts.flatMap(p=>p.nets))].filter(n=>n!=='0')
 let n=names.length
 const rows=parts.map(({kind,value,nets})=>{
   const [a,b,c,d]=nets.map(s=>names.indexOf(s))
   return {kind,value,a,b,c,d,br:'VLE'.includes(kind)?n++:-1}
 })
 const base=table(n),dynamic=table(n),drive=zeros(n)
 function add(mat,i,j,x){if(i>=0&&j>=0)mat[i][j]+=x}
 for(const {kind,value:v,a,b,c,d,br} of rows){
    if(kind==='R'||kind==='C'){
      const mat=kind==='C'?dynamic:base,g=kind==='C'?v:1/v
      add(mat,a,a,g);add(mat,b,b,g);add(mat,a,b,-g);add(mat,b,a,-g)
    }else if(br>=0){
      add(base,a,br,1);add(base,b,br,-1);add(base,br,a,1);add(base,br,b,-1)
      if(kind==='L')dynamic[br][br]=-v
      if(kind==='V')drive[br]=v
      if(kind==='E'){add(base,br,c,-v);add(base,br,d,v)}
    }else throw Error('Unsupported device in the linear solver.')
 }
 return {names,n,base,dynamic,drive}
}
function ac(model,f){
 const {n,base,dynamic,drive}=model
 const a=table(2*n),b=zeros(2*n)
 for(let i=0;i<n;i++){
    b[i]=drive[i]
    for(let j=0;j<n;j++){
      a[i][j]=a[n+i][n+j]=base[i][j]
      a[n+i][j]=2*Math.PI*f*dynamic[i][j]
      a[i][n+j]=-a[n+i][j]
    }
 }
 const x=factor(a)(b)
 return model.names.map((_,i)=>[x[i],x[n+i]])
}
function validLoad(load){
 return Object.keys(defaultLoad).every(k=>finite(load[k])&&load[k]>0&&load[k]<=1e15)
}
// The D front end loads every non-ground strip. Inverting the *downstream*
// receiver response is a separate, complex calibration before trace comparison.
function loadedModel(design,load=defaultLoad){
 requireBG(design.canSim,'Use one grounded input and choose a separate output node.')
 requireBG(validLoad(load),'Missing or invalid input load.')
 const supply=design.parts.find(p=>p.kind==='V'),parts=design.parts.slice(),taps={}
 const groups=groupPins(design).groups
 for(const g of groups){
    const n=g.n
    if(n==='0')continue
    const q='@'+g.id
    taps[n]=q
    parts.push({kind:'C',nets:[n,'0'],value:load.stray},
       {kind:'R',nets:[n,q],value:load.series},{kind:'R',nets:[q,'0'],value:load.rin},{kind:'C',nets:[q,'0'],value:load.cin})
 }
 const m=mna(parts),targets=Object.fromEntries(Object.entries(taps).map(([k,q])=>[k,m.names.indexOf(q)]))
 return {m,targets,input:supply.nets[0],amplitude:supply.value,output:design.out}
}
function runSeries(system,delta,count,sub,stim,snapshot=null){
 const {m,targets,output}=system,{n,base,dynamic,drive}=m
 const rate=sub/delta,mat=table(n)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)mat[i][j]=base[i][j]+rate*dynamic[i][j]
 const lu=factor(mat),out=[],source=[]
 let prev=zeros(n)
 const nonzero=[]
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(dynamic[i][j])nonzero.push([i,j,dynamic[i][j]*rate])
 for(let t=1;t<=count*sub;t++){
    const value=stim?stim(t*delta/sub):1
    const b=drive.slice()
    if(value!==1)for(let i=0;i<n;i++)b[i]*=value
    for(let q=0;q<nonzero.length;q++){
       const edge=nonzero[q]
       b[edge[0]]+=edge[2]*prev[edge[1]]
    }
    prev=lu(b)
    if(t%sub===0){if(snapshot)snapshot(prev);out.push(prev[targets[output]]);source.push(value*system.amplitude)}
 }
 return {out,source}
}
// Form a constant-drive state update once. Eliminate algebraic-only columns, then
// square the affine map so 1024 implicit substeps cost ten small multiplies.
// The last row carries the normalized drive and is held fixed inside each update.
function transitionD(sys,delta,steps=1024,all=false){
 const {base,dynamic,drive,n}=sys.m
 const rounds=Math.log2(steps)
 requireBG(Number.isInteger(rounds)&&rounds>=0&&rounds<=20&&delta>0,'Invalid integration schedule.')
 const rate=steps/delta,target=sys.targets[sys.output]
 const columns=Array.from({length:n},(_,i)=>i).filter(i=>all||i===target||dynamic.some(row=>row[i]))
 const m=columns.length,mat=table(n)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)mat[i][j]=base[i][j]+dynamic[i][j]*rate
 const solve=factor(mat)
 let step=table(m+1)
 for(let j=0;j<=m;j++){
   const b=j===m?drive.slice():Float64Array.from(dynamic,r=>r[columns[j]]*rate)
   const col=solve(b)
   for(let i=0;i<m;i++)step[i][j]=col[columns[i]]
 }
 step[m][m]=1
 for(let r=0;r<rounds;r++){
    const next=table(m+1)
    for(let i=0;i<=m;i++)for(let j=0;j<=m;j++){
       let z=step[i][j]
       if(z)for(let k=0;k<=m;k++)next[i][k]+=z*step[j][k]
    }
    step=next
 }
 const out=columns.indexOf(target)
 let state=zeros(m+1),next=zeros(m+1)
 return v=>{
   state[m]=v
   for(let i=0;i<m;i++){
     let z=0
     for(let j=0;j<=m;j++)z+=step[i][j]*state[j]
     next[i]=z
   }
   const tmp=state;state=next;next=tmp
   requireBG(finite(state[out])&&Math.abs(state[out])<1e12,'Unstable model or excessive dynamic range.')
   return all?state.slice(0,n):state[out]
 }
}
function stepD(sys,delta,count,steps=1024){
 const push=transitionD(sys,delta,steps)
 return {out:Array.from({length:count},()=>push(1)),source:Array(count).fill(sys.amplitude)}
}

function prediction(design,load=defaultLoad,dt=50e-6,sub=1024,freq=tones){
 requireBG(finite(dt)&&dt>0,'Invalid sample spacing.')
 const sys=loadedModel(design,load),k=sys.targets[design.out],m=sys.m
 const step=(sub>=16?stepD(sys,dt,60,sub):runSeries(sys,dt,60,sub)).out,v=freq.map(f=>ac(m,f)[k])
 const dc=factor(m.base)(m.drive.slice())[k]
 return {dc:[dc],step,db:v.map(([x,y])=>20*Math.log10(Math.max(1e-12,Math.hypot(x,y)))),phase:v.map(([x,y])=>Math.atan2(y,x)*180/Math.PI)}
}
function withValues(d,changes){
 return {...d,parts:d.parts.map(p=>({...p,value:changes[p.ref]??p.value}))}
}
const radDiff=(a,b)=>(((a-b+180)%360+360)%360)-180
const models=new Map()
function envelope(d,load=defaultLoad,dt=50e-6){
 const varying=d.parts.filter(p=>p.tol>0)
 requireBG(varying.length<=6,'Tolerance comparison supports up to six variable devices. The placement guide is still available.')
 const key=JSON.stringify([d.parts,d.out,load,dt])
 if(models.has(key))return models.get(key)
 const nominal=prediction(d,load,dt)
 const vs=d.parts.find(p=>p.kind==='V').value
 const allowance={dc:.02,step:.05*Math.abs(vs),db:.5,phase:5}
 const bounds={}
 for(const m of Object.keys(nominal))bounds[m]=nominal[m].map(z=>[z-allowance[m],z+allowance[m]])
 for(let mask=0;mask<2**varying.length;mask++){
   let changes={}
   varying.forEach((p,i)=>changes[p.ref]=p.value*(1+((mask>>i)&1?1:-1)*p.tol))
   const trace=prediction(withValues(d,changes),load,dt)
   for(const [m,curve] of Object.entries(trace))curve.forEach((val,i)=>{
      const x=m==='phase'?nominal[m][i]+radDiff(val,nominal[m][i]):val
      const range=bounds[m][i]
      range[0]=Math.min(range[0],x-allowance[m]);range[1]=Math.max(range[1],x+allowance[m])
   })
 }
 const result={nominal,bounds,dt,freq:tones,load}
 if(models.size>16)models.delete(models.keys().next().value)
 models.set(key,result)
 return result
}
function scoreTrace(model,samples){
 const checks={}
 for(let m of ['dc','step','db','phase']){
   const curve=samples?.[m],range=model.bounds[m]
   requireBG(Array.isArray(curve)&&curve.length===range.length&&curve.every(finite),'Missing or invalid '+m+' record.')
   let excess=0,index=0
   curve.forEach((y,i)=>{
     const predicted=model.nominal[m][i],v=m==='phase'?predicted+radDiff(y,predicted):y
     const err=Math.max(0,range[i][0]-v,v-range[i][1])
     if(err>excess){excess=err;index=i}
   })
   checks[m]={pass:excess===0,excess,index}
 }
 return checks
}
// Use measured part values where available. A substitution remains a simulated candidate.
function tune(d,ref,goal,measured={},load=defaultLoad){
 requireBG(finite(goal)&&goal>=10&&goal<=10000,'Choose a cutoff from 10 Hz to 10 kHz.')
 const varied=d.parts.find(p=>p.ref===ref)
 requireBG(varied&&'RC'.includes(varied.kind),'Choose a resistor or capacitor to tune.')
 requireBG(d.parts.some(p=>p.kind==='C')&&!d.parts.some(p=>p.kind==='L'),'Only low-pass RC models are supported for automatic tuning.')
 const active=withValues(d,measured)
 const dbAt=(dd,f)=>{
   const q=loadedModel(dd,load)
   return 20*Math.log10(Math.max(1e-12,mod(ac(q.m,f)[q.targets[dd.out]])))
 }
 function estimate(dd){
    let min=1,max=100000
    const dc=dcOf(loadedModel(dd,load))
    requireBG(dc>1e-6,'A low-pass response with nonzero DC gain is required.')
    const threshold=20*Math.log10(dc)-3.010299957
    if(dbAt(dd,min)<threshold||dbAt(dd,max)>threshold)return null
    for(let k=0;k<17;k++){
      let mid=Math.sqrt(min*max)
      if(dbAt(dd,mid)>threshold)min=mid;else max=mid
    }
    return Math.sqrt(min*max)
 }
 const prior=estimate(active)
 requireBG(prior,'Measured values do not define a cutoff in the model range.')
 const candidates=[]
 const old=active.parts.find(p=>p.ref===ref).value
 for(let i=-2;i<=2;i++)for(let x of [1,1.2,1.5,1.8,2.2,2.7,3.3,3.9,4.7,5.6,6.8,8.2]){
    const val=Number((x*10**(i+Math.floor(Math.log10(old)))).toPrecision(6))
    if(varied.kind==='R'?val<1000||val>1000000:val<1e-10||val>1e-4)continue
    const alt=withValues(active,{[ref]:val})
    const dc=dcOf(loadedModel(alt,load))
    if(dc>0)candidates.push({val,alt,loss:Math.abs(dbAt(alt,goal)-20*Math.log10(dc)+3.010299957)})
 }
 const win=candidates.sort((a,b)=>a.loss-b.loss)[0]
 requireBG(win,'No standard value fits this range.')
 const after=estimate(win.alt)
 requireBG(after,'No usable standard value.')
 const predicted=envelope(win.alt,load)
 const corners=[]
 const vary=win.alt.parts.filter(p=>p.tol)
 for(let i=0;i<2**vary.length;i++){
   const dd=withValues(win.alt,Object.fromEntries(vary.map((p,j)=>[p.ref,p.value*(1+((i>>j)&1?1:-1)*p.tol)])))
   const f=estimate(dd)
   requireBG(f,'A tolerance corner is outside the model range.');corners.push(f)
 }
 return {ref,prior,old,value:win.val,after,goal,better:Math.abs(Math.log(after/goal))+1e-6<Math.abs(Math.log(prior/goal)),interval:[Math.min(...corners),Math.max(...corners)],nominal:predicted.nominal,bounds:predicted.bounds,before:prediction(active,load),alt:win.alt}
}
