// Three sample temporal filter on independent ID readings. No guessed identity from a planned position.
const codes=[1000,1500,2100,2700,3400,4200,5100,6100,7200,8500,10000,11800,14000,16500,19600,23200,28000,34000,42000,56000]
const adcSlots=[0,2,3,5,6]
function decodeADC(raw){
 requireBG(Array.isArray(raw)&&raw.length===96&&raw.every(x=>Number.isInteger(x)&&x>=0&&x<=65535),'Malformed ADC frame.')
 const found={},occupied={},uncertain=[]
 for(let c=0;c<12;c++){
   const at=j=>raw[c*8+j]/65535,ratio=j=>at(j)/(1-at(j))
   const k=(ratio(4)-ratio(1))/(22000-330),b=ratio(1)-k*330
   requireBG(Math.abs(at(7)-(k*1e5+b)/(1+k*1e5+b))<.008&&k>.000097&&k<.000103&&b>.085&&b<.16,'Reference failure on strip '+(c+1)+'. Inspect the address bus.')
   for(const [r,s] of adcSlots.entries()){
     const h=rows[r]+(c+1),v=at(s)
     if(v>.96)continue
     occupied[h]=true
     const hits=codes.map((code,i)=>({i,ideal:(k*code+b)/(1+k*code+b)})).filter(o=>Math.abs(o.ideal-v)<=.009)
     if(hits.length!==1){uncertain.push(h);continue}
     const id=hits[0].i+1
     requireBG(!found[id],'Duplicate lead tag '+id+'. Check both adapters.')
     found[id]=h
   }
 }
 return {found,occupied,uncertain}
}
function stableKey(data){
 return JSON.stringify(data,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
class Watch {
 constructor(){this.lastSeq=0;this.seen=0;this.lastAt=null;this.stable=null;this.revision=0;this.dirty=true}
 expire(){
   this.seen=0;this.candidate='';this.dirty=true;this.stable=null;this.lastAt=null
 }
 ingest(frame,now){
   try{
     requireBG(frame?.v===3&&Number.isSafeInteger(frame.seq)&&frame.seq>this.lastSeq&&finite(now),'Missing or stale board frame.')
     if(frame.seq!==this.lastSeq+1||this.lastAt===null||now-this.lastAt>300||now<this.lastAt)this.expire()
     const decoded=decodeADC(frame.adc),s=stableKey(decoded)
     this.lastAt=now;this.lastSeq=frame.seq
     if(s!==this.candidate){
       this.seen=1;this.dirty=true;this.stable=null;this.candidate=s
     }else this.seen++
     if(this.seen===3){this.stable=decoded;this.revision++;this.dirty=false;return {changed:true,decoded}}
     return {changed:false,decoded:this.stable}
   }catch(e){this.expire();throw e}
 }
 current(now){
    if(this.lastAt==null||now-this.lastAt>300||now<this.lastAt)this.expire()
    return this.stable
 }
}
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]
function contactStatus(m){
 const unknown={state:'unknown'}
 if(!m||m.reference_ok!==true||m.pickup_ok!==true||!finite(m.residual_uv)||m.residual_uv<0||m.residual_uv>5||
    !Array.isArray(m.samples)||m.samples.length<8||m.samples.length>256)return unknown
 const amps=[],ohms=[]
 for(const q of m.samples){
    if(!Array.isArray(q)||q.length!==4||!q.every(x=>finite(x)&&Math.abs(x)<1.8))return unknown
    const [i,v,iz,vz]=q,amp=(i-iz)/(5+80000/820)/100,drop=(v-vz)/(5+80000/820)
    if(amp<8e-6||amp>42e-6||Math.abs(drop)>.012)return unknown
    amps.push(amp);ohms.push(drop/amp)
 }
 let r=median(ohms),u=Math.max(.15,3*Math.sqrt(ohms.reduce((s,x)=>s+sq(x-r),0)/(ohms.length-1)))+m.residual_uv*1e-6/Math.min(...amps)
 if(r-u<-.5||u>1)return unknown
 return {state:r+u<=1?'good':r-u>=2?'poor':'unknown',r,u}
}
function decodeParts(decoded,inventory){
 const seen={},leads={},kinds={},unnamed=decoded.uncertain.slice(),identities=new Set()
 requireBG(Array.isArray(inventory)&&inventory.length<=60,'Inventory must contain at most 60 lead entries.')
 for(const entry of inventory){
    const {id,ref,pin,kind}=entry,key=tagKey(ref,pin-1)
    requireBG(typeof ref==='string'&&ref===safeRef(ref)&&['R','C','L','E','V','W'].includes(kind)&&Number.isInteger(pin)&&pin>=1&&pin<=4&&
      Number.isInteger(id)&&id>=1&&id<=60&&!seen[id]&&!identities.has(key),'Invalid or duplicate inventory assignment.')
    identities.add(key);seen[id]=true
    const h=decoded.found[id]
    if(h){
      requireBG(!kinds[ref]||kinds[ref]===kind,'Inconsistent independent part labels.')
      kinds[ref]=kind;leads[key]=h
    }
 }
 for(const [id,h] of Object.entries(decoded.found))if(!seen[id])unnamed.push(h)
 return {leads,kinds,unnamed}
}
const pairKey=(a,b)=>a<b?a+'-'+b:b+'-'+a
function reconstructEvidence(e){
 const {decoded,inventory,contacts,pairs,readings}=e
 requireBG(decoded&&Array.isArray(decoded.uncertain)&&decoded.found&&decoded.occupied,'No complete frame.')
 const sites=Object.values(decoded.found)
 requireBG(Object.keys(decoded.found).every(i=>/^[1-9]\d?$/.test(i)&&+i<=60)&&
   Object.values(decoded.occupied).every(v=>v===true)&&decoded.uncertain.every(h=>!sites.includes(h)&&decoded.occupied[h]===true),'Inconsistent occupied locations or adapter identifiers.')
 requireBG([...sites,...decoded.uncertain,...Object.keys(decoded.occupied)].every(h=>sockets.includes(h))&&
   sites.every(h=>decoded.occupied[h]===true)&&new Set(sites).size===sites.length,'Missing or conflicting occupancy.')
 const {leads,kinds,unnamed}=decodeParts(decoded,inventory)
 const uf=unionFind(),status={},nodes={},parts={},conductors=[]
 let full=true
 for(let a=1;a<=12;a++)for(let b=a+1;b<=12;b++){
   const q=pairs?.[pairKey(a,b)]
   if(!finite(q)||q<0||q>1&&q<100){full=false;continue}
   if(q<=1){uf.link(a,b);conductors.push([a,b])}
 }
 // Each measured conductor relation must agree with its entire connected component.
 for(let i=1;i<=12;i++)for(let j=i+1;j<=12;j++)if(uf.find(i)===uf.find(j)&&pairs?.[pairKey(i,j)]>1)full=false
 for(const h of Object.keys(decoded.occupied))if(!sites.includes(h)&&!unnamed.includes(h))unnamed.push(h)
 for(const [k,h] of Object.entries(leads)){
    const r=pinName(k),pickup=contacts?.[h]
    const q=status[k]=pickup?.revision!=null&&pickup.revision!==e.revision?{state:'unknown'}:contactStatus(pickup)
    nodes[k]=q.state==='good'?uf.find(column(h)):null
    if(!parts[r])parts[r]={kind:kinds[r],pins:{},value:readings?.[r]??null}
    parts[r].pins[pinNo(k)+1]={site:h,contact:q.state,node:nodes[k]}
 }
 return {leads,kinds,unnamed,full,status,nodes,parts,conductors,stripNodes:Array.from({length:12},(_,i)=>uf.find(i+1))}
}
// Exact replay association, not authentication or a hardware interlock.
function basis(design,e){
 const {revision,decoded,inventory,contacts,pairs,readings,load,dt,profile}=e
 return stableKey({revision,decoded,inventory,contacts,pairs,readings,load,dt,profile,parts:design.parts,out:design.out})
}
function assess(d,e){
 requireBG(Number.isSafeInteger(e.revision)&&e.revision>=1,'Invalid revision.')
 const g=reconstructEvidence(e),{pieces,keys,jumpers}=groupPins(d)
 const report=(finding,pin=null,more={})=>({finding,pin,graph:g,revision:e.revision,checks:{},...more})
 for(const p of pieces.filter(p=>p.kind==='V')){
    const [a,b]=pinsOf(p)
    if(g.leads[a]&&g.leads[b]&&g.stripNodes[column(g.leads[a])-1]===g.stripNodes[column(g.leads[b])-1]){
      if(g.full&&g.nodes[a]!=null&&g.nodes[b]!=null&&g.kinds[p.ref]==='V')return report('short',a)
      return report('possible-short',a,{reason:'Keep power disconnected. The supply positions share a strip or link, but contact or path evidence is incomplete.'})
    }
 }
 if(g.unnamed.length)return report('unknown',null,{reason:'Unidentified occupied socket '+g.unnamed[0]})
 if(Object.keys(g.leads).some(k=>!keys.includes(k)))return report('identity',null,{reason:'Extra part or unmatched lead tag.'})
 for(const p of pieces)for(const k of pinsOf(p)){
    if(!g.leads[k])return report('occupancy',k)
    if(g.kinds[p.ref]!==p.kind)return report('identity',k)
    if(g.status[k].state==='poor')return report('contact',k)
    if(g.status[k].state!=='good')return report('unknown',k,{reason:'No qualified electrical contact reading for '+k})
 }
 if(!g.full)return report('unknown',null,{reason:'Awaiting the full strip continuity record.'})
 for(const j of jumpers){
    const [a,b]=pinsOf(j)
    if(g.nodes[a]!==g.nodes[b])return report('wiring',a,{reason:'Jumper ends do not conduct.'})
 }
 const map=mapNets(d.parts,g.nodes)
 if(!map){
   for(const p of pieces.filter(p=>['C','V'].includes(p.kind)&&p.polar)){
      const [a,b]=pinsOf(p)
      if(mapNets(d.parts,{...g.nodes,[a]:g.nodes[b],[b]:g.nodes[a]}))return report('polarity',a)
   }
   const candidates=[]
   for(let k of keys){
      for(let n of new Set(Object.values(g.nodes))){
         if(n!==g.nodes[k]&&mapNets(d.parts,{...g.nodes,[k]:n})){candidates.push(k);break}
      }
   }
   return report('wiring',candidates[0]||null,{candidates})
 }
 if(jumpers.some(p=>pinsOf(p).some(k=>g.nodes[k]!==map.get(p.nets[0]))))return report('wiring',null,{reason:'A jumper is on a different net.'})
 let mismatch=null
 for(const p of d.parts.filter(p=>['R','L','C'].includes(p.kind))){
   const reading=g.parts[p.ref].value
   if(!finite(reading)||reading<=0)return report('unknown',p.ref+'.1',{reason:'Part identity or value needs independent confirmation.'})
   if(Math.abs(reading/p.value-1)>p.tol+.05&&!mismatch)mismatch=p
 }
 const code=mismatch?.kind==='C'?'capacitance':'identity'
 if(!e.capture||typeof e.capture.id!=='string'||!e.capture.id.trim()||e.capture.basis!==basis(d,e))return mismatch?report(code,mismatch.ref+'.1'):report('stale')
 requireBG(e.capture.simultaneous===true&&e.capture.sequential===true,'Capture timing is unspecified.')
 const model=envelope(d,e.load,e.dt),checks=scoreTrace(model,e.capture.samples)
 const extra={model,checks,samples:e.capture.samples}
 if(mismatch)return report(code,mismatch.ref+'.1',extra)
 if(Object.values(checks).some(c=>!c.pass))return report('performance',null,extra)
 return report('healthy',null,extra)
}
function verifyRepair(d,before,after){
 const first=assess(d,before),second=assess(d,after)
 const failed=Object.keys(first.checks).filter(m=>!first.checks[m].pass)
 const repeat=['structure','identity','dc','step','db','phase']
 const accepted=!['healthy','unknown','stale','possible-short'].includes(first.finding)&&after.revision>before.revision&&
    first.finding!==second.finding&&second.finding==='healthy'&&typeof after.capture?.id==='string'&&after.capture.id.length>0&&after.capture.id!==before.capture?.id&&
    Object.keys(second.checks).length===4&&Object.values(second.checks).every(c=>c.pass)
 return {accepted,before:first.finding,after:second.finding,repeat,failed,from:before.revision,to:after.revision}
}
