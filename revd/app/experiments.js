const choicesD=[
 ['lowpass','Remove noise','Low-pass corner in Hz',330,10,10000],
 ['highpass','Block DC','High-pass corner in Hz',100,10,10000],
 ['divider','Reduce voltage','Output from 1.8 V, in volts',.9,.05,1.75],
 ['delay','Set a delay','Time to reach 50%, in ms',3,.05,300]
]
const standardsD=(lo,hi)=>Array.from({length:hi-lo+1},(_,k)=>k+lo).flatMap(k=>[1,1.2,1.5,1.8,2.2,2.7,3.3,3.9,4.7,5.6,6.8,8.2].map(x=>+(x*10**k).toPrecision(8)))
function dcOf(q){return factor(q.m.base.map(a=>a.slice()))(q.m.drive.slice())[q.targets[q.output]]}
function metricD(d,mode){
 const sys=loadedModel(d),k=sys.targets[sys.output]
 if(mode==='divider')return dcOf(sys)
 if(mode==='delay'){
    const target=dcOf(sys)/2
    const nominal=d.parts.find(p=>p.kind==='R').value*d.parts.find(p=>p.kind==='C').value
    const dt=nominal/230,a=stepD(sys,dt,245).out
    let i=a.findIndex(y=>y>=target)
    if(i<=0)throw Error('The model cannot resolve this delay.')
    return (i+(target-a[i-1])/(a[i]-a[i-1]))*dt*1000
 }
 const threshold=(mode==='highpass'?sys.amplitude:dcOf(sys))/Math.sqrt(2)
 let left=.001,right=200000
 const above=h=>mod(ac(sys.m,h)[k])>=threshold
 if(above(left)===above(right))throw Error('The requested corner is outside this model.')
 for(let i=0;i<23;i++){
    let mid=Math.sqrt(left*right)
    if(above(mid)===(mode==='lowpass'))left=mid;else right=mid
 }
 return Math.sqrt(left*right)
}
function autoDesign(mode,target){
 const recipe=choicesD.find(r=>r[0]===mode)
 requireBG(recipe&&finite(target)&&target>=recipe[4]&&target<=recipe[5],'Enter a target between '+recipe?.[4]+' and '+recipe?.[5]+'.')
 const e24=[10,11,12,13,15,16,18,20,22,24,27,30,33,36,39,43,47,51,56,62,68,75,82,91]
 const rs=[100,1000].flatMap(k=>e24.map(v=>k*v)).concat(100000),other=mode==='divider'?rs:standardsD(-10,-6)
 let candidates=[]
 for(const r of rs)for(const a of other){
   const metric=mode==='divider'?1.8*a/(a+r):mode==='delay'?1e3*Math.LN2*r*a:1/(2*pi*r*a)
   const price=Math.abs(Math.log(metric/target))+.0006*Math.abs(Math.log(r/10000))
   candidates.push({r,a,price})
 }
 let best
 for(const {r,a} of candidates.sort((a,b)=>a.price-b.price).slice(0,18)){
   const deck=mode==='divider'?'V1 in 0 1.8\nR1 in out '+r+'\nR2 out 0 '+a:
     mode==='highpass'?'V1 in 0 1\nC1 in out '+a+' ; nonpolar\nR1 out 0 '+r:
     'V1 in 0 1\nR1 in out '+r+'\nC1 out 0 '+a+' ; nonpolar'
   const d=parseBench(deck,recipe[1]+' · '+target+(mode==='delay'?' ms':mode==='divider'?' V':' Hz'))
   const parts=d.parts.filter(p=>p.tol),metrics=[]
   let nominal
   try{
     nominal=metricD(d,mode)
     for(let mask of [0,1,2,3])metrics.push(metricD(withValues(d,Object.fromEntries(parts.map((p,i)=>[p.ref,p.value*(1+(mask&(1<<i)?1:-1)*p.tol)]))),mode))
   }catch{continue}
   const err=Math.abs(Math.log(nominal/target))
   const score=err+.18*Math.max(...metrics.map(q=>Math.abs(Math.log(q/target))))+.0012*Math.abs(Math.log(r/10000))
   if(!best||score<best.score)best={d,parts,score,nominal,err:Math.abs(nominal/target-1),min:Math.min(...metrics),max:Math.max(...metrics),target,mode}
 }
 requireBG(best&&best.err<.17,'No available part pair is close enough to this target. Try another value.')
 requireBG(provePlan(best.d,planLayout(best.d).map),'The generated design does not fit the deck.')
 return best
}
function metricText(z,mode){return mode==='divider'?si(z,'V',4):mode==='delay'?si(z/1000,'s',4):si(z,'Hz',4)}
function parseBrief(s){
 const text=s.trim().toLowerCase()
 const found=[...text.matchAll(/(\d*\.?\d+)\s*(khz|hz|ms|mv|v)\b/g)]
 requireBG(found.length===1,'Describe one target with units, such as “filter noise at 330 Hz”.')
 const [,n,u]=found[0]
 const key=u==='ms'?'delay':u==='v'||u==='mv'?'divider':/high[ -]?pass|remove dc|block dc|reject low|coupl/.test(text)?'highpass':'lowpass'
 return [key,+n*(u==='khz'?1000:u==='mv'?.001:1)]
}
function sweepExperiment(d,ref,hz){
 const p=d.parts.find(q=>q.ref===ref)
 requireBG(p&&'RCL'.includes(p.kind),'Select a passive component.')
 const vals=[p.value,...valuesFor(p).filter(a=>Math.abs(a/p.value-1)>1e-9)].sort((a,b)=>a-b)
 return vals.map(value=>{
    const model=withValues(d,{[ref]:value}),system=loadedModel(model)
    const wave=ac(system.m,hz)[system.targets[d.out]],mag=mod(wave)
    return {ref,value,hz,dc:dcOf(system),magnitude:mag,gain_db:20*Math.log10(Math.max(1e-12,mag/system.amplitude)),phase_deg:Math.atan2(wave[1],wave[0])*180/pi}
 })
}
const goalCursor=v=>v.mode.endsWith('pass')?Math.log10(v.target)/4:v.mode==='delay'?.14:.5
function goalsPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<880,left=n?w:Math.round(.42*w),x=n?m:m+left+16,side=n?w:w-left-16
 const t=sectionTitle(g,s,m,y,w,'Design from a goal','Describe what the signal should do. BenchGuide tries standard values and checks the loaded result at four tolerance corners.',true)
 const [kind,label,caption]=choicesD.find(v=>v[0]===s.goalType)
 const a=m+19,aW=left-38
 card(g,m,t,left,450)
 g.label(a,t+35,'What do you want to change?',16,D.ink,600)
 const bw=(aW-8)/2
 choicesD.forEach(([k,l],i)=>act(g,a+(bw+8)*(i%2),t+55+Math.floor(i/2)*51,bw,42,'goal-type:'+k,l,k===kind?'mint':'normal'))
 g.label(a,t+187,caption,13,D.quiet,500)
 fieldD(g,a,t+200,aW-101,43,'target',caption,String(s.target),'number')
 act(g,a+aW-92,t+200,92,43,'synthesize','Find parts','primary')
 divider(g,a,t+269,aW)
 g.label(a,t+300,'Or enter a short brief',15,D.ink,550)
 fieldD(g,a,t+314,aW,43,'brief','One target with Hz, ms or volts',s.brief)
 act(g,a,t+368,aW,40,'brief','Interpret locally','tile','studio')
 g.label(a,t+431,ellipsis('Use one value in Hz, kHz, V, mV or ms.',aW,12),12,D.quiet)
 const b=n?t+466:t
 const v=s.proposal
 if(!v){
    card(g,x,b,side,226)
    g.icon('studio',x+38,b+44,29,D.accent)
    g.para(x+22,b+91,side-44,'Set a target to generate a real netlist and a simulation. The search uses a practical range of E24 resistors and E12 capacitors.',16,23,D.ink)
    return Math.max(t+450,b+226)
 }
 const val=metricText(v.nominal,v.mode),bh=side<400?288:235
 card(g,x,b,side,bh)
 pill(g,x+20,b+18,'Predicted result')
 g.label(x+20,b+82,val,side<350?23:28,D.ink,600)
 g.label(x+side-20,b+80,(100*v.err).toFixed(2)+'% off target',13,D.accent,600,'end')
 g.para(x+20,b+113,side-40,'Target '+metricText(v.target,v.mode)+'. Predicted range '+metricText(v.min,v.mode)+' to '+metricText(v.max,v.mode)+' with component tolerances.',14,21)
 const second=side<400?b+181:b+163
 g.label(x+20,second,ellipsis(v.parts.map(p=>p.ref+'  '+partValue(p)).join('     /     '),side-38,14,true),14,D.ink,550,'start',true)
 act(g,x+18,b+bh-56,side-36,41,'use-proposal','Open this design','primary','','arrow')
 const chart=responseD(v.d,v.mode==='delay'||v.mode==='divider'?'step':'db')
 return b+bh+16+scopeD(g,s,x,b+bh+16,side,chart,{noTabs:true,title:'Predicted response',h:277})
}
function experimentPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<940,wide=n?w:w-358,x=n?m:m+wide+16,side=n?w:342
 const w0=s.w
 const top=sectionTitle(g,s,m,y,w,'Signal lab','Change the probe or sweep one component. Pin a reference in Studio to compare designs.',true)
 let q,error=''
 try{q=responseFor(s)}catch(e){error=e.message}
 const ph=scopeD(g,s,m,top,wide,q,{error,h:wide<640?358:337,read:q?'DC  '+si(q.dc,'V'):''})
 const py=top+ph+14
 const hh=wide<570?106:60
 card(g,m,py,wide,hh)
 const a=m+16,aW=wide-32
 fieldD(g,a,py+10,Math.min(145,aW-115),40,'frequency','Frequency in Hz',s.freqText??String(s.hz),'number')
 act(g,a+Math.min(145,aW-115)+8,py+10,106,40,'set-hz','Set Hz','mint')
 const rx=wide<570?a:a+268,ry=wide<570?py+57:py+13
 segments(g,rx,ry,wide<570?aW:aW-268,[['0.5','½ span'],['1','1×'],['2','2×']],String(s.window),'window')
 const b=n?py+hh+16:top
 card(g,x,b,side,411)
 g.label(x+19,b+33,'Probe & export',17,D.ink,550)
 g.label(x+19,b+64,'Output node',13,D.quiet)
 const multiple=w0.d.nets.filter(n=>n!=='0'&&!w0.d.parts.some(p=>p.kind==='V'&&p.nets[0]===n)).length>1
 act(g,x+18,b+77,side-36,39,'next-node',printableNet(w0.d.out||'No output')+(multiple?'':'  ·  fixed'),multiple?'normal':'off','probe',multiple?'refresh':'')
 const entries=q?[['DC level',si(q.dc,'V')],['Gain at '+si(s.hz,'Hz'),q.now.db.toFixed(2)+' dB'],['Phase',q.now.phase.toFixed(1)+'°'],['First −3 dB point',q.pole?si(q.pole,'Hz'):'None in span']]:[]
 entries.forEach(([k,v],i)=>rowD(g,x+20,b+150+32*i,side-40,k,v))
 act(g,x+18,b+280,side-36,42,'file:trace','Download trace CSV',q?'normal':'off','save')
 act(g,x+18,b+331,side-36,37,'go:probes','Signal explorer','mint','probe','right')
 act(g,x+18,b+373,side-36,32,'go:loading','Probe loading','link','graph','right')
 let tableY=n?b+427:py+hh+16
 const {picked}=passiveChoice(w0)
 if(!q||!picked)return Math.max(b+411,tableY)
 const tableW=w
 const vals=sweepExperiment(w0.d,picked.ref,s.hz),th=tableW<595?176:130
 card(g,m,tableY,tableW,th+vals.length*38+20)
 g.label(a,tableY+33,'Part sweep',17,D.ink,600)
 act(g,m+w-184,tableY+12,164,36,'sweep-part','Change '+picked.ref,'tile','refresh')
 g.para(a,tableY+70,w-32,'Select a row to preview that value at '+si(s.hz,'Hz')+'. The reference trace is kept for comparison.',14,20)
 const cols=tableW<595?[.04,.48,.96]:[.03,.34,.61,.80,.97],labels=cols.length===3?['Value','Gain','Phase']:['Part value','DC output','Amplitude','Gain','Phase']
 labels.forEach((l,i)=>g.label(m+cols[i]*w,tableY+th-11,l,12.5,D.quiet,550,i?'end':'start'))
 vals.forEach((v,i)=>{
    const yy=tableY+th+i*38
    if(v.value===picked.value)g.rect(m+9,yy,w-18,37,D.mint,6)
    const vals=[si(v.value,UNITS[picked.kind]),...(cols.length===3?[]:[si(v.dc,'V'),si(v.magnitude,'V')]),v.gain_db.toFixed(1)+' dB',v.phase_deg.toFixed(1)+'°']
    vals.forEach((t,j)=>g.label(m+cols[j]*w,yy+24,t,13,j?D.ink:D.accent,j?450:600,j?'end':'start',true))
    if(!w0.readOnly)g.hit(m+9,yy,w-18,37,'sweep-set:'+i,'Use '+vals[0]+' at '+picked.ref)
 })
 const tail=tableY+th+vals.length*38+34
 act(g,m,tail,Math.min(w,236),40,'file:sweep','Export sweep CSV','normal','save')
 return tail+43
}
function optimizePage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<850,sw=n?w:330,x=n?m:m+sw+16,pw=n?w:w-sw-16,work=s.w
 const top=sectionTitle(g,s,m,y,w,'Tune a low-pass filter','Find a single standard part that moves the cutoff toward your target. The solver includes the D input load.',true)
 const at=work.d.parts.filter(p=>'RC'.includes(p.kind))
 const id=s.optRef||at.find(p=>p.kind==='C')?.ref||at[0]?.ref
 let opt,err=''
 try{
    const readings=work.report?.graph?.full&&['healthy','performance','capacitance'].includes(work.report.finding)?work.evidence?.readings||{}:{}
    const key=stableKey([work.d.normalized,id,s.goal,readings,work.evidence?.load])
    if(s.lastOpt?.key!==key)s.lastOpt={key,result:tune(work.d,id,s.goal,readings,work.evidence?.load||defaultLoad)}
    opt=s.lastOpt.result
 }catch(e){err=e.message}
 s.candidate=opt
 card(g,m,top,sw,422)
 const a=m+18,iw=sw-36
 g.label(a,top+35,'Desired cutoff in Hz',16,D.ink,550)
 fieldD(g,a,top+53,iw-96,42,'goal','Desired cutoff',String(s.goal),'number')
 act(g,a+iw-88,top+53,88,42,'tune','Update','primary')
 act(g,a,top+111,iw,39,'tune-next',id?'Vary '+id:'Choose a part',at.length>1?'tile':'off','switch')
 if(opt){
   const p=at.find(q=>q.ref===id)
   g.label(a,top+191,si(opt.old,UNITS[p.kind])+'   →   '+si(opt.value,UNITS[p.kind]),22,D.ink,600)
   g.para(a,top+228,iw,opt.better?'The cutoff moves from '+si(opt.prior,'Hz')+' to '+si(opt.after,'Hz')+'. With tolerance, expect '+si(opt.interval[0],'Hz')+' to '+si(opt.interval[1],'Hz')+'.':'No tested part improves this result. Try another target or component.',14,21)
 }else g.para(a,top+193,iw,err,14,21,D.amber,6)
 act(g,a,top+313,iw,42,'tune-apply','Create a variant',opt?.better?'primary':'off','','arrow')
 act(g,a,top+364,iw,38,'go:goals','Design a new circuit','link','new')
 const b=n?top+438:top
 if(opt){
   const q=responseD({...opt.alt,normalized:writeDesign(opt.alt.parts)},'db',s.goal)
   const before=responseD(work.d,'db',s.goal)
   scopeD(g,s,x,b,pw,{...q,input:before.y},{title:'Cutoff comparison',noTabs:true,h:349,labels:['Current','Proposed']})
   g.para(x+4,b+381,pw-8,'At the cutoff, amplitude is about 71% of its low-frequency value. Treat a substitution as a new design requiring fresh checks.',13,19)
 }else{
   card(g,x,b,pw,278)
   g.para(x+21,b+43,pw-42,'Choose a low-pass example for tuning. Other circuits can compare individual substitutions in Signal lab.',16,23)
   act(g,x+20,b+170,pw-40,44,'kit:passive','Open low-pass filter','primary')
 }
 return b+434
}
