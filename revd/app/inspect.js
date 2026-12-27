const faultTypes=[
 ['capacitance','Slow response','DC can pass even when the filter is ten times too slow.','scope'],
 ['contact','Poor contact','Find the lead that is present but does not connect reliably.','probe'],
 ['wiring','Wrong strip','Spot a lead on a different conductor.','wire'],
 ['polarity','Reversed capacitor','Read the markings before trusting orientation.','switch'],
 ['short','Supply bridge','Investigate a direct path between supply and return.','warning'],
 ['occupancy','Missing lead','Find the gap that interrupts a path.','plus'],
 ['performance','Gain loss','Compare a recorded waveform with the expected response.','graph'],
 ['healthy','Known good','Check a complete reference build.','checkD']]
function cardChoices(g,x,y,w,items,prefix,n=2){
 const width=(w-(n-1)*12)/n
 let h=0
 for(let j=0;j<items.length;j+=n){
    const group=items.slice(j,j+n)
    const ht=Math.max(108,...group.map(v=>63+19*wrap(v[2],width-44,14).length))
    group.forEach(([k,title,body,icon,disabled],i)=>{
       let a=x+i*(width+12),b=y+h
       card(g,a,b,width,ht)
       g.icon(icon,a+27,b+30,20,disabled?D.quiet:D.accent)
       g.label(a+47,b+36,ellipsis(title,width-87,16,true),16,disabled?D.quiet:D.ink,600)
       g.icon(disabled?'lock':'right',a+width-23,b+30,16,D.quiet)
       g.para(a+19,b+63,width-38,body,14,19,D.quiet)
       if(!disabled)g.hit(a,b,width,ht,prefix+':'+k,title,14)
    })
    h+=ht+12
 }
 return y+h
}
function casesPage(g,s,y){
 const m=s.margin,w=g.w-2*m,d=s.w.d
 const t=sectionTitle(g,s,m,y,w,'Fault practice','Open a synthetic case on '+d.name+'. Repair it, check the original failure and review the signal tests again.',true)
 const a=faultTypes.map(([k,t,b,i])=>{
    const missing=k==='polarity'&&!d.parts.some(p=>p.kind==='C'&&p.polar)||k==='capacitance'&&!d.parts.some(p=>p.kind==='C')||k==='wiring'&&s.w.plan.span===12||k==='short'&&!d.parts.some(p=>p.kind==='V')
    return [k,t,missing?'Try this case on the polarized low-pass filter.':b,i,missing]
 })
 let end=cardChoices(g,m,t,w,a,'fault',w<740?1:2)
 act(g,m,end,Math.min(274,w),42,'go:challenge','Try a mystery fault','primary','probe','arrow')
 return end+44
}
function testPanel(g,s,x,y,w){
 const q=s.w,report=q.report,iw=w-38,a=x+19,stage=q.stage
 if(!report){
   const changed=stage==='recheck',ready=!pending(q).length
   const h=280
   card(g,x,y,w,h)
   pill(g,a,y+17,changed?'Revision '+q.rev:'Practice',changed?D.amber:D.accent,changed?D.sand:D.mint)
   const msg=changed?'Old readings are stale. Repeat the original failure and all structural and signal checks.':ready?'Compare your assembly with the design. Practice uses synthetic observations.':'Inspect a known-good build, load a fault, or complete the assembly one lead at a time.'
   g.label(a,y+75,changed?'Check the repair':ready?'Check your circuit':'Start a test',22,D.ink,600)
   g.para(a,y+104,iw,msg,14,20,D.quiet)
   act(g,a,y+174,iw,42,changed||ready?'inspect':'fault:healthy',changed?'Repeat all checks':ready?'Run practice checks':'Run reference case','primary','scope')
   act(g,a,y+226,iw,38,'go:build','Open 3D board','link','cube')
   return h
 }
 const [title,body,doit]=explanationD(q),good=report.finding==='healthy',fix=s.repair&&s.page==='test'&&!q.readOnly
 const key=faultPin(q),name=pinName(key),part=q.d.parts.find(p=>p.ref===name)
 const replacement=fix&&['identity','capacitance'].includes(report.finding)&&part
 const unknown=['unknown','possible-short','stale'].includes(report.finding)
 const rows=[]
 const info=report.graph.status[key]
 if(report.finding==='contact'){
   rows.push(['Visible lead','Present',true],['Contact',si(info.r,'Ω'),false],['Connection','Unreliable',false])
 }else if(report.finding==='capacitance'||report.finding==='identity'){
   if(part)rows.push([name+' expected',partValue(part),null],[name+' observed',observedValue(report.graph.parts[name]),false])
 }else if(['polarity','occupancy','wiring'].includes(report.finding))rows.push(['Observed',q.placed[key]||'Empty',false],['Suggested',q.plan.map[key]||'Review',null])
 else if(good)rows.push(['Contacts and wiring','Pass',true],['Part identity','Pass',true])
 if(!fix)for(let [k,t] of Object.entries(report.checks)){
   rows.push([k==='dc'?'DC  ·  '+si(report.samples.dc[0],'V'):gatesD[k],t.pass?'Pass':'Fail',t.pass])
 }
 const sum=fix&&replacement?'Select a replacement for '+name+'. The design uses '+partValue(part)+'. Compare what happens when you choose a different value.':body
 const ht=204+Math.min(3,wrap(title,iw-4,21,true).length)*26+wrap(sum,iw-4,14).length*20+rows.length*31+(replacement?124:0)
 card(g,x,y,w,ht)
 pill(g,a,y+18,fix?'Practice repair':good?'Checked':unknown?'Review':'Needs attention',good?D.accent:D.amber,good?D.mint:D.sand)
 g.label(a+iw,y+35,'Rev '+q.rev,12,D.quiet,500,'end',true)
 let pos=g.para(a,y+75,iw,title,21,26,D.ink,3,600)
 pos=g.para(a,pos+6,iw,sum,14,20,D.quiet)
 rows.forEach(([l,v,k],i)=>{
    const yy=pos+31*i
    divider(g,a,yy,iw)
    rowD(g,a,yy+21,iw,l,v,k==null?D.ink:k?D.accent:D.red,13.5)
 })
 pos+=rows.length*31
 if(replacement)[.1,1,10].forEach((ratio,i)=>act(g,a,pos+3+i*40,iw,35,'replace:'+ratio,partValue({...part,value:part.value*ratio}),s.choice===ratio?'mint':'normal',s.choice===ratio?'check':''))
 const hint=q.readOnly?'Recorded evidence only. Outputs locked.':good?'Independent recheck after every change.':fix?'Only the practice circuit will change.':nextCheck(report.finding)||'Keep power disconnected.'
 g.label(a,y+ht-80,ellipsis(hint,iw,12.2),12.2,D.quiet)
 const action=q.readOnly?['go:import','Import next record']:unknown?['go:evidence','View evidence']:good?['go:history','Review history']:fix?['repair-do',replacement?'Fit selected value':doit]:['repair','Guide repair']
 act(g,a,y+ht-62,iw,43,...action,replacement&&!s.choice?'off':'primary','','arrow')
 return ht
}
function testPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<930,side=n?w:clip(w*.32,348,423),wide=n?w:w-side-16,x=n?m:m+wide+16
 const buttons=[['cases','Try a fault','wrench'],['sweep','Part tester','tester'],['evidence','Evidence','probe'],['history','History','history']]
 const cols=w<560?2:4
 let bw=(Math.min(645,w)-(cols-1)*8)/cols
 buttons.forEach(([k,l,i],j)=>act(g,m+(j%cols)*(bw+8),y+Math.floor(j/cols)*46,bw,38,'go:'+k,l,'normal',i))
 const t=y+46*4/cols+6
 const trace=traceD(s),panel=testPanel(g,s,x,t,side)
 let left=t+(n?panel+14:0)
 if(trace){
    left+=scopeD(g,s,m,left,wide,trace,{action:'trace',title:'Output check',labels:['Expected','Observed'],entries:[['step','Step'],['db','Gain'],['phase','Phase']],low:trace.low,high:trace.high})+12
    const fail=s.w.report.checks[trace.kind],unit=trace.kind==='db'?'dB':trace.kind==='phase'?'°':'V'
    const detail=fail.pass?'Every sample is inside the tolerance band.':'Largest error beyond tolerance is '+Number(fail.excess.toPrecision(3))+' '+unit+' at '+si(trace.x[fail.index],trace.time?'s':'Hz')+'.'
    left=g.para(m+8,left+14,wide-16,detail,13,19,fail.pass?D.accent:D.red)+8
 }
 left+=precision(g,s,m,left,wide,true)+14
 const show=s
 schematicPanel(g,show,m,left,wide,328)
 left+=328
 let right=(n?left:t+panel)+14
 right+=partsList(g,s,x,right,side)
 const {picked}=passiveChoice(s.w)
 if(picked&&!s.w.readOnly&&s.w.report){
   act(g,x,right+12,side,42,'measure','Test '+picked.ref+' in place','mint','tester');right+=54
 }
 act(g,x,right+12,side,40,'go:loading','Check input loading','normal','graph')
 act(g,x,right+64,side,41,'go:recordings','Replay measurements','mint','clock')
 return Math.max(left,right+108)
}
function evidencePage(g,s,y){
 const m=s.margin,w=g.w-2*m,mini=w<700
 const t=sectionTitle(g,s,m,y,w,'What was observed?','A visible lead, a good contact, a conducting path and a verified value need separate evidence.',true)
 const work=s.w,r=work.report,gx=r?.graph
 const items=work.plan.keys,dy=mini?74:46
 const height=100+items.length*dy
 card(g,m,t,w,height)
 g.label(m+17,t+33,'Lead survey',16,D.ink,600)
 if(w>480)g.label(m+w-17,t+33,'Revision '+work.rev,13,D.quiet,500,'end')
 if(!mini)['Lead','Occupancy','Contact','Connection','Identity'].forEach((z,j)=>g.label(m+18+j*(w-36)/5,t+67,z,13,D.quiet,500))
 items.forEach((k,i)=>{
    const h=gx?.leads[k],state=gx?.status[k],n=gx?.nodes[k],code=state?.state
    const p=gx?.parts[pinName(k)]
    const vs=[k,gx?.unresolved?.[pinName(k)]?'Unresolved':h?h+' visible':gx?'Unconfirmed':'Unseen',code==='good'||code==='poor'?si(state.r,'Ω')+' · '+code:'Unknown',n==null?'Unresolved':gx.full?'Net N'+n:'Strip '+column(h),p?('RLC'.includes(p.kind)?si(p.value,UNITS[p.kind]):NAMES[p.kind]):'Unknown']
    const yy=t+79+i*dy
    divider(g,m+15,yy,w-30)
    if(mini){
       g.label(m+16,yy+22,ellipsis(k+'  /  '+vs[1],w-110,14),14,D.ink,600)
       g.label(m+w-17,yy+22,vs[4],13,D.accent,550,'end')
       g.label(m+16,yy+48,ellipsis(vs[2]+'   ·   '+vs[3],w-32,13),13,code==='poor'?D.red:D.quiet)
    }else vs.forEach((text,j)=>g.label(m+18+j*(w-36)/5,yy+28,ellipsis(text,(w-40)/5-10,13.2),13.2,j===2&&code==='poor'?D.red:j===0?D.accent:D.ink,j===0?600:450))
    g.hit(m+10,yy,w-20,dy,'see-pin:'+k,'View '+k+' in assembly')
 })
 let ty=t+height+20
 const info=[['Continuity',gx?.full?'All 66 strip pairs were classified. Matching N labels share a measured conductor.':'A complete strip-pair survey is missing. Socket position alone cannot certify a connection.'],
 ['Capture timing',work.evidence?.capture?'Two channels share each block. DC, step and the seven tones are sequential. The D SDK replay uses two separate 10 Hz blocks.':'No valid response on this revision. Keep the circuit disconnected.'],
 ['Source',work.observed?.at(-1)?.origin==='external'?'Imported station claim. Check the actual fixture and provenance independently.':'Simulated evidence. These readings do not establish physical safety.']]
 if(r?.receiver)info.push(['Receiver model',r.receiver.why+(r.loadedAgreement==null?'':r.loadedAgreement?' Recorded signals agree with the loaded circuit.':' One or more signal checks failed.')+' This does not establish a hardware rating.'])
 if(gx?.unnamed?.length)info.push(['Unresolved positions',gx.unnamed.join(', ')])
 info.forEach(([l,t])=>{g.label(m,ty+18,l,15,D.ink,600);ty=g.para(m,ty+43,w,t,14,20)+10})
 if(r?.assignment?.labels){
    g.label(m,ty+21,'Inferred labels',15,D.ink,550)
    const pairs=Object.entries(r.assignment.labels).map(([k,v])=>k+' → '+v)
    ty=g.para(m,ty+46,w,'Matched by '+r.assignment.by+'. '+pairs.join('    /    '),14,20)+15
 }
 if(r?.assignment?.status==='unresolved')ty=g.para(m,ty+21,w,r.reason,14,20,D.amber)+15
 if(work.observed?.length){
   act(g,m,ty,Math.min(w,245),42,'file:survey','Export raw survey','normal','save')
   let ok=true
   try{observedDeck(work)}catch{ok=false}
   if(ok){
     act(g,w<538?m:m+256,w<538?ty+53:ty,Math.min(w,266),42,'file:observed','Observed SPICE','mint','save')
     if(w<538)ty+=53
   }
   ty+=54
 }
 act(g,m,ty,Math.min(w,310),41,'match-demo','Match unlabelled parts','primary','branch')
 ty+=43
 return ty
}
function sweepPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<860,side=n?w:303,x=n?m:m+side+16,wide=n?w:w-side-16
 const t=sectionTitle(g,s,m,y,w,'Part tester','Estimate R, L or C from calibrated ratios. A masked or ambiguous branch gets no unique value.',true)
 const {picked}=passiveChoice(s.w),board=s.testKey==='Board'
 let record,result
 try{record=resolveSweep(s);result=identifyD(record)}catch(e){result={status:'ambiguous',reason:e.message}}
 card(g,m,t,side,435)
 g.label(m+18,t+30,'Test a component',16,D.ink,600)
 act(g,m+16,t+53,side-32,41,'measure',picked?'Check '+picked.ref+' in place':'Choose a passive',!picked||s.w.readOnly?'off':board?'mint':'normal','tester')
 Object.keys(KIT.impedances).forEach((name,i)=>act(g,m+16,t+106+i*46,side-32,39,'sample-sweep:'+i,name,s.testKey===name?'mint':'normal'))
 act(g,m+16,t+343,side-32,38,'go:import','Import sweep','link','upload')
 act(g,m+16,t+386,side-32,36,'go:markings','Read a marking','mint','layers')
 const b=n?t+450:t,iw=wide-40,a=x+20
 if(result.status!=='identified'){
    const msg=result.reason||'The reading is incomplete.'
    const h=236+20*wrap(msg,iw-4,14).length
    card(g,x,b,wide,h)
    pill(g,a,b+17,'Inconclusive',D.amber,D.sand)
    g.label(a,b+82,'No unique answer',22,D.ink,600)
    const pos=g.para(a,b+117,iw,msg,14,20)
    g.para(a,pos+16,iw,'Check contact and surrounding branches first. An unverified path can hide the target part.',14,20,D.quiet)
    act(g,a,b+h-58,iw,40,'go:test','Back to tests','normal','back')
    return Math.max(t+435,b+h)
 }
 const {kind,value,bound,data}=result,step=42
 const h=351+data.length*step
 card(g,x,b,wide,h)
 pill(g,a,b+18,board?'In place · simulated':s.testKey==='External'?'Recorded sweep':'Synthetic example')
 partArt(g,{kind,value},x+wide-49,b+46,.6)
 g.label(a,b+83,NAMES[kind]+'  ·  '+si(value,UNITS[kind]),wide<430?20:24,D.ink,600)
 g.label(a,b+114,'Estimated spread ±'+(bound*100).toFixed(2)+'%',14,D.quiet,500)
 const cols=[a,a+iw*.56,a+iw]
 ;['Tone','Combined','Part only'].forEach((t,i)=>g.label(cols[i],b+153,t,12.5,D.quiet,550,i?'end':'start'))
 data.forEach((row,j)=>{
   const yy=b+167+step*j
   divider(g,a,yy,iw)
   ;[si(row.hz,'Hz'),si(mod(row.terminal),'Ω'),si(mod(row.corrected),'Ω')].forEach((v,i)=>g.label(cols[i],yy+26,v,wide<410?12:14,i===2?D.accent:D.ink,500,i?'end':'start',true))
 })
 const cy=b+166+step*data.length
 const text=board&&picked?'Across '+record.route+'. '+picked.ref+' calls for '+partValue(picked)+'. '+(Math.abs(value/picked.value-1)>picked.tol+bound?'The reading falls outside tolerance.':'Review the signal comparison before accepting the value.'):'The estimator subtracts '+record.network.length+' known surrounding branches and checks their tolerances.'
 g.para(a,cy+23,iw,text,14,20,D.quiet)
 act(g,a,b+h-109,iw,41,'file:impedance','Save sweep','normal','save')
 const ref=s.w.d.parts.find(p=>p.kind===kind&&p.ref===pinName(s.w.selected))||s.w.d.parts.find(p=>p.kind===kind)
 if(!board&&ref)act(g,a,b+h-57,iw,40,'try-sweep','Try at '+ref.ref+' in a practice copy','primary')
 else act(g,a,b+h-57,iw,40,'go:test','Back to tests','primary')
 return Math.max(t+435,b+h)
}
