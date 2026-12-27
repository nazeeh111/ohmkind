// Portable, script-free report. Every author-provided string is escaped.
// The report cannot be loaded as new hardware evidence.
const reportStylesD='*{box-sizing:border-box}body{margin:0;background:#f2f5f4;color:#172f36;font:16px/1.55 system-ui,sans-serif}main{max-width:1050px;margin:auto;padding:clamp(14px,4vw,44px)}header{border-top:5px solid #006b62}nav{display:flex;flex-wrap:wrap;gap:.5rem 1rem;margin:1.2rem 0}a{color:#06675d;text-decoration-thickness:1.5px;text-underline-offset:.24em}a:focus-visible,summary:focus-visible{outline:3px solid #35669b}h1{font-size:clamp(1.8rem,5vw,3.3rem);line-height:1.05;letter-spacing:-.04em;margin:.15em 0 .3em}h2{font-size:1.5rem;line-height:1.25;letter-spacing:-.02em;margin:.14rem 0 .8rem}h3{font-size:1.05rem;margin:.8rem 0 .3rem}h1,h2,h3,p,td,li,summary{overflow-wrap:anywhere}section{background:white;border:1px solid #d4e0dd;border-radius:15px;padding:clamp(14px,3vw,28px);margin:15px 0}.tag{font:650 .85rem/1.4 ui-monospace,monospace;color:#00675b;letter-spacing:.035em}.status{border-left:4px solid #bf5b29;padding:.8rem 1rem;background:#fff2e7;color:#743616}.caption,figcaption{color:#45646b;font-size:.95rem}figure{margin:1rem 0}svg{display:block;width:100%;height:auto;border-radius:11px}pre{font:14px/1.6 ui-monospace,monospace;background:#eef4f2;padding:1rem;white-space:pre-wrap;overflow-wrap:anywhere}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:1rem;align-items:start}.data{overflow:auto}table{width:100%;border-collapse:collapse;font-size:.94rem;font-variant-numeric:tabular-nums}caption{font-weight:650;text-align:left;padding:.4rem 0}td,th{padding:.55rem .7rem;border-bottom:1px solid #d9e2df;text-align:left}thead{background:#e4f4ee;color:#005c51}td:last-child{font-weight:550}summary{cursor:pointer;font-weight:650}details{margin:.7rem 0}footer{padding:1.2rem 0}.note{white-space:pre-wrap}.kpi strong{display:block;font-size:1.4rem;color:#00675b}.kpi p{padding:.7rem 1rem;background:#edf6f3;border-radius:8px;margin:.4rem 0}@media(max-width:570px){td,th{padding:.42rem .3rem}table{font-size:.85rem}.data table{min-width:22rem}}@media print{@page{margin:14mm}main,section{padding:0}body{font-size:11pt;background:white}nav,footer a{display:none}figure,tr,pre,.note{break-inside:avoid}h1,h2,h3{break-after:avoid}section{border:none;margin:20pt 0}section+section{border-top:1px solid #9aafaa;padding-top:14pt}.data{overflow:visible}svg{max-height:7.8cm}*{print-color-adjust:exact}}'
function paperTableD(title,cols,rows){
 const td=(tag,t)=>'<'+tag+'>'+esc(t)+'</'+tag+'>'
 return '<div class="data" tabindex="0" role="region" aria-label="'+esc(title)+'"><table><caption>'+esc(title)+'</caption><thead><tr>'+cols.map(t=>td('th',t)).join('')+
  '</tr></thead><tbody>'+rows.map(v=>'<tr>'+v.map(t=>td('td',t)).join('')+'</tr>').join('')+'</tbody></table></div>'
}
function paperPlotD(trace,label,first,second,unit){
 const W=684,H=264,g=new Canvas(W),x=67,y=49,w=W-x-29,h=163
 const {input:a,y:b,x:t,time}=trace
 const min=Math.min(...a,...b),max=Math.max(...a,...b),spread=max-min||1
 const X=i=>x+w*i/(t.length-1),Y=z=>y+h*(.94-.88*(z-min)/spread)
 const number=n=>Number(n.toPrecision(4))+' '+unit
 g.rect(0,0,W,H,D.dark,11)
 const l=(text,xx,c,dash)=>{g.line(xx,25,xx+26,25,c,2.6,dash);g.label(xx+34,30,ellipsis(text,222,15),15,D.white,550)}
 l(first,67,D.gold,'6 4');l(second,348,D.aqua,'')
 for(let i=0;i<5;i++){
    const v=min+spread*(4-i)/4
    g.line(x,Y(v),x+w,Y(v),'#3f5e68',.9)
    const tick=Math.abs(v)<spread*.0005?0:v
    const label=String(Number(tick.toPrecision(3)))
    g.label(x-7,Y(v)+4,label.length<=7?label:tick.toExponential(1),12,'#d5e8e6',450,'end')
    const n=Math.round((t.length-1)*i/4),u=X(n)
    g.line(u,y,u,y+h,'#3f5e68',.85)
    g.mid(u-(i===4?16:0),235,si(t[n],time?'s':'Hz',3),13,'#d5e8e6',450,true)
 }
 const line=series=>series.map((v,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+Y(v).toFixed(2)).join('')
 g.path(line(a),D.gold,2.25,'none','6 4');g.path(line(b),D.aqua,2.6)
 const reference=z=>number(Math.min(...z))+' to '+number(Math.max(...z))
 const gap=Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
 const caption=label+'. '+first+' spans '+reference(a)+'. '+second+' spans '+reference(b)+'. '+
    (gap<1e-10?'The two curves overlap.':'Maximum difference at paired samples is '+number(gap)+'.')
 return '<figure>'+g.svg(H).replace('<svg ','<svg aria-hidden="true" ')+'<figcaption>'+esc(caption)+'</figcaption></figure>'
}
function notebookTextD(s){
 const plain=v=>String(v).replace(/[\r\n]+/g,' ').replace(/[<>\[\]#_*~|\\`]/g,' ')
 const lines=[]
 for(const e of s.book.runs){
   lines.push('','### '+plain(e.title),'',plain(e.note)||'No note.','',
    'Design revision '+e.revision+' · '+plantsD[e.plant].label+' · '+(100*e.stress)+'% demand · '+e.disturbance,
    '','~~~spice',e.source,'~~~','','~~~text',e.rule,'~~~')
 }
 if(s.book.name||s.book.note)lines.push('','Draft · '+plain(s.book.name),'',plain(s.book.note))
 return lines.length?['','## Experiment notes','','These entries are design predictions. They cannot verify a build.',...lines].join('\n'):''
}
function paperD(s){
 const q=s.w,d=q.d,b=s.book,r=q.report,seen=q.observed?.at(-1),actual=!!(r&&r.revision===q.rev)
 const origin=q.readOnly?(seen?.origin==='simulated'?'Imported simulation':'External record · origin unverified'):'Practice simulation'
 let data=null,problem=''
 try{data=experimentComparisonD(s)}catch(err){problem=err.message}
 const text=v=>'<p>'+esc(v)+'</p>',code=v=>'<pre>'+esc(v)+'</pre>'
 let html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;"><title>'+esc(d.name)+' · BenchGuide lab report</title><style>'+reportStylesD+'</style></head><body><main id="start">'
 const section=(id,title,v)=>'<section id="'+id+'"><h2>'+esc(title)+'</h2>'+v+'</section>'
 html+='<header><p class="tag">BENCHGUIDE &nbsp; / &nbsp; REV D &nbsp; / &nbsp; LAB NOTEBOOK</p><h1>'+esc(d.name)+'</h1>'
 html+=text(origin+' · Revision '+q.rev+' · '+d.parts.length+' design parts · '+d.format)
 html+='<p class="status"><strong>'+esc(actual?gatesD[r.finding]||'Unresolved':'No current inspection')+'.</strong> Keep the physical circuit disconnected. This report provides no permission to energize, drive or test equipment.</p></header>'
 html+='<nav aria-label="Report"><a href="#signals">Signals</a><a href="#loops">Controller</a><a href="#checks">Evidence</a><a href="#layout">Assembly</a><a href="#runs">Saved runs</a><a href="#design">Netlist</a></nav>'
 let signal='',loop=''
 const ref=data?.run
 if(data){
   const cur=data.current,g=cur.gain
   signal+='<div class="row kpi"><p>DC output<strong>'+esc(si(g.dc,'V',4))+'</strong></p><p>Gain at '+esc(si(s.hz,'Hz'))+'<strong>'+g.now.db.toFixed(2)+' dB</strong></p></div>'
   signal+=text('Simulated with the nominal D input load at each connected strip. '+(ref?'The dashed curve is the saved run “'+ref.title+'”. Both runs use the same axis and current probe frequency.':'The dashed curve is the input on the step plot and 0 dB on the gain plot.'))
   if(d.acPractice)signal+=text('AC-only source. DC and step use the practice amplitude and cannot qualify a measurement.')
   if(data.changes.length)signal+=text(data.changes.join('. ')+'.')
   for(let [k,label,unit] of [['step','Step response','V'],['db','Transfer gain','dB']]){
      try{signal+=paperPlotD(experimentTraceD(data,s,k),label,ref?'Saved':k==='db'?'Reference':'Input','Current',unit)}catch(e){signal+=text(e.message)}
   }
   const metrics=(title,rows)=>ref?paperTableD(title,['Measure','Saved','Current'],rows):paperTableD(title,['Measure','Current'],rows.map(([k,_,v])=>[k,v]))
   signal+=metrics('Model predictions',data.rows.slice(0,4))
   if(s.spec){
     try{
       const z=projectSpec(s),fmt=v=>specText(v,s.spec.mode),obs=observedSpec(q,s.spec)
       signal+=text('Design target '+fmt(s.spec.target)+' ±'+s.spec.band+'%. The nominal value is '+fmt(z.nominal)+'. '+z.bounds.length+' corners span '+fmt(z.min)+' to '+fmt(z.max)+'.')
       signal+=text('Evidence status is '+obs.status+'. '+obs.why)
     }catch(e){signal+=text(e.message)}
   }
   loop+=text(data.conditions+'. Each rule is replayed under these conditions. Sensor, load and actuator behavior are teaching models.')
   if(cur.loop){
     loop+=text('Ceiling '+cur.loop.m.goal+' '+cur.loop.m.unit+'. Gate duty is the fraction of samples that request action.')
     if(!ref||data.saved.loop)loop+=paperPlotD(experimentTraceD(data,s,'system'),cur.loop.m.state,ref?'Saved':'Ceiling','Current',cur.loop.m.unit)
     loop+=metrics('System predictions',data.rows.slice(4))
     if(cur.loop.uncertain||data.saved?.loop?.uncertain)loop+=text('Some samples exceed the sensor or ADC range. Treat the comparison as clipped.')
   }
   if(data.why)loop+=text(data.why)
 }else signal+=text(problem)
 html+=section('signals','Predicted response',signal)
 html+=section('loops','Virtual controller',loop+'<h3>Current rule</h3>'+code(s.rule))
 let checks=text(actual?explanationD(q).slice(0,2).join(' '):'There are no current measurements. Recheck after each edit.')
 if(actual){
   if(r.receiver)checks+=text('Receiver model · '+r.receiver.why)
   if(r.checks&&Object.keys(r.checks).length){
     checks+=paperTableD('Response comparison',['Check','Result'],Object.entries(r.checks).map(([k,v])=>[gatesD[k]||k,v.pass?'Pass':'Fail']))
     if(q.evidence?.capture){
       checks+=text('Both channels share a block. Different tests and frequencies are sequential. The design predictions above are separate from this comparison.')
       const testView={...s,checkMode:'step'}
       const series=traceD(testView)
       if(series?.x){
         checks+=paperPlotD(series,'Recorded step versus expected','Expected','Record','V')
         const row=q.history.findLast(h=>h.accepted&&h.to===q.rev)
         const before=row&&q.observed.find(o=>o.revision===row.from&&o.capture)
         if(before){
            const prior=diagnosisD(d,before).r
            const source=prior.checks?.step&&traceD({w:{...q,report:prior},checkMode:'step'})
            if(source&&stableKey(source.x)===stableKey(series.x)){
               const change={...series,input:source.y}
               checks+=paperPlotD(change,'Repair comparison','Before · r'+row.from,'After · r'+row.to,'V')
               const peak=source.y.map((v,i)=>Math.abs(v-series.y[i]))
               const ix=peak.indexOf(Math.max(...peak))
               checks+=text('At '+si(source.x[ix],'s')+' the two records differ most. The output changed from '+si(source.y[ix],'V',4)+' to '+si(series.y[ix],'V',4)+'. These captures were sequential.')
               if(row.failed.length)checks+=text('The original failures were '+row.failed.map(k=>gatesD[k].toLowerCase()).join(', ')+'.')
            }
         }
       }
     }
   }
 }
 if(q.history.length)checks+=paperTableD('Repeat checks',['Revisions','Initial finding','Recheck','Result'],q.history.map(v=>[v.from+' → '+v.to,gatesD[v.before]||v.before,gatesD[v.after]||v.after,v.accepted?'Verified in record':'Incomplete']))
 if(q.attempts.length)checks+=paperTableD('Inspection history',['Revision','First finding on this attempt','Signal passes'],q.attempts.map(z=>[z.revision,gatesD[z.finding]||z.finding,Object.values(z.checks||{}).filter(v=>v.pass).length+' / 4']))
 html+=section('checks','Inspection and repair',checks)
 let layout=text('Proposed '+(q.surface==='mini'?'mini-board':'Rev D')+' placement. A–E share a numbered strip. Confirm package fit and polarity separately.')
 const shape=new Canvas(684),design={...s,page:'paper',w:{...q,placed:{}},probes:false,asBuilt:false,explode:false}
 shape.rect(0,0,684,330,'#e9f0ed',12)
 modelView(shape,design,0,0,684,330,'design')
 layout+='<figure>'+shape.svg(330).replace('<svg ','<svg aria-hidden="true" ')+'<figcaption>Suggested positions. The table separates intended connections, observed leads and contact quality.</figcaption></figure>'
 const leads=[]
 for(const p of q.plan.pieces)for(const [j,k] of pinsOf(p).entries()){
    const a=actual?r.graph:null,c=a?.status?.[k]
    leads.push([k+' · '+pinRole(p,j),partValue(p),printableNet(p.nets[j]),q.plan.map[k],a?.leads?.[k]??'—',c?.state||'Unknown',a?.full&&a.nodes[k]!=null?'N'+a.nodes[k]:'—'])
 }
 layout+=paperTableD('Lead map',['Terminal','Plan value','Plan net','Plan','Seen','Contact','Group'],leads)
 if(actual&&r.graph.parts)layout+=paperTableD('Observed bodies',['Local label','Observation'],Object.entries(r.graph.parts).map(([k,v])=>[k,r.graph.unresolved?.[k]?'Unresolved':observedValue(v)]))
 html+=section('layout','Assembly plan',layout)
 let notes=''
 if(b.name||b.note)notes+='<p class="note">'+esc('Draft · '+b.name+'\n'+b.note)+'</p>'
 for(const [i,e] of b.runs.entries()){
    notes+='<h3>'+esc(e.title)+(i===b.selected?' · comparison reference':'')+'</h3><p class="note">'+esc(e.note||'No written note.')+'</p>'
    notes+=text('Saved at revision '+e.revision+' · '+plantsD[e.plant].label+' · '+100*e.stress+'% demand · '+e.disturbance+' · '+si(e.hz,'Hz'))
    notes+='<details><summary>Design and control settings</summary>'+code(e.source)+code(e.rule)+'</details>'
 }
 html+=section('runs','Experiment notes',notes||text('No runs saved. Use the notebook to record a design before changing it.'))
 html+=section('design','Current netlist',text('Output node '+(d.out||'unspecified')+'. Ideal models and illustrative component bodies have no hardware rating.')+code(writeDesign(d.parts)))
 return html+'<footer><a href="#start">Return to top</a><p class="caption">BenchGuide D · Local report. Keep the project JSON and raw surveys for reproducibility. This copy contains no instrument connection or executable code.</p></footer></main></body></html>'
}
