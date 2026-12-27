// One small, explicit design objective at a time. These are reproducible searches
// over standard values or a list provided by the user. Nothing is sourced or ordered.
const briefsE=[
 ['Smooth out noise at 330 Hz','Low-pass filter','Pass slower changes and soften fast ones.'],
 ['High-pass at 1 kHz','High-pass filter','Block a steady voltage and pass fast changes.'],
 ['Reduce voltage to 0.9 V','Voltage divider','Produce a smaller voltage from a virtual 1.8 V source.'],
 ['Reach halfway in 3 ms','Time delay','Choose how long a rising edge takes to reach half height.']
]
function proposeE(text,band=10){
 requireBG(validTextE(text,140)&&text.trim(),'Use one number and a unit. For example, “High-pass at 1 kHz”.')
 const phrase=text.toLowerCase().replace(/(\d)\s*([km]?(?:hz|v|s))\b/gi,'$1$2')
 requireBG(!/mains|outlet|household|[-+]\s*\.?\d|\d[,\/]\d|\b(?:ac|motor|inverter|arduino|amplifier|battery|diode|microcontroller|heater|wifi|processor|led)\b/.test(phrase),'This local builder handles one passive filter, delay or divider. Choose a goal below or import a reviewed design.')
 requireBG((phrase.match(/(?:[0-9]*\.)?[0-9]+/g)||[]).length===1,'Give one positive target with its unit.')
 const [mode,target]=parseBrief(text)
 if(mode==='divider')requireBG(!/pass|hz|delay|filter/i.test(phrase),'Use Hz for a filter or a target in volts for a divider.')
 if(mode==='delay')requireBG(!/pass|hz|filter|volt/i.test(phrase),'Use ms for a half-rise time.')
 if(mode.endsWith('pass'))requireBG(!/delay|volt|divid|band[\s-]?pass|notch/i.test(phrase),'Choose a single low-pass or high-pass goal.')
 const base=autoDesign(mode,target),spec={mode,target,band},result=evaluateSpec(base.d,spec),w=makeProject(base.d)
 requireBG(provePlan(w.d,w.plan.map),'A matching breadboard plan could not be established.')
 return {text,design:base.d,w,result,spec}
}
function sparePartsE(w){return w.d.parts.filter(p=>['R','L','C'].includes(p.kind))}
function valuesTextE(p){
 return [.82,1.1,1.5,2.2].map(v=>editable({...p,value:p.value*v})).join(', ')
}
function beginSparesE(s,ref){
 const choices=sparePartsE(s.w),p=choices.find(p=>p.ref===ref)||choices[0]
 requireBG(p,'Choose a design with a resistor, capacitor or inductor.')
 const draft={ref:p.ref,values:valuesTextE(p),result:null,index:0}
 s.e.spares=draft
 return draft
}
function sameMeasurementE(w){
 const facts=benchFactsE(w),raw=reportedE(w)
 const use=!!(facts.full&&facts.matched&&facts.identities===facts.expected&&facts.netlist&&
    raw&&raw.bodies.every(p=>p.kind==='W'||p.kind==='V'||p.source==='sweep'||p.source==='simulation'))
 return {use,values:use?Object.fromEntries(sparePartsE(w).map(p=>[p.ref,w.evidence.readings[p.ref]])):{},load:facts.signals&&w.report?.receiver?.qualified?raw.load:defaultLoad}
}
function variantDesignE(w,ref,value){
 const d=w.d,next=parseBench(writeDesign(withValues(d,{[ref]:value}).parts),d.name,d.out)
 requireBG(provePlan(next,w.plan.map),'This edit needs another layout.')
 return next
}
function scoreSpareE(base,d,load,measured){
 const model=envelope(base,load),allowed={dc:.02,step:.05*Math.abs(loadedModel(base,load).amplitude),db:.5,phase:5}
 const changes=d.parts.filter(p=>p.tol>0),n=changes.length
 const against=samples=>{
    const rows=scoreTrace(model,samples)
    let distance=0
    for(const k of Object.keys(rows))for(let i=0;i<samples[k].length;i++){
       const a=samples[k][i],b=model.nominal[k][i]
       const err=Math.abs(k==='phase'?radDiff(a,b):a-b)/allowed[k]
       distance=Math.max(distance,err)
    }
    return {pass:Object.values(rows).every(t=>t.pass),distance,rows}
 }
 const nominal=prediction(withValues(d,measured),load),test=against(nominal)
 let worst=test.distance,passes=0
 for(let mask=0;mask<2**n;mask++){
    const v=Object.fromEntries(changes.map((p,i)=>[p.ref,p.value*(1+(mask&(1<<i)?1:-1)*p.tol)]))
    const z=against(prediction(withValues(d,v),load))
    if(z.pass)passes++
    worst=Math.max(worst,z.distance)
 }
 return {nominal,test,worst,passes,total:2**n,robust:test.pass&&passes===2**n}
}
function trySparesE(w,ref,text){
 const p=sparePartsE(w).find(q=>q.ref===ref)
 requireBG(p&&w.d.canSim&&!w.d.modelOnly&&!w.d.acPractice&&!w.conflict,'Choose an editable passive model with a ground, output and valid wiring.')
 requireBG(sparePartsE(w).length<=4,'Use a smaller stage with up to four passive parts for this comparison.')
 requireBG(validTextE(text,240)&&text.trim(),'List one to eight spare values, separated by commas.')
 const values=text.split(/[,;\n]/).map(q=>q.trim())
 requireBG(values.length<=8&&values.every(Boolean),'List one to eight spare values with a comma between each pair.')
 const parsed=values.map(v=>{
    const unit=({R:'(?:Ω|ohms?)?',C:'F?',L:'H?'})[p.kind]
    const token=v.replace(/\s+/g,'')
    const match=token.match(new RegExp('^((?:[0-9]*\\.)?[0-9]+(?:e[-+]?\\d+)?(?:meg|[tkmunpµμ])?)'+unit+'$','i'))
    requireBG(match,'Use '+NAMES[p.kind].toLowerCase()+' values such as '+editable(p)+'. Check the unit of “'+v+'”.')
    requireBG(p.kind==='R'||!match[1].endsWith('M'),'Use m for milli. Spell out meg for a factor of one million.')
    const value=uiScalar(match[1],p)
    requireBG(finite(value)&&value>0,'Use positive, finite values.')
    return value
 })
 const {use,values:observed,load}=sameMeasurementE(w),other={...observed}
 delete other[p.ref]
 const rows=[...new Set(parsed)].map(value=>{
    const candidate=variantDesignE(w,ref,value)
    return {value,design:candidate,...scoreSpareE(w.d,candidate,load,other)}
 })
 rows.sort((a,b)=>Number(b.robust)-Number(a.robust)||a.worst-b.worst||a.test.distance-b.test.distance||a.value-b.value)
 const model=envelope(w.d,load)
 const key=stableKey([deckKeyE(w.d),w.plan.map,w.rev,w.observed?.at(-1)||null,ref,text])
 return {key,ref,text,rows,load,model,usesReadings:use&&Object.keys(other).length>0}
}
function applySpareE(s){
 const d=s.e.spares,w=s.w,b=benchE(s)
 requireBG(d?.result&&!b.pending,'Compare a fresh list of parts first.')
 const key=stableKey([deckKeyE(w.d),w.plan.map,w.rev,w.observed?.at(-1)||null,d.ref,d.values])
 requireBG(d.result.key===key,'The circuit, observations or parts changed. Compare again.')
 const best=d.result.rows[d.index]
 requireBG(best,'Choose a replacement to preview.')
 const u=initial(),next=makeProject(best.design,w.variant)
 next.plan.map=clone(w.plan.map)
 next.surface=w.surface||'guide'
 next.rev=w.rev+1
 next.events.push({revision:next.rev,text:'Tried a new '+d.ref+' in a simulation. All board observations cleared.'})
 enter(u,next)
 u.spec=s.spec?clone(s.spec):null
 u.baseline=clone(w.d)
 startBenchE(s,u)
 s.note=d.ref+' changed to '+partValue(best.design.parts.find(p=>p.ref===d.ref))+'. This is a new practice design. Prior work is available in Full studio.'
}
function designActionE(s,k,v){
 const e=s.e
 switch(k){
 case 'e-draft':
    requireBG(briefsE[+v],'Choose a supported goal.')
    e.prompt=briefsE[+v][0];e.proposal=null;return
 case 'e-band':
    requireBG([2,5,10,20].includes(+v),'Choose a margin.')
    e.band=+v;e.proposal=null;return
 case 'e-plan':
    e.proposal=proposeE(e.prompt,e.band);e.token++;return
 case 'e-accept':{
    const q=e.proposal
    requireBG(q&&q.text===e.prompt&&q.spec.band===e.band,'Run the updated goal before keeping a design.')
    const u=initial()
    enter(u,makeProject(q.design))
    u.spec=q.spec
    startBenchE(s,u);s.note='New simulated circuit. The target and tolerance are in Studio under Design checks.'
    return}
 case 'e-part':
    requireBG(sparePartsE(s.w).some(p=>p.ref===v),'Choose a part to compare.')
    beginSparesE(s,v);return
 case 'e-rank':{
    const q=e.spares
    q.result=trySparesE(s.w,q.ref,q.values);q.index=0;return}
 case 'e-option':{
    const q=e.spares
    requireBG(Number.isInteger(+v)&&q.result?.rows[+v],'Compare available parts first.')
    q.index=+v;return}
 case 'e-keep':applySpareE(s);return
 }
}
function designPageE(g,s,f,y){
 const e=s.e,t=inkE,q=e.proposal
 return columnsE(g,f,y,(x,b,w)=>{
    b=sectionE(g,x,b,w,'What should your circuit do?')
    b=g.para(x,b+13,w,'Describe one filter, voltage or delay. Include one number with Hz, kHz, V, mV or ms.',15,22,t.soft)+8
    g.field(x,b,w,51,'aim','One passive design goal with units',e.prompt)
    b+=82
    g.label(x,b,'Allowed variation',14,t.ink,550)
    b=rowE(g,x,b+14,w,[2,5,10,20].map(a=>['e-band:'+a,'±'+a+'%']),'e-band:'+e.band)
    b+=10
    buttonE(g,x,b,Math.min(w,224),'e-plan','Find a design','main','compassE','Preview a simulated design with standard values',54)
    b+=76
    if(q){
       const {result:r,spec,design:d}=q,show=v=>specText(v,spec.mode)
       b=messageE(g,x,b,w,r.pass?'Inside the target range':'Outside the target range',show(r.nominal)+' predicted. Four combinations of part values give '+show(r.min)+' to '+show(r.max)+'. '+(r.pass?'The design fits the sampled limits.':'Try another target or review the tolerance.'),r.pass?'ok':'warn')+12
       for(const p of d.parts){
          g.line(x,b,x+w,b,t.line)
          partArt(g,p,x+29,b+29,.58)
          g.label(x+70,b+24,p.ref+'  ·  '+partValue(p),15,t.ink,550)
          g.label(x+70,b+44,p.nets.join(' to '),14,t.soft,450)
          g.label(x+w-7,b+33,pinsOf(p).map(k=>q.w.plan.map[k]).join(' / '),13,t.green,600,'end',true)
          b+=60
       }
       b=g.para(x,b+25,w,'The netlist and the pin plan agree. No parts are ordered. Physical fit and performance still need checking.',14,20,t.soft)+11
       buttonE(g,x,b,Math.min(w,248),'e-accept',r.pass?'Keep on my bench':'Explore this draft','normal','arrow','',51)
       b+=67
    }else{
       b=sectionE(g,x,b,w,'Try an example')
       b=optionListE(g,x,b,w,briefsE.map(([text,name,why],i)=>['e-draft:'+i,name,why,'graph']))
    }
    return b
 },(x,b,w)=>{
   if(q){
      const h=clip(w*.63,180,298)
      g.rect(x,b,w,h,'#e9f0ed',11)
      const pic=new Canvas(g.w);pic.seq=g.seq
      modelView(pic,{w:q.w,view:{},probes:false},x,b,w,h,'design')
      g.seq=pic.seq;g.add(pic.body)
      b+=h+25
      b=g.para(x,b,w,'Preview of the new layout. Existing projects stay unchanged until you keep this draft.',14,21,t.soft)+27
   }
   b=sectionE(g,x,b,w,'Other starting points')
   return optionListE(g,x,b,w,[
     ['e-bench:lab','Bring in '+storiesE[e.id].name,'Take a simulation copy of the current lab to your bench.','probe'],
     ['e-tool:draw','Draw a circuit','Place parts on a grid and check the wiring.','edit'],
     ['e-tool:editor','Write a netlist','Edit the Studio circuit as SPICE.','code'],
     ['e-tool:projects','Example library','Choose from eleven Studio designs.','grid'],
     ['e-menu:open','Import a file','Use a project, design or measurement.','folder']])
 })
}
function sparesPageE(g,s,f,y){
 const t=inkE,q=s.e.spares,parts=sparePartsE(s.w),p=parts.find(p=>p.ref===q.ref),result=q.result
 return columnsE(g,f,y,(x,b,w)=>{
    b=sectionE(g,x,b,w,'Which part are you missing?')
    for(let j=0;j<parts.length;j+=3){
       b=rowE(g,x,b,w,parts.slice(j,j+3).map(v=>['e-part:'+v.ref,v.ref+' · '+partValue(v)]),'e-part:'+q.ref)+6
    }
    b+=23
    b=g.para(x,b,w,'Enter up to eight '+NAMES[p.kind].toLowerCase()+' values, separated by commas. These examples are editable.',14,21,t.soft)+7
    g.field(x,b,w,50,'spares','Available values for '+p.ref,q.values)
    b+=60
    buttonE(g,x,b,Math.min(w,234),'e-rank','Compare spares','main','compareE','',52)
    b+=73
    if(!result)return g.para(x,b,w,'This preview uses a copy. It will not change a circuit or mark a physical replacement as verified.',14,21,t.soft)
    b=sectionE(g,x,b,w,'Closest response first')
    for(let [i,r] of result.rows.entries()){
       const selected=q.index===i
       g.rect(x,b+2,w,50,selected?t.tint:t.pale,8,selected?t.green:t.line)
       g.label(x+13,b+32,partValue({...p,value:r.value}),15,t.ink,600)
       g.label(x+w-30,b+32,r.passes+'/'+r.total+' corners',14,r.robust?t.green:t.amber,500,'end')
       g.icon('right',x+w-13,b+27,14,t.soft)
       g.hit(x,b,w,54,'e-option:'+i,partValue({...p,value:r.value})+', '+r.passes+' of '+r.total+' tolerance combinations')
       pressE(g,selected);b+=57
    }
    return b
 },(x,b,w)=>{
    if(!result){
       b=messageE(g,x,b,w,'How it works','The model tests each spare against the original steady voltage, step response, gain and phase. It ranks by the largest change relative to the comparison allowances.')+19
       return g.para(x,b,w,'A similar response does not establish voltage ratings, packaging, leakage, heating or physical safety.',14,21,t.soft)
    }
    const choice=result.rows[q.index],ref=result.model.nominal,n=choice.nominal
    const term=partValue({...p,value:choice.value})
    b=messageE(g,x,b,w,choice.robust?'Fits the sampled range':'Changes the response',p.ref+' would change from '+partValue(p)+' to '+term+'. '+(choice.test.pass?'The preview fits the nominal comparison.':'At least one signal test fails in the preview.'),choice.robust?'ok':'warn')+18
    b=sectionE(g,x,b,w,'Before and after')
    const i=tones.indexOf(1000)
    const rows=[['DC',si(ref.dc[0],'V')+' → '+si(n.dc[0],'V')],['At 1 ms',si(ref.step[19],'V')+' → '+si(n.step[19],'V')],['1 kHz gain',ref.db[i].toFixed(2)+' → '+n.db[i].toFixed(2)+' dB'],['1 kHz phase',ref.phase[i].toFixed(1)+'° → '+n.phase[i].toFixed(1)+'°']]
    b=benchRowsE(g,x,b,w,rows)
    b=g.para(x,b+20,w,(result.usesReadings?'The preview uses the other recorded part values. ':'The preview uses design values for the other parts. ')+'Corner tests vary every passive part. Fit, ratings and safety remain unverified.',14,20,t.soft)+8
    buttonE(g,x,b,w,'e-keep','Keep a simulation copy','normal','branch','',52)
    return b+58
 })
}
