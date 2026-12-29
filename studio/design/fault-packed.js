// Keep tolerance endpoints adjacent in memory. The numerical search,
// tests and exclusion rules live in fault-study.js, frozen for replay.
// This representation only changes how an interval reads its vertices.
function fxPlane(model,k){
 const count=model.low.length,fields={}
 for(const key in model.low[0][k]){
    const values=new Float64Array(4*count)
    for(let j=0;j<count;j++){
       const a=model.low[j][k][key],b=model.high[j][k][key]
       values[4*j]=a[0];values[4*j+1]=a[1];values[4*j+2]=b[0];values[4*j+3]=b[1]
    }
    fields[key]=values
 }
 return {fields,temp:new Float64Array(8*count)}
}
function fxRows(bank,box,k){
 const model=bank.family[box.family]
 if(!box.family)return model.columns.map(p=>p[k])
 if(!model.planes)model.planes=[]
 if(!box.f)box.f=box.range.map(v=>clip(model.fraction(v),0,1))
 const plane=model.planes[k]??(model.planes[k]=fxPlane(model,k))
 return {plane,ends:box.f}
}
function fxBand(rows,field,den){
 if(!rows.plane)return fxReferenceBand(rows,field,den)
 // Scratch is read synchronously and never stored in a result. Preserve
 // the addition order and interpolation at both interval endpoints.
 const {fields,temp:t}=rows.plane,d=fields[den],n=fields[field]
 let dr=0,di=0,ar=0,ai=0
 for(let r=0;r<2;r++){
    const f=rows.ends[r],s=1-f
    for(let i=0,j=r*d.length;i<d.length;i+=4,j+=4){
       dr+=t[j]=s*d[i]+f*d[i+2]
       di+=t[j+1]=s*d[i+1]+f*d[i+3]
       ar+=t[j+2]=s*n[i]+f*n[i+2]
       ai+=t[j+3]=s*n[i+1]+f*n[i+3]
    }
 }
 const length=Math.hypot(dr,di)
 if(!(length>0&&finite(length)))return null
 const at=fxDiv([ar,ai],[dr,di])
 const x=dr/length,y=di/length
 let radius=0
 for(let i=0;i<t.length;i+=4){
    const p=t[i],q=t[i+1],dot=p*x+q*y
    // Most denominators are well inside one half-plane. Use the L1
    // upper bound there, and the original norm at the boundary.
    if(dot<=(Math.abs(p)+Math.abs(q))*1e-8&&dot<=Math.hypot(p,q)*1e-8)return null
    const a=t[i+2]-at[0]*p+at[1]*q,b=t[i+3]-at[0]*q-at[1]*p
    // Cheap bounds only skip points whose contribution is already
    // covered. Retain the original norm for any possible new maximum.
    const limit=radius*dot*(1-1e-12)
    if(Math.abs(a)+Math.abs(b)<limit)continue
    if(limit>1e-120&&limit<1e120&&a*a+b*b<limit*limit)continue
    radius=Math.max(radius,Math.hypot(a,b)/dot)
 }
 radius=radius*(1+1e-9)+1e-10*(1+fxMag(at))
 return finite(radius)&&at.every(finite)?{at,radius}:null
}
// Only the determinant and the replaced-column determinants are
// extrapolated. Both are affine in each component (conductance for R).
// Fall back to direct solves for narrow tolerance, cancellation, or a
// determinant that changes direction. Never interpolate a voltage.
function fxExtremes(corners,nominal,base,axes,p,j,lo,hi){
 const from=axes.indexOf(j)
 const resolved=()=>({low:corners(j,lo),high:corners(j,hi)})
 if(from<0||p.tol<.009||nominal.length<8)return resolved()
 const [a,b]=base[j],bit=1<<from,count=nominal.length>>1
 const coefficient=p.kind==='R'?v=>(1/a-1/v)/(1/a-1/b):v=>(v-a)/(b-a)
 const keys=Object.keys(nominal[0][0])
 function axis(v){
    const f=coefficient(v),s=1-f
    const rows=[]
    for(let k=0;k<count;k++){
       const low=(k&(bit-1))+((k>>from)<<(from+1))
       const u=nominal[low],w=nominal[low+bit],sample=[]
       for(let i=0;i<u.length;i++){
          const cell={}
          for(const key of keys){
             const x=u[i][key],y=w[i][key]
             const l=s*x[0],r=f*y[0],m=s*x[1],n=f*y[1],re=l+r,im=m+n
             const size=Math.abs(re)+Math.abs(im)
             if(!(size<1e112)||size<1e-7*(Math.abs(l)+Math.abs(r)+Math.abs(m)+Math.abs(n)))return null
             if((key==='t'||key==='b')&&x[0]*re+x[1]*im<=0)return null
             cell[key]=[re,im]
          }
          sample.push(cell)
       }
       rows.push(sample)
    }
    return rows
 }
 const low=axis(lo),high=low&&axis(hi)
 return high?{low,high}:resolved()
}
