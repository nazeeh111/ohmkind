// A run is a reproducible design and control rule. It contains no pass/fail
// assertion and no contact, placement, power state or measurement authority.
function emptyBookD(){
 return {runs:[],selected:0,name:'',note:'',chart:'db'}
}
function experimentD(s){
 const q=s.w
 let seq=s.book.runs.length+1
 while(s.book.runs.some(v=>v.title==='Run '+seq))seq++
 return {title:s.book.name.trim()||'Run '+seq,note:s.book.note.trim(),revision:q.rev,
    design:q.d.name,source:writeDesign(q.d.parts),out:q.d.out,rule:s.rule,plant:s.plant,
    disturbance:s.disturbance,stress:s.stress,hz:s.hz,spec:s.spec?clone(s.spec):null}
}
function readExperimentD(e){
 requireBG(e&&typeof e.title==='string'&&e.title.trim()&&e.title.length<=48&&typeof e.note==='string'&&e.note.length<=600&&
   typeof e.design==='string'&&e.design.length<=60&&typeof e.source==='string'&&e.source.length<=12000&&
   Number.isSafeInteger(e.revision)&&e.revision>0&&typeof e.out==='string'&&e.out.length<=100&&
   Object.hasOwn(plantsD,e.plant)&&[.75,1,1.25].includes(e.stress)&&['none','open','drift','stuck'].includes(e.disturbance)&&
   finite(e.hz)&&e.hz>=1&&e.hz<=10000,'Check this saved experiment and its settings.')
 parseProgram(e.rule)
 if(e.spec)validSpec(e.spec)
 const d=parseBench(e.source,e.design,e.out)
 requireBG(d.canSim&&e.source===writeDesign(d.parts)&&e.out===d.out,'Saved runs require an unambiguous, normalized design.')
 return d
}
function readBookD(b){
 if(b===undefined)return emptyBookD()
 requireBG(b&&Array.isArray(b.runs)&&b.runs.length<=8&&Number.isInteger(b.selected)&&b.selected>=0&&b.selected<Math.max(1,b.runs.length)&&
   typeof b.name==='string'&&b.name.length<=48&&typeof b.note==='string'&&b.note.length<=600&&
   ['db','step','system'].includes(b.chart),'Check the notebook format or size.')
 const runs=b.runs.map(v=>{
    readExperimentD(v)
    const {title,note,revision,design,source,out,rule,plant,disturbance,stress,hz}=v
    return {title,note,revision,design,source,out,rule,plant,disturbance,stress,hz,spec:v.spec?validSpec(v.spec):null}
 })
 requireBG(new Set(runs.map(e=>e.title)).size===runs.length,'Duplicate experiment names.')
 return {runs,name:b.name,note:b.note,selected:b.selected,chart:b.chart}
}
function bookCommandD(s,op){
 const b=s.book
 if(op==='add'){
   requireBG(b.runs.length<8,'This notebook has eight runs. Save the project or remove a run to make space.')
   const e=experimentD(s),d=readExperimentD(e)
   responseD(d,'db',s.hz)
   requireBG(!b.runs.some(r=>r.title===e.title),'Give the run a distinct name.')
   b.runs.unshift(e);b.selected=0;b.name=b.note='';s.undoneRun=null
   s.note='Run recorded. Edit a part or adjust the controller, then return here. Use Save to keep the notebook.'
 }else if(op==='undo'){
   const u=s.undoneRun
   requireBG(u&&b.runs.length<8,'No run to restore.')
   b.runs.splice(u.index,0,u.run);b.selected=u.index;s.undoneRun=null
 }else{
   const e=b.runs[b.selected]
   requireBG(e,'Record or select a run first.')
   if(op==='remove'){
      s.undoneRun={index:b.selected,run:e};b.runs.splice(b.selected,1)
      b.selected=Math.max(0,Math.min(b.selected,b.runs.length-1))
      s.note='Run removed. Use Undo removal to bring it back.'
   }else if(op==='restore'){
      requireBG(!s.live,'Disconnect the lamp guide before opening another design.')
      const work=makeProject(readExperimentD(e))
      enter(s,work)
      s.book=b;s.rule=e.rule;s.stress=e.stress;s.hz=e.hz;s.plant=e.plant;s.disturbance=e.disturbance
      s.programId=Object.keys(programs).find(k=>programs[k]===e.rule)||'custom'
      s.draftRule=null;s.spec=e.spec?clone(e.spec):null
      s.note='Opened a fresh practice copy. Place the parts and inspect again for new results.'
   }else throw Error('Choose a notebook command.')
 }
 s.mark=null
}
const bookCacheD=new Map()
function runMetricsD(d,rule,s){
 const id=stableKey([d.normalized,d.out,rule,s.hz,s.plant,s.stress,s.disturbance])
 if(bookCacheD.has(id))return bookCacheD.get(id)
 const gain=responseD(d,'db',s.hz)
 let loop=null,why=''
 try{loop=systemD(d,rule,s.plant,s.disturbance,s.stress)}catch(e){why=e.message}
 const metrics=[['DC output',si(gain.dc,'V',4)],['Gain · '+si(s.hz,'Hz'),gain.now.db.toFixed(2)+' dB'],
    ['Phase',gain.now.phase.toFixed(1)+'°'],['Falling −3 dB',gain.pole?si(gain.pole,'Hz',4):'—'],
    ['System peak',loop?loop.peak.toFixed(2)+' '+loop.m.unit:'—'],['Gate duty',loop?(loop.duty*100).toFixed(1)+'%':'—'],
    ['Over ceiling',loop?loop.above.toFixed(2)+' s':'—'],['Gate changes',loop?String(loop.flips):'—'],
    ['Clipped samples',loop?String(loop.uncertain):'—']]
 const out={d,rule,gain,metrics,loop,why}
 if(bookCacheD.size>=12)bookCacheD.delete(bookCacheD.keys().next().value)
 bookCacheD.set(id,out)
 return out
}
function experimentComparisonD(s){
 const run=s.book.runs[s.book.selected],current=runMetricsD(s.w.d,s.rule,s)
 const saved=run?runMetricsD(readExperimentD(run),run.rule,s):null
 const m=plantsD[s.plant]
 const conditions=m.label+' · '+Math.round(s.stress*100)+'% demand · '+({none:'No fault',open:'Sensor open',stuck:'Actuator stuck',drift:'Sensor bias'})[s.disturbance]
 const message=[]
 if(saved){
   for(let p of current.d.parts){
     const prior=saved.d.parts.find(q=>q.ref===p.ref)
     if(!prior)message.push(p.ref+' added')
     else if(prior.kind!==p.kind||String(prior.nets)!==String(p.nets)||p.polar!==prior.polar)message.push(p.ref+' connections or model changed')
     else if(Math.abs(p.value-prior.value)>Math.abs(p.value)*1e-9)message.push(p.ref+' changed from '+partValue(prior)+' to '+partValue(p))
   }
   for(let p of saved.d.parts)if(!current.d.parts.some(q=>q.ref===p.ref))message.push(p.ref+' removed')
   if(saved.d.out!==current.d.out)message.push('Output changed')
   if(saved.rule!==current.rule)message.push('Controller rule changed')
   if(!message.length)message.push('The circuit and control rule match')
 }
 const rows=current.metrics.map(([k,v],i)=>[k,saved?.metrics[i][1]??'—',v])
 return {run,saved,current,rows,conditions,changes:message,why:current.why||saved?.why||''}
}
function experimentTraceD(c,s,mode){
 const {current:a,saved:b}=c
 if(mode==='db')return {...a.gain,input:b?b.gain.y:a.gain.input}
 if(mode==='system'){
    requireBG(a.loop&&(!b||b.loop),c.why||'Choose a DC-coupled sensor for a system comparison.')
    const z=a.loop
    return {time:true,kind:'system',x:z.samples.map(v=>v.t),y:z.samples.map(v=>v.state),
       input:b?b.loop.samples.map(v=>v.state):z.samples.map(v=>v.limit)}
 }
 let span=responseD(a.d,'step',s.hz).span
 if(b)span=Math.max(span,responseD(b.d,'step',s.hz).span)
 const now=responseD(a.d,'step',s.hz,1,span)
 return {...now,input:b?responseD(b.d,'step',s.hz,1,span).y:now.input}
}
function notebookPage(g,s,y){
 const b=s.book,m=s.margin,w=g.w-2*m,n=w<960,left=n?w:w-387,right=n?w:372
 const t=sectionTitle(g,s,m,y,w,'Lab notebook','Capture a design and its rule. Change one thing, then compare both runs at the current frequency and demand.',true)
 const i=b.selected,ref=b.runs[i]
 let data=null,trace=null,error='',chart=b.chart
 try{data=experimentComparisonD(s);trace=experimentTraceD(data,s,chart)}catch(e){error=e.message}
 const side=(x,top)=>{
    const a=x+18,iw=right-36
    card(g,x,top,right,325)
    g.label(a,top+32,'Record a run',17,D.ink,600)
    g.label(x+right-17,top+31,b.runs.length+' / 8',13,D.quiet,500,'end',true)
    g.label(a,top+65,'Run name',13,D.quiet,550)
    fieldD(g,a,top+74,iw,40,'runName','Run name',b.name)
    g.label(a,top+142,'What did you expect or notice?',13,D.quiet,550)
    fieldD(g,a,top+151,iw,95,'runNote','Prediction or observation',b.note,'textarea')
    act(g,a,top+262,iw,45,'book:add','Record current design',data&&b.runs.length<8?'primary':'off','plus')
    top+=338
    const q=ref?b.runs.length:0,lines=ref?.note?wrap(ref.note,iw-4,14).length:0
    const extra=ref?(lines?Math.min(lines,5)*20+12:0)+112:95
    const th=60+q*46+extra+(s.undoneRun?46:0)
    card(g,x,top,right,th)
    g.label(a,top+33,'Saved runs',17,D.ink,600)
    let h=top+51
    b.runs.forEach((v,j)=>{
      act(g,a,h,iw,39,'run:'+j,v.title,j===i?'mint':'normal',j===i?'checkD':'','',v.title+(i===j?' selected':''))
      g.buttons.at(-1).pressed=i===j
      h+=46
    })
    if(ref){
       if(lines)h=g.para(a,h+15,iw,ref.note,14,20,D.quiet,5)-3
       act(g,a,h+5,iw,40,'book:restore','Open practice copy','normal','folder')
       act(g,a,h+51,iw,36,'book:remove','Remove selected run','mute')
       h+=97
    }else h=g.para(a,h+16,iw,'Try 100 nF first. Change C1 to 1 µF in Studio, then compare the curves here.',14,20,D.quiet,4)
    if(s.undoneRun)act(g,a,h+3,iw,34,'book:undo','Undo removal','mint','undo')
    return top+th+14
 }
 let v=n?side(m,t):t
 const bot=n?0:side(m+left+15,t),iw=left-36,x=m+18
 const small=left<514
 card(g,m,v,left,small?105:61)
 g.label(x,v+35,'Compare runs',17,D.ink,600)
 segments(g,small?x:m+left-288,v+(small?51:13),small?iw:270,[['db','Gain'],['step','Step'],['system','System']],chart,'book-chart')
 v+=small?113:69
 const f=chart==='system'?plantsD[s.plant].state:chart==='step'?'Step response':'Frequency response'
 const l=ref?'Saved':chart==='system'?'Ceiling':chart==='step'?'Input':'Reference'
 v+=scopeD(g,s,m,v,left,trace,{error,noTabs:true,dashFirst:!!ref,labels:[l,'Current'],title:f,unit:chart==='system'?plantsD[s.plant].unit:undefined,h:300})+13
 const blurb=data?.changes.length?data.changes.slice(0,3).join('. ')+'.':'Record this design, then change a part or a threshold.'
 let notes=[blurb,data?.conditions||'Simulation unavailable']
 if(data?.why)notes.push(data.why)
 if(data?.current.loop?.uncertain||data?.saved?.loop?.uncertain)notes.push('Clipping affects this run. Review the sensor and ADC range.')
 const z=small?12.5:14,cols=[iw*.41,iw*.70,iw],labels=['Measure',ref?'Saved':'No run','Current']
 const rows=data?.rows||[],desc=notes.reduce((sum,k)=>sum+Math.min(4,wrap(k,iw-4,14).length)*20+8,0)
 const ht=69+rows.length*33+desc
 card(g,m,v,left,ht)
 labels.forEach((p,j)=>g.label(x+(j?cols[j]:0),v+31,p,13,j===2?D.accent:D.ink,600,j?'end':'start'))
 let top=v+44
 for(let row of rows){
   divider(g,x,top,iw)
   row.forEach((p,j)=>g.label(x+(j?cols[j]:0),top+22,ellipsis(p,j?iw*.28:iw*.41,z,true),z,j===2?D.accent:D.ink,j===0?450:550,j?'end':'start'))
   top+=33
 }
 top+=18
 for(let text of notes)top=g.para(x,top,iw,text,14,20,D.quiet,4)+8
 v=Math.max(bot,v+ht+14)
 const narrow=w<780,xw=narrow?Math.min(w-36,420):(w-56)/3
 card(g,m,v,w,narrow?294:168)
 g.label(x,v+33,'Keep your work',17,D.ink,600)
 g.para(x,v+62,w-36,narrow?'Save for editing. Reports include notes, predictions and any current evidence.':'Save the project to edit it later. Export a printable report with your notes, charts and current evidence.',14,20,D.quiet,3)
 ;[['save','Save project','normal'],['file:paper','Export HTML report','primary'],['file:report','Markdown notes','normal']].forEach(([id,label,theme],j)=>
    act(g,x+(narrow?0:j*(xw+10)),v+(narrow?122+j*51:103),xw,42,id,label,theme,'save'))
 return v+(narrow?294:168)
}
