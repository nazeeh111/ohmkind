// The workbook stores inputs. It cannot grant a pass, restore a live link or authorize measurements.
function packLabE(l){
 const w=l.s.w,d=w.d
 return {id:l.id,tab:l.tab,custom:l.custom,setting:valueE(l),note:l.note,saved:l.saved,focus:l.focus,
    trial:l.trial,at:l.at,bits:l.bits,stress:l.stress,limits:l.limits||null,source:d.source,title:d.name,out:d.out,
    board:{variant:w.variant,surface:w.surface||'guide',placed:w.placed,plan:w.plan.map,selection:w.selected,revision:w.rev,view:l.s.view},
    problem:l.issue?{name:l.issue.name,events:l.issue.events}:null}
}
function exportE(s){
 return clone({format:'BenchGuide-E-1',selected:s.e.id,labs:idsE.filter(id=>s.e.labs[id]).map(id=>packLabE(s.e.labs[id]))})
}
function validTextE(value,max){return typeof value==='string'&&value.length<=max}
function requireControlsE(q,m){
 requireBG(q&&[0,1,2].includes(q.trial)&&finite(q.at)&&q.at>=0&&q.at<=1&&
    typeof q.bits==='string'&&/^[01]{16}$/.test(q.bits)&&[.75,1,1.25].includes(q.stress)&&validTextE(q.note,400)&&
    finite(q.setting)&&(m.plant?m.values.includes(q.setting):q.setting*m.factor>=.999999e-9&&q.setting*m.factor<=.001000001),'Invalid guided test or note.')
}
function restoreE(obj){
 requireBG(obj?.format==='BenchGuide-E-1'&&Array.isArray(obj.labs)&&obj.labs.length>0&&obj.labs.length<=4&&idsE.includes(obj.selected),'Choose a valid BenchGuide E workbook.')
 const fresh=createE(),e=fresh.e
 e.labs={}
 for(const q of obj.labs){
   requireBG(q&&idsE.includes(q.id)&&!Object.hasOwn(e.labs,q.id)&&validTextE(q.title,120)&&validTextE(q.out,128)&&typeof q.custom==='boolean','Unknown or duplicate experiment.')
   const m=storiesE[q.id],d=parseBench(q.source,q.title,q.out),l=labE(q.id,d),b=q.board
   requireControlsE(q,m)
   requireBG(m.plant||Math.abs(q.setting-valueE(l))<=1e-8*Math.max(valueE(l),1),'Saved capacitance and source differ.')
   if(m.plant)setE(l,q.setting)
   requireBG(b&&['guide','mini'].includes(b.surface)&&b.revision<=1e7&&[0,1].includes(b.variant)&&
     b.placed&&typeof b.placed==='object'&&!Array.isArray(b.placed)&&b.plan&&typeof b.plan==='object'&&
     Object.keys(b.plan).length===6&&l.s.w.plan.keys.includes(b.selection),'Check the board description.')
   const deck=clone(exportD(l.s))
   for(const key of ['plan','selection','surface','variant','placed','revision'])deck[key]=b[key]
   deck.controls.view=b.view
   l.s=restoreD(deck)
   requireBG(tabsE.some(([id])=>id===q.tab)&&['C','V','R','gate'].includes(q.focus)&&Array.isArray(q.saved)&&q.saved.length<=12,'Check the saved view or notebook.')
   l.saved=q.saved.map(v=>{
      requireControlsE(v,m)
      return {setting:v.setting,trial:v.trial,at:v.at,bits:v.bits,stress:v.stress,note:v.note}
   })
   for(let k of ['trial','at','bits','stress','custom','note','focus'])l[k]=q[k]
   if(q.limits!=null)l.limits=validTaskE(l.id,q.limits).slice()
   l.undo=[]
   e.id=l.id;e.labs[l.id]=l
   if(q.problem){
      const p=q.problem
      requireBG(Array.isArray(p.events)&&p.events.length<=40,'Practice history is too long.')
      l.tab='repair'
      repairActionE(fresh,'e-fault',p.name)
      for(const item of p.events){
         requireBG(Array.isArray(item)&&item.length===2&&['e-reveal','e-fix','e-recheck'].includes(item[0])&&validTextE(item[1],10),'Invalid practice history.')
         repairActionE(fresh,...item)
      }
   }
   l.tab=q.tab
   if(l.tab==='build')l.s.page='build'
 }
 requireBG(e.labs[obj.selected],'The selected lab is missing.')
 e.id=obj.selected
 return fresh
}
function keepE(l){
 const item={setting:valueE(l),trial:l.trial,at:l.at,bits:l.bits,stress:l.stress,note:l.note.trim()}
 if(JSON.stringify(l.saved[0])!==JSON.stringify(item)){
    requireBG(l.saved.length<12,'This notebook has 12 entries. Download it or remove one first.')
    l.saved.unshift(item)
 }
 l.note=''
}
function recallE(l,v){
 requireBG(v,'Select a saved experiment.')
 setE(l,v.setting)
 for(const k of ['trial','at','bits','stress'])l[k]=v[k]
 l.check=scanE(l)
}
function downloadE(s,kind){
 const l=currentE(s),name='BenchGuide-'+l.id,m=storiesE[l.id]
 if(kind==='book'){
    const body=JSON.stringify(exportE(s),null,2)
    requireBG(new TextEncoder().encode(body).length<8e6,'The workbook is too large. Save the current project instead.')
    return {filename:'BenchGuide-workbook.json',mime:'application/json',body}
 }
 if(kind==='paper')return {filename:name+'-results.html',mime:'text/html',body:paperE(l)}
 if(kind==='trace'){
    const rows=runE(l).samples,keys=['t','source','vin','state','gate',...(m.plant?['load','position']:['hits'])]
    const labels=['seconds','input_V','buffer_V',l.id==='tank'?'water_cm':l.id==='heat'?'temperature_C':'output_V','command',...(m.plant?['load_factor','position']:['rises'])]
    return {filename:name+'-'+['first','second','custom'][l.trial]+'.csv',mime:'text/csv',body:[labels.join(','),...rows.map(q=>keys.map(k=>q[k]).join(','))].join('\n')+'\n'}
 }
 requireBG(['netlist','project','parts'].includes(kind),'Choose a download.')
 return downloadData(l.s,kind)
}
function paperE(l){
 const t=scanE(l),m=storiesE[l.id],q=sampleE(l),w=l.s.w,g=new Canvas(720)
 illustrationE(g,l,q,0,0,720,300)
 timelineE(g,{},l,8,320,697)
 const table=(headers,rows)=>'<table><thead><tr>'+headers.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const entries=l.saved.map(row=>{
    const r=variantE(l,row.setting)
    Object.assign(r,row)
    return [settingE(r),m.tests[row.trial]||'Custom',readingE(r),scanE(r).hits+'/10',row.note]
 })
 const pinRows=w.plan.pieces.flatMap(p=>pinsOf(p).map((k,i)=>[k,pinRole(p,i),partValue(p),p.nets[i],w.plan.map[k],w.placed[k]||'Empty']))
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;style-src &#39;unsafe-inline&#39;">'+
   '<title>'+esc(m.name)+' · BenchGuide lab record</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:810px;color:#172e31;margin:2rem auto;padding:0 1rem}h1{margin:0}h2{font-size:1.15rem;margin-top:2rem}svg{width:100%;height:auto}table{width:100%;font-size:.9rem;border-collapse:collapse}th,td{border-bottom:1px solid #ccd8d2;text-align:left;padding:.5rem;overflow-wrap:anywhere}section{overflow:auto}p,pre{white-space:pre-wrap;overflow-wrap:anywhere}th{color:#00685c}@media print{section{overflow:visible}tr,svg{break-inside:avoid}}</style></head><body>'+
   '<header>BenchGuide E · Simulated lab · No physical measurements</header><h1>'+esc(m.name)+'</h1><p>'+esc(m.goal)+'</p><h2>'+esc(m.control+' · '+settingE(l))+'</h2>'+
   '<p>'+esc((m.tests[l.trial]||'Custom test')+' · '+readingE(l,q))+'</p>'+g.svg(545).replace('<svg ','<svg aria-hidden="true" ')+
   '<p>'+esc(l.note)+'</p><p>'+esc(l.trial===2?(m.plant?'Custom load factor '+l.stress:'Custom input by interval '+l.bits)+'. Custom input is excluded from scoring.':'')+'</p>'+
   '<h2>Reference tests · '+t.hits+' of 10 passed</h2><p>'+esc(m.targets.join('. ')+'. '+reasonsE(l,t)[1])+'</p><section>'+
   table(['Condition','R (Ω)','C (F)','Result','Goal'],t.trials.map(a=>[m.tests[a.test],+a.r.toPrecision(7),+a.c.toPrecision(7),statsE(l,a),a.pass?'Pass':'Retry']))+'</section>'+
   '<p>'+esc(modelNoteE(l))+'</p><h2>Virtual board · revision '+w.rev+'</h2><p>'+esc(w.report?gatesD[w.report.finding]:'Uninspected')+'</p><section>'+
   table(['Lead','Role','Value','Net','Planned','Placed'],pinRows)+'</section><pre>'+esc(writeDesign(w.d.parts))+'</pre>'+
   (l.limits?'<h2>Personal limits</h2><p>'+esc(tasksE[l.id].labels.map((v,i)=>v+' '+l.limits[i]).join(' · '))+'</p>'+table(['Choice','Simulated outcome','Personal criteria'],tasksForE(l).map(q=>[settingE(l,q.value),q.caption,q.pass?'Fits':'Misses'])):'')+
   (entries.length?'<h2>Notebook</h2><section>'+table(['Setting','Scene','At the marker','Reference tests','Note'],entries)+'</section>':'')+
   '<p>These results use teaching models. No electrical test or physical assembly is authorized.</p></body></html>'
}
