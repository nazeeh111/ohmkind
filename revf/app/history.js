// A replay starts in a separate session. A real or imported project never gets
// this shortcut, even when its title or revision numbers happen to be the same.
const caseStartF='@@FIRST_INSPECTION@@'
function beginCaseF(s){
 const stage=initial()
 openFileD(stage,JSON.stringify(caseStartF),'inspection-6.json')
 startBenchE(s,stage,'evidence')
}
function nextCaseF(s){
 const b=benchE(s)
 requireBG(b.pending&&s.w.waitingE,'Declare the change before taking new readings.')
 const rev=b.pending.rev,doc=rev===6?recordingsE.before:rev===7?recordingsE.after:null
 requireBG(doc&&doc.raw.revision===s.w.rev,'No later inspection is available for this example.')
 addSurveyE(s,JSON.stringify(doc))
}
function openCaseF(s){
 const f=s.e.product
 goF(f,'records')
 f.recordSource='case'
 f.recordView='pins'
}
function caseMessageF(s,u){
 if(s.e.product.recordSource!=='case'||s===u)return benchMessageE(u)
 const i=benchFactsE(u.w)
 if(!i.current)return benchMessageE(u)
 if(i.finding==='contact')return ['One lead is not making contact','R1 is visible at E9, but the connection is poor. Check the lead before looking for a waveform.','warn']
 if(i.finding==='performance')return ['Contact fixed, signal still too slow','DC passes. Inspect the step at 1 ms and compare the estimated curve. A larger capacitor or a parallel path could explain the delay.','warn']
 if(i.accepted)return ['Both faults cleared in simulation','E9 makes contact and all four signal checks pass. Choose revision 7 to see what the first repair missed.','ok']
 return benchMessageE(u)
}
const historyColumnsF=['Revision','Finding','Contact evidence','DC','Step','Gain','Phase','At 1 ms']
const historyLabelsF={contact:'Poor contact',capacitance:'Wrong capacitance',identity:'Part mismatch',occupancy:'Missing lead',wiring:'Wiring mismatch',
    polarity:'Reversed part',performance:'Response outside range',healthy:'All checks pass',unknown:'Uncertain evidence',stale:'Expired evidence',
    short:'Supply short','possible-short':'Possible short'}
