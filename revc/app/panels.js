const modeLabel={step:'Step',db:'Magnitude',phase:'Phase'}
const isFault=w=>w.report&&!['healthy','stale','unknown','possible-short'].includes(w.report.finding)
function inspectPanel(g,s,x,y,w){
 const work=s.w,r=work.report,repair=s.page==='repair',after=work.stage==='recheck'
 const pad=w<334?16:24,a=x+pad,b=x+w-pad,iw=w-2*pad
 if(after){
   const ph=316
   g.panel(x,y,w,ph)
   g.tag(a,y+20,'Revision '+work.rev,C.quiet,C.shade)
   g.label(a,y+80,'Check the change',22,C.ink,600)
   let py=g.para(a,y+114,iw,work.events.at(-1)?.text||'Build changed',15,21,C.ink,2,500)
   g.para(a,py+14,iw,'All previous readings are stale. Repeat the failed test and the full response checks before accepting this repair.',14,21,C.quiet,5)
   g.button(a,y+ph-64,iw,44,'inspect','Repeat all checks','main','scope')
   return ph
 }
 const {title,body,action,ref,h,lead}=reportCopy(work),fault=isFault(work),present=r.finding==='healthy',measured=r.graph.parts[ref]?.value
 const entries=[]
 const leadState=r.graph.status[lead]
 if(!repair){
   if(r.finding==='contact'){
     entries.push(['Socket '+h,'Occupied',C.green],['Contact',finite(leadState?.r)?si(leadState.r,'Ω'):'Poor',C.bad],['Connection','Unreliable',C.bad])
   }else if(r.finding==='capacitance'){
     entries.push([ref+' reading',si(measured,'F'),C.bad])
   }else if(['wiring','occupancy','polarity'].includes(r.finding)){
      entries.push(['Lead',lead,C.ink],['Observed',r.graph.leads[lead]||'Empty',C.bad],['Target',work.plan.map[lead],C.ink])
   }else if(r.finding==='short'){
      entries.push(['Bridge',r.graph.conductors.map(a=>a.join(' → ')).join(', '),C.bad])
   }
   if(present)entries.push(['Wiring and contacts','Pass',C.green],['Part values','Pass',C.green])
   for(const [k,v] of Object.entries(r.checks)){
      const name={dc:'DC · '+si(r.samples?.dc[0],'V'),step:'Step response',db:'Magnitude',phase:'Phase'}[k]
      entries.push([name,v.pass?'Pass':'Fail',v.pass?C.green:C.bad])
   }
 }
 const text=repair?(r.finding==='capacitance'?'Choose the design value. A different value can change the speed without changing the DC voltage.':body):body
 const options=repair&&r.finding==='capacitance'
 const qh=wrap(title,iw-5,21,true).length*26,lines=wrap(text,iw-4,14).length
 const ph=Math.max(336,204+qh+lines*20+entries.length*34+(options?128:0))
 g.panel(x,y,w,ph)
 g.tag(a,y+20,repair?'Practice repair':present?'Checked':fault?'Needs attention':'Incomplete',present?C.green:C.amber,present?C.pale:C.warm)
 g.label(b,y+37,'Rev '+work.rev,12,C.quiet,500,'end',true)
 let py=g.para(a,y+80,iw,repair?'Repair '+ref:title,21,26,C.ink,3,600)
 py=g.para(a,py+6,iw,text,14,20,C.quiet)
 py+=8
 if(options){
   const p=work.d.parts.find(p=>p.ref===ref)
   for(const [i,m] of [.1,1,10].entries()){
      g.button(a,py+i*42,iw,36,'choose:'+m,partValue({...p,value:p.value*m}),s.choice===m?'soft':'basic',s.choice===m?'check':'')
   }
 }
 entries.forEach(([k,v,fg],i)=>{
   const ty=py+34*i
   g.line(a,ty,b,ty)
   g.label(a,ty+22,k,14,C.quiet)
   g.label(b,ty+22,ellipsis(v,iw*.45,14),14,fg,550,'end')
 })
 const main=work.readOnly?'Import next record':repair?(options?'Fit selected capacitor':action):fault?'Guide repair':present?'Explore changes':'View history'
 const id=work.readOnly?'import':repair?'fix':fault?'repair':present?'nav:tune':'nav:history'
 const by=y+ph-64
 const note=work.readOnly?'External record · no hardware action':repair?'Only the simulated build will change.':fault?(nextCheck(r.finding)||'Inspect the unpowered build.'):work.trace?.accepted?'Original fault and all functions rechecked.':'Simulation only. Physical outputs locked.'
 g.label(a,by-18,ellipsis(note,iw,12),12,C.quiet)
 g.button(a,by,iw,44,id,main,options&&!s.choice?'off':'main','','arrow')
 return ph
}
function traces(g,s,x,y,w,model,actual,caption='',isTune=false){
 const ph=344,step=s.mode==='step'
 g.panel(x,y,w,ph)
 g.label(x+20,y+32,caption||'Output response',16,C.ink,600)
 const narrow=w<610
 tabset(g,narrow?x+10:x+w-278,narrow?y+47:y+14,Object.entries(modeLabel),s.mode,'mode')
 if(!model){
    g.icon('scope',x+w/2,y+130,40,C.quiet)
    g.mid(x+w/2,y+179,'Response withheld',18,C.ink,550)
    g.para(x+28,y+216,w-56,s.w.stage==='recheck'?'A placement changed. Repeat the measurements to see current values.':'Check connections and part orientation before interpreting any powered response. Previous measurements stay in History.',14,21,C.quiet)
    return ph
 }
 const cy=y+(narrow?100:70)
 g.line(x+24,cy,x+42,cy,C.green,2.6);g.label(x+50,cy+4,isTune?'Before':'Observed',12,C.quiet)
 g.line(x+136,cy,x+154,cy,'#456b72',1.8,'4 3');g.label(x+162,cy+4,isTune?'After ± tolerance':'Design ± tolerance',12,C.quiet)
 const key=s.mode
 plot(g,x+18,cy+36,w-36,y+ph-88-cy,model.nominal,actual,model.bounds,key,model.dt||50e-6)
 const r=s.w.report
 if(!isTune&&r?.checks[key]){
    const q=r.checks[key],i=q.index,unit=step?' V':key==='db'?' dB':'°'
    const text=q.pass?'All '+r.samples[key].length+' points inside the expected range':(step?si((i+1)*model.dt,'s'):si(tones[i],'Hz'))+'  ·  '+Number(q.excess.toPrecision(3))+unit+' outside the band'
    g.label(x+24,y+ph-18,ellipsis(text,w-50,13),13,q.pass?C.green:C.bad,500)
 }else g.label(x+24,y+ph-18,ellipsis('Includes loading and tolerances.',w-48,13),13,C.quiet)
 return ph
}
function benchView(g,s,y){
 const left=s.margin,w=g.w-left*2,narrow=g.w<988,gap=16
 const side=narrow?w:Math.max(368,Math.min(424,Math.round(w*.31)))
 const wide=narrow?w:w-side-20,right=narrow?left:left+wide+20
 if(s.w.d.acPractice){
    const message='AC-only source. BenchGuide uses the AC amplitude for separate practice DC and step tests. The file specifies no DC bias.'
    const h=24+wrap(message,w-40,14).length*20
    g.rect(left,y,w,h,C.cold,10)
    g.para(left+18,y+24,w-36,message,14,20,C.blue)
    y+=h+12
 }
 const w0=s.w,inspecting=s.page!=='bench'&&(w0.report||w0.stage==='recheck')
 const by=y+boardPanel(g,s,left,y,wide)
 const gy=narrow?by+gap:y
 const endGuide=gy+(inspecting?inspectPanel(g,s,right,gy,side):guidePanel(g,s,right,gy,side))
 let a=(narrow?endGuide:by)+gap
 if(inspecting){
    const r=w0.report
    if(r?.model||w0.stage==='recheck')a+=traces(g,s,left,a,wide,r?.model,r?.samples)+gap
 }
 a+=diagramPanel(g,s,left,a,wide)
 let b=(narrow?a:endGuide)+gap
 b+=partsPanel(g,s,right,b,side)
 if(w0.report&&!w0.readOnly&&!s.live&&s.page!=='repair'&&passiveChoice(w0).picked){
    const part=passiveChoice(w0).picked
    g.button(right,b+10,side,42,'board-test','Test '+part.ref+' in place','soft','tester')
    b+=52
 }
 const py=b+12
 if(inspecting||w0.attempts.length||s.live||narrow){
    const btn=inspecting?'Back to assembly':s.live?'Disconnect':s.probes?'Hide probes':'Probe points'
    g.button(right,py,side/2-4,40,inspecting?'back-build':s.live?'disconnect':'probes',btn,'basic')
    g.button(right+side/2+4,py,side/2-4,40,w0.readOnly?'copy':'reset',s.live?'Live session':w0.readOnly?'Practice copy':'Start over',s.live?'off':'basic')
    b=py+40
 }
 if(g.w<=1120){
   g.button(right,b+8,side/2-4,36,'level',s.tech?'Technical':'Beginner','link','book','chevron')
   if(narrow&&!s.live)g.button(right+side/2+4,b+8,side/2-4,36,'layout',s.w.variant?'Roomy':'Compact',s.w.readOnly?'off':'link','board')
   b+=44
 }
 if(wide<601){g.button(right,b+8,side,38,'lesson','How the board works','link','info');b+=46}
 return Math.max(a,b)
}
function choiceView(g,s,y,kind){
 const m=s.margin,w=g.w-2*m
 const configs={
   projects:['Choose a circuit','Select a practice design or import your own. Your current work stays available until you replace it.',Object.entries(kitNames),['Connect a resistor and capacitor. Learn how the timing changes.','Inspect an ideal active stage. Simulation only.','Compare two interacting resistor–capacitor stages.','Explore a damped coil, capacitor and resistor network.','Use jumpers to extend strips beyond five holes.']],
   examples:['Try a fault','Open a prepared practice build. Each case uses fresh observations. Keep physical outputs disconnected.',Object.entries(tasks),['A steady voltage hides a slow step response.','A visible lead makes a poor electrical connection.','One lead lands on a different conductor.','Find which way the capacitor stripe should face.','Locate the missing terminal.','Spot a connection across the supply.','Separate attenuation from a wiring problem.','Review all six checks on a working build.']],
   level:['Explanation level','Choose the detail shown beside each placement.',[['beginner','Beginner'],['technical','Technical']],['Plain-language instructions, orientation and part functions.','Equations, model assumptions and component tolerances.']]
 }
 const [title,desc,list,notes]=configs[kind]
 const num=w<690?1:2,col=(w-(num-1)*16)/num
 g.label(m,y+36,title,24,C.ink,600)
 let ty=g.para(m,y+66,w,desc,14,21,C.quiet)+8
 if(kind==='examples'){
   g.button(m,ty,Math.min(w,262),40,'tour:start','Watch the sensor replay','main','play')
   ty+=56
 }
 const cardH=116
 list.forEach(([id,t],i)=>{
   const xx=m+i%num*(col+16),yy=ty+Math.floor(i/num)*(cardH+12)
   g.panel(xx,yy,col,cardH)
   g.label(xx+20,yy+32,t,17,C.ink,550);g.icon('right',xx+col-26,yy+28,19)
   g.para(xx+20,yy+60,col-44,notes[i],14,19,C.quiet,3)
   g.hit(xx,yy,col,cardH,kind+'-pick:'+id,t,16)
 })
 const bottom=ty+Math.ceil(list.length/num)*(cardH+12)
 g.button(m,bottom,136,40,'cancel','Cancel','basic','back')
 if(kind==='projects')g.button(m+148,bottom,136,40,'import','Import','main','upload')
 return bottom+48
}
function tuner(g,s,y){
 const m=s.margin,n=g.w<920,w=g.w-2*m,side=n?w:344,plotw=n?w:w-364,right=n?m:m+plotw+20,work=s.w
 const candidates=work.d.parts.filter(p=>'RC'.includes(p.kind))
 let result,msg
 const key=s.tuneRef||candidates.find(p=>p.kind==='C')?.ref||candidates[0]?.ref
 try{
    const vals=work.evidence?.readings||{}
    result=tune(work.d,key,s.goal,vals,work.evidence?.load||defaultLoad)
 }catch(e){msg=e.message}
 g.label(m,y+29,'Tune the cutoff',24,C.ink,600)
 const top=g.para(m,y+58,w,'Find a standard part that brings a low-pass filter closer to your target. Every change here is a simulation.',14,20)+14
 const yy=top
 g.panel(right,yy,side,388)
 g.label(right+20,yy+32,'Design target',16,C.ink,550)
 g.label(right+20,yy+69,'Cutoff frequency in Hz',14,C.quiet)
 g.field(right+20,yy+81,side-132,42,'goal','Target frequency',String(s.goal),'number')
 g.button(right+side-102,yy+81,82,42,'goal','Update','main')
 g.label(right+20,yy+155,'Change one part',14,C.quiet)
 g.button(right+20,yy+168,side-40,40,'next-tune',key?'Try '+key:'Unavailable',key?'basic':'off','','refresh')
 if(result){
    const part=work.d.parts.find(p=>p.ref===key)
    g.label(right+20,yy+249,part.ref+'   '+si(result.old,UNITS[part.kind])+'  →  '+si(result.value,UNITS[part.kind]),20,C.ink,550)
    g.para(right+20,yy+279,side-40,result.better?'Predicted cutoff '+si(result.after,'Hz')+'. Includes the current probe load.':'No tested E12 value improves on the current part.',14,19)
 }else g.para(right+20,yy+239,side-40,msg,14,20,C.amber,4)
 g.button(right+20,yy+326,side-40,42,'apply-tune','Build a practice variant',result?.better&&!s.live?'main':'off','','arrow')
 const chartY=n?yy+404:yy
 if(result){
   traces(g,s,m,chartY,plotw,result,result.before,'Simulated response',true)
   const cy=chartY+360
   g.panel(m,cy,plotw,164)
   g.label(m+20,cy+32,'What changes?',16,C.ink,550)
   const note='The cutoff moves from '+si(result.prior,'Hz')+' to '+si(result.after,'Hz')+'. With component tolerances, the predicted range is '+si(result.interval[0],'Hz')+' to '+si(result.interval[1],'Hz')+'. This estimates where the output falls to about 71% of its low-frequency amplitude.'
   g.para(m+20,cy+62,plotw-40,note,14,19,C.quiet,6)
 }else{
   g.panel(m,chartY,plotw,200)
   g.para(m+20,chartY+36,plotw-40,'Use a single-source RC design with a defined output to explore the cutoff. The guide will leave your current design unchanged.')
   g.button(m+20,chartY+134,188,40,'projects','Choose a circuit','basic')
 }
 s.candidate=result?.better?result:null
 return Math.max(yy+388,chartY+(result?524:200))
}
