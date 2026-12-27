// A project goal survives part changes. Model predictions and the evidence check remain separate.
const criteriaD=[
 ['lowpass','Low-pass cutoff','Cutoff, Hz',330,10,10000],
 ['highpass','High-pass cutoff','Cutoff, Hz',100,10,10000],
 ['divider','DC output','Output, V',.8,.001,3],
 ['delay','Half-rise time','Time, ms',1,.001,300],
 ['magnitude','Output at 1 kHz','Amplitude, V',.15,.0001,3]
]
function validSpec(x){
 const q=criteriaD.find(k=>k[0]===x?.mode)
 requireBG(q&&finite(x.target)&&x.target>=q[4]&&x.target<=q[5]&&[2,5,10,20].includes(x.band),'Use the indicated target range and a supported margin.')
 return x
}
function specText(v,mode){
 if(v==null||!Number.isFinite(v))return 'Unavailable'
 return mode==='magnitude'?si(v,'V',4):metricText(v,mode)
}
function specValue(d,mode,load=defaultLoad){
 const sys=loadedModel(d,load),out=sys.targets[d.out],dc=dcOf(sys)
 if(mode==='magnitude')return mod(ac(sys.m,1000)[out])
 if(mode==='divider')return dc
 if(mode==='delay'){
   requireBG(dc>1e-5&&d.parts.filter(p=>p.kind==='C').length===1&&!d.parts.some(p=>p.kind==='L'),'Use a rising single-capacitor response for half-rise time.')
   const c=d.parts.find(p=>p.kind==='C')
   requireBG(c.nets.includes('0'),'Choose a circuit with the capacitor returned to ground.')
   const r=d.parts.filter(p=>p.kind==='R')
   requireBG(r.length>0,'Include a resistor to set the time scale.')
   let span=clip(Math.max(...r.map(p=>p.value))*c.value*2,1e-7,2)
   for(let j=0;j<5;j++){
      const p=stepD(sys,span/256,256).out,ix=p.findIndex(u=>u>=dc*.5)
      if(ix>3)return (ix+(.5*dc-p[ix-1])/(p[ix]-p[ix-1]))*span*1000/256
      span*=ix<0?4:.05
   }
   throw Error('The half-rise time is outside the model window.')
 }
 requireBG(mode==='highpass'?Math.abs(dc)<sys.amplitude*.02:Math.abs(dc)>1e-6,'Choose a matching response shape or a different check.')
 const threshold=(mode==='highpass'?sys.amplitude:Math.abs(dc))/Math.SQRT2
 const above=f=>mod(ac(sys.m,f)[out])>=threshold
 let a=.1,b=1e5
 requireBG(above(a)===(mode==='lowpass')&&above(b)!==above(a),'No matching cutoff was found in the model span.')
 // Count crossings on a logarithmic grid to avoid reporting a band-pass as a single cutoff.
 let crossings=0,prev=above(a)
 for(let i=1;i<=24;i++){
   const on=above(a*(b/a)**(i/24))
   if(on!==prev)crossings++
   prev=on
 }
 requireBG(crossings===1,'More than one crossing. Use the amplitude check.')
 for(let i=0;i<19;i++){
    const c=Math.sqrt(a*b)
    if(above(c)===(mode==='lowpass'))a=c;else b=c
 }
 return Math.sqrt(a*b)
}
function limitsD(q){
 validSpec(q);return [q.target*(1-q.band/100),q.target*(1+q.band/100)]
}
function evaluateSpec(d,q,load=defaultLoad){
 const [l,h]=limitsD(q),ps=d.parts.filter(p=>p.tol)
 requireBG(ps.length<=6,'Corner checks support up to six variable parts.')
 const nominal=specValue(d,q.mode,load)
 const bounds=[],points=[nominal]
 for(let mask=0;mask<2**ps.length;mask++){
    const values=Object.fromEntries(ps.map((p,i)=>[p.ref,p.value*(1+(mask&(1<<i)?p.tol:-p.tol))]))
    const value=specValue(withValues(d,values),q.mode,load)
    points.push(value)
    bounds.push({mask,values,value,inside:value>=l&&value<=h})
 }
 const min=Math.min(...points),max=Math.max(...points),margin=Math.min(min-l,h-max)/q.target
 const ranked=ps.map(p=>{
    const ends=[-1,1].map(sign=>specValue(withValues(d,{[p.ref]:p.value*(1+sign*p.tol)}),q.mode,load))
    return {ref:p.ref,tol:p.tol,ends,impact:Math.max(...ends.map(v=>Math.abs(v-nominal)))/q.target}
 }).sort((a,b)=>b.impact-a.impact)
 return {spec:q,l,h,nominal,min,max,margin,pass:min>=l&&max<=h,inRange:nominal>=l&&nominal<=h,bounds,ranked}
}
function observedSpec(w,q){
 const [l,h]=limitsD(q),r=w.report
 const blocked=why=>({status:'unresolved',why})
 if(!r?.samples||w.rev!==r.revision||!w.evidence?.capture)return blocked('Repeat the signal checks on this revision.')
 const m=r.model,y=r.samples
 if(r.receiver?.unmodeled||w.evidence.capture.origin==='external'&&!r.receiver?.qualified)return blocked('Receiver loading is unresolved.')
 let low,high
 if(q.mode==='divider'){low=y.dc[0]-.02;high=y.dc[0]+.02}
 else if(q.mode==='magnitude'){
    const i=m.freq.indexOf(1000)
    if(i<0)return blocked('The record has no 1 kHz tone.')
    low=10**((y.db[i]-.5)/20);high=10**((y.db[i]+.5)/20)
 }else if(q.mode==='delay'){
   if(y.dc[0]<=.02)return blocked('The circuit needs a positive final level.')
   const allowance=.05*w.d.parts.find(p=>p.kind==='V').value+.01,t=y.dc[0]/2
   const early=y.step.findIndex(v=>v+allowance>=t),late=y.step.findIndex(v=>v-allowance>=t)
   if(early<0||late<0)return blocked('The step record ends before a definite crossing.')
   low=early*m.dt*1000;high=(late+1)*m.dt*1000
 }else{
   const up=q.mode==='highpass',ref=up?w.d.parts.find(p=>p.kind==='V').value:Math.abs(y.dc[0])
   if(ref<=.02)return blocked('The passband level is uncertain.')
   const delta=up?0:.02
   const lo=20*Math.log10((ref-delta)/Math.SQRT2),hi=20*Math.log10((ref+delta)/Math.SQRT2)
   const states=y.db.map(v=>v+.5<lo?-1:v-.5>hi?1:0)
   const before=up?-1:1,a=states.lastIndexOf(before),b=states.indexOf(-before)
   if(a<0||b<=a)return blocked('The tone list does not bound one clear crossing.')
   low=m.freq[a];high=m.freq[b]
 }
 const status=low>=l&&high<=h?'pass':high<l||low>h?'fail':'unresolved'
 const why=status==='unresolved'?'The sample interval or measurement allowance crosses the limit.':status==='fail'?'The result lies outside the target range.':'The full estimated interval is inside the target.'
 return {status,low,high,why}
}
function projectSpec(s){
 const spec=s.spec||{mode:'magnitude',target:.15,band:10}
 const load=s.w.evidence?.load||defaultLoad
 const key=stableKey([s.w.d.normalized,s.w.d.out,spec,load])
 if(s.assessment?.key!==key)s.assessment={key,value:evaluateSpec(s.w.d,spec,load)}
 return s.assessment.value
}
function specDiagram(g,x,y,w,h,v){
 let lo=Math.min(v.min,v.l),hi=Math.max(v.max,v.h)
 const d=hi-lo;hi+=.12*d;lo-=.12*d
 const xx=n=>x+(n-lo)*w/(hi-lo)
 const u=y+h/2
 g.rect(x,u-18,w,36,'#eef3f2',8)
 g.rect(xx(v.l),u-18,xx(v.h)-xx(v.l),36,'#c3e9da',4)
 g.line(xx(v.spec.target),u-26,xx(v.spec.target),u+25,'#006b62',1.3,'3 3')
 g.line(xx(v.min),u,xx(v.max),u,D.navy,3.5)
 for(let v0 of v.bounds)g.circle(xx(v0.value),u,4.1,v0.inside?D.navy:D.red,D.paper,1)
 g.circle(xx(v.nominal),u,6,D.white,D.ink,2)
 g.mid(x+w/2,y+10,'Requested  '+specText(v.spec.target,v.spec.mode)+'  ±'+v.spec.band+'%',13,D.quiet)
 g.label(x,u+44,specText(v.min,v.spec.mode),13,D.ink,550,'start',true)
 g.label(x+w,u+44,specText(v.max,v.spec.mode),13,D.ink,550,'end',true)
}
function specPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<894,side=n?w:348,left=n?w:w-side-15,x=n?m:m+left+15
 const top=sectionTitle(g,s,m,y,w,'Design checks','Keep a goal attached to this project. Change a component to see what still works across the modeled tolerance corners.',true)
 const spec=s.spec,mode=s.specType||spec.mode,entry=criteriaD.find(t=>t[0]===mode)
 const a=x+17,iw=side-34
 let v,record,error=''
 try{v=projectSpec(s);record=observedSpec(s.w,spec)}catch(e){error=e.message}
 const t=n?top+485:top
 card(g,x,top,side,470)
 g.label(a,top+34,'Project goal',17,D.ink,550)
 criteriaD.forEach(([k,label],i)=>act(g,a,top+51+39*i,iw,34,'spec-mode:'+k,label,mode===k?'mint':'normal',mode===k?'checkD':''))
 g.label(a,top+271,entry[2]+'   ·   '+entry[4]+' to '+entry[5],13,D.quiet)
 fieldD(g,a,top+285,iw,40,'specTarget',entry[2],s.specTarget??String(spec.target),'number')
 segments(g,a,top+340,iw,[[2,'±2%'],[5,'±5%'],[10,'±10%'],[20,'±20%']],s.specBand||spec.band,'spec-band')
 act(g,a,top+394,iw,46,'spec-run','Evaluate this design','primary','checkD')
 if(!v){
    card(g,m,t,left,236)
    g.para(m+19,t+42,left-38,error,15,22,D.ink)
    act(g,m+18,t+163,left-36,43,'go:goals','Design from a goal','primary')
    return Math.max(top+470,t+236)
 }
 const txt=v.pass?'All sampled corners match':v.inRange?'Nominal only':'Outside target'
 const h=left<450?325:285
 card(g,m,t,left,h)
 pill(g,m+19,t+16,txt,v.pass?D.accent:D.amber,v.pass?D.mint:D.sand)
 g.label(m+20,t+84,specText(v.nominal,spec.mode),28,D.ink,600)
 g.label(m+left-20,t+81,v.bounds.length+' corners',13,D.quiet,500,'end')
 specDiagram(g,m+22,t+109,left-44,101,v)
 g.para(m+20,t+239,left-40,'Green shows the requested range. Dots mark tolerance corners. The ring is the nominal prediction. Interior extremes can differ.',13,18,D.quiet,4)
 const b=t+h+14,ph=80+v.ranked.length*46
 card(g,m,b,left,ph)
 g.label(m+19,b+32,'What moves the result?',17,D.ink,550)
 v.ranked.forEach((item,i)=>{
    const yy=b+57+i*46
    g.label(m+19,yy+18,ellipsis(item.ref,55,13),13,D.ink,600)
    const bw=left-216
    g.rect(m+83,yy+7,bw,12,D.light,4)
    g.rect(m+83,yy+7,bw*item.impact/(v.ranked[0].impact||1),12,'#507d92',4)
    g.label(m+left-19,yy+18,(item.impact*100).toFixed(2)+'% of goal',12,D.navy,500,'end',true)
    g.hit(m+8,yy-6,left-16,39,'spec-part:'+item.ref,'Edit '+item.ref+' with '+(100*item.tol)+' percent tolerance')
 })
 const obs=(record.low!=null?specText(record.low,spec.mode)+' to '+specText(record.high,spec.mode)+'. ':'')+record.why
 const py=b+ph+14,oh=141+wrap(obs,left-43,14).length*20
 card(g,m,py,left,oh)
 g.label(m+18,py+34,s.w.readOnly?'Record':'Practice evidence',16,D.ink,550)
 g.label(m+left-19,py+33,record.status==='pass'?'Inside':record.status==='fail'?'Outside':'Unresolved',13,record.status==='pass'?D.accent:D.amber,550,'end')
 g.para(m+19,py+66,left-38,obs,14,20)
 const bw=(left-46)/2
 act(g,m+18,py+oh-56,bw,39,'go:test','Open tests','normal')
 act(g,m+28+bw,py+oh-56,bw,39,'file:corners','Corners CSV','mint','save')
 const ry=n?py+oh+15:top+482
 act(g,x,ry,side,41,'go:studio','Change a part','normal','edit')
 act(g,x,ry+52,side,41,'go:goals','Generate a design','link','tune')
 return Math.max(py+oh,ry+97)
}
