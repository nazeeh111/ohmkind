// A short sensor change is a hypothesis, never a measured signal. Use the
// same source levels, ADC, loading, hysteresis and hold time as the designer.
// Each input row applies over the 10 ms interval ending at its timestamp.
const pulseStart=100,pulseMax=3000,pulseCount=400
function pulseRows(d,lane,ms){
 requireBG(Number.isInteger(lane)&&d.lanes[lane]&&Number.isInteger(ms)&&ms>=tickF&&ms<=pulseMax&&ms%tickF===0,
    'Choose a sensor and a length from 10 to 3000 ms in 10 ms steps.')
 // Serialize first so that keeping this stimulus as a test is exact.
 const rows=[csvColumnsF(d)]
 for(const [at,during] of [[10,false],[pulseStart+10,true],[pulseStart+ms+10,false]]){
   const drives=d.lanes.map((l,i)=>round(sourceF(l,i===lane?during:d.logic==='all'),9))
   rows.push([at,...drives].join(','))
 }
 return rows.join('\n')+'\n'
}
function pulseProbe(d,lane,ms){
 const csv=pulseRows(d,lane,ms),driver=parseDriveF(csv,d)
 const trace=replayF(d,driver).trace
 const first=trace.find(q=>q.on)
 return {csv,driver,trace,on:first?first.ms-pulseStart:null}
}
function pulseEdge(d,lane){
 // In this isolated passive input model the sampled step response is
 // monotone. Extending the active level cannot undo an earlier trigger.
 // The other input is held constant. The inclusive switch, the rule and
 // on-delay preserve that ordering. Do not apply this to other topologies.
 const fires=k=>pulseProbe(d,lane,k*tickF).on!==null
 let lo=0,hi=pulseMax/tickF
 if(!fires(hi))return null
 while(lo+1<hi){
    const m=(lo+hi)>>1
    if(fires(m))hi=m
    else lo=m
 }
 requireBG(fires(hi)&&(!lo||!fires(lo)),'The switching boundary changed. Restart the experiment.')
 return hi*tickF
}
function pulseResult(d,lane,ms,edge){
 const {csv,driver,trace,on}=pulseProbe(d,lane,ms)
 const gate=trace.find(q=>q.gates[lane]),start=trace.find(q=>q.met)
 const off=on==null?null:trace.find(q=>q.ms>on+pulseStart&&!q.on)
 const gateMs=gate?gate.ms-pulseStart:null,met=start?start.ms-pulseStart:null
 const held=Math.max(...trace.map(q=>q.held))
 const points=combinationsF(d)
 let peak=held
 const hits=points.slice(1).map(c=>{
    const t=simulationF(d,pulseCount,(i,j)=>driver.rows[j].input[i],c,true)
    for(const q of t)peak=Math.max(peak,q.held)
    const event=t.find(q=>q.on)
    return event?event.ms-pulseStart:null
 })
 const count=hits.filter(n=>n!=null).length
 return {csv,trace,on,gateMs,met,held,off:off?off.ms-pulseStart:null,hits,count,edge,lane,ms,peak,trips:on!=null||count>0}
}
function pulseActive(u){
 const f=product(u),p=u.pulse
 requireBG(u.modal==='pulse'&&p&&p.owner===f&&p.base===contextKey(f)&&!u.lab?.active&&
   !pendingEdit(u)&&inspect(f,u.build.wires).complete,'The circuit changed. Reopen the experiment from the current design.')
 return p
}
function pulseOffTest(p){
 const {ms,lane,csv}=p.v,d=p.owner.d
 const rows=csv.trimEnd().split('\n').map((s,i)=>s+(i?',0':',want'))
 return {name:'Ignore '+refLetter(lane)+' · '+inputsF[d.lanes[lane].id].short+' '+ms+' ms',
   csv:rows.join('\n')+'\n',limit:0,model:benchTestModel,inputs:d.lanes.map(l=>l.id)}
}
function pulseSaved(u,t){
 return u.tests.some(x=>x.csv===t.csv&&same(x.inputs,t.inputs))
}
function pulseAction(u,op,arg){
 const f=product(u),d=f.d
 if(op==='open'){
   requireBG(!u.lab?.active&&!pendingEdit(u),'Apply or discard the current edit first.')
   requireBG(inspect(f,u.build.wires).complete,'Finish the virtual wiring before testing the inputs.')
   const base=contextKey(f),old=u.pulse
   if(!old||old.owner!==f||old.base!==base||old.v.lane!==f.lane){
      const lane=f.lane,edge=pulseEdge(d,lane)
      u.pulse={owner:f,base,v:pulseResult(d,lane,d.noise,edge)}
   }
   u.running=false;u.modal='pulse';return
 }
 const p=pulseActive(u),{lane,ms,edge}=p.v
 if(op==='lane'){
   requireBG(/^[01]$/.test(arg)&&d.lanes[Number(arg)],'Choose an available input.')
   const i=Number(arg)
   p.v=pulseResult(d,i,ms,pulseEdge(d,i))
   return p.v
 }
 if(op==='test'){
    const t=pulseOffTest(p)
    requireBG(!pulseSaved(u,t),'This stay-off test is already saved.')
    const base=t.name
    for(let n=2;u.tests.some(x=>x.name.toLowerCase()===t.name.toLowerCase());n++)t.name=base+' ('+n+')'
    u.tests=validateTests([...u.tests,t])
    u.check=null
    u.notice=''
    return
 }
 if(op==='delay'){
    const t=pulseOffTest(p),wait=p.v.peak+tickF
    requireBG(pulseSaved(u,t)&&p.v.trips&&wait<=2000&&wait>d.wait,'Save a failing stay-off test with a feasible delay first.')
    const next={...d,wait}
    requireBG(scoreTest(next,t).pass,'This wait does not pass every tested setting.')
    requestTrial(u,next,'Wait '+wait+' ms to ignore this pulse','edit',
       'The saved pulse stays off in the nominal run and at each tested part tolerance. A longer wait may delay real events. Review timing and your other tests before applying.')
    u.page='Simulate';u.scope='logic';u.top=true
    return
 }
 if(op==='export')return {file:{filename:'benchguide-pulse-'+refLetter(lane)+'-'+ms+'ms.csv',mime:'text/csv',body:p.v.csv}}
 if(op==='build'||op==='schematic'){
    setCardPartF(f,'C'+(lane+1))
    if(op==='schematic'){showPage(u,'Schematic');pick(u,f.ref);return}
    stationFromDesign(u)
    const q=currentLab(u)
    if(!q.core.w.report&&!q.core.w.waitingE&&!q.core.w.conflict){
       q.tab='Assemble';q.strip=q.scene=q.core.probes=false
       const pins=pending(q.core.w)
       labFocus(q,pins.find(k=>pinName(k)==='C1')||pins[0]||'C1.1')
    }
    u.notice='Input '+refLetter(lane)+' uses local names R1 and C1 on this bench. The pulse was a simulation.'
    return
 }
 if(op==='inspect'){
    const {csv,on,met,gateMs}=p.v
    importData(u,csv,'Input '+refLetter(lane)+' · '+ms+' ms pulse.csv')
    u.imported.pulseIndex=(pulseStart+(on??met??gateMs??ms))/tickF-1
    return
 }
 const n=({less:ms-tickF,more:ms+tickF,noise:d.noise,short:edge==null?null:edge-tickF,edge,
    long:pulseMax,set:/^\d{2,4}$/.test(arg)?Number(arg):null})[op]
 p.v=pulseResult(d,lane,n,edge)
 return p.v
}
function pulseHeadline(d,v){
 const outcome=v.on==null?'stays off':'switches on'
 return outputName(d)+' command '+outcome
}
function pulseExplanation(d,v){
 const {lane:i,ms,gateMs:g,met,held,on}=v
 if(g==null)return 'The filtered voltage never reaches the trigger in these four seconds. The timer never starts.'
 if(met==null)return 'This sensor becomes active, but the other input has not met its condition at the same time.'
 if(on==null)return 'The rule holds for '+held+' ms. That’s '+(d.wait-held)+' ms short of the '+d.wait+' ms wait.'
 const tail=on>ms?' The filter keeps the rule true even after the input returns.':''
 return 'The rule becomes true '+met+' ms after the change. '+(d.wait?'The '+d.wait+' ms timer finishes at +'+on+' ms.':'There’s no wait, so the command starts immediately.')+tail
}
function pulseDescription(d,v){
 const l=d.lanes[v.lane],t=inputsF[l.id],a=unitF(l,sourceF(l,false)),b=unitF(l,sourceF(l,true))
 const other=d.lanes[1-v.lane]
 return t.short+' changes from '+a+' to '+b+' for '+v.ms+' ms.'+(other?' '+inputsF[other.id].short+' stays at '+unitF(other,sourceF(other,d.logic==='all'))+'.':'')
}
function pulseSpoken(d,v){
 return pulseDescription(d,v)+' '+pulseHeadline(d,v)+'. '+pulseExplanation(d,v)+' '+pulseSurprise(v)
}
function pulseChart(d,v,narrow){
 const {trace,lane:i,ms,gateMs,met,on,off}=v
 const w=narrow?320:572,h=narrow?206:193,g=new Canvas(w),l=d.lanes[i]
 const first=pulseStart/tickF-1
 const end=Math.min(3900,Math.ceil(Math.max(300,ms+100,(gateMs||0)+100,(met||0)+100,(off||on||0)+100)/100)*100)
 const x0=narrow?81:95,x1=w-15,x=t=>x0+(x1-x0)*t/end,y=n=>78-63*n
 const sample=t=>trace[first+t/tickF]
 const faint='#445861',ink='#d5e1e5',source='#a4bbd9',c=color(i)
 g.rect(0,0,w,h,'#0e161b',12)
 g.rect(x(0),11,x(ms)-x(0),h-43,'#263139',4)
 for(let k=0;k<5;k++){
    const time=k*end/4
    g.line(x(time),10,x(time),h-29,faint,.85,'3 4')
    if(!narrow||k%2===0)g.label(x(time),h-10,time+' ms',13,ink,530,k===4?'end':k?'middle':'start',true)
 }
 const axis=(label,b,tint)=>g.label(narrow?9:15,b,label,13,tint,585)
 axis('1 V',21,ink);axis('0 V',81,ink)
 const trigger=boundsF(l).start/4095
 g.line(x0,y(trigger),x1,y(trigger),'#a6b0bb',1.15,'5 5')
 g.line(x0,y(0),x1,y(0),faint,.7)
 const input=trace[first+1].drive[i],idle=trace[first].drive[i]
 g.path('M'+(x0-8)+' '+y(idle)+'H'+x0+'V'+y(input)+'H'+x(ms)+'V'+y(idle)+'H'+x1,source,1.7)
 let path=''
 for(let t=0;t<=end;t+=tickF)path+=(t?'L':'M')+round(x(t))+' '+round(y(sample(t).volts[i]))
 g.path(path,c,2.65)
 if(gateMs!=null)g.circle(x(gateMs),y(sample(gateMs).volts[i]),4,c,'#0e161b',1.4)
 for(const [j,label,tint,bit] of [[0,'Rule',ink,'met'],[1,'Command',orange,'on']]){
    const base=h-76+39*j,lv=t=>base-(sample(t)[bit]?21:0)
    axis(label,base-5,tint)
    g.line(x0,base,x1,base,faint,.7)
    let path='M'+x0+' '+lv(0)
    for(let t=tickF;t<=end;t+=tickF)if(lv(t)!==lv(t-tickF))path+='H'+x(t)+'V'+lv(t)
    g.path(path+'H'+x1,tint,2.45)
    const k=j?on:met
    if(k!=null)g.circle(x(k),lv(k),3.8,tint,'#0e161b',1.2)
 }
 return stage(g,w,h,'pulse')
}
function pulseControls(d,v){
 const {edge,ms}=v
 const option=(op,label,value)=>`<button class="dg-b dg-out" type="button" data-do="pulse:${op}" aria-pressed="${ms===value}">${esc(label)}<b>${value} ms</b></button>`
 return `<div class="pu-length">
   ${mini('pulse:less','minus','Shorten by 10 milliseconds','dg-out',ms<=10)}
   <b>${ms} ms</b>
   ${mini('pulse:more','plus','Extend by 10 milliseconds','dg-out',ms>=pulseMax)}
 </div><div class="pu-steps" role="group" aria-label="Pulse lengths">
  ${(d.noise!==edge&&d.noise!==edge-tickF)?option('noise','Short pulse',d.noise):''}
  ${edge!=null&&edge>tickF?option('short','Just short',edge-tickF):''}
  ${edge!=null?option('edge','First trigger',edge):option('long','Longest',pulseMax)}
 </div>`
}
function pulseSurprise(v){
 const flips=v.on==null?v.count:v.hits.length-v.count
 return flips?flips+' of '+v.hits.length+' tolerance combinations '+(v.on==null?'switch the command on.':'leave the command off.'):''
}
function pulseReadout(d,v,narrow){
 const risk=pulseSurprise(v)
 return `<div class="pu-status"><h3>${esc(pulseHeadline(d,v))}</h3><span>${v.on==null?'At design values':'At +'+v.on+' ms'}</span></div>
  <p>${esc(pulseDescription(d,v))}</p>
  ${risk?`<div class="pu-risk">${icon('warn',17)}<span>${esc(risk)}</span></div>`:''}
  <div class="pu-legend"><span>Sensor</span><span style="--lane:${color(v.lane)}">After filter</span><span>Threshold</span></div>
  <div class="pu-graph">${pulseChart(d,v,narrow)}</div>
  <p class="pu-why">${esc(pulseExplanation(d,v))}</p>`
}
function pulseWalk(u){
 const p=pulseActive(u),d=p.owner.d,v=p.v,{lane:i,edge,gateMs,held,ms}=v
 const l=d.lanes[i],one=i+1,recipe=pulseOffTest(p),saved=pulseSaved(u,recipe)
 const boundary=edge==null?'No tested length triggers the command in four seconds.':
    edge===10?'Even the shortest pulse produces an on command.':'Try '+(edge-tickF)+' ms, then '+edge+' ms. One more sample changes the command.'
 const endpoints=v.count+' of '+v.hits.length
 const stored=saved?(v.trips?'Saved test · Fails':'Saved test · Passes'):'Should the device ignore this?'
 const hint=!v.trips?'The command stays off for four seconds in all tested settings.':
    v.peak<2000?'A '+(v.peak+tickF)+' ms wait would outlast the longest hold in these tests. Check that useful events still get through.':
    'Even the longest allowed wait would let this pulse through at a tested setting.'
 return `<div class="pu-recipe">
   <h3>How it works</h3>
   <ol>
    <li><b>R${one} and C${one} smooth the input</b>
      <p>${si(l.r,'Ω')} and ${si(l.c*1e-9,'F')} slow the change. ${gateMs==null?'The controller never sees this input as active.':'The controller sees it as active after '+gateMs+' ms.'}</p></li>
    <li><b>${d.logic==='all'?'Both inputs must be active':d.logic==='any'?'Either input can start the timer':'The input starts the timer'}</b>
      <p>${esc(d.lanes.map(t=>describeLaneF(t,true)).join(d.logic==='any'?' or ':' and '))}. ${d.wait?'The rule must hold for '+d.wait+' ms.':'The command starts as soon as the rule is true.'}</p></li>
    <li><b>${edge==null?'No trigger found':edge+' ms triggers the command'}</b>
      <p>${esc(boundary)} ${pulseSurprise(v)?'That boundary is for the design values.':endpoints+' combinations switch on at '+ms+' ms.'}</p></li>
   </ol>
   <details><summary>What the simulation checks</summary>
    <p>Starting with the filters at rest, we hold the other input constant if there is one. After 100 ms we change the selected sensor, then return it to its starting value. Time on the chart starts at the change. The shaded area is the pulse.</p>
    <p>Voltages and commands are sampled every 10 ms. The dashed line marks the turn-on threshold. The filter must go back past a second threshold to release. The timer resets when the rule becomes false. High means active.</p>
    <p>The search covers 10 to 3000 ms in 10 ms steps, using the design values and modeled receiver. It checks for an on command within the four-second recording. Separately, the selected pulse is replayed at every combination of ±1% resistance and ±10% capacitance. This count is not a probability or a measurement.</p>
   </details>
 </div>
 <div class="pu-keep">
    <b class="${saved?(v.trips?'pu-miss':'pu-pass'):''}">${stored}</b>
    <p>${saved?hint:u.tests.length>=8?'All eight slots are full. Open Saved tests to review them.':'Add a test that requires the command to stay off for all four seconds, including after the pulse.'}</p>
    <div class="dg-actions">
      ${!saved&&u.tests.length<8?btn('pulse:test','Save stay-off test','plus','dg-out'):''}
      ${saved&&v.trips&&v.peak<2000?btn('pulse:delay','Preview '+(v.peak+tickF)+' ms wait','tune','dg-primary'):''}
      ${saved||u.tests.length>=8?btn('tests','Saved tests','check','dg-out'):''}
    </div>
 </div>`
}
function pulsePanel(u){
 const p=pulseActive(u),d=p.owner.d,v=p.v
 return `<div class="pu-grid">
  <div class="pu-play">
    <div class="pu-lanes" role="group" aria-label="Choose an input">${d.lanes.map((l,i)=>`<button class="dg-b dg-out" type="button" aria-pressed="${v.lane===i}" data-do="pulse:lane:${i}">${refLetter(i)} · ${esc(inputName(d,i))}</button>`).join('')}<span>Simulation</span></div>
    <div class="pu-dial">${pulseControls(d,v)}</div>
    <input class="pu-slider" data-range="pulse" type="range" min="10" max="3000" step="10" value="${v.ms}" aria-label="How long the sensor changes" aria-valuetext="${esc(pulseSpoken(d,v))}">
    <div class="pu-read">${pulseReadout(d,v,u.narrow)}</div>
    <div class="dg-actions pu-links">${btn('pulse:build','Build this input','grid','dg-primary')}${btn('pulse:schematic','See circuit','patch','dg-out')}${btn('pulse:inspect','Open in scope','graph','dg-light')}${mini('pulse:export','save','Save pulse input as CSV','dg-light')}</div>
  </div>
  <div class="pu-story">${pulseWalk(u)}</div>
 </div>`
}
