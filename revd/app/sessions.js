function circuitJS(text,title,output){
 const lines=text.trim().split(/\r?\n/).map(s=>s.split('#')[0].trim()).filter(Boolean)
 requireBG(lines[0]?.startsWith('$ ')&&lines.length<=400,'Use a small CircuitJS text export.')
 let uf=unionFind(),outputPin=null,items=[],counts={},walls=[],ground=[]
 for(const ln of lines.slice(1)){
    const [typ,x1,y1,x2,y2,flags,...fields]=ln.split(/\s+/)
    requireBG(['v','r','c','l','w','g','O'].includes(typ)&&[x1,y1,x2,y2,flags].every(v=>/^-?\d+$/.test(v)),'Unsupported CircuitJS element “'+typ+'”. Use isolated R, L, C and DC voltage elements.')
    const a=x1+','+y1,b=x2+','+y2
    if(typ==='w'){uf.link(a,b);continue}
    if(typ==='g'){ground.push(a);uf.link(a,'@0');continue}
    if(typ==='O'){requireBG(outputPin==null,'Use a single output marker.');outputPin=a;continue}
    const kind=typ.toUpperCase(),ref=kind+(counts[kind]=(counts[kind]||0)+1)
    let value=Number(fields[0])
    if(typ==='v'){
       requireBG(fields.length>=4&&value===0&&fields.every(v=>finite(Number(v))),'Only constant CircuitJS voltage sources are supported.')
       value=Number(fields[2])+Number(fields[3])
    }
    if(typ==='c'||typ==='l')requireBG(fields.slice(1).every(v=>+v===0),'Reset stored energy and use zero initial conditions.')
    requireBG(value>0&&finite(value),'Check the value of '+ref)
    items.push({kind,ref,value,polar:kind==='V',terminals:typ==='v'?[b,a]:[a,b]})
 }
 requireBG(counts.V===1&&ground.length,'The text needs a DC source and a ground symbol.')
 const input=uf.find(items.find(p=>p.kind==='V').terminals[0])
 const outs=[...new Set(items.flatMap(p=>p.terminals.map(uf.find)))].filter(n=>n!==uf.find('@0')&&n!==input)
 requireBG(outputPin!=null||outs.length===1,'Add one output marker to choose a probe point.')
 const out=outputPin?uf.find(outputPin):outs[0]
 requireBG(outs.includes(out),'Choose a connected, independent output point.')
 const label=p=>{let n=uf.find(p);return n===input?'in':n===out?'out':n===uf.find('@0')?'0':'n'+(outs.indexOf(n)+1)}
 const d=parseBench(writeDesign(items.map(p=>({...p,nets:p.terminals.map(label)}))),title,output||'out')
 requireBG(d.canSim,'The DC source return must be grounded.')
 d.format='CircuitJS';return d
}
function exportD(s){
 const w=s.w
 return {format:'BenchGuide-D-1',title:w.d.name,source:w.d.source,book:clone(s.book),out:w.d.out,spec:s.spec,kit:s.kit||null,drawing:s.drawing||null,
    surface:w.surface||'guide',revision:w.rev,placed:w.placed,plan:w.plan.map,variant:w.variant,selection:w.selected,readOnly:w.readOnly,
    generated:w.readOnly?null:w.device,surveys:w.observed||[],events:w.events.slice(-120),
    controls:{stepBase:s.stepBase??null,plant:s.plant,disturbance:s.disturbance,stress:s.stress,systemTrace:s.systemTrace,mode:s.mode,hz:s.hz,rule:s.rule,stim:s.stim,technical:s.technical,view:s.view,window:s.window,mastery:s.mastery||[]},
    overlay:s.baseline?{title:s.baseline.name,source:s.baseline.source,out:s.baseline.out}:null}
}
function restoreD(data){
 requireBG(data?.format==='BenchGuide-D-1'&&[0,1].includes(data.variant),'Unknown project format or layout.')
 const s=initial(),d=parseBench(data.source,String(data.title||'Project'),data.out||''),w=makeProject(d,data.variant)
 const rev=data.revision
 requireBG(!data.surface||['guide','mini'].includes(data.surface),'Unknown board style.')
 w.surface=data.surface||'guide'
 requireBG(Number.isSafeInteger(rev)&&rev>=1&&typeof data.readOnly==='boolean'&&provePlan(d,data.plan),'Invalid revision or non-equivalent layout.')
 requireBG(data.placed&&Object.entries(data.placed).every(([k,h])=>w.plan.keys.includes(k)&&sockets.includes(h))&&
    new Set(Object.values(data.placed)).size===Object.keys(data.placed).length,'Invalid or duplicate saved placement.')
 w.placed=clone(data.placed);w.plan.map=clone(data.plan);w.readOnly=data.readOnly
 if(data.readOnly)requireBG(!d.acPractice,'AC practice cannot qualify recorded evidence.')
 else{
    const device=data.generated
    requireBG(device&&Array.isArray(device.poor)&&device.poor.every(k=>w.plan.keys.includes(k))&&
       Array.isArray(device.links)&&device.links.every(link=>Array.isArray(link)&&link.length===2&&link.every(n=>Number.isInteger(n)&&n>=1&&n<=12))&&
       Object.keys(device.values).length===d.parts.length&&d.parts.every(p=>finite(device.values[p.ref])&&(p.kind==='E'||device.values[p.ref]>0))&&
       finite(device.gain)&&device.gain>0&&device.gain<=2,'Invalid practice fixture.')
    w.device=clone(device)
    try{adapt(d,w.placed,w.plan)}catch(e){
       const k=w.plan.keys.find(k=>w.placed[k]&&w.placed[k]!==w.plan.map[k])
       w.conflict={key:k,site:w.placed[k],why:e.message}
    }
 }
 const seen=new Set()
 let last=0,token=null
 requireBG(Array.isArray(data.surveys)&&data.surveys.length<=24,'Too many records for one project.')
 for(let raw of data.surveys){
   requireBG(raw.revision>=last&&raw.revision<=rev,'Survey revision mismatch.')
   if(raw.capture){
     requireBG(raw.capture.id&&!seen.has(raw.capture.id)&&raw.capture.binding===bindingD(d,raw),'Conflicting or repeated acquisition.')
     seen.add(raw.capture.id)
   }
   const stamp=bindingD(d,raw)
   if(last===raw.revision)requireBG(token===stamp,'Inconsistent surveys at one revision.')
   w.rev=last=raw.revision;token=stamp
   const r=reviewD(w,raw)
   if(last===rev){
     requireBG(stableKey(alignedLeadsD(w,r))===stableKey(w.placed),'The observed holes changed since this capture.')
     if(!w.readOnly)requireBG(stableKey(makeRawD(w,raw.capture?.id))===stableKey(raw),'The recorded fixture changed. Inspect a fresh build.')
   }
 }
 if(w.readOnly)requireBG(last===rev,'A recorded workspace requires current observations.')
 if(last!==rev){w.evidence=w.report=w.trace=null;w.stage='build'}
 w.rev=rev;w.selected=w.plan.keys.includes(data.selection)?data.selection:w.plan.keys[0]
 requireBG(Array.isArray(data.events)&&data.events.length<=120&&data.events.every(q=>Number.isSafeInteger(q.revision)&&q.revision>=1&&q.revision<=rev&&typeof q.text==='string'&&q.text.length<600),'Invalid project event log.')
 w.events=clone(data.events)
 enter(s,w,KITLIST.some(k=>k[0]===data.kit)?data.kit:null)
 s.book=readBookD(data.book)
 if(data.spec)s.spec=validSpec(data.spec)
 if(data.drawing){
    requireBG(compileGrid(data.drawing).normalized===d.normalized,'The saved drawing differs from the circuit.')
    s.drawing=clone(data.drawing)
 }
 const c=data.controls
 requireBG(c&&SEG.some(k=>k[0]===c.mode)&&finite(c.hz)&&c.hz>=1&&c.hz<=1e4&&['sine','pulse','step'].includes(c.stim)&&[.5,1,2].includes(c.window),'Invalid scope controls.')
 parseProgram(c.rule)
 if(c.stepBase!=null){
    requireBG(finite(c.stepBase)&&c.stepBase>=.000079&&c.stepBase<=1.301,'Invalid time base.')
    s.stepBase=c.stepBase
 }
 if(c.plant!==undefined){
    requireBG(Object.hasOwn(plantsD,c.plant)&&['stuck','drift','open','none'].includes(c.disturbance)&&[.75,1,1.25].includes(c.stress)&&['physical','signal'].includes(c.systemTrace),'Invalid system model.')
    Object.assign(s,{plant:c.plant,stress:c.stress,disturbance:c.disturbance,systemTrace:c.systemTrace})
 }
 requireBG(c.view&&['yaw','tilt','zoom'].every(k=>finite(c.view[k]))&&c.view.tilt>=19&&c.view.tilt<=90&&c.view.zoom>=.7&&c.view.zoom<=2.9,'Invalid camera controls.')
 s.rule=c.rule;s.stim=c.stim;s.mode=c.mode;s.hz=c.hz;s.technical=!!c.technical;s.view=clone(c.view);s.window=c.window
 s.programId=Object.keys(programs).find(k=>programs[k]===s.rule)||'custom'
 s.mastery=Array.isArray(c.mastery)?c.mastery.filter(i=>Number.isInteger(i)&&i>=0&&i<lessonBank.length):[]
 if(data.overlay)s.baseline=parseBench(data.overlay.source,String(data.overlay.title||'Reference'),data.overlay.out||'')
 return s
}
function openFileD(s,src,filename,output){
 const t=src.trim()
 requireBG(t&&t.length<=8e6,'Choose a non-empty design or a project under 8 MB.')
 const title=String(filename||'Imported circuit').split('.').slice(0,-1).join('.')||'Imported circuit'
 if(/^\$(date|version|timescale|var|comment|scope)\b/.test(t)){
    setLogic(s,parseVCD(t,title));return
 }
 if(t[0]==='{'){
    const obj=JSON.parse(t)
    if(obj.format==='BenchGuide-D-1'){
       const result=restoreD(obj)
       Object.assign(s,result,{recent:s.recent,reader:s.reader,live:s.live});s.note='Project opened and checked.';return
    }
    if(obj.format==='BenchGuide-D-vision'){inspectOptical(s,obj);return}
    if(obj.format==='BenchGuide-D-survey'){
       const work=importedSurvey(s,obj)
       enter(s,work,null,work.observed.length>1)
       return
    }
    if(obj.format==='BenchGuide-C-1'){
       const d=parseBench(obj.source,String(obj.title||'Converted design'),obj.out||'')
       enter(s,makeProject(d));s.note='Opened the C design. C hardware readings stay in the original file.';return
    }
    if(obj.port&&obj.samples){
       requireBG(Array.isArray(obj.network)&&Array.isArray(obj.samples)&&obj.samples.length<=24,'The impedance record needs a bounded passive network and tone samples.')
       s.external=obj;s.testKey='External';visit(s,'sweep');return
    }
    throw Error('Choose a D project, D survey, C design or passive sweep.')
 }
 const d=t.startsWith('$ ')?circuitJS(t,title,output):parseBench(t,title,output)
 enter(s,makeProject(d))
 if(d.acPractice)s.note='AC-only source. DC and step are separate exercises at the stated amplitude.'
}
function partsCSV(w){
 return ['part,type,design_SI,numbered_pins,planned_holes,observed_holes',...w.plan.pieces.map(p=>[p.ref,p.kind,p.value,p.nets.map(n=>n.replace(/^[+=-]/,'_')).join(' '),pinsOf(p).map(k=>w.plan.map[k]).join(' '),pinsOf(p).map(k=>w.placed[k]||'-').join(' ')].join(','))].join('\n')+'\n'
}
function makeSurvey(w,raw=w.observed?.at(-1)){
 requireBG(raw?.revision===w.rev,'Inspect an assembly to get a survey first.')
 return {format:'BenchGuide-D-survey',source:w.d.source,title:w.d.name,out:w.d.out,raw}
}
function labNote(s){
 const q=s.w,report=q.report,lines=['# '+q.d.name.replace(/[<>\[\]\r\n]/g,' '),'','BenchGuide D · '+(q.readOnly?'imported observations':'practice simulation')+' · revision '+q.rev,'','Physical test outputs remain inhibited. This record cannot establish safety.','','## Design','','~~~spice',q.d.normalized,'~~~','','## Leads','','| Reference | Value | Design | Observed |','|---|---:|---|---|']
 for(let p of q.plan.pieces)lines.push('| '+[p.ref,partValue(p),pinsOf(p).map(k=>q.plan.map[k]).join(' '),pinsOf(p).map(k=>q.placed[k]||'unknown').join(' ')].join(' | ')+' |')
 lines.push('','## Model')
 try{const r=responseD(q.d,'db',s.hz);lines.push('','The simulated DC output is '+si(r.dc,'V')+'. Gain at '+si(s.hz,'Hz')+' is '+r.now.db.toFixed(2)+' dB. Phase is '+r.now.phase.toFixed(1)+'°.','',r.pole?'The first −3 dB crossing is '+si(r.pole,'Hz')+'.':'No −3 dB crossing was located in the modeled span.')}catch(e){lines.push('',e.message)}
 if(s.spec){
   lines.push('','## Design goal','')
   try{
     const r=projectSpec(s),v=observedSpec(q,s.spec),fmt=v=>specText(v,s.spec.mode)
     lines.push('The target is '+fmt(s.spec.target)+' ±'+s.spec.band+'%. Nominal prediction '+fmt(r.nominal)+'. The '+r.bounds.length+' modeled corners span '+fmt(r.min)+' to '+fmt(r.max)+'.',
       'Record status is '+v.status+'. '+v.why)
   }catch(e){lines.push(e.message)}
 }
 lines.push('','## Checks','',report?explanationD(q).join(' · '):'No current measurements.')
 if(report)for(let [name,v] of Object.entries(report.checks))lines.push('- '+gatesD[name]+' '+(v.pass?'passed':'failed'))
 lines.push('','## Revision log','')
 for(let ev of q.events)lines.push('- Revision '+ev.revision+' · '+ev.text.replace(/[\n\r<>]/g,' '))
 for(let v of q.history)lines.push('- '+v.from+' → '+v.to+' · '+v.before+' → '+v.after+' · '+(v.accepted?'accepted':'incomplete'))
 return lines.join('\n')+notebookTextD(s)
}
function downloadData(s,format){
 const w=s.w
 function item(ext,body,mime='text/plain'){return {filename:'BenchGuide-D-'+format+'.'+ext,body,mime}}
 function obj(v){return item('json',JSON.stringify(v,null,2),'application/json')}
 if(format==='project')return obj(exportD(s))
 if(format==='survey')return obj(makeSurvey(w))
 if(format==='impedance')return obj(resolveSweep(s))
 if(format==='observed')return item('cir',observedDeck(w))
 if(format==='netlist')return item('cir',writeDesign(w.d.parts)+'\n')
 if(format==='parts')return item('csv',partsCSV(w),'text/csv')
 if(format==='loading')return item('csv',budgetCSVD(s),'text/csv')
 if(format==='paper')return item('html',paperD(s),'text/html')
 if(format==='report')return item('md',labNote(s),'text/markdown')
 if(format==='code')return item('ino',simulationSketch(w.d,s.rule,s.hz,s.stim))
 if(format==='serial'||format==='system'){
   const rows=(format==='serial'?cachedControl(s):resultD(s)).samples,keys=Object.keys(rows[0])
   return item('csv',[keys.join(','),...rows.map(v=>keys.map(k=>v[k]).join(','))].join('\n'),'text/csv')
 }
 if(format==='nodes')return item('csv',netCSV(s),'text/csv')
 if(format==='trace'){
   const z=responseFor(s)
   return item('csv',[z.time?'seconds,input_V,output_V':'hertz,reference,'+(z.kind==='db'?'gain_db':'phase_deg'),...z.x.map((v,i)=>[v,z.input[i],z.y[i]].join(','))].join('\n'),'text/csv')
 }
 if(format==='sweep'){
   const rows=sweepExperiment(w.d,passiveChoice(w).picked.ref,s.hz)
   return item('csv',[Object.keys(rows[0]).join(','),...rows.map(v=>Object.values(v).join(','))].join('\n'),'text/csv')
 }
 if(format==='corners'){
   const q=projectSpec(s),keys=q.ranked.map(p=>p.ref)
   return item('csv',[['mask',...keys,q.spec.mode,'inside'].join(','),...q.bounds.map(v=>[v.mask,...keys.map(k=>v.values[k]),v.value,v.inside].join(','))].join('\n')+'\n','text/csv')
 }
 if(format==='vcd')return item('vcd',s.vcd.text)
 if(format==='uart'){
   const bytes=decodeUART(s.vcd,s.lane,s.baud)
   requireBG(bytes.length,'No UART frames to export.')
   return item('csv',['seconds,decimal,hex,error',...bytes.map(q=>[q.time,q.value??'',q.hex,q.error||''].join(','))].join('\n')+'\n','text/csv')
 }
 if(format==='scan')return obj(KIT.survey)
 if(format==='recording')return obj(makeSurvey(recordD(s).history[s.recordIndex||0]))
 if(format==='camera')return obj(cameraRecord(s))
 throw Error('Unknown export.')
}
