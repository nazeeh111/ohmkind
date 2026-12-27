// This lab never supplies a calibration or permits a physical operation.
// Angles are signed in the export. The plotted quantities are magnitudes.
const draftReceiverF='@@LEAD@@'
const receiverCasesF=[
 ['One lead',1,40,'A single tap has one extra picofarad. The comparison is at the upper edge of the proposed study.'],
 ['Hidden error',3.5,-40,'More capacitance and the opposite channel skew can make the instrument hide a larger change at the node.'],
 ['Heavy load',5,40,'This larger capacitance lies outside the design study. A downstream circuit cannot undo the loading.']
]
function leadStudyF(index,hz){
 requireBG(integerF(index,0,2)&&tones.includes(hz),'Choose a receiver example and frequency.')
 const [,extra,skew]=receiverCasesF[index],p=KIT.scan.envelope_point
 const w=2*Math.PI*hz,u=hz/p.gbw
 const load=[1/p.rin,w*p.input_pf*1e-12]
 const after=times(load,inv([1+p.guard*load[0],p.guard*load[1]]))
 const H=inv([1+1e5*after[0],1e5*(after[1]+w*(p.tap_pf+extra)*1e-12)])
 const arg=z=>180/Math.PI*Math.atan2(z[1],z[0])
 const mag=z=>20*Math.log10(mod(z))
 const node={phase:arg(H),db:mag(H)},chain=metersD(0,hz).now
 const old={phase:node.phase+chain.phase-360*hz*1e-9*(skew-p.skew_ns),db:node.db+chain.db}
 const network=([rf,rg,c])=>{
    const beta=times([1,w*rg*c],inv([1,w*(rf+rg)*c]))
    const ratio=times([1,u],inv([beta[0],beta[1]+u]))
    return {db:old.db+mag(ratio),phase:old.phase+arg(ratio)}
 }
 const lead=network([100,3300,3.3e-9])
 const ends=[]
 for(let x of [.99,1.01])for(let y of [.99,1.01])for(let z of [.95,1.05])ends.push(network([x*100,y*3300,z*3.3e-9]))
 const worst={phase:Math.max(...ends.map(q=>Math.abs(q.phase))),db:Math.max(...ends.map(q=>Math.abs(q.db)))}
 const ok=q=>Math.abs(q.phase)<=5&&Math.abs(q.db)<=.5
 const reason=!ok(node)?ok(lead)?'masked':'loading':extra>1?'outside':!ok(worst)?'receiver':ok(old)?'both':'improved'
 return {old,node,lead,worst,hz,extra,skew,reason,hardware:false,permit:false}
}
function receiverInfoF(f){
 const v=f.receiver||(f.receiver={index:0,tone:6,which:2,stage:'timing',strip:1})
 return {v,item:leadStudyF(v.index,tones[v.tone])}
}
function receiverWordsF(q){
 if(q.reason==='masked')return ['The instrument hides a problem','The new reading looks close enough, but the circuit itself shifts by '+lossF(q.node.phase,'°')+'. Reject this example.','bad']
 if(q.reason==='loading')return ['The tap changes the circuit','The signal has already changed at the contact. A later correction cannot put it back.','bad']
 if(q.reason==='outside')return ['Outside the tested load','The angles are smaller at this frequency. This example still exceeds the 1 pF extra load in the design study.','bad']
 if(q.reason==='receiver')return ['Outside the model limits','At least one of the feedback combinations misses the target.','bad']
 if(q.reason==='improved')return ['The new model stays below 5°','The added feedback offsets some delay. It leaves the original node disturbance in place. Both boards need physical tests.','ok']
 return ['Both models are inside the band','At this tone the original receiver and the new design both fit the example. This is a calculation only.']
}
function receiverActionF(f,id){
 requireBG(f.page==='receiver','Open the receiver comparison first.')
 const [,key,val]=id.split(':'),{v}=receiverInfoF(f),n=+val
 if(key==='view'&&['timing','board'].includes(val)){v.stage=val;return}
 if(key==='case'&&integerF(n,0,2)&&String(n)===val){v.index=n;v.tone=6;return}
 if(key==='tone'&&integerF(n,0,6)&&String(n)===val){v.tone=n;return}
 if(key==='bar'&&integerF(n,0,2)&&String(n)===val){v.which=n;return}
 if(key==='strip'&&integerF(n,1,12)&&String(n)===val){v.strip=n;return}
 if(key==='save'){
    const csv=['simulation_only,case,source_ohm,taps,extra_pf,skew_ns,hz,node_deg,original_deg,proposed_deg,worst_abs_deg,node_db,original_db,proposed_db,worst_abs_db,reason,hardware_qualified']
    for(let i=0;i<3;i++)for(let hz of tones){
       const a=leadStudyF(i,hz)
       csv.push([true,receiverCasesF[i][0],100000,1,a.extra,a.skew,a.hz,a.node.phase,a.old.phase,a.lead.phase,a.worst.phase,a.node.db,a.old.db,a.lead.db,a.worst.db,a.reason,false].join(','))
    }
    return {filename:'receiver-design-study.csv',mime:'text/csv',body:csv.join('\n')+'\n'}
 }
 throw Error('Choose a listed receiver control.')
}
const phaseLabelsF=['At the circuit','Original receiver','New receiver']
function phaseFactsF(item){
 return [
    ['Input loading','A 100 kΩ source has to charge the added capacitance. This error exists before either receiver reads it.'],
    ['Original path','The input guard, buffer, switch, instrument load and sample timing add to the error at the circuit.'],
    ['Proposed feedback','Three passive parts per strip change the buffer response. In the model they shift the reading by '+lossF(item.lead.phase-item.old.phase,'°')+' toward a phase lead.']
 ]
}
function phaseBarsF(g,x,y,w,z){
 const {v,item}=z,t=shellG,px=x+17,span=w-34,bar=60,head=39
 g.rect(x,y,w,head+3*bar+31,t.stage,12)
 g.label(px,y+24,'Phase error',15,t.chalk,560)
 g.label(x+w-16,y+24,si(item.hz,'Hz'),15,t.sun,600,'end',true)
 const tx=x=>px+x*span/7
 for(let i=0;i<=7;i++)g.line(tx(i),y+head,tx(i),y+head+bar*3,i===5?'#ffd69a':'#385351',i===5?1.6:1,i===5?'4 3':'')
 for(let [i,point] of [item.node,item.old,item.lead].entries()){
    const u=y+head+bar*i,active=i===v.which,bad=Math.abs(point.phase)>5
    const c=bad?'#ffb37f':[t.lavender,'#dbe6de',t.mint][i]
    g.label(px,u+21,phaseLabelsF[i],14,t.chalk,530)
    g.label(px+span,u+21,lossF(point.phase,'°'),15,c,610,'end',true)
    g.rect(px,u+33,span,9,'#294747',3)
    const value=Math.abs(point.phase),at=tx(value)
    g.rect(px,u+33,Math.max(1,at-px),9,c,3)
    g.line(tx(5),u+30,tx(5),u+46,'#fff3cb',1.8)
    g.circle(at,u+37.5,active?6:4,t.stage,c,active?3:2)
    g.hit(x,u,w,bar,'f-lead:bar:'+i,'Explain '+phaseLabelsF[i]+', '+lossF(point.phase,'°'))
    pressE(g,active)
 }
 for(let i of [0,5,7])g.label(tx(i),y+head+3*bar+16,i===5?'5° limit':i+'°',12,i===5?t.sun:'#dbede3',500,i===5?'middle':i?'end':'start')
 y+=head+3*bar+37
 y=tabsBarF(g,x,y,w,[['f-lead:bar:0','Circuit'],['f-lead:bar:1','Original'],['f-lead:bar:2','New']],'f-lead:bar:'+v.which)
 const [headText,explanation]=phaseFactsF(item)[v.which]
 y=titleBarF(g,x,y+9,w,headText)
 return teeF(g,x,y,w,explanation,14,430,toneF.muted,6)
}
function drawLeadBoardF(g,x,y,w,selected){
 const mat=draftReceiverF,k=Math.min(w/256,2.76),bw=k*240,bh=k*182
 const mx=x+(w-bw)/2,my=y+10
 const px=u=>mx+u*k,py=v=>my+v*k
 const chosen=new Set(['T','IN','FB','P','BUF','LC'].map(u=>u+selected))
 g.rect(x,y,w,bh+26,'#e8ede7',10)
 g.rect(mx+1,my+4,bw,bh,'#a1b3a9',4)
 g.rect(mx,my,bw,bh,'#14574f',4,'#143d39',1)
 groupE(g,mx,my,0,k)
 for(let face of [1,0]){
    const paths=mat.segments.filter(([n,side])=>side===face)
    g.path(paths.map(t=>t[2]).join(''),face?'#275f5c':'#3e8577',.65)
    for(const [n,side,points] of paths)if(chosen.has(n))g.path(points,face?'#72e8e8':'#ffce69',1.35)
 }
 for(let [a,b] of mat.vias)g.circle(a,b,.85,'#15433e','#77a394',.45)
 for(let [a,b] of mat.holes)g.circle(a,b,4.25,'#dbe4d9','#a8cbb6',.7)
 for(const [u,v,p,w,h,pin,drill,hot] of mat.pads){
    const on=chosen.has(hot)
    if(drill)g.circle(u,v,w/2,on?'#ffe8a5':'#d6cba0','#282f2c',.55)
    else g.rect(u-w/2,v-h/2,w,h,on?'#ffde8a':'#c2d3c9',.35)
    if(drill)g.circle(u,v,drill/2,'#112b27')
 }
 for(const [ref,u,v,size,ver] of mat.parts){
    if(size==='PTH')continue
    const chip=size.startsWith('SOIC')
    const isSelected=(chip&&+ref.slice(1)===Math.ceil(selected/4))||!chip&&['RF','RG','CF','D','RI','RO'].some(prefix=>ref===prefix+selected)
    const gold='#ffc069'
    const cap=ref.startsWith('C')
    const width=chip?(ver?27.3:24):size==='SOT23'?7.6:ver?2.9:6.2
    const height=chip?(ver?12:48.5):size==='SOT23'?5.4:ver?6.2:2.9
    if(isSelected)g.rect(u-width/2-1.8,v-height/2-1.8,width+3.6,height+3.6,'none',1.2,gold,.86)
    g.rect(u-width/2,v-height/2+.4,width,height,'#0c362f',.7)
    g.rect(u-width/2,v-height/2,width,height,cap?'#b58348':'#172626',.6,'#4f655e',.23)
    if(chip){
       if(k>=1.96)g.mid(u,v,ref,5.8,'#e3efe5',520,true)
       g.circle(u-width/2+2.25,v+(ver?1:-1)*(height/2-2.25),1,'#c3d5c9')
    }else if(size==='0603'&&!cap){
       g.rect(u-(ver?1.38:.47),v-(ver?.47:1.38),ver?2.76:.94,ver?.94:2.76,isSelected?gold:'#6b7f79',.14)
    }
 }
 endE(g)
 const ix=24+(selected-1)*16
 g.circle(px(ix),py(12),4.4*k,'none','#ffc15a',2.2)
 g.line(px(ix),py(9),px(ix),py(3),'#ffc15a',2.2)
 return my+bh+24
}
function boardStageF(g,x,y,w,v){
 y=titleBarF(g,x,y,w,'Receiver draft','Top view')
 const count=w<550?6:12,hits=Array.from({length:12},(_,i)=>['f-lead:strip:'+(i+1),String(i+1),'','Show strip '+(i+1)])
 for(let i=0;i<12;i+=count)y=tabsBarF(g,x,y,w,hits.slice(i,i+count),'f-lead:strip:'+v.strip)+3
 y=drawLeadBoardF(g,x,y+6,w,v.strip)
 const i=v.strip
 y=titleBarF(g,x,y,w,'Strip '+i,'Buffer U'+Math.ceil(i/4))
 y=teeF(g,x,y,w,'Gold outlines follow this input and its local amplifier. The two larger chips below select buffered signals for the instrument.',14,430,toneF.muted)+9
 for(let [name,value] of [['Input guard','RI'+i+'   4.7 kΩ'],['Feedback','RF'+i+'   100 Ω'],['To the capacitor','RG'+i+'   3.3 kΩ'],['To the return','CF'+i+'   3.3 nF']])y=statLineF(g,x,y,w,name,value)
 return y
}
function receiverPageF(g,s,z,y){
 const f=s.e.product,{v,item}=receiverInfoF(f),t=toneF
 const left=(x,y,w)=>{
    y=tabsBarF(g,x,y,w,[['f-lead:view:timing','Compare errors','scope'],['f-lead:view:board','Inspect board','pcbF']],'f-lead:view:'+v.stage)+14
    if(v.stage==='board')return boardStageF(g,x,y,w,v)
    y=noteF(g,x,y,w,...receiverWordsF(item))+14
    y=phaseBarsF(g,x,y,w,{v,item})+10
    y=ruleLineF(g,x,y,w,7)
    y=statLineF(g,x,y,w,'Original gain error',lossF(item.old.db,' dB'))
    y=statLineF(g,x,y,w,'New gain error',lossF(item.lead.db,' dB'))
    y=statLineF(g,x,y,w,'Largest phase error',lossF(item.worst.phase,'°'))
    return teeF(g,x,y+6,w,'The largest value covers eight combinations of the new part tolerances. The study uses a 5° phase limit and a 0.5 dB gain limit.',14,420,t.muted)
 }
 const right=(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Try a case','100 kΩ source')
    for(let [i,[name,pf,skew]] of receiverCasesF.entries()){
       y=listChoiceF(g,x,y,w,'f-lead:case:'+i,name,'+'+pf+' pF at tap · '+(skew<0?'−':'+')+Math.abs(skew)+' ns skew','nextF',i===v.index)
    }
    y=teeF(g,x,y+10,w,receiverCasesF[v.index][3],14,420,t.muted,7)+7
    y=stepperF(g,x,y,w,'Frequency',si(item.hz,'Hz'),v.tone?'f-lead:tone:'+(v.tone-1):'',v.tone<6?'f-lead:tone:'+(v.tone+1):'')
    y=ruleLineF(g,x,y,w,8)
    y=titleBarF(g,x,y,w,'What changed?','+$2.40 estimate')
    y=teeF(g,x,y,w,'Two resistors and a capacitor on each strip adjust the timing of the buffer. The input guard and switch remain. A probe can still change a weak signal.',14,430,t.muted,8)+7
    y=actionButtonF(g,x,y,w,'f-lead:save','Save all 21 comparisons','normal','save')
    return teeF(g,x,y+8,w,'Simulated only. Keep the boards disconnected. This design cannot change an earlier calibration or authorize power.',14,430,t.muted,7)
 }
 return splitF(g,z,y+3,left,right)
}
function receiverTextF(f,p,table){
 const {v,item}=receiverInfoF(f),i=v.strip
 return p('Simulated single channel at 100 kΩ, '+si(item.hz,'Hz')+'. '+receiverCasesF[v.index][3])+
 p(receiverWordsF(item).slice(0,2).join('. '))+
 table('Errors at the cursor',['Point','Phase','Gain'],[item.node,item.old,item.lead].map((o,k)=>[phaseLabelsF[k],lossF(o.phase,'°'),lossF(o.db,' dB')]))+
 p(phaseFactsF(item)[v.which].join('. '))+p('Across the eight part combinations the largest absolute receiver error is '+lossF(item.worst.phase,'°')+' and '+lossF(item.worst.db,' dB')+'.')+
 p('Receiver strip '+i+' uses buffer U'+Math.ceil(i/4)+'. RI'+i+' guards the input. RF'+i+' is 100 Ω in feedback. RG'+i+' of 3.3 kΩ is in series with CF'+i+' of 3.3 nF to return. No physical calibration or safety qualification.')
}
