// A circuit that explains the data is a useful counterexample. A small
// residual by itself is not proof that the corresponding part is faulty.
// This search is deliberately incomplete. Never prune from a failed fit.
function fxWitness(bank,rows,group){
 if(!group?.ref||!rows.some(r=>!r.part))return null
 const ref=group.ref,{d,load}=bank,p=bank.parts.find(t=>t.ref===ref)
 const rest={}
 for(const r of rows.filter(r=>r.part&&r.part!==ref)){
    const part=bank.parts.find(p=>p.ref===r.part),[l,h]=fxLimits(part)
    if(l>r.high||h<r.low)return null
    rest[r.part]=clip(part.value,Math.max(l,r.low),Math.min(h,r.high))
 }
 // Re-evaluate two fixed endpoints with all other values shared. The
 // numerator and denominator, separately, are affine in this one part.
 const apply=v=>withValues(d,{...rest,[ref]:v})
 const models=[.1,10].map(t=>loadedModel(apply(t*p.value),load))
 const part=rows.find(r=>r.part===ref)
 const check=rows.filter(r=>!r.part).map(row=>{
    const ends=models.map(m=>{
       const s=fxSolve(m.m,row.hz)
       return {a:fxMul(s.det,s.read(m.targets[row.node])),b:s.det}
    })
    return {row,ends,z:fxCoordinate(row),err:fxError(row.hz,Math.abs(row.volts))}
 })
 const fraction=bank.family[group.index].fraction
 function mismatch(v){
    const t=fraction(v)
    let worst=0
    for(const q of check){
       const x=fxMix(q.ends[0],q.ends[1],t)
       const next=fxDiv(x.a,x.b)
       worst=Math.max(worst,fxDistance(next,q.z)/q.err)
    }
    return worst
 }
 let best=Infinity,value
 function offer(v){
    const s=mismatch(v)
    if(s<best){best=s;value=v}
    return s
 }
 for(const {range} of group.boxes){
    let [l,h]=range
    if(part){l=Math.max(l,part.low);h=Math.min(h,part.high)}
    if(l>h)continue
    offer(l);offer(h)
    for(let j=0;j<24;j++){
       const a=l+(h-l)/3,b=h-(h-l)/3
       if(offer(a)<=offer(b))h=b
       else l=a
    }
 }
 if(!(best<=1&&finite(value)))return null
 // Cross-check the concrete proposal with the original real block
 // solver at every measured point, without determinant interpolation.
 const altered=loadedModel(apply(value),load)
 let relative=0
 for(const q of check){
    const {node,hz}=q.row
    const s=ac(altered.m,hz)[altered.targets[node]]
    relative=Math.max(relative,fxDistance(s,q.z)/q.err)
 }
 if(!(relative<=1))return null
 return {ref,kind:p.kind,nominal:p.value,value,rest,relative,
    direct:part?part.low<=p.value&&p.value<=part.high?'both':'different':'missing'}
}
// Hold the original strip loads fixed. There is no extra receiver on
// the hidden junction of a series pair. This is an ideal two-terminal
// identity, with no modeled parasitics on that internal node.
function fxAlias(bank,fit){
 const {kind,value,nominal:n,ref}=fit
 const parallel=kind==='C'?value>n:value<n
 const extra=value>n?value-n:n*value/(n-value)
 if(!(finite(extra)&&extra>0))return null
 const original=withValues(bank.d,fit.rest),p=original.parts.find(t=>t.ref===ref)
 const altered=withValues(original,{[ref]:value})
 const baseline=loadedModel(original,bank.load),single=loadedModel(altered,bank.load)
 const pair=original.parts.map(t=>({...t,nets:[...t.nets]}))
 const first=pair.find(t=>t.ref===ref)
 // Use synthetically named internal nodes inaccessible to the parser.
 const ends=[...first.nets]
 if(!parallel){first.nets[1]='@inner';ends[0]='@inner'}
 pair.push({kind,value:extra,nets:ends})
 for(const {id,n:node} of groupPins(original).groups){
    if(node==='0')continue
    const a='@'+id,t=bank.load
    pair.push({kind:'C',nets:[node,'0'],value:t.stray},
       {kind:'R',nets:[node,a],value:t.series},{kind:'R',nets:[a,'0'],value:t.rin},
       {kind:'C',nets:[a,'0'],value:t.cin})
 }
 const m=mna(pair)
 // The midpoint of series capacitors floats at DC. Ideal parallel
 // inductors have indeterminate branch currents at DC. Solve only the
 // terminal equations in these two cases. Never add a fake conductance.
 const dcReduction=(!parallel&&kind==='C')?'open':(parallel&&kind==='L')?'short':null
 let peak=0,strongest=null
 for(const hz of new Set(bank.tests.map(t=>t.hz))){
    const reduced=hz===0&&dcReduction,other=reduced?baseline.m:m
    const a=ac(single.m,hz),b=ac(other,hz),c=ac(baseline.m,hz)
    for(const node of bank.nodes){
       const target=single.targets[node],j=other.names.indexOf(single.m.names[target])
       if(j<0)return null
       const s=a[target],t=b[j],replacement=c[baseline.targets[node]]
       peak=Math.max(peak,fxDistance(s,t))
       const gap=fxDistance(replacement,t)
       if(!strongest||strongest.gap<gap)strongest={node,hz,one:s,two:t,after:replacement,gap}
    }
 }
 if(!(peak<=1e-6))return null
 return {...fit,parallel,extra,dcReduction,terminals:p.nets,peak,count:bank.tests.length,strongest}
}
function fxChallenge(bank,rows,group){
 try{
    const fit=fxWitness(bank,rows,group)
    return fit&&fxAlias(bank,fit)
 }catch{return null}
}
