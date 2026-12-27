// The observed graph is computed from measurement records. No design-assigned socket is used here.
function qualifiedContacts(raw,observed){
 if(!coldEvidence(raw.cold,raw.revision)||!raw.contacts)return {}
 const result={},ids=new Map()
 for(const [h,x] of Object.entries(raw.contacts)){
   if(!x||!observed[h]||!sockets.includes(h)||x.hole!==h||x.revision!==raw.revision||
      x.boardSeq!==raw.frames[2].seq||x.pickup!=='split'||x.origin!==raw.origin||x.fixture!==raw.fixture||
      typeof x.id!=='string'||!x.id.trim()||x.id.length>160)continue
   if(ids.has(x.id)){delete result[ids.get(x.id)];continue}
   ids.set(x.id,h);result[h]=x
 }
 return result
}
function verifyBackgroundD(raw,e){
 const g=reconstructEvidence(e),nodes=p=>[1,2].map(i=>'N'+p.pins[i]?.node)
 const complete=g.full&&!g.unnamed.length&&Object.values(g.status).every(t=>t.state==='good')&&
    raw.bodies.every(q=>q.ends.every(Boolean)&&q.kind!=='E')&&raw.bodies.filter(q=>q.sweep).length===1
 for(let body of raw.bodies.filter(t=>t.sweep)){
   const z=body.sweep,part=g.parts[body.ref]
   if(!complete||!part||z.ref!==body.ref||z.fixture!==raw.fixture||z.boardSeq!==raw.frames[2].seq||
     z.origin!==raw.origin||!Array.isArray(z.network)||stableKey(z.port)!==stableKey(nodes(part)))continue
   const others=Object.entries(g.parts).filter(([id,p])=>id!==body.ref&&'RCL'.includes(p.kind))
   if(others.length!==z.network.length)continue
   const ok=others.every(([id,p])=>{
      const found=z.network.filter(q=>q?.ref===id),q=found[0]
      return found.length===1&&q.kind===p.kind&&finite(p.value)&&p.value>0&&q.value===p.value&&
        q.tol>=(q.kind==='R'?.01:.05)&&stableKey(q.nets)===stableKey(nodes(p))
   })
   if(!ok)continue
   const fit=identifyD(z)
   if(fit.status==='identified'&&fit.kind===body.kind)e.readings[body.ref]=fit.value
 }
}
function receiverProfile(d,graph,e){
 const reject=(why,extra={})=>({qualified:false,why,...extra})
 if(!d.canSim||d.acPractice||d.modelOnly)return reject('Only a passive circuit with a known DC source can use the receiver profile.')
 if(!graph.full||graph.unnamed.length||!e.profile.cold)return reject('Incomplete electrical survey.')
 const map=mapNets(d.parts,graph.nodes)
 if(!map)return reject('No consistent mapping from the observed network.')
 const taps=Array.from(map.entries()).map(([net,node])=>({net,count:graph.stripNodes.filter(v=>v===node).length}))
 const expected=groupPins(d).groups
 if(taps.some(q=>q.count!==expected.filter(g=>g.n===q.net).length))return reject('An extra or missing strip changes the input load.',{unmodeled:true,taps})
 if(graph.conductors.length||taps.some(t=>t.count!==1))return reject('Tied strips require a separate receiver qualification.',{taps})
 // Suppress the independent voltage source and solve the driving-point impedance
 // with a mathematical unit test current at the output. No test request is issued.
 try{
   const parts=d.parts.map(p=>({...p,value:p.kind==='V'?0:e.readings[p.ref]}))
   requireBG(parts.every(p=>finite(p.value)),'Missing measured values.')
   const m=mna(parts),idx=m.names.indexOf(d.out)
   m.drive[idx]=1
   const z=Math.max(...[0,...tones].map(f=>mod(ac(m,f)[idx])))
   if(!finite(z)||z>1e5*(1+1e-10))return reject('Output source impedance exceeds 100 kΩ.',{ohms:z,taps})
   if(d.parts.find(p=>p.kind==='V').value!==1)return reject('The SDK receiver example requires a 1 V reference.',{ohms:z,taps})
   return {qualified:true,ohms:z,taps,why:'Single strip per net. Source is within the sampled model range.'}
 }catch{return reject('The output source impedance could not be bounded.')}
}
function checkSequenceD(history,raw,readOnly){
 if(!history?.length)return
 const prior=history.at(-1)
 requireBG(prior.origin===raw.origin&&prior.fixture===raw.fixture,'Observations must come from the same fixture and origin.')
 requireBG(readOnly?raw.revision>prior.revision:raw.revision>=prior.revision,'The board revision must advance.')
 if(raw.revision>prior.revision){
    requireBG(raw.frames[0].seq>prior.frames.at(-1).seq&&raw.frames[0].ms>prior.frames.at(-1).ms,'Reused or regressing camera frames.')
    const seen=new Set(history.flatMap(p=>Object.values(p.contacts||{}).map(v=>v?.id).filter(Boolean)))
    requireBG(Object.values(raw.contacts||{}).every(v=>!v?.id||!seen.has(v.id)),'Repeated contact acquisition.')
 }
 if(!raw.capture)return
 const cap=raw.capture
 requireBG(history.every(v=>!v.capture||v.capture.id!==cap.id),'Repeated response acquisition.')
 const earlier=history.findLast(v=>v.capture)
 if(!earlier)return
 const prev=earlier.capture
 if(cap.blockTimes||prev.blockTimes){
    requireBG(cap.serial===prev.serial&&orderedBlocksD(prev)&&orderedBlocksD(cap)&&BigInt(cap.blockTimes[0])>BigInt(prev.blockTimes.at(-1)),
      'The new acquisition overlaps or predates an earlier block.')
 }
}
function orderedBlocksD(cap){
 return typeof cap?.serial==='string'&&cap.serial.trim()&&cap.serial.length<=100&&
   Array.isArray(cap.pair)&&cap.pair.length===2&&cap.pair[0]!==cap.pair[1]&&cap.pair.every(i=>Number.isInteger(i)&&i>=1&&i<=12)&&
   Array.isArray(cap.blockTimes)&&cap.blockTimes.length===10&&cap.blockTimes.every((t,i)=>typeof t==='string'&&/^\d{1,24}$/.test(t)&&BigInt(t)>0n&&(!i||BigInt(t)-BigInt(cap.blockTimes[i-1])>=215000000n))
}
function possibleBridgeD(raw,r){
 for(let v of raw.bodies.filter(b=>b.kind==='V'&&b.ends.every(Boolean))){
    const [a,b]=v.ends
    if(r.graph.stripNodes[column(a)-1]===r.graph.stripNodes[column(b)-1]&&r.finding!=='short'){
       r.finding='possible-short';r.pin=v.ref+'.1'
       r.reason='A reported supply pair may share a conductor. Orientation or contact is unresolved.'
       return
    }
 }
}
function observedValue(part){
 if(!part)return 'Unknown'
 if(part.kind==='W')return 'Jumper'
 return finite(part.value)?si(part.value,UNITS[part.kind]):NAMES[part.kind]+' ?'
}
function drawObservedD(g,s,x,y,w,h){
 const q=s.w,r=q.report,G=r?.graph
 const ids=[...new Set([...q.plan.pieces.map(p=>p.ref),...Object.keys(G?.parts||{}),...Object.keys(G?.unresolved||{})])]
 const total=Math.ceil(ids.length/4),page=Math.min(s.symPage,total-1)
 const token=(k)=>{
    const p=pinName(k),h=G?.leads[k]||q.placed[k]
    if(G?.unresolved?.[p])return '?'
    if(!h)return G?'Absent':'—'
    if(G?.status[k]?.state==='poor')return 'Poor'
    if(G?.nodes[k]!=null&&G.full)return 'N'+G.nodes[k]
    return h+' ?'
 }
 for(let [i,ref] of ids.slice(page*4,page*4+4).entries()){
    const part=G?.parts[ref],known=part&&!G.unresolved[ref],plan=q.plan.pieces.find(p=>p.ref===ref)
    const num=part?part.kind==='E'?4:2:plan?.nets.length||2
    const labels=Array.from({length:num},(_,j)=>token(tagKey(ref,j)))
    const yy=y+26+i*44,cx=x+w/2,dx=Math.min(w*.235,110)
    const selected=ref===pinName(q.selected),color=selected?D.accent:D.ink
    if(selected)g.rect(x,yy-21,w,41,D.mint,7)
    if(num===2){
       for(let [a,k] of [[-1,0],[1,1]]){
         const text=labels[k],connected=/^N\d+$/.test(text)
         g.line(cx+a*18,yy,cx+a*dx,yy,connected?color:'#78938f',1.8,connected?'':'4 4')
         g.circle(cx+a*dx,yy,3,connected?color:D.quiet)
         g.label(cx+a*(dx+7),yy+4,text,12,text==='Poor'?D.red:color,500,a<0?'end':'start',true)
       }
       if(known)symbol(g,{...part,polar:false},cx,yy,0,.54,color)
       else{g.circle(cx,yy,8,D.paper,D.quiet,1);g.mid(cx,yy,'?',12,D.quiet,600)}
       g.mid(cx,yy-12,ellipsis(ref+'  '+(G?.unresolved?.[ref]?'Unresolved':known?observedValue(part):'Unknown'),Math.max(85,2*dx-15),11),11,color,550)
    }else g.mid(cx,yy,ellipsis(ref+' · '+(known?observedValue(part):'Unresolved')+' · '+labels.join(' / '),w-12,13),13,color,550)
    if(plan)g.hit(x,yy-20,w,40,'part:'+ref,'Select '+ref+' '+(known?NAMES[part.kind]:G?.unresolved?.[ref]?'Unresolved':'Unknown')+' '+labels.join(' to '))
 }
 if(total>1)g.button(x+w-118,y+h,118,32,'sym-page','More '+(page+1)+' / '+total,'link','','right')
}
