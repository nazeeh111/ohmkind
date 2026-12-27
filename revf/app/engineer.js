function filterSketchF(g,x,y,w,d,i,r){
 const t=toneF,l=d.lanes[i],a=x+16,b=x+w-16,u=x+w*.36,v=x+w*.65,cy=y+98,ground=cy+96
 g.rect(x,y,w,236,t.wash,12)
 g.label(a,y+26,addressF(i)+' · '+inputsF[l.id].title,15,t.deep,600)
 g.label(b,y+26,'1 V scale',13,t.muted,500,'end')
 g.line(a+8,cy,b-8,cy,t.ink,2.2)
 g.line(a+8,ground,b-8,ground,t.ink,2.2)
 const half=Math.min(w*.106,50)
 g.rect(u-half,cy-11,half*2,22,'#fff5ce',3,t.ink,2.2)
 g.mid(u,cy-26,'R'+(i+1),14,t.ink,600,true)
 g.mid(u,cy+29,fmtRF(l.r),14,t.ink,500)
 g.line(v,cy,v,cy+39,t.ink,2.1)
 g.line(v,cy+47,v,ground,t.ink,2.1)
 g.circle(v,cy,4,t.ink);g.circle(v,ground,4,t.ink)
 for(let dy of [39,47])g.line(v-15,cy+dy,v+15,cy+dy,t.ink,3)
 if(l.polar)g.mid(v-13,cy+26,'+',15,t.amber,600)
 g.mid(v+25,cy+42,'C'+(i+1),13,t.ink,600,true)
 g.label(v-9,cy+76,fmtCF(l.c),14,t.ink,500,'end')
 for(let [n,dx,val,lab] of [[0,a+8,r.drive[i],'J'+(2*i+1)],[1,b-8,r.volts[i],'J'+(2*i+2)]]){
    const cap=n?'end':'start'
    g.label(n?b:a,cy-39,val.toFixed(3)+' V',w<342?12:14,n?t.teal:t.blue,550,cap,true)
    g.label(n?b:a,cy+23,lab,13,t.muted,600,cap,true)
    g.circle(dx,cy,6,t.base,n?t.teal:t.blue,2.8)
    g.circle(dx,ground,6,t.base,t.ink,2.5)
    g.label(n?b:a,ground+23,n?'To ADC':'From sensor',13,t.muted,500,cap)
 }
 g.mid(x+w/2,ground+19,'0 V',13,t.muted,550)
 return y+236
}
function circuitPageF(g,s,z,y){
 const f=s.e.product,d=f.d,i=f.lane,l=d.lanes[i],r=pointNowF(f),t=toneF
 const cut=1/(2*Math.PI*l.r*l.c*1e-9)
 return splitF(g,z,y,(x,y,w)=>{
   y=laneRowF(g,x,y,w,f)
   y=routeStripF(g,f,x,y,w)
   y=filterSketchF(g,x,y,w,d,i,r)+13
   y=titleBarF(g,x,y,w,'Signals',timeF(r.ms))
   y=darkTraceF(g,s,x,y,w)+10
   y=statLineF(g,x,y,w,'Ideal time constant',Number((l.r*l.c*1e-6).toPrecision(4))+' ms')
   y=statLineF(g,x,y,w,'Ideal cutoff',Number(cut.toPrecision(4))+' Hz')
   y=teeF(g,x,y+10,w,'The capacitor stores charge. A larger resistor or capacitor slows down the response. The horizontal dotted line shows this input’s threshold. The plot includes the input load.',14,420,t.muted,6)+8
   y=actionButtonF(g,x,y,w,'f-more',f.learn?'Hide calculation':'How is this calculated?','link','infoF')
   if(f.learn)y=noteF(g,x,y+8,w,'Model and limits','Ideal time constant = R × C. Cutoff = 1 / (2πRC). The trace uses a second pole from the 4.7 kΩ receiver, 1 GΩ input, 8 pF load and 1.8 pF stray. The virtual ADC is ideal. No physical performance is implied.')
   return y
 },(x,y,w)=>{
   y=titleBarF(g,x,y,w,'Try a part')
   y=stepperF(g,x,y,w,'R'+(i+1)+' · Resistance',fmtRF(l.r),l.r>1000?'f-ohms:-1':'',l.r<1e5?'f-ohms:1':'')
   y=stepperF(g,x,y,w,'C'+(i+1)+' · Capacitance',fmtCF(l.c),l.c>cStockF[0]?'f-cap:-1':'',l.c<cStockF.at(-1)?'f-cap:1':'')
   y=actionButtonF(g,x,y,w,'f-polar',l.polar?'Polarized · change':'Nonpolar · change','normal')
   y=teeF(g,x,y+6,w,l.polar?'Positive at the output. Negative to return. Check the real part separately.':'Either orientation in this model. Confirm the physical part.',14,430,t.muted)+8
   y=actionButtonF(g,x,y,w,'f-test','Test this circuit','main','testsF')
   y=actionButtonF(g,x,y+5,w,'f-page:stock','Compare parts I have','normal','compareE')
   y=actionButtonF(g,x,y+5,w,'f-page:probe','See how a probe affects it','normal','scope')
   y=ruleLineF(g,x,y,w)
   y=titleBarF(g,x,y,w,'Use this input')
   y=actionButtonF(g,x,y,w,'f-page:practice','Practice on a breadboard','normal','pinF')
   y=actionButtonF(g,x,y,w,'f-walk:to-card','Copy to BenchGuide','link','pinF')
   y=teeF(g,x,y+8,w,'Take just input '+addressF(i)+' to the virtual breadboard. The copy starts with no measurements. Your device stays here.',14,400,t.muted)+8
   y=actionButtonF(g,x,y,w,'f-page:card','See it on the PCB','link','pcbF')
   y=actionButtonF(g,x,y,w,'f-download:input','Save input as SPICE','link','save')
   if(s.e.used&&!s.w.readOnly&&validLabCircuitE(s.w.d))y=actionButtonF(g,x,y,w,'f-adapt:bench','Try the bench circuit','normal','compareE')
   return y
 })
}
function showLogicF(g,x,y,w,f){
 const t=toneF,d=f.d,r=pointNowF(f)
 const lines=['// Every 10 ms']
 for(let [i,l] of d.lanes.entries()){
    const b=boundsF(l),a=addressF(i)
    lines.push('if ('+a+' is inactive)', '  start at '+(b.high?'≥ ':'≤ ')+b.start,'else','  clear at '+(b.high?'≤ ':'≥ ')+b.stop)
 }
 lines.push('','ready = '+(d.logic==='single'?'A':d.logic==='all'?'A and B':'A or B'),'if ready for '+d.wait+' ms','  request '+outputsF[d.output].title.toLowerCase(),'else','  turn off')
 const h=36+lines.length*22
 g.rect(x,y,w,h,'#183e3a',12)
 for(let [i,text] of lines.entries()){
   g.label(x+16,y+28+22*i,String(i+1).padStart(2,'0'),12,'#abc9bc',500,'start',true)
   const value=text.trimStart(),indent=text.length-value.length
   g.label(x+51+indent*9,y+28+i*22,value,w>=355?15:13,i===0?'#b3d3c4':text.trim().startsWith('request')?'#ffca85':'#fff9e9',500,'start',true)
 }
 return y+h
}
function controllerPageF(g,s,z,y){
 const f=s.e.product,d=f.d,r=pointNowF(f),t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'The decision, step by step')
    y=showLogicF(g,x,y,w,f)+18
    y=teeF(g,x,y,w,'This is a readable sketch. The C++ file uses the same thresholds and wait counter. The first active sample starts the timer at zero.',14,420,t.muted,6)+12
    return actionButtonF(g,x,y,w,'f-download:code','Download controller.hpp','normal','codeF')
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'At this moment')
    y=laneRowF(g,x,y,w,f)
    y=routeStripF(g,f,x,y,w)
    for(let [i,l] of d.lanes.entries()){
       y=statLineF(g,x,y,w,addressF(i)+' · '+inputsF[l.id].short,unitF(l,r.drive[i])+'  /  '+r.adc[i]+' counts',i===f.lane?t.teal:t.ink)
       y=statLineF(g,x,y,w,'Condition',r.gates[i]?'True':'False')
    }
    y=statLineF(g,x,y,w,'Time held',timeF(r.held))
    y=statLineF(g,x,y,w,'Output',currentlyF(d,r))
    y=tabsBarF(g,x,y+9,w,[['f-next:back','Earlier','leftF'],['f-next:step','Later','arrowF']])+15
    y=actionButtonF(g,x,y,w,'f-page:rule','Edit rule','main','edit')
    y=ruleLineF(g,x,y,w)
    y=noteF(g,x,y,w,'Host logic only','This file takes numbers and returns a decision. It has no output pins or timer setup. The design archive includes a small C++17 test program.')
    return actionButtonF(g,x,y+8,w,'f-page:files','See project files','link','folder')
 })
}
function limitsF(g,s,z,y){
 const f=s.e.product,t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    for(let [k,label,range] of [['wait','Wait for a stable signal','0–2,000 ms'],['noise','Ignore a brief change','10–1,000 ms'],['deadline','Respond within','50–3,000 ms'],['release','Switch off within','50–1,500 ms']]){
       y=titleBarF(g,x,y,w,label,range)
       g.field(x,y,w,48,'x'+k,label+' in ms',f.fields[k],'number');y+=66
    }
    return actionButtonF(g,x,y,w,'f-apply','Use these goals','main','tickF')
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'All times in milliseconds')
    y=teeF(g,x,y,w,'One second is 1,000 ms. This controller looks every 10 ms. Use multiples of 10.',15,420,t.muted)+12
    y=noteF(g,x,y,w,'What counts as fast enough?','The response time includes both the filter delay and the controller wait. The clock starts when the virtual sensor changes.')
    return teeF(g,x,y+16,w,'Aim for a response deadline longer than the disturbance you want to ignore. Otherwise the device has to guess the future.',15,420,t.muted)
 })
}
function checksF(g,s,z,y){
 const f=s.e.product,d=f.d,t=toneF,q=checkedF(f)?f.checked:null,b=boardForF(f),v=q?.logic
 return splitF(g,z,y,(x,y,w)=>{
    if(!q){
       y=noteF(g,x,y,w,'This revision needs a test','The test will try sustained inputs, brief changes, passive part variation and the current board layout.')+18
    }else{
       y=noteF(g,x,y,w,q.pass?'Passed in simulation':'Review this revision',failReasonF(v),q.pass?'ok':'bad')+18
       if(v.first?.problem==='pulse')y=failureVisualF(g,x,y,w,d,null,v)+15
       if(!v.passed){
          if(d.noise>=d.deadline)y=noteF(g,x,y,w,'The tests overlap','The device cannot tell these signals apart before the deadline. Shorten the burst or allow a slower response.','bad')+14
          else y=actionButtonF(g,x,y,w,'f-suggest','Try a suggested change','main','compareE')+14
       }
       y=actionButtonF(g,x,y,w,'f-cases:first',v.first?'Replay this failure':'Explore individual tests','normal','playF')+16
       y=titleBarF(g,x,y,w,'Response checks',(v.total-v.problems)+' of '+v.total)
       for(let [title,collection] of [['Brief changes',v.cases.filter(p=>p.burst)],['Sustained signals',v.cases.filter(p=>!p.burst&&p.want)],['Inactive combinations',v.cases.filter(p=>!p.burst&&!p.want)]]){
          if(!collection.length)continue
          const n=collection.filter(q=>!q.problem).length
          y=statLineF(g,x,y,w,title,n+' / '+collection.length,n===collection.length?t.teal:t.amber)
       }
       y=statLineF(g,x,y,w,'First response',v.delay?(v.delay[0]===v.delay[1]?timeF(v.delay[0]):v.delay.join('–')+' ms'):'No event')
       y=statLineF(g,x,y,w,'Longest release',v.drop===null?'No event':timeF(v.drop))
       y=teeF(g,x,y+7,w,v.corners.length+' sets of component values, including nominal and every ±1% R and ±10% C corner. The tests sample a model. They do not prove all possible values or inputs.',14,400,t.muted,6)+17
       y=titleBarF(g,x,y,w,'Circuit and PCB')
       for(let item of q.signals)y=statLineF(g,x,y,w,'Input '+item.lane+' bench plan',item.equivalent?'Equivalent':'Check wiring')
       y=statLineF(g,x,y,w,'Routed connectivity',b.passed?'Matched':'Review')
       if(!b.passed)y=teeF(g,x,y+8,w,b.issues.join(' '),14,500,t.amber,10)+12
    }
    y=actionButtonF(g,x,y,w,'f-test',q?'Repeat all tests':'Run all tests',q?'normal':'main','testsF')
    if(q?.pass)y=actionButtonF(g,x,y+5,w,'f-page:files','Review and export','main','folder')
    return y
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Your goals')
    y=statLineF(g,x,y,w,'Wait',timeF(d.wait))
    y=statLineF(g,x,y,w,'Ignore',timeF(d.noise))
    y=statLineF(g,x,y,w,'Respond by',timeF(d.deadline))
    y=statLineF(g,x,y,w,'Release within',timeF(d.release))
    if(q){
       if(v.delay)y=actionButtonF(g,x,y+6,w,'f-cases:last','See the slowest response','normal','clockF')
       y=actionButtonF(g,x,y,w,'f-cases:pulse','Watch a short input','link','pulseG')
    }
    y=actionButtonF(g,x,y+8,w,'f-page:tune','Change goals','normal','clockF')
    y=ruleLineF(g,x,y,w)
    y=noteF(g,x,y,w,'Physical review still open','Check the sensor model, real parts, controller, power, protection, fit and fabrication rules before any build. Keep drafts unpowered.')
    y=actionButtonF(g,x,y+10,w,'f-page:timeline','Draw a separate test','link','edit')
    return actionButtonF(g,x,y,w,'f-page:lab','Check a bench record','link','pinF')
 })
}
function trialF(g,s,z,y){
 const f=s.e.product,q=f.change,t=toneF
 requireBG(q,'Start a new comparison.')
 const rows=q.delta
 return splitF(g,z,y,(x,y,w)=>{
    y=noteF(g,x,y,w,q.source==='proposal'?'External suggestion':'Proposed change',q.why)+17
    y=variantViewF(g,x,y,w,f.d,q.next)
    y=titleBarF(g,x,y,w,'What changes')
    for(let r of rows)y=statLineF(g,x,y,w,r.label,r.from+' → '+r.to)
    y=ruleLineF(g,x,y,w)
    y=titleBarF(g,x,y,w,'Simulated effect')
    if(q.a.logic.first?.problem==='pulse'||q.b.logic.first?.problem==='pulse')y=failureVisualF(g,x,y,w,f.d,q.next,q.a.logic.first?.problem==='pulse'?q.a.logic:q.b.logic)+12
    const results=[q.a,q.b]
    const timing=a=>a.logic.delay?a.logic.delay[1]+' ms':'None'
    for(let [key,fn] of [['Tests passed',z=>(z.logic.total-z.logic.problems)+'/'+z.logic.total],['Slowest response',timing],['Copper length',z=>z.board.length+' mm'],['Draft routes',z=>z.board.passed?'Connected':'Review']]){
       y=statLineF(g,x,y,w,key,results.map(fn).join(' → '))
    }
    return y
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'If you keep it')
    y=teeF(g,x,y,w,sentenceF(q.next),15,550,t.deep,7)+13
    y=noteF(g,x,y,w,q.b.pass?'Preview passed':'Preview needs attention',q.b.board.issues[0]||failReasonF(q.b.logic),q.b.pass?'ok':'bad')+12
    if(q.source!=='proposal'||q.b.pass)y=actionButtonF(g,x,y,w,'f-use','Keep as a new revision','main','tickF')
    y=actionButtonF(g,x,y+6,w,'f-back','Keep current version','normal')
    return teeF(g,x,y+15,w,'Your current design stays available in My projects. The new revision will need fresh tests. No hardware readings transfer.',14,400,t.muted)
 })
}