const historyModesF=['dc','step','db','phase']
function historyFieldsF(r){return [String(r.rev),r.title,r.contact,...r.results,r.point]}
const readHistoryF=new WeakMap()
function inspectionListF(z){
 const now=reportedE(z)
 if(!now)return []
 // Read-only survey objects are replaced on import. Never mutate the current
 // cursor, pin selection, checks or netlist when looking at earlier evidence.
 const memo=readHistoryF.get(z)
 if(memo?.now===now&&memo.report===z.report&&memo.rows.length===z.observed.length)return memo.rows
 const rows=z.observed.map(raw=>{
    const r=raw===now?z.report:diagnosisD(z.d,raw).r
    const checks=r.checks||{}
    const signal=!!(r.samples&&historyModesF.every(k=>checks[k]&&Array.isArray(r.samples[k])))
    const results=historyModesF.map(k=>!signal?'—':checks[k].pass?'Pass':'Fail')
    const contacts=Object.entries(r.graph.status||{})
    const good=contacts.filter(([,q])=>q.state==='good').length
    const poor=contacts.find(([,q])=>q.state==='poor')
    const info=poor?poor[0]+' at '+leadRecordF(r,poor[0]):good+' of '+z.plan.keys.length+' good'
    const title=historyLabelsF[r.finding]||'Review record'
    const point=signal?r.samples.step[19].toFixed(3)+' V':'—'
    const status=results.filter(v=>v==='Fail').length
    const verdict=signal?(status?status+' of 4 signal checks failed':'All four signal checks pass'):'No usable signal trace'
    return {rev:raw.revision,code:r.finding,title,results,point,signal,contact:info,verdict,
        current:raw===now,scope:signal?{dc:r.samples.dc[0],step:r.samples.step.slice()}:null}
 })
 if(z.readOnly)readHistoryF.set(z,{now,report:z.report,rows})
 return rows
}
function historyPairF(z,rows,selected){
 const previous=rows.at(-2),current=rows.at(-1)
 return z.trace?.accepted&&previous?.signal&&current?.signal&&
    (selected===previous||selected===current)&&comparableCaptureF(z,z.observed.at(-2))?
    [previous,current]:[selected]
}
function historyChartF(g,rows,selected,x,y,w){
 const ink='#e2f6ef',mint='#6fedc0',gold='#ffce82',shade='#305554'
 const at=19,values=rows.flatMap(row=>row.scope.step)
 const low=Math.min(0,...values),high=Math.max(.001,...values)
 const h=156+24*rows.length,x0=x+16,x1=x+w-16,y0=y+46+24*rows.length,y1=y+h-28
 const X=i=>x0+(x1-x0)*i/(selected.scope.step.length-1)
 const Y=v=>y1-(y1-y0)*(v-low)/(high-low)
 g.rect(x,y,w,h,'#123332',11)
 g.label(x0,y+24,'Step response',15,ink,600)
 g.label(x1,y+24,'At 1 ms',13,ink,500,'end')
 for(let j=0;j<6;j++)g.line(X((selected.scope.step.length-1)*j/5),y0,X((selected.scope.step.length-1)*j/5),y1,shade,1)
 for(let j=0;j<=2;j++)g.line(x0,y0+(y1-y0)*j/2,x1,y0+(y1-y0)*j/2,shade,1)
 g.line(X(at),y0-2,X(at),y1+1,'#b4d0c8',1.4)
 rows.forEach((row,i)=>{
    const old=rows.length===2&&i===0,active=selected===row
    const stroke=old?gold:mint,pattern=old?'5 4':'',yy=y+49+i*24
    g.path('M'+x0+' '+(yy-5)+'h21',stroke,2.6,'none',pattern)
    g.label(x0+29,yy,'Rev '+row.rev+(active?' · selected':''),13,stroke,active?600:470)
    g.label(x1,yy,row.point,14,stroke,580,'end',true)
    const series=row.scope.step
    g.path(series.map((v,j)=>(j?'L':'M')+X(j)+' '+Y(v)).join(''),stroke,active?2.8:2.1,'none',pattern)
    g.circle(X(at),Y(series[at]),active?5:3.5,active?stroke:'#123332',active?'#123332':stroke,2)
 })
 g.label(x0,y+h-9,'50 µs',12,ink,500,'start',true)
 g.label(X(at),y+h-9,'1 ms',12,ink,550,'middle',true)
 g.label(x1,y+h-9,'3 ms',12,ink,500,'end',true)
 return y+h
}
function drawHistoryF(g,u,x,y,w){
 const z=u.w,t=toneF,b=benchE(u),rows=inspectionListF(z)
 const selected=rows.find(v=>v.rev===b.reviewRev)||rows.at(-1)
 y=titleBarF(g,x,y,w,'Inspection history',rows.length+' records')
 y=teeF(g,x,y,w,'Select a revision to review its evidence. Only revision '+z.rev+' describes the current board.',14,440,t.muted)+12
 for(let [idx,row] of rows.entries()){
    const active=selected===row,ok=row.code==='healthy'
    const tone=ok?t.teal:t.amber
    const left=x+41,content=w-50
    const caption='Revision '+row.rev+(row.current?'  ·  Current':'')
    const n=wrap(row.title,content-41,16,true).length
    const k=wrap(caption,content-41,13,true).length
    const height=31+k*18+n*21
    if(idx+1<rows.length)g.line(x+15,y+23,x+15,y+height+28,t.edge,1.75)
    g.circle(x+15,y+23,13,active?tone:t.base,tone,1.6)
    g.mid(x+15,y+23,String(idx+1),12,active?'#ffffff':tone,550)
    g.rect(left-4,y,w-38,height-5,active?ok?'#e3f3eb':'#fcf0e0':'#ffffff',11,active?tone:t.edge,1)
    g.para(left+10,y+19,content-34,caption,13,18,tone,k+1,550)
    g.para(left+10,y+24+k*18,content-34,row.title,16,21,t.ink,n+1,590)
    g.icon(active?'downF':'nextF',x+w-20,y+height/2-2,18,tone)
    g.hit(left-4,y,w-38,height-5,'f-revision:'+row.rev,caption+'. '+row.title+'. '+row.verdict,10)
    pressE(g,active)
    y+=height+3
 }
 y+=9
 y=titleBarF(g,x,y,w,'Revision '+selected.rev,selected.current?'Current inspection':'Earlier inspection')
 y=teeF(g,x,y,w,'Contact · '+selected.contact,15,500,t.ink)+10
 if(!selected.signal){
    return noteF(g,x,y,w,'No usable waveform','The signal checks are unavailable on this revision. They do not count as passes.')
 }
 const names=['DC','Step','Gain','Phase']
 for(let i=0;i<4;i++){
    const span=w/4,ok=selected.results[i]==='Pass'
    const at=x+span*i
    g.rect(at+1,y,span-2,56,ok?t.mint:t.ochre,7)
    g.mid(at+span/2,y+17,names[i],13,t.ink,500)
    g.mid(at+span/2,y+38,selected.results[i],14,ok?t.teal:t.amber,600)
 }
 const pair=historyPairF(z,rows,selected)
 y=historyChartF(g,pair,selected,x,y+67,w)
 y=statLineF(g,x,y+5,w,'Steady voltage',selected.scope.dc.toFixed(4)+' V')
 if(pair.length===2){
    const other=pair[0],last=pair[1]
    const message=other.results[0]==='Pass'&&other.results[1]==='Fail'&&last.results[1]==='Pass'?
       'Both steady readings pass. The dashed curve misses the step check. The solid curve passes on the same scale.':
       'Both traces use the same input load, probe pair, sampling grid and voltage scale.'
    y=teeF(g,x,y+1,w,message,14,430,t.muted)+4
 }else y=teeF(g,x,y+1,w,'Only this inspection is shown. The vertical scale fits its own trace.',14,430,t.muted)+4
 return y
}
