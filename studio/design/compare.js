// A sandbox for one controlled substitution. Both curves use the same
// receiver and source. No observation is reassigned to the alternative.
const preferredValues=[1,1.2,1.5,1.8,2.2,2.7,3.3,3.9,4.7,5.6,6.8,8.2]
const canExplore=d=>d.canSim&&!d.acPractice&&d.parts.some(p=>'RCL'.includes(p.kind))
function exploreSource(u,where){
 if(where==='drawing'){
    const src=drawingStatus(u)
    requireBG(src.valid,src.why||'Finish the drawing first.')
    return {d:src.d,label:src.d.name,ref:ink(u).ref,plan:src.plan,load:defaultLoad,doc:clone(ink(u).edit.doc),binding:src.stamp}
 }
 requireBG(where==='bench'&&u.lab?.active,'Open a circuit first.')
 const {q,w,part,facts,raw,waiting}=assessedLab(currentLab(u))
 requireBG(!waiting,'The previous readings expired. Complete the recheck first.')
 const recorded=!!(facts.current&&validLoad(raw?.load||{}))
 const load=recorded?Object.fromEntries(Object.keys(defaultLoad).map(k=>[k,raw.load[k]])):defaultLoad
 return {d:w.d,label:q.title,ref:part.ref,plan:w.plan,load,recorded,doc:q.sketch,
    binding:stampF([q.key,w.rev,w.d.normalized,w.d.out,w.plan.map,load,facts.id,facts.current])}
}
function numericTrial(p,value){
 const v=Number(value.toPrecision(11))
 requireBG(finite(v)&&v>=1e-15&&v<=1e12&&'RCL'.includes(p.kind),'Choose a positive component value in the supported range.')
 return v
}
function passives(d){return d.parts.filter(p=>'RCL'.includes(p.kind))}
function trialSettings(p){
 const list=[],s=Math.floor(Math.log10(p.value))
 for(let decades=s-1;decades<=s+1;decades++)for(const n of preferredValues){
    const v=Number((n*10**decades).toPrecision(11))
    if(v>=1e-15&&v<=1e12&&v>=p.value*.099999999&&v<=p.value*10.0000001)list.push(v)
 }
 return [...new Set([numericTrial(p,p.value),...list])].sort((a,b)=>a-b)
}
function studyResponse(d,load,node){
 requireBG(canExplore(d)&&d.nets.includes(node)&&node!=='0','Choose a modeled signal away from ground.')
 const m=prediction({...d,out:node},load)
 const a=d.parts.find(p=>p.kind==='V').value
 const response={dc:m.dc[0],step:m.step,hz:tones.slice(),gain:m.db.map(z=>z-20*Math.log10(a)),phase:m.phase}
 requireBG([response.dc,...response.step,...response.gain,...response.phase].every(finite),'The model is unresolved at one of the requested points.')
 // A very low level cannot support a meaningful phase reading.
 for(let i=0;i<m.db.length;i++)if(m.db[i]<=-220||response.gain[i]<-160)response.phase[i]=null
 return response
}
function oneSample(d,load,node){
 const sys=loadedModel({...d,out:node},load)
 return stepD(sys,50e-6,20).out[19]
}
function componentSearch(d,load,node,ref,target){
 const p=passives(d).find(p=>p.ref===ref)
 requireBG(p&&canExplore(d)&&node!=='0'&&d.nets.includes(node)&&node!==d.parts.find(k=>k.kind==='V').nets[0],'Choose an internal node or the output.')
 requireBG(finite(target)&&Math.abs(target)<=10,'Enter a target between −10 and 10 V for the model.')
 const parts=d.parts.filter(k=>k.tol>0)
 requireBG(parts.length<=5,'Automatic selection supports five varying parts. Try a value directly instead.')
 const tested=trialSettings(p)
 requireBG(Math.abs(numericTrial(p,p.value)-p.value)<=4*Number.EPSILON*Math.abs(p.value),'The original value exceeds the search precision. Try a value explicitly.')
 const diff=q=>Math.abs(q.nominal-target)
 const sorted=tested.map(value=>{
    const nominal=oneSample(withValues(d,{[ref]:value}),load,node)
    return {value,nominal}
 }).sort((a,b)=>diff(a)-diff(b)||Math.abs(Math.log(a.value/p.value))-Math.abs(Math.log(b.value/p.value))||a.value-b.value)
 const shortlist=sorted.slice(0,4),base=sorted.find(q=>q.value===numericTrial(p,p.value))
 if(!shortlist.includes(base))shortlist.push(base)
 const corners=2**parts.length
 for(const q of shortlist){
    const sampled=[q.nominal]
    for(let mask=0;mask<corners;mask++){
       const changes=Object.fromEntries(parts.map((t,j)=>[t.ref,(t.ref===ref?q.value:t.value)*(1+((mask>>j)&1?1:-1)*t.tol)]))
       sampled.push(oneSample(withValues(d,changes),load,node))
    }
    q.range=[Math.min(...sampled),Math.max(...sampled)]
    q.error=Math.max(...q.range.map(x=>Math.abs(x-target)))
 }
 shortlist.sort((a,b)=>a.error-b.error||diff(a)-diff(b)||Number(b===base)-Number(a===base)||a.value-b.value)
 return {target,ref,node,choices:tested.length,corners,shortlist}
}
function studyModel(src,ref,node,value){
 const {d,load}=src,part=passives(d).find(p=>p.ref===ref)
 requireBG(part,'Choose a resistor, capacitor or inductor.')
 value=numericTrial(part,value)
 const next=withValues(d,{[part.ref]:value})
 const before=studyResponse(d,load,node),after=studyResponse(next,load,node)
 return {part,node,value,before,after}
}
function setExperiment(v,ref,node,value){
 const m=studyModel(v.source,ref,node,value)
 v.m=m;v.text=partValue({...m.part,value:m.value})
 // Display-only engineering prefixes can lose precision. Preserve the
 // exact number when a value cannot be round-tripped through the editor.
 try{if(inkValue({tool:m.part.kind,value:v.text})!==m.value)v.text=String(m.value)}
 catch{v.text=String(m.value)}
 v.fit=null;v.separation=null
}
function compareOpen(u,where){
 const from=where==='drawing'?'drawing':'bench'
 const source=exploreSource(u,from),d=source.d
 requireBG(canExplore(d),'Choose a single grounded DC input, a passive part and a separate output.')
 const choices=passives(d),p=choices.find(p=>p.ref===source.ref)||choices[0]
 const v={from,source,index:19,mode:'step',goal:'0.35',fit:null}
 const settings=trialSettings(p)
 const value=settings.filter(n=>n!==numericTrial(p,p.value)).sort((a,b)=>Math.abs(Math.log(a/p.value/2.2))-Math.abs(Math.log(b/p.value/2.2)))[0]
 requireBG(value,'No alternative in the model range.')
 setExperiment(v,p.ref,d.out,value)
 v.goal=String(Number(v.m.after.step[19].toPrecision(2)))
 if(Math.abs(v.m.after.step[19])>10)v.goal='1'
 u.comparison=v;u.modal='experiment';u.running=false
}
function comparisonData(v,u){
 const {m,fit,source}=v
 return {format:'BenchGuide-comparison-1',model:'Buffered receiver at each strip',simulation:true,hardware:false,
     source:source.d.normalized,output:source.d.out,receiver:{...source.load},receiverFromRecord:!!source.recorded,
     sourceVolts:source.d.parts.find(p=>p.kind==='V').value,intervalSeconds:50e-6,firstSampleSeconds:50e-6,
     unit:{step:'V',dc:'V',gain:'dB relative to the source',phase:'degrees',value:({R:'ohm',L:'H',C:'F'})[m.part.kind]},
     part:m.part.ref,original:m.part.value,proposed:m.value,node:m.node,before:m.before,after:m.after,search:fit,separation:currentSeparation(u,v)}
}
function experimentCopy(u,v){
 const {d,doc}=v.source,{part,value}=v.m
 requireBG(value!==numericTrial(part,part.value),'Try a different value to build a variation.')
 const proposed=withValues(d,{[part.ref]:value}),deck=writeDesign(proposed.parts)+'\n'
 const core=createE(),project=initial()
 openFileD(project,deck,'variation.cir',d.out)
 const w=project.w
 const shape=p=>[p.ref,p.kind,p.nets,p.polar,p.tol,!!p.acOnly]
 requireBG(w.d.out===d.out&&w.d.normalized===proposed.parts.map(netlistLine).join('\n')&&w.d.parts.length===d.parts.length&&
   w.d.parts.every((p,i)=>same(shape(p),shape(d.parts[i]))&&Math.abs(p.value-proposed.parts[i].value)<=4*Number.EPSILON*Math.abs(p.value))&&provePlan(w.d,w.plan.map),
   'This circuit needs a more precise export. No new layout was created.')
 let drawing=null
 if(doc){
    drawing=clone(doc)
    const p=drawing.pieces.find(p=>p.ref===part.ref)
    requireBG(p,'The source drawing changed.')
    p.value=value
    requireBG(compileGrid(drawing).normalized===w.d.normalized,'The new drawing did not preserve the circuit.')
 }
 startBenchE(core,project)
 const name=part.ref+' · '+partValue({...part,value})+' · variation'
 const q=newStation('file-'+ ++contextLab(u).seq,core,name,'','Assemble')
 if(drawing){q.sketch=drawing;core.drawing=clone(drawing)}
 labFocus(q,part.ref+'.1')
 openStation(u,q)
 u.notice='A new plan is ready. The original circuit keeps its own readings.'
}
function experimentOp(u,op,arg){
 if(op==='open')return compareOpen(u,arg)
 const v=u.comparison
 if(op==='back'){u.modal=v?.from==='drawing'?'sketch':'';return}
 requireBG(u.modal==='experiment'&&v&&v.source.binding===exploreSource(u,v.from).binding,'Reopen the comparison for this circuit.')
 const {m,source}=v,p=m.part,d=source.d
 if(op==='mode'){
    requireBG(['step','gain','phase'].includes(arg),'Choose a trace.')
    v.mode=arg;v.index=arg==='step'?19:2;return
 }
 if(op==='sample'){
    requireBG(Number.isInteger(Number(arg))&&Number(arg)>=0&&Number(arg)<m.before[v.mode].length,'Choose an existing sample.')
    v.index=+arg;return
 }
 if(op==='part'){
    const newPart=passives(d).find(k=>k.ref===arg)
    requireBG(newPart,'Choose a modeled part.')
    const settings=trialSettings(newPart).filter(z=>z!==numericTrial(newPart,newPart.value))
    const value=settings.sort((a,b)=>Math.abs(Math.log(a/newPart.value/2.2))-Math.abs(Math.log(b/newPart.value/2.2)))[0]
    setExperiment(v,arg,m.node,value);return
 }
 if(op==='net'){
    const node=d.nets[Number(arg)]
    requireBG(node&&node!=='0'&&node!==d.parts.find(k=>k.kind==='V').nets[0],'Choose an internal node or the output.')
    setExperiment(v,p.ref,node,m.value);return
 }
 if(op==='value'){setExperiment(v,p.ref,m.node,inkValue({tool:p.kind,value:v.text}));return}
 if(op==='preset'){
    const value=trialSettings(p)[Number(arg)]
    requireBG(finite(value),'Choose an available value.')
    setExperiment(v,p.ref,m.node,value);return
 }
 if(op==='fit'){
    const text=v.goal.trim().replace(/\s*V$/i,'')
    requireBG(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,3})?$/i.test(text),'Enter a voltage, such as 0.35.')
    const fit=componentSearch(d,source.load,m.node,p.ref,Number(text))
    setExperiment(v,p.ref,m.node,fit.shortlist[0].value)
    v.fit=fit;v.mode='step';v.index=19;return
 }
 if(op==='unpick'){v.separation=null;return}
 if(['copy','adopt','export','separate'].includes(op)){
    requireBG(inkValue({tool:p.kind,value:v.text})===m.value,'Choose Try value to preview the typed value first.')
    if(v.fit)requireBG(Number(v.goal.trim().replace(/\s*V$/i,''))===v.fit.target,'Choose Find a value to review your new target first.')
 }
 if(op==='separate')return showCheck(v)
 if(op==='export')return {file:{filename:'benchguide-comparison.json',body:JSON.stringify(comparisonData(v,u),null,2)+'\n',mime:'application/json'}}
 if(op==='copy')return experimentCopy(u,v)
 if(op==='adopt'){
    requireBG(v.from==='drawing','Open the drawing to update it.')
    const doc=clone(ink(u).edit.doc)
    const part=doc.pieces.find(k=>k.ref===p.ref)
    part.value=m.value
    checkDrawing(doc);compileGrid(doc)
    replaceDrawing(u,doc);setInk(ink(u),part.kind,part);u.modal='sketch';return
 }
 throw Error('Choose a comparison control.')
}
