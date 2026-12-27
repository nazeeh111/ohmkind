// Relative AC example. Separate circuit disturbance from receiver and timing
// error. No calibration record is issued here and no original gate is changed.
const probeSourcesF=['lane','1','10','47','100','unknown']
const probeExtrasF=[0,1,2,5]
const throughBudgetF={db:.10,phase:.25,minimum:.05}
function probeStudyF(r,c,hz,extra,taps){
 requireBG(finite(r)&&r>=1000&&r<=100000&&finite(c)&&c>=0&&c<=1e6&&tones.includes(hz)&&probeExtrasF.includes(extra)&&[1,2].includes(taps),'Choose a supported source and a comparison tone.')
 const p=KIT.scan.envelope_point,k=2*Math.PI*hz,load=[1/p.rin,k*p.input_pf*1e-12]
 const behind=times(load,inv([1+p.guard*load[0],p.guard*load[1]]))
 const input=[behind[0]*taps,taps*(behind[1]+k*(p.tap_pf+extra)*1e-12)]
 const bare=inv([1,k*r*c*1e-9]),z=times(bare,[r,0]),product=times(input,z)
 const tap=inv([1+product[0],product[1]])
 // The differential through comparison removes downstream response only.
 // A near-zero impedance reference cannot undo the change at the DUT.
 const pickup=metersD(0,hz).now
 const db=20*Math.log10(mod(tap)),deg=Math.atan2(tap[1],tap[0])*180/Math.PI
 const mag=mod(bare),v=mag*mod(tap)*10**(pickup.db/20)
 const bound={db:Math.abs(db)+throughBudgetF.db,phase:Math.abs(deg)+throughBudgetF.phase}
 const raw={db:db+pickup.db,phase:deg+pickup.phase}
 const inside=q=>Math.abs(q.db)<=.5&&Math.abs(q.phase)<=5
 const enough=v>=throughBudgetF.minimum
 const reason=taps>1?'shared':!enough?'small':!inside(bound)?'loading':inside(raw)?'within':'relative'
 return {r,c,hz,extra,taps,raw,bare:mag,v,source:mod(z),tap:{db,phase:deg},bound,
    withinRaw:inside(raw),withinBudget:inside(bound),reason,hardware:false}
}
function probeDeskF(f){
 return f.probe||(f.probe={source:'100',tone:6,extra:1,taps:1})
}
function probeSetF(f){
 const o=probeDeskF(f),known=o.source!=='unknown',l=f.d.lanes[f.lane]
 const lane=o.source==='lane',r=lane?l.r:+o.source*1000,c=lane?l.c:0
 const examples=known?tones.map(h=>probeStudyF(r,c,h,o.extra,o.taps)):[]
 const row=examples[o.tone]
 const okay=q=>['within','relative'].includes(q.reason)
 return {o,examples,row,lane,best:examples.filter(q=>q.hz<row.hz&&okay(q)).at(-1)}
}
function probeLessonF(set){
 const q=set.row
 if(!q)return ['The source is unknown','A probe can change the voltage you want to read. Estimate the source impedance independently before predicting the error.','bad']
 if(q.reason==='shared')return ['One strip too many','Both receivers load this node, even if one is idle. The single-strip reference cannot validate the pair.','bad']
 if(q.reason==='small')return ['Too little signal','The filter leaves less than 50 mV for a 1 V input. This is the display threshold for this exercise. It tells us nothing about real instrument noise.','bad']
 if(q.reason==='loading')return ['The probe changes too much','A reference cannot restore a signal that the probe itself changed. Try a lower frequency or less capacitance in the model.','bad']
 if(q.reason==='relative')return ['Raw phase exceeds 5°','The modeled node stays inside the limit. A separate reference could remove enough receiver delay for a relative reading. This needs calibration and a new check.','plain']
 return ['Inside the model limits','The raw error fits the example limits. Real contacts, timing, load and calibration still need independent evidence.','ok']
}
function probeActionF(f,id){
 requireBG(f.page==='probe','Open the probe lab first.')
 const [,k,value]=id.split(':'),o=probeDeskF(f)
 if(k==='source'&&probeSourcesF.includes(value)){o.source=value;return}
 if(k==='extra'&&probeExtrasF.map(String).includes(value)){o.extra=+value;return}
 if(k==='taps'&&['1','2'].includes(value)){o.taps=Number(value);return}
 if(k==='tone'&&integerF(+value,0,tones.length-1)&&String(+value)===value){o.tone=+value;return}
 if(k==='hint'){
    const q=probeSetF(f).best
    requireBG(q&&tones.indexOf(q.hz)===+value,'Check the available examples.')
    o.tone=+value
    return
 }
 if(k==='save'){
    const {examples,row,lane}=probeSetF(f)
    requireBG(row,'Choose a known source before exporting a model.')
    const header='simulation_only,revision,source,resistance_ohm,capacitor_nf,taps,extra_pf_per_tap,hz,unloaded_v_per_v,received_v_per_v,source_magnitude_ohm,receiver_and_loading_db,receiver_and_loading_deg,node_change_db,node_change_deg,relative_bound_db,relative_bound_deg,raw_in_error_band,estimate_in_error_band,decision,hardware_qualified'
    return {filename:'probe-model-r'+f.rev+'.csv',mime:'text/csv',body:[header,...examples.map(q=>[true,f.rev,lane?'filter_'+addressF(f.lane):'resistive',
       q.r,q.c,q.taps,q.extra,q.hz,q.bare,q.v,q.source,q.raw.db,q.raw.phase,q.tap.db,q.tap.phase,q.bound.db,q.bound.phase,q.withinRaw,q.withinBudget,q.reason,false].join(','))].join('\n')+'\n'}
 }
 throw Error('Choose a listed probe example.')
}
function lossF(n,suffix){
 const value=Math.abs(n)
 return (value>0&&value<.0005?'<0.001':value.toFixed(3))+suffix
}
function probeGraphF(g,x,y,w,series){
 const t=shellG,q=series.row
 const h=223,l=x+32,dx=w-53,ty=y+47,dy=132
 const peak=Math.max(6,...series.examples.map(q=>Math.abs(q.raw.phase)))
 const top=2*Math.ceil(peak/2),X=f=>l+dx*Math.log10(f/10)/3,Y=v=>ty+dy*(1-Math.abs(v)/top)
 g.rect(x,y,w,h,t.stage,12)
 const colors=['#ffbd80','#80f0d1']
 for(let i=0;i<2;i++){
    const u=x+(i?w*.56:15)
    g.line(u,y+22,u+17,y+22,colors[i],2.4)
    g.label(u+23,y+27,i?'At node':'Raw',13,'#f9f8ec',530)
 }
 for(let v of [0,5,top]){
    g.line(l,Y(v),l+dx,Y(v),v===5?'#ede393':'#41615f',1,v===5?'4 5':'')
    g.label(l-6,Y(v)+4,v+'°',12,v===5?'#ede393':'#eef7eb',500,'end')
 }
 for(let hz of [10,100,1000,10000]){
    g.mid(X(hz),ty+dy+20,hz<1000?hz+' Hz':(hz/1000)+'k',12,'#eef7eb',500)
 }
 g.line(X(q.hz),ty,X(q.hz),ty+dy,'#93afa4',1)
 for(let [i,key] of ['raw','tap'].entries()){
    const pts=series.examples.map(p=>[X(p.hz),Y(p[key].phase)])
    g.path(path3(pts,false),colors[i],2.3,'none',i?'5 4':'')
    for(let [u,v] of pts)g.circle(u,v,u===X(q.hz)?(i?3.3:6):2,t.stage,colors[i],i?2:1.7)
 }
 return y+h+14
}
function unknownSourceF(g,x,y,w){
 const t=shellG
 g.rect(x,y,w,174,t.stage,14)
 const a=x+w*.14,b=x+w*.40,c=x+w*.66,d=x+w*.84
 const cy=y+76,white='#f4f4e8',wire='#adcebd',orange='#ffba7d'
 g.line(a,cy,d,cy,wire,2.4)
 g.line(a,cy,a,cy+63,wire,2.4)
 g.line(a,cy+63,d,cy+63,wire,2.4)
 g.circle(a,cy+30,13,t.stage,white,2)
 g.mid(a,cy+30,'~',18,white,600)
 g.rect(b-28,cy-11,56,22,t.stage,3,orange,2)
 g.mid(b,cy,'?',16,orange,600)
 g.mid(b,y+40,'Source',14,orange,560)
 g.circle(c,cy,4.8,wire)
 g.line(c,cy,c,cy+26,wire,2.4)
 g.line(c,cy+36,c,cy+63,wire,2.4)
 for(const n of [26,36])g.line(c-17,cy+n,c+17,cy+n,white,2.5)
 g.circle(d,cy,7,t.stage,white,2)
 g.circle(d,cy+63,7,t.stage,white,2)
 g.mid(d,y+40,'Probe',14,white,560)
 y=teeF(g,x,y+191,w,'Why the question mark?',18,560,toneF.ink)+8
 return teeF(g,x,y,w,'A probe and a circuit share charge. The same probe can barely change one output and slow another down. Try 1 kΩ, then 100 kΩ. Watch how far the two traces move.',15,450,toneF.muted,9)
}
function probeExplainF(){
 return 'Two channels observe input and output together. A separate through recording measures the same two paths with the same signal. Dividing the ratios removes shared receiver effects. It cannot undo the load at the node. The bound adds 0.10 dB and 0.25° for residual error. These are design allowances.'
}
function probePageF(g,s,z,y){
 const f=s.e.product,set=probeSetF(f),{o,row:q,best}=set,t=toneF
 const settings=(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Signal source')
    y=tabsBarF(g,x,y,w,[['f-meter:source:lane','My filter'],['f-meter:source:unknown','Unknown']],'f-meter:source:'+o.source)+8
    if(set.lane){
       y=laneRowF(g,x,y,w,f)
       y=teeF(g,x,y,w,'J'+(f.lane*2+2)+' · '+fmtRF(q.r)+' and '+fmtCF(q.c)+'. Normalized 1 V AC input.',14,460,t.muted)+10
    }
    y=teeF(g,x,y+2,w,'Or try a resistive source in kΩ',14,500,t.ink)+6
    y=tabsBarF(g,x,y,w,['1','10','47','100'].map(v=>['f-meter:source:'+v,v]),'f-meter:source:'+o.source)+14
    y=teeF(g,x,y,w,'Extra capacitance per strip',15,550,t.ink)+6
    y=tabsBarF(g,x,y,w,probeExtrasF.map(n=>['f-meter:extra:'+n,n+' pF']),'f-meter:extra:'+o.extra)+15
    y=tabsBarF(g,x,y,w,[['f-meter:taps:1','One strip'],['f-meter:taps:2','Two strips']],'f-meter:taps:'+o.taps)+6
    y=teeF(g,x,y+4,w,'A lead or connector can add capacitance. Try switching between 0 and 1 pF at 100 kΩ and 10 kHz.',14,430,t.muted)+6
    y=ruleLineF(g,x,y,w)
    y=actionButtonF(g,x,y,w,'f-page:receiver','Compare two receivers','soft','compareK')+11
    y=titleBarF(g,x,y,w,'How a reference helps')
    y=teeF(g,x,y,w,probeExplainF(),14,430,t.muted,10)+10
    if(q)y=actionButtonF(g,x,y,w,'f-meter:save','Save model as CSV','normal','save')
    return y
 }
 const results=(x,y,w)=>{
    y=noteF(g,x,y,w,...probeLessonF(set))+13
    if(!q)return unknownSourceF(g,x,y+4,w)
    y=titleBarF(g,x,y,w,'Phase error','5° limit')
    s.cursor=o.tone/(tones.length-1)
    s.count=tones.length
    s.cursorText=si(q.hz,'Hz')+'. Raw phase error '+lossF(q.raw.phase,'°')+'. At node '+lossF(q.tap.phase,'°')
    s.scopeRegion={x:x+32,w:w-53,y:y+47,h:132}
    g.hit(x,y,w,223,'cursor','Drag to select a tone. '+s.cursorText,10)
    y=probeGraphF(g,x,y,w,set)
    y=stepperF(g,x,y,w,'Drag or step by frequency',si(q.hz,'Hz'),o.tone?'f-meter:tone:'+(o.tone-1):'',o.tone<6?'f-meter:tone:'+(o.tone+1):'')
    if(!['within','relative'].includes(q.reason)&&best)y=actionButtonF(g,x,y,w,'f-meter:hint:'+tones.indexOf(best.hz),'Try '+si(best.hz,'Hz'),'normal','arrowF')
    y=ruleLineF(g,x,y,w)
    y=statLineF(g,x,y,w,'Raw phase error',lossF(q.raw.phase,'°'),q.withinRaw?t.ink:t.amber)
    y=statLineF(g,x,y,w,'At the node',lossF(q.tap.phase,'°'),t.teal)
    y=statLineF(g,x,y,w,'Relative bound',lossF(q.bound.phase,'°'))
    y=statLineF(g,x,y,w,'Raw gain error',lossF(q.raw.db,' dB'))
    y=statLineF(g,x,y,w,'Relative bound',lossF(q.bound.db,' dB'))
    y=statLineF(g,x,y,w,'Received per volt',si(q.v,'V',4))
    return teeF(g,x,y+7,w,'Errors are magnitudes compared with the unloaded output. The raw path includes the guard, buffer, switch, probe and clock skew. The gain limit is 0.5 dB.',14,430,t.muted)
 }
 y=teeF(g,z.x,y,z.iw,'A probe changes the signal it reads. See how much comes from the circuit and how much comes from the instrument.',16,450,t.ink)+16
 if(z.split)y=splitF(g,z,y,results,settings)
 else{
    y=settings(z.x,y,z.iw)
    y=results(z.x,y+18,z.iw)
 }
 return teeF(g,z.x,ruleLineF(g,z.x,y,z.iw),z.iw,'Simulation only. Uses the Rev D receiver at its design limit. This study does not qualify an instrument, restore an expired reading or replace the separate impedance calibration.',14,430,t.muted)
}
function probeReaderF(f,p,table){
 const s=probeSetF(f),q=s.row
 let result=p(probeLessonF(s).slice(0,2).join('. '))
 if(q)result+=p('Displayed tone '+si(q.hz,'Hz')+'. '+fmtRF(q.r)+' source, '+q.c+' nF in parallel. '+q.taps+' strip loads, '+q.extra+' pF extra each.')+
    table('Absolute errors by tone',['Frequency','Raw','At the node','Relative bound','Gain bound','Decision'],s.examples.map(r=>[si(r.hz,'Hz'),lossF(r.raw.phase,'°'),lossF(r.tap.phase,'°'),lossF(r.bound.phase,'°'),lossF(r.bound.db,' dB'),probeLessonF({row:r})[0]]))
 return result+p(probeExplainF())+p('Design model only. No instrument is qualified.')
}
