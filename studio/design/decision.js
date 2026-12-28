// Explain the active virtual controller. No board readings or permits.
// Moving the hold time does not affect the filters or the rule. Count
// disagreements for each delay by adding the samples lost at each step.
function delayStudy(d,trace,rows){
 const bins=new Int32Array(201)
 let initial=0,forced=0,firstForced=-1
 for(let j=0;j<trace.length;j++){
    const r=trace[j],wanted=rows[j].want
    if(+r.met!==wanted)initial++
    if(!r.met&&wanted){forced++;if(firstForced<0)firstForced=j}
    if(r.met&&r.held<2000)bins[r.held/tickF]+=wanted?1:-1
 }
 const counts=[initial]
 for(let i=0;i<200;i++)counts.push(counts[i]+bins[i])
 let best=d.wait/tickF
 for(let i=0;i<counts.length;i++){
    if(counts[i]<counts[best]||counts[i]===counts[best]&&Math.abs(i*tickF-d.wait)<Math.abs(best*tickF-d.wait))best=i
 }
 const wait=best*tickF
 const errors=[]
 for(let j=0;j<trace.length;j++)if(+(trace[j].met&&trace[j].held>=wait)!==rows[j].want)errors.push(j)
 return {counts,current:counts[d.wait/tickF],wait,errors,forced,firstForced}
}
function decisionAt(f,at=f.at){
 const trace=traceForF(f),d=f.d,q=trace[at]
 requireBG(Number.isInteger(at)&&q,'Choose an available sample.')
 const rows=f.mode==='recorded'&&f.csv?.want?f.csv.rows:null
 const goal=rows?!!rows[at].want:null
 const edge=rows?edgeNear(trace,rows,at):null
 const gates=d.lanes.map((l,i)=>{
    const bounds=boundsF(l),n=q.adc[i],active=q.gates[i]
    const memory=bounds.high?n<bounds.start&&n>bounds.stop:n>bounds.start&&n<bounds.stop
    const raw=clip(Math.round(q.drive[i]*4095),0,4095)
    const sourceTriggers=bounds.high?raw>=bounds.start:raw<=bounds.start
    const response=inputsF[l.id].binary?q.volts[i].toFixed(3)+' V':unitF(l,q.volts[i])
    return {active,memory,n,bounds,sourceTriggers,response,drive:q.drive[i],volts:q.volts[i],i,
       title:inputsF[l.id].title,value:unitF(l,q.drive[i]),when:describeLaneF(l,true)}
 })
 let began=at
 while(began>0&&trace[began-1].met===q.met)began--
 const multi=gates.length===2
 const rule=multi?(d.logic==='all'?'Both inputs':'At least one input'):'One input'
 const output=outputName(d)
 const diff=goal!==null&&goal!==q.on
 let title=output+' command '+(q.on?'on':'off')
 if(edge){
    const command=d.output==='flag'?(edge.on?'raise the flag':'lower the flag'):(edge.on?'turn on the ':'turn off the ')+output.toLowerCase()
    title='The controller asks to '+command+' '+Math.abs(edge.offset)+' ms '+(edge.offset>0?'late':'early')
 }
 else if(diff)title=goal?'The goal is on, the command is off':'The goal is off, the command is on'
 else if(q.met&&!q.on)title=(d.wait-q.held)+' ms left to wait'
 const beganMs=trace[began].ms
 const subject=multi?(d.logic==='all'?'Both inputs must be active.':'One active input is enough.'):'The input must be active.'
 let reason
 if(!q.met){
    const stopped=at>0&&trace[at-1].on
    reason=stopped?'The rule is no longer met. The command turns off immediately.':
     'The rule is false, so the controller resets its timer.'
    if(diff)reason+=' Changing the on-delay cannot keep the output on at this sample.'
    else reason=subject+' '+reason
 }else if(!d.wait)reason='The rule is met. With no delay, the controller switches on immediately.'
 else if(!q.on)reason=(q.held?'The rule has held for '+q.held+' ms.':'The rule just became true.')+' It must hold for '+d.wait+' ms before the command turns on.'
 else if(began>0)reason='The rule became true at '+beganMs+' ms. After the '+d.wait+' ms wait, the command switched on at '+(beganMs+d.wait)+' ms.'
 else reason='The rule is true. The '+d.wait+' ms wait is complete.'
 if(edge)reason+=' The goal changes at '+edge.target+' ms.'
 const events=[0]
 for(let j=1;j<trace.length;j++){
    const a=trace[j-1],b=trace[j]
    if(a.on!==b.on||a.met!==b.met||b.gates.some((g,i)=>g!==a.gates[i]||b.drive[i]!==a.drive[i])||
       rows&&rows[j].want!==rows[j-1].want)events.push(j)
 }
 if(events.at(-1)!==trace.length-1)events.push(trace.length-1)
 const study=rows?delayStudy(d,trace,rows):null
 return {q,d,trace,rows,at,edge,title,reason,rule,goal,diff,gates,events,study,
    prev:events.findLast(n=>n<at),next:events.find(n=>n>at)}
}
function decisionReport(u,ms=pointNowF(product(u)).ms){
 const f=product(u)
 requireBG(!u.lab?.active&&inspect(f,u.build.wires).complete,'Finish the virtual wiring before tracing the signal.')
 requireBG(Number.isSafeInteger(ms)&&ms>=tickF&&ms<=4000&&ms%tickF===0,'Choose a 10 ms sample from 10 to 4000 ms.')
 const v=decisionAt(f,ms/tickF-1),{q,goal,study:s}=v
 return {format:'BenchGuide-decision-1',simulation:true,physical:false,revision:f.rev,
   timeMs:q.ms,sampleMs:tickF,output:f.d.output,command:q.on,goal,matchesGoal:goal==null?null:!v.diff,
   title:v.title,reason:v.reason,sensors:v.gates.map(g=>({name:g.title,source:g.value,
     sourceV:g.drive,filteredV:g.volts,filteredValue:g.response,sourceTriggers:g.sourceTriggers,resistor:'R'+(g.i+1),capacitor:'C'+(g.i+1),
     rule:g.when,active:g.active,adc12:g.n,inSwitchingBand:g.memory,
     trigger:g.bounds.start,release:g.bounds.stop,activeHigh:g.bounds.high})),
   rule:f.d.logic,met:q.met,heldMs:q.held,waitMs:f.d.wait,
   delayOnly:s?{candidates:s.counts.length,originalMisses:s.current,bestWaitMs:s.wait,
     remainingMs:s.errors.map(j=>v.trace[j].ms),offWhenGoalOn:s.forced,
     firstOffWhenGoalOnMs:s.firstForced===-1?null:v.trace[s.firstForced].ms}:null}
}
function decisionGraph(v,small){
 const {trace,d,at,rows}=v
 const series=d.lanes.map((l,i)=>[inputsF[l.id].short,color(i),j=>trace[j].gates[i]])
 series.push(['Rule',light,j=>trace[j].met],['Command',orange,j=>trace[j].on])
 if(rows)series.push(['Goal','#a9caed',j=>!!rows[j].want])
 const w=small?316:676,x0=small?81:102,x1=w-(small?10:18),h=series.length*32+32,g=new Canvas(w)
 const span=small?32:52,lo=clip(at-span/2,0,trace.length-1-span),hi=lo+span
 const x=j=>x0+(j-lo)*(x1-x0)/span
 g.rect(0,0,w,h,'#10181c',11)
 for(let j=lo;j<=hi;j++){
    if(j<hi&&rows&&rows[j].want!==+trace[j].on)g.rect(x(j),6,x(j+1)-x(j),h-32,'#422f21')
    if((j-lo)%(span/4)===0)g.line(x(j),7,x(j),h-26,'#384750',.8,'3 4')
 }
 for(const i of [lo,(lo+hi)/2,hi])g.label(x(i),h-8,trace[i].ms+' ms',small?11:12,dim,490,i===lo?'start':i===hi?'end':'middle',true)
 for(const [n,[name,tint,get]] of series.entries()){
    const y=j=>n*32+(get(j)?10:28)
    g.label(small?10:16,23+n*32,name,small?12:13,tint,560)
    let path='M'+x(lo)+' '+y(lo)
    for(let j=lo+1;j<=hi;j++)if(get(j)!==get(j-1))path+='H'+x(j)+'V'+y(j)
    g.path(path+'H'+x(hi),tint,2)
 }
 g.line(x(at),5,x(at),h-25,'#fdf3da',1.3)
 series.forEach(([,c,get],i)=>g.circle(x(at),32*i+(get(at)?10:28),3.7,c,'#10181c',1.2))
 return stage(g,w,h,'logic-path')
}
function decisionGate(g){
 const {i,bounds:b,active,n}=g
 const turn=b.high?'≥ ':'≤ ',off=b.high?'≤ ':'≥ '
 const ref='C'+(i+1)
 return `<section class="ds-input">
   <div class="ds-ends"><b style="color:${color(i)}">${esc(g.title)}</b><span>${esc(g.value)}</span></div>
   <p>After the filter <b>${esc(g.response)}</b></p>
   <p>${esc(g.when)} · <strong>${active?'Active':'Inactive'}</strong></p>
   ${g.memory?'<small>The previous state holds inside the switching band.</small>':
     g.sourceTriggers!==active?'<small>The raw input and filtered signal are on different sides of the threshold.</small>':''}
   <small>${g.drive.toFixed(3)} V in → ${g.volts.toFixed(3)} V after R${i+1} and ${ref}</small>
   <details><summary>${g.memory?'Inside the switching band':'How the sensor is read'}</summary>
   <p>The controller reads ${n} out of 4095 after filtering. It activates at ${turn}${b.start} and releases at ${off}${b.stop}. Between these values it keeps its previous state to avoid flicker.</p></details>
   <button type="button" data-do="follow:part:${i}" class="ds-jump">Find ${ref} in the circuit ${icon('right',14)}</button>
 </section>`
}
function decisionStudy(u,v){
 const {study:s,d}=v
 if(!s||!s.current)return ''
 const canChange=s.wait!==d.wait,first=s.firstForced>=0?s.firstForced:s.errors[0]
 const outcome=canChange?
   'A '+s.wait+' ms wait reduces the differences from '+s.current+' to '+s.errors.length+' of 400 samples.':
   'The current wait already gives the fewest differences ('+s.current+' of 400).'
 const limit=s.forced?' The rule is false at '+v.trace[first].ms+' ms, when the goal is on. A timer alone cannot fix that.':''
 return `<div class="ds-study" role="group" tabindex="-1" aria-label="Try a timing change">${line('Could the timer fix it?','clock')}
   <p>${esc(outcome+limit)}</p>
   <div class="dg-actions">
    ${first!=null?btn('follow:remaining','Inspect '+v.trace[first].ms+' ms','aperture','dg-out',first===v.at):''}
    ${!pendingEdit(u)&&canChange?btn('follow:preview','Preview '+s.wait+' ms','tune','dg-out'):''}
    ${!pendingEdit(u)?btn('follow:fit','Compare a full fix','graph','dg-primary'):''}
   </div>
   <small>All 201 on-delays from 0 to 2,000 ms, with fixed parts on this recording. Nominal simulation only.</small>
 </div>`
}
function decisionPanel(u){
 const f=product(u),v=decisionAt(f),{at,q,d,goal}=v
 const shown=x=>x?'On':'Off'
 return `<div class="ds-head" role="group" tabindex="-1" aria-label="Controller decision">
   <div class="ds-ends"><b>${q.ms} ms</b><span>Command ${shown(q.on)}${goal==null?'':' · Goal '+shown(goal)}</span>${v.study?.current?btn('follow:study','Check timer','down','dg-out ds-link'):''}</div>
   <h3>${esc(v.title)}</h3><p>${esc(v.reason)}</p>
 </div>
 <div class="ds-time">
   ${decisionGraph(v,u.narrow)}
   <div class="ds-walk">
     ${mini('follow:back','left','Back 10 milliseconds','dg-out',!at)}
     ${btn('follow:prev','Earlier change','back','dg-out',v.prev==null)}
     <span class="dg-grow"></span>
     ${btn('follow:next','Next change','forward','dg-out',v.next==null)}
     ${mini('follow:step','right','Forward 10 milliseconds','dg-out',at===v.trace.length-1)}
   </div>
   <small>High means active. White marks this sample.${goal==null?'':' Amber marks differences.'}</small>
 </div>
 <div class="ds-inputs">${v.gates.map(decisionGate).join('')}</div>
 <div class="ds-timer">
    <div class="ds-ends"><b>${esc(v.rule)} needed</b><span>${q.met?'Rule met':'Rule unmet'}</span></div>
    <div class="ds-bar"><i style="width:${q.met?(d.wait?Math.min(100,100*q.held/d.wait):100):0}%"></i></div>
    <small>${!q.met?'Timer reset':q.held+' ms held'} · ${d.wait} ms required before switching on</small>
 </div>
 ${decisionStudy(u,v)}
 <div class="dg-actions">${btn('follow:sample','See this in simulation','graph','dg-out')}
 ${btn('follow:logic','Logic analyzer','graph','dg-light')}${btn('follow:report','Save explanation','save','dg-light')}</div>`
}
function followDecision(u,op,arg){
 const f=product(u)
 requireBG(!u.lab?.active&&inspect(f,u.build.wires).complete,'Finish the virtual wiring before tracing the signal.')
 u.running=false
 if(op==='open'||op==='miss'){
    if(op==='miss')action(u,'error')
    u.modal='decision';return
 }
 requireBG(u.modal==='decision','Open the signal explanation first.')
 const v=decisionAt(f)
 if(op==='report')return {file:{filename:'benchguide-decision.json',body:JSON.stringify(decisionReport(u),null,2)+'\n',mime:'application/json'}}
 if(op==='study'){requireBG(v.study?.current,'Choose a missed goal first.');u.jumpToTimer=true;return}
 if(op==='logic'){
    traceAdjust(u,'project');traceAdjust(u,'point',v.q.ms);return
 }
 if(op==='part'){
    const i=Number(arg)
    requireBG(v.gates[i],'Choose a sensor.')
    showPage(u,'Schematic');pick(u,'C'+(i+1));return
 }
 if(op==='sample'){
    showPage(u,'Simulate');u.top=true;return
 }
 if(op==='fit'||op==='preview'){
    requireBG(!pendingEdit(u)&&v.study?.current,'Finish any changes and choose a recording with a missed goal.')
    if(op==='fit'){u.modal='';return matchTrial(u)}
    const next={...f.d,wait:v.study.wait}
    const check=replayF(next,f.csv)
    requireBG(next.wait!==f.d.wait&&same(check.errors,v.study.errors),'The recording changed. Inspect it again.')
    requestTrial(u,next,'Try a '+next.wait+' ms wait','edit','Only the wait changes. Compare the preview with the goal and check all timing cases before export.')
    u.page='Simulate';u.scope='logic';u.top=true;return
 }
 const left=v.study?.firstForced
 const j=({step:v.at+1,back:v.at-1,next:v.next,prev:v.prev,remaining:left>=0?left:v.study?.errors[0]})[op]
 requireBG(Number.isInteger(j)&&v.trace[j],'No change in this direction.')
 u.sampleJump=op==='remaining'
 setAtF(f,j)
}
