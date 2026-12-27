const KITLIST=[
 ['passive','Low-pass filter','Smooth a sharp edge with a resistor and capacitor.','Basics'],
 ['divider','Voltage divider','Turn 1.6 V into 0.8 V using just two resistors.','Basics'],
 ['sensor','Light sensor','Filter a noisy divider and trigger a virtual lamp.','Controls'],
 ['highpass','AC coupling','Block steady offsets and capture a fast change.','Filters'],
 ['multistage','Two-stage filter','See why the second stage loads the first.','Filters'],
 ['bandpass','Band-pass filter','Select a band of audio frequencies.','Filters'],
 ['inductor','RLC response','Investigate damping with a coil and a capacitor.','Filters'],
 ['active','Signal buffer','Inspect an ideal gain stage and its limitations.','Models'],
 ['bridge','Bridge sensor','Turn a small difference into an output voltage.','Models'],
 ['highz','Probe loading','Measure how the input affects a 100 kΩ source.','Lab'],
 ['fanout','Parallel loads','Extend a full strip using short jumpers.','Layout']
]
const kitTitle=id=>KITLIST.find(r=>r[0]===id)?.[1]||'Imported circuit'
const pi=Math.PI,clip=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
function parseBench(text,title,output=''){
 requireBG(typeof text==='string'&&text.length<=240000,'Choose a local text circuit up to 240 kB.')
 const d=parseDesign(text,title,output)
 requireBG(d.parts.length<=24,'Split this design into smaller stages of up to 24 components.')
 groupPins(d)
 return d
}
function projectD(id){return makeProject(parseBench(KIT.decks[id],kitTitle(id)))}
function activePart(w){return w.plan.pieces.find(p=>p.ref===pinName(w.selected))||w.plan.pieces[0]}
function pinRole(p,i){
 if(p.kind==='V')return i?'Return −':'Supply +'
 if(p.kind==='C'&&p.polar)return i?'Negative −':'Positive +'
 if(p.kind==='E')return ['Output +','Output −','Sense +','Sense −'][i]
 return 'Lead '+(i+1)
}
function partExplain(p,level){
 if(p.kind==='C'&&p.polar===false)return level?'Reactance falls as frequency rises. Xc = 1 / (2πfC).':'A nonpolar capacitor stores charge. Either end can go first.'
 return (level?{
 R:'Use Ohm’s law, V = I × R. Resistance tolerance in this model is ±1%.',
 C:'Xc = 1 / (2πfC). The model uses a 5% value tolerance and ignores leakage.',
 V:'The reference is node 0. The source and test signals here are mathematical inputs.',
 L:'Xl = 2πfL. The model uses a 5% tolerance and ignores winding loss.',
 W:'The leads must connect to one measured conductor group.',
 E:'Ideal voltage-controlled source. Saturation, bias and bandwidth are omitted.'}:{
 R:'A resistor limits current. Either end can go first.',
 C:'A capacitor stores charge. On this example the stripe marks the negative lead.',
 L:'A coil stores energy in a magnetic field. Either end can go first.',
 V:'These two positions represent the input and return. Keep the source disconnected.',
 E:'This is a virtual amplifier. A real one needs its own pin map and model.',
 W:'A jumper connects two strips so they act as one conductor.'
 })[p.kind]
}
const fmtNum=n=>Number(n.toPrecision(4)).toString()
function editable(p){return p.kind==='V'||p.kind==='E'?fmtNum(p.value):si(p.value,'',5).replace(' ','').replace('µ','u').replace('M','meg')}
function valuesFor(p){
 if(p.kind==='V')return [.5,1,1.5,1.8,2,3]
 if(p.kind==='E')return [.5,1,1.2,2,4,10]
 if(p.kind==='C')return [10,22,47,100,220,470,1000,2200].map(v=>+(v*1e-9).toPrecision(6))
 if(p.kind==='R')return [220,680,1000,2200,4700,10000,22000,47000,100000,1e6]
 if(p.kind==='L')return [.001,.0047,.01,.022,.047,.1]
 return []
}
const suiteCache=new Map()
function responseD(d,kind='step',hz=330,windows=1,fixedSpan=null){
 const key=JSON.stringify([d.normalized,d.out,kind,hz,windows,fixedSpan])
 if(suiteCache.has(key))return suiteCache.get(key)
 const sys=loadedModel(d),m=sys.m,k=sys.targets[d.out],time=kind==='step'||kind==='pulse'||kind==='sine'
 const dc=factor(m.base.map(row=>row.slice()))(m.drive.slice())[k],amp=sys.amplitude
 const at=f=>{
   const v=ac(m,f)[k]
   return {hz:f,db:20*Math.log10(Math.max(1e-10,mod(v)/amp)),phase:Math.atan2(v[1],v[0])*180/pi,mag:mod(v)}
 }
 const now=at(hz)
 const points=Array.from({length:121},(_,i)=>at(10**(i/30)))
 const baseline=20*Math.log10(Math.max(1e-14,Math.abs(dc)/amp)),target=baseline-3.01029996
 let pole=null
 const ix=points.findIndex((p,i)=>i&&points[i-1].db>=target&&p.db<target)
 if(ix>0){
    const lo=points[ix-1],hi=points[ix]
    pole=lo.hz*(hi.hz/lo.hz)**((target-lo.db)/(hi.db-lo.db))
 }
 let y=[],input=[],x=[],span=0
 if(time){
   const spanMs=pole?clip(5e3/(2*pi*pole),.08,1300):4
   span=fixedSpan??windows*(kind==='step'?spanMs*.001:3/hz)
   const stim=kind==='step'?null:kind==='pulse'?(t=>t*hz%1<.5?1:0):(t=>.5+.5*Math.sin(2*pi*t*hz))
   const count=180,q=stim?runSeries(sys,span/count,count,8,stim):stepD(sys,span/count,count)
   x=Array.from({length:count+1},(_,i)=>span*i/count)
   y=[0,...q.out];input=[0,...q.source]
 }else{
   x=points.map(v=>v.hz);y=points.map(v=>v[kind]);input=x.map(()=>0)
 }
 const vals={x,y,input,time,kind,hz,dc,span,pole,amp,now,low:Math.min(0,...y,...input),high:Math.max(.0001,...y,...input)}
 if(suiteCache.size>32)suiteCache.delete(suiteCache.keys().next().value)
 suiteCache.set(key,vals)
 return vals
}
function stepSpan(s){return s.mode==='step'&&s.stepBase?s.stepBase*s.window:null}
function responseFor(s,d=s.w.d){return responseD(d,s.mode,s.hz,s.window,stepSpan(s))}
function preset(s){return KITLIST.find(v=>v[0]===s.kit)}
function writeDesign(parts){return parts.map(netlistLine).join('\n')+'\n.end'}
function replaceDesign(s,d,keep=false){
 const prev=s.w
 requireBG(!prev.readOnly,'Start a separate practice project to edit a record.')
 const next=makeProject(d,prev.variant)
 if(keep&&prev.d.canSim&&s.mode==='step'&&!s.stepBase){
    try{s.stepBase=responseD(prev.d,'step',s.hz,1).span}catch{}
 }
 if(!keep)s.stepBase=null
 next.rev=prev.rev+1;next.surface=prev.surface
 if(keep&&provePlan(d,prev.plan.map)){
   next.plan.map=clone(prev.plan.map)
   next.placed=clone(prev.placed)
   next.device=clone(prev.device)
   for(let p of d.parts)if(prev.d.parts.find(q=>q.ref===p.ref)?.value!==p.value)next.device.values[p.ref]=p.value
   next.events=[...prev.events].slice(-80)
   next.events.push({revision:next.rev,text:'Design changed. Repeat all checks.'})
 }
 if(next.plan.keys.includes(prev.selected))next.selected=prev.selected
 s.undo=[...s.undo.slice(-17),{project:prev,drawing:s.drawing}]
 if(keep&&s.drawing){
    const doc=clone(s.drawing)
    for(let p of doc.pieces)if(p.kind!=='W')p.value=d.parts.find(q=>q.ref===p.ref)?.value
    try{s.drawing=compileGrid(doc).normalized===d.normalized?doc:null}catch{s.drawing=null}
 }else s.drawing=null
 s.valueText=null;s.mark=null;s.compare=null;s.camera=null;s.repair=false;s.testKey='Capacitor in circuit';s.asBuilt=false
 
 s.w=next;if(prev.report)s.note='New revision. Repeat the checks to update the observed response.';s.draft=null
}
function changePart(s,ref,value){
 const parts=clone(s.w.d.parts),p=parts.find(q=>q.ref===ref)
 requireBG(p&&p.kind!=='W'&&finite(value)&&value>0,'Choose a positive component value.')
 if(value===p.value)return
 p.value=value
 replaceDesign(s,parseBench(writeDesign(parts),s.w.d.name,s.w.d.out||''),true)
}
const gatesD={
 dc:'DC voltage',step:'Step response',db:'Magnitude',phase:'Phase',
 contact:'Poor contact',capacitance:'Slow response',polarity:'Reversed part',occupancy:'Missing lead',
 short:'Supply bridge',wiring:'Wrong connection',healthy:'All checks passed',performance:'Gain loss',identity:'Wrong part',
 unknown:'Evidence incomplete',stale:'Readings expired','possible-short':'Possible short'
}
