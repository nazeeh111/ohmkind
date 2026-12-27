// Recorded ratios only. This module has no connection to test hardware.
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1]]
const times=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]]
const mod=a=>Math.hypot(...a), complexOK=a=>Array.isArray(a)&&a.length===2&&a.every(finite)
const inv=a=>{const d=sq(a[0])+sq(a[1]);requireBG(d>1e-32&&finite(d),'Indistinguishable from an open or short.');return [a[0]/d,-a[1]/d]}
const divide=(a,b)=>times(a,inv(b))
function calibrateRatio(sample,route){
 const {short,open,load,ohms,check,known,raw}=sample
 requireBG(sample.route===route&&sample.mode==='rlc'&&sample.standardHz===sample.hz,'Missing impedance calibration for this route or frequency.')
 requireBG([short,open,load,check,known,raw].every(complexOK)&&finite(ohms)&&ohms>0,'Calibration data are incomplete.')
 requireBG(Math.min(...[minus(open,load),minus(open,short),minus(load,short)].map(mod))>.001,'Open, short and reference standards are not separated.')
 const k=times([ohms,0],divide(minus(open,load),minus(load,short)))
 function correct(x){
   requireBG(Math.min(mod(minus(open,x)),mod(minus(short,x)))>.0001,'The ratio is too close to an open or short.')
   return times(k,divide(minus(x,short),minus(open,x)))
 }
 const err=mod(minus(divide(correct(check),known),[1,0]))
 requireBG(err<=.01,'The separate check standard exceeds 1% error.')
 return {z:correct(raw),err}
}
function background(components,a,b,f){
 // Set b to local reference and find the passive island reachable from a.
 const reaches=new Set([a])
 for(let j=0;j<=components.length;j++)for(const p of components)if(p.nets.some(k=>reaches.has(k)))p.nets.forEach(k=>reaches.add(k))
 if(!reaches.has(b))return [0,0]
 const label=n=>n===b?'0':'N'+n
 const net=components.filter(p=>reaches.has(p.nets[0])).map(p=>({...p,nets:p.nets.map(label)}))
 const m=mna([...net,{kind:'V',value:1,nets:[label(a),'0']}])
 const vals=ac(m,f),value=n=>n===b?[0,0]:vals[m.names.indexOf(label(n))]
 let total=[0,0]
 for(const p of components)if(p.nets.includes(a)){
    const other=p.nets.find(s=>s!==a)
    const w=2*Math.PI*f,z=p.kind==='R'?[p.value,0]:p.kind==='L'?[0,w*p.value]:[0,-1/(w*p.value)]
    const y=divide(minus([1,0],value(other)),z)
    total=[total[0]+y[0],total[1]+y[1]]
 }
 return total
}
function identify(record){
 try{
   const {port,route,samples,network,uncertainty}=record
   requireBG(record.isolated===true&&record.returnVerified===true&&record.passive===true,'Isolation, return topology or passive behavior is unresolved. No new test is permitted.')
   requireBG(typeof route==='string'&&route.length>0&&Array.isArray(port)&&port.length===2&&port.every(n=>typeof n==='string'&&n.length)&&port[0]!==port[1],'Two distinct terminal nodes are required.')
   requireBG(finite(uncertainty)&&uncertainty>0&&uncertainty<=.02,'Specify calibrated complex uncertainty up to 2%.')
   requireBG(Array.isArray(network)&&network.length<=6,'Surrounding network is missing or too large to bound.')
   for(const p of network){
     requireBG(['R','L','C'].includes(p.kind)&&Array.isArray(p.nets)&&p.nets.length===2&&p.nets[0]!==p.nets[1]&&p.nets.every(n=>typeof n==='string'),'An active or unrecognized branch prevents passive subtraction.')
     requireBG(finite(p.value)&&p.value>0&&finite(p.tol)&&p.tol>=0&&p.tol<=.25,'Another branch has an unknown value. These terminals only reveal a combined impedance.')
   }
   requireBG(Array.isArray(samples)&&samples.length>=3&&samples.length<=24&&samples.every(s=>finite(s.hz)&&s.hz>=1&&s.hz<=1e4),'Use three or more calibrated frequencies between 1 Hz and 10 kHz.')
   const hz=samples.map(s=>s.hz)
   requireBG(new Set(hz).size===hz.length&&Math.max(...hz)/Math.min(...hz)>=4,'Use a wider sweep to distinguish an inductor from a capacitor.')
   const data=samples.map(s=>{
     const {z,err}=calibrateRatio(s,route),y=inv(z),rest=background(network,...port,s.hz)
     const residual=minus(y,rest),zx=inv(residual)
     let spread=0
     for(let j=0;j<2**network.length;j++){
       const altered=network.map((p,i)=>({...p,value:p.value*(1+(((j>>i)&1)?1:-1)*p.tol)}))
       spread=Math.max(spread,mod(minus(background(altered,...port,s.hz),rest)))
     }
     const u=spread+mod(y)*(err+uncertainty)/(1-err-uncertainty)
     const relative=u/Math.max(mod(residual)-u,1e-20)
     requireBG(relative<.05,'The surrounding network masks the part. Small measurement errors could change its value by over 5%.')
     return {hz:s.hz,terminal:z,corrected:zx,relative,otherY:rest}
   })
   const candidates=[]
   for(const kind of ['R','C','L']){
      const vals=data.map(({hz,corrected:[r,x]})=>kind==='R'?r:kind==='L'?x/(2*Math.PI*hz):-1/(x*2*Math.PI*hz))
      if(!vals.every(v=>v>0&&finite(v)))continue
      const value=vals.slice().sort((a,b)=>a-b)[Math.floor(vals.length/2)]
      const series=kind==='R'?0:Math.max(0,data.reduce((s,v)=>s+v.corrected[0],0)/data.length)
      const errors=data.map(({hz,corrected:z})=>{
        const w=2*Math.PI*hz
        const pred=kind==='R'?[value,0]:[series,kind==='C'?-1/(w*value):w*value]
        return mod(minus(z,pred))/mod(z)
      })
      const bound=Math.max(...vals.map((v,i)=>Math.abs(v/value-1)+data[i].relative*mod(data[i].corrected)/Math.abs(data[i].corrected[kind==='R'?0:1])))
      if(Math.max(...errors)<.04&&bound<=.05)candidates.push({kind,value,series,bound,error:Math.max(...errors)})
   }
   requireBG(candidates.length===1,'The sweep does not uniquely fit a single passive part within 5%. Check for mixed behavior or an unmodeled path.')
   return {status:'identified',...candidates[0],data}
 }catch(e){return {status:'ambiguous',reason:e.message}}
}
