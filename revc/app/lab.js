const clone=x=>JSON.parse(JSON.stringify(x))
const inventoryFor=layout=>layout.pieces.flatMap(p=>p.nets.map((_,i)=>({ref:p.ref,pin:i+1,kind:p.kind}))).map((p,i)=>({...p,id:i+1}))
const currentValues=w=>Object.fromEntries(w.d.parts.map(p=>[p.ref,p.value]))
function makeProject(d,variant=0){
 const plan=planLayout(d,{},variant)
 const w={d,plan,variant,inventory:inventoryFor(plan),placed:{},rev:1,selected:plan.keys[0],events:[],history:[],attempts:[],evidence:null,report:null,before:null,readOnly:false,stage:'build',exercise:'',undo:[],conflict:null}
 w.device={values:currentValues(w),poor:[],links:[],gain:1}
 return w
}
const pending=w=>w.plan.keys.filter(k=>!w.placed[k])
function invalidate(w,text){
 w.rev++
 w.events.push({revision:w.rev,text})
 w.evidence=null;w.report=null;w.trace=null
}
function remember(w){
 w.undo.push(clone({selected:w.selected,placed:w.placed,device:w.device,plan:w.plan,conflict:w.conflict,variant:w.variant}))
 if(w.undo.length>40)w.undo.shift()
}
function undoEvent(w){
 if(!w.undo.length||w.readOnly)return
 Object.assign(w,w.undo.pop());invalidate(w,'Edit undone. Remeasurement required.');w.stage='build'
}
function selectNext(w){
 const left=pending(w)
 if(left.length)w.selected=left[0]
}
function place(w,key,h){
 requireBG(!w.readOnly,'Read-only evidence. Create a practice copy to edit it.')
 requireBG(w.plan.keys.includes(key)&&sockets.includes(h),'Choose a valid terminal and socket.')
 requireBG(!Object.entries(w.placed).some(([k,site])=>k!==key&&site===h),'That socket already has a lead. Select a free hole in the same strip.')
 if(w.placed[key]===h)return
 remember(w)
 w.placed[key]=h
 try{w.plan=adapt(w.d,w.placed,w.plan);w.conflict=null}
 catch(e){w.conflict={key,site:h,why:e.message}}
 invalidate(w,key+' inserted at '+h)
 if(!w.conflict)selectNext(w)
}
function removeLead(w,key){
 if(w.readOnly||!w.placed[key])return
 remember(w);delete w.placed[key]
 invalidate(w,key+' removed')
 w.selected=key
 try{w.plan=adapt(w.d,w.placed,w.plan);w.conflict=null}catch{}
 w.stage='build'
}
function adjustLayout(w,variant){
 requireBG(!w.readOnly,'Recorded layouts are fixed.')
 const plan=planLayout(w.d,w.placed,variant)
 remember(w)
 w.plan=plan;w.variant=variant;w.conflict=null
 invalidate(w,'Remaining positions replanned without moving inserted leads')
}
// The fixture layer alone injects faults. The classifier receives decoded readings, never this state.
function exercise(d,kind='healthy'){
 const w=makeProject(d)
 const c=d.parts.find(p=>p.kind==='C'&&(kind!=='polarity'||p.polar)),v=d.parts.find(p=>p.kind==='V'),r=d.parts.find(p=>p.kind==='R')||c
 const pin=(r||v||d.parts[0]).ref+'.1'
 w.placed=clone(w.plan.map)
 requireBG(!['polarity','capacitance'].includes(kind)||c,kind==='polarity'?'This exercise requires a polarized capacitor. Choose the low-pass practice example.':'Choose a circuit with a capacitor.')
 if(kind==='contact')w.device.poor=[pin]
 if(kind==='occupancy')delete w.placed[pin]
 if(kind==='wiring'){
   const free=sockets.find(h=>!Object.values(w.placed).some(x=>column(h)===column(x)))
   requireBG(free,'No spare strip for this exercise.')
   w.placed[pin]=free
 }
 if(kind==='polarity'){
   const [a,b]=pinsOf(c)
   ;[w.placed[a],w.placed[b]]=[w.placed[b],w.placed[a]]
 }
 if(kind==='short'){
   requireBG(v,'A supply is required for the bridge exercise.')
   w.device.links=[pinsOf(v).map(k=>column(w.placed[k]))]
 }
 if(kind==='capacitance')w.device.values[c.ref]*=10
 if(kind==='performance')w.device.gain=.72
 w.exercise=kind
 w.events.push({revision:w.rev,text:'Practice fixture loaded'})
 return w
}
function specimenContact(r){
 const samples=[],i=.000018
 for(let j=0;j<12;j++){
    const iz=.01*Math.sin(j),vz=.015*Math.cos(j)
    samples.push([100*102.56*i+iz,102.56*i*r+vz+.00001*Math.sin(.3*j),iz,vz])
 }
 return {samples,reference_ok:true,pickup_ok:true,residual_uv:2}
}
function observation(w){
 const decoded={found:{},occupied:{},uncertain:[]},contacts={},pairs={},readings={...w.device.values}
 for(const {ref,pin,id} of w.inventory){
   const k=tagKey(ref,pin-1),h=w.placed[k]
   if(h){
     decoded.found[id]=h;decoded.occupied[h]=true
     contacts[h]=specimenContact(w.device.poor.includes(k)?12.41:.24)
   }
 }
 const uf=unionFind()
 for(let [a,b] of w.device.links)uf.link(a,b)
 for(let part of w.plan.jumpers){
   const hs=pinsOf(part).map(k=>w.placed[k])
   if(hs.every(Boolean))uf.link(...hs.map(column))
 }
 for(let a=1;a<=12;a++)for(let b=a+1;b<=12;b++)pairs[pairKey(a,b)]=uf.find(a)===uf.find(b)?.21:1e6
 const e={revision:w.rev,decoded,inventory:clone(w.inventory),contacts,pairs,readings,load:{...defaultLoad},profile:'virtual-B',dt:50e-6}
 const structural=assess(w.d,e)
 if(['identity','capacitance','stale'].includes(structural.finding)&&w.d.canSim&&w.d.parts.filter(p=>p.tol).length<=6){
    let y=prediction(withValues(w.d,readings),e.load,e.dt,4)
    for(let mode of Object.keys(y))y[mode]=y[mode].map((v,i)=>{
       const scale=w.device.gain
       const j=Math.sin(i+1.5*w.rev)
       if(mode==='phase')return v+.08*j
       if(mode==='db')return v+20*Math.log10(scale)+.01*j
       return v*scale+.0005*j
    })
    e.capture={id:'virtual-'+w.rev+'-'+w.attempts.length,origin:'practice',simultaneous:true,sequential:true,samples:y,basis:basis(w.d,e)}
 }
 return e
}
function testBuild(w){
 requireBG(!w.readOnly,'Import fresh measurements to recheck this record.')
 const e=observation(w),r=assess(w.d,e)
 w.evidence=e;w.report=r;w.stage='inspect'
 w.archive=(w.archive||[]).concat([e]).slice(-12)
 w.attempts.push({revision:w.rev,finding:r.finding,checks:r.checks})
 if(w.before){
    w.trace=verifyRepair(w.d,w.before,e)
    w.history.push(w.trace)
    if(w.trace.accepted)w.before=null
 }
 if(!w.before&&!['unknown','stale','healthy'].includes(r.finding))w.before=clone(e)
 w.selected=faultPin(w)
 return r
}
function faultPin(w){
 const r=w.report
 if(!r)return w.selected
 if(r.finding==='wiring')return r.candidates?.find(k=>w.placed[k]!==w.plan.map[k])||r.pin||w.selected
 return r.pin||w.selected
}
function fix(w,replacement){
 const k=faultPin(w),r=w.report,ref=pinName(k)
 requireBG(!w.readOnly&&r&&r.revision===w.rev,'Fresh inspection required.')
 requireBG(!['unknown','stale','healthy'].includes(r.finding),'No confirmed repair to make.')
 remember(w)
 let text=''
 switch(r.finding){
 case 'short':
    w.device.links=[];text='Removed the observed bridge';break
 case 'contact':
    w.device.poor=w.device.poor.filter(p=>p!==k);text='Reseated '+k;break
 case 'polarity':{
    const a=ref+'.1',b=ref+'.2'
    ;[w.placed[a],w.placed[b]]=[w.placed[b],w.placed[a]]
    text='Reversed '+ref;break}
 case 'identity':case 'capacitance':
    requireBG(finite(replacement)&&replacement>0,'Select an independently checked replacement value.')
    w.device.values[ref]=replacement;text='Replaced '+ref+' with '+si(replacement,UNITS[ref[0]]);break
 case 'performance':
    w.device.gain=1;text='Removed excess attenuation from the practice fixture';break
 case 'wiring':case 'occupancy':
    requireBG(!Object.entries(w.placed).some(([other,h])=>other!==k&&h===w.plan.map[k]),'Target is occupied. Move the neighboring lead first.')
    w.placed[k]=w.plan.map[k];text='Moved '+k+' to '+w.plan.map[k];break
 default:throw Error('Use independent contact and identity evidence before recommending a repair.')
 }
 w.selected=k;w.conflict=null;invalidate(w,text);w.stage='recheck'
}
function reportCopy(w){
 const r=w.report,lead=faultPin(w),ref=pinName(lead),part=w.plan.pieces.find(p=>p.ref===ref)
 const h=w.placed[lead]||w.plan.map[lead]
 if(!r)return {}
 const data={
  healthy:[w.trace?.accepted?(w.readOnly?'Recheck passed in record':'Repair verified in replay'):'All six checks passed',w.readOnly?'The supplied observations agree with the loaded model. This record cannot establish physical safety.':'The supplied connections and values match. The simulated response stays inside the comparison band.','Explore a change'],
  'possible-short':['Possible supply short',r.reason,'Review evidence'],
  short:['Supply terminals joined','A conducting path joins the two supply strips. This could send current around the load. Keep all sources disconnected.','Remove the bridge'],
  contact:['Poor contact at '+h,'The adapter is present, but the contact resistance is too high. Pushing a lead into a hole does not guarantee an electrical connection.','Reseat '+lead],
  occupancy:['A lead is missing',ref+' needs a lead at '+h+'. The empty socket leaves a break in the path.','Insert at '+h],
  polarity:[ref+' is reversed','The marked negative lead is on the positive side. Confirm the stripe and both terminal labels before moving it.','Turn '+ref+' around'],
  wiring:['Check the lead at '+h,(r.candidates?.length>1?'Several corrections fit. The guide shows one change consistent with the plan. ':'')+'Moving '+lead+' to '+w.plan.map[lead]+' would restore the intended connection.','Move to '+w.plan.map[lead]],
  identity:['Check '+ref,'The observed type or value differs from the design. Inspect the part marking.','Replace '+ref],
  capacitance:['Check the size of '+ref,'The capacitor reads '+si(r.graph.parts[ref]?.value,'F')+'. The design calls for '+partValue(part)+'. '+(r.checks.dc?.pass?'DC can still pass because the capacitor is already charged.':'Check the recorded response before changing it.'),'Choose a replacement'],
  performance:['Response outside limits',w.readOnly?'Check calibration, input reference and loading before changing components.':'The wiring and labels agree. Check the input reference and loading before changing components. This exercise includes extra attenuation.','Correct the load'],
  unknown:['More evidence needed',r.reason||'A missing reading prevents a reliable conclusion.','Review evidence'],
  stale:['No current response','The placement is recorded. A complete response with a new revision is required before verification.','Review evidence']
 }
 const [title,body,action]=data[r.finding]
 return {title,body,action,ref,h,lead}
}
