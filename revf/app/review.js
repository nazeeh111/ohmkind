// No eval, script loading, arbitrary object paths or command dispatch in these formats.
// An input may request bounded edits. Only local computation supplies the resulting evidence.
const proposalVersionF='Ohmkind-change-1',versionF='Ohmkind-project-1'
const controlsF=['hold','logic','output',...['A','B'].flatMap(z=>['side','threshold','ohms','nanofarads','polar'].map(u=>z+'.'+u))]
function ideaF(text){
 const s=cleanTextF(text.trim(),200,'the idea').toLowerCase()
 requireBG(!/\b(mains|medical|alarm system|heater|ignition|lithium|relay|battery|mains|mains-powered|charger|usb|240v|230v|120v|110v|inverter|fire|smoke|safety|bluetooth|wireless|wifi|wi-fi|internet|sms|email|cloud|camera|motor driver|robot|microphone input)\b/.test(s),
    'This local builder makes low-voltage simulations. Try a lamp, flag, silent chime or fan with one or two sensors.')
 const picks=[
   ['soil',/\b(soil|plants?|fern|moisture|dry|damp)\b/,'low',/\b(damp|wet|watered)\b/],
   ['light',/\b(dark|bright|brightness|light level|light sensor|light(?=\s+(?:(?:is|goes|falls|drops|rises)\s+)?(?:above|over|below|under|exceeds?|at least|at most|higher than|less than|greater than)\b)|daylight|night|sunlight|dusk|sunny|darkness)\b/,'low',/\b(bright|daylight|sunlight|sunny)\b/],
   ['heat',/\b(temperature|temp|cool|warm|hot|heat|cold|degrees)\b|°c\b/,'high',/\b(cool|cold)\b/],
   ['motion',/\b(motion|movement|presence|someone|moves?|moving|still)\b/,'high',/\b(no motion|still)\b/],
   ['door',/\b(door|lid|opened|closed|shut)\b/,'high',/\b(closed|shut)\b/],
   ['sound',/\b(sound|loud|quiet|noisy|noise level|volume)\b/,'high',/\bquiet\b/],
   ['level',/\b(water|tank|liquid|full)\b/,'high',/\b(empty|low)\b/],
   ['push',/\b(button|press|pressed|push)\b/,'high',/\b(released|release)\b/]
 ].map(([id,re,side,flip])=>({id,pos:s.search(re),side:flip.test(s)?(side==='low'?'high':'low'):side}))
   .filter(t=>t.pos>=0).sort((a,b)=>a.pos-b.pos)
 const requested=[['lamp',/\b(lamps?|leds?|light up|lights up|light on|illuminate|night light|light the)\b/],
   ['flag',/\b(flag|show|indicator|raise|tell|warn|signal|remind)\b/],['fan',/\b(fan|cooler|breeze)\b/],
   ['bell',/\b(bell|chime|ring|beep|buzzer)\b/]].filter(([name,re])=>re.test(s)).map(q=>q[0])
 if(requested.length>1&&requested.includes('flag')&&!/\bflag\b/.test(s))requested.splice(requested.indexOf('flag'),1)
 requireBG(picks.length>0&&picks.length<3,'Choose one or two inputs. Try “Raise a flag when soil is dry and it is bright”.')
 requireBG(requested.length<=1,'Choose one output per device. Use a lamp, flag, chime or fan.')
 const device=presetF(),assumptions=[]
 device.output=requested[0]||'lamp'
 if(!requested.length)assumptions.push('No output named. I used a lamp.')
 device.name=inputsF[picks[0].id].short+' '+outputsF[device.output].title.toLowerCase()
 device.logic=picks.length===1?'single':/\bor\b/.test(s)?'any':'all'
 if(picks.length===2&&!/\b(and|or|both|only|while)\b/.test(s))assumptions.push('Both inputs must be active. You can change this to either one.')
 const durations=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/g)]
 requireBG(durations.length<=1,'Give one hold time. Edit separate timing tests on the Checks page.')
 if(durations.length){
    device.wait=Math.round(Number(durations[0][1])*(durations[0][2][0]==='m'?1:1000)*1e6)/1e6
    requireBG(integerF(device.wait,0,2000)&&device.wait%10===0,'Try a hold of 0 to 2 seconds in 10 ms steps.')
    device.deadline=Math.max(device.deadline,device.wait+300)
 }else assumptions.push('I used a 150 ms wait to ignore quick flickers.')
 const limits=[...s.matchAll(/\b(above|over|below|under|exceeds?|at least|at most|higher than|less than|greater than)\s*(\d+(?:\.\d+)?)\s*(%|°\s*c|degrees?(?:\s+celsius)?|c\b)/g)]
 const lanes=picks.map(p=>laneF(p.id,p.side)),assigned=new Set()
 for(let row of limits){
    const heat=row[3]!=='%'
    const possible=picks.map((p,i)=>({i,p})).filter(({p})=>!inputsF[p.id].binary&&heat===(p.id==='heat'))
    // A limit must belong to a named input in this clause. Never borrow
    // a sensor from an earlier clause if a second subject is unrecognized.
    const clause=s.slice(0,row.index).split(/\b(?:and|or|while|but|when|if|then)\b|[,;]/).at(-1)
    const which=possible.filter(({p})=>p.pos<row.index&&p.pos>=row.index-clause.length).at(-1)
    requireBG(which&&!assigned.has(which.i),'Put the sensor before its threshold. For example, “soil below 30% and light above 50%”.')
    assigned.add(which.i)
    lanes[which.i].side=/below|under|less|most/.test(row[1])?'low':'high'
    lanes[which.i].trip=+row[2]
 }
 let leftover=s
 for(let m of [...durations,...limits])leftover=leftover.replace(m[0],' ')
 requireBG(!/\d/.test(leftover),'I could not place a number. Try “temperature above 28 °C for 200 ms”.')
 if(/\b(not|never|unless|except|toggle|latched|flash|blink|twice|times|count|latch|pulse|hour|minutes?|reverse)\b/.test(s))
    throw Error('Use one on/off rule with an optional wait. Counting and timed flashing need other controller logic.')
 device.lanes=lanes
 if(!assigned.size&&lanes.some(l=>!inputsF[l.id].binary))assumptions.push('The sensor limits are starting values. Edit them in Rule.')
 assumptions.push('Only the rule shown here is modeled. Check every condition before keeping it.')
 return {device:validDeviceF(device),assumptions}
}
function packetF(d,revision){
 return {revision,device:copyF(validDeviceF(d))}
}
function basisF(obj){
 checkKeysF(obj,['revision','device'],'design revision')
 requireBG(integerF(obj.revision,1,1e8),'Use a positive revision.')
 validDeviceF(obj.device)
 return obj
}
function differenceF(a,b){
 const changes=[]
 const compare=(label,x,y)=>{if(x!==y)changes.push({label,from:String(x),to:String(y)})}
 compare('Name',a.name,b.name)
 compare('Rule',a.logic,b.logic)
 compare('Output',outputsF[a.output].title,outputsF[b.output].title)
 for(const [key,name] of [['wait','Wait'],['noise','Ignore'],['deadline','Respond by'],['release','Turn off by']])compare(name,timeF(a[key]),timeF(b[key]))
 for(let i of [0,1]){
    const x=a.lanes[i],y=b.lanes[i]
    if(!x&&!y)continue
    const label='Input '+addressF(i)
    compare(label,x?describeLaneF(x):'Unused',y?describeLaneF(y):'Unused')
    compare('R'+(i+1),x?x.r+' Ω':'—',y?y.r+' Ω':'—')
    const cap=l=>l?l.c+' nF'+(l.polar?' +':' NP'):'—'
    compare('C'+(i+1),cap(x),cap(y))
 }
 compare('Card',a.size,b.size)
 for(const ref of new Set([...refsF(a),...refsF(b)])){
    const addr=(d,r)=>{const p=makeCardF(d).parts.find(q=>q.ref===r);return p?mmF(p.x)+', '+mmF(p.y)+' mm'+(p.locked?' fixed':''):'—'}
    compare(ref+' pin 1',addr(a,ref),addr(b,ref))
 }
 return changes
}
function makeProposalF(base,next,reason){
 basisF(base);validDeviceF(next)
 const edits=[],a=base.device
 function add(control,x,y){if(x!==y)edits.push({control,value:String(y)})}
 add('hold',a.wait,next.wait);add('logic',a.logic,next.logic);add('output',a.output,next.output)
 for(let [i,l] of next.lanes.entries()){
    const old=a.lanes[i]
    requireBG(old&&old.id===l.id,'Proposals can tune existing inputs only.')
    for(const [prop,key] of Object.entries({r:'ohms',c:'nanofarads',trip:'threshold',polar:'polar',side:'side'}))
        add(addressF(i)+'.'+key,old[prop],l[prop])
 }
 const change={format:proposalVersionF,base:copyF(base),reason,edits}
 requireBG(stampF(proposedF(base,change))===stampF(next),'Keep the same tests and physical layout in a tuning proposal.')
 return change
}
function proposedF(base,p){
 basisF(base)
 checkKeysF(p,['format','base','reason','edits'],'change proposal')
 requireBG(p.format===proposalVersionF&&stampF(basisF(p.base))===stampF(base),'This proposal was made for a different design or revision. Export a fresh brief.')
 cleanTextF(p.reason,300,'the reason')
 requireBG(Array.isArray(p.edits)&&p.edits.length>0&&p.edits.length<=controlsF.length,'Supply at least one change.')
 const next=copyF(base.device),touched=new Set()
 for(const row of p.edits){
    checkKeysF(row,['control','value'],'change')
    const {control,value}=row
    requireBG(controlsF.includes(control)&&!touched.has(control)&&typeof value==='string'&&value.length<=30,'Use distinct named controls with plain text values.')
    const number=()=>{requireBG(/^\d+(?:\.\d+)?$/.test(value),'Supply a positive decimal number in the stated unit.');return +value}
    touched.add(control)
    if(control==='hold')next.wait=number()
    else if(control==='logic')next.logic=value
    else if(control==='output')next.output=value
    else{
       const [z,k]=control.split('.'),l=next.lanes[z==='A'?0:1]
       requireBG(l,'The project has no second input.')
       if(k==='side')l.side=value
       else if(k==='polar'){
          requireBG(['true','false'].includes(value),'Set polarity explicitly.')
          l.polar=value==='true'
       }else l[{ohms:'r',nanofarads:'c',threshold:'trip'}[k]]=number()
    }
 }
 requireBG(stampF(base.device)!==stampF(validDeviceF(next)),'This proposal makes no changes.')
 return next
}
function projectF(f){
 return {format:versionF,...packetF(f.d,f.rev),pattern:[...f.pattern],history:copyF(f.past),note:f.note}
}
function validateBookF(p){
 checkKeysF(p,['format','revision','device','pattern','history','note'],'device file')
 requireBG(p.format===versionF&&integerF(p.revision,1,99999990),'Choose an Ohmkind project with a valid revision.')
 validPatternF(validDeviceF(p.device),p.pattern)
 requireBG(typeof p.note==='string'&&p.note.length<=800&&Array.isArray(p.history)&&p.history.length<=20,'Use a note up to 800 characters and up to 20 prior designs.')
 let previous=0
 for(let h of p.history){
    checkKeysF(h,['revision','device','pattern','why'],'saved revision')
    validPatternF(validDeviceF(h.device),h.pattern)
    cleanTextF(h.why,300,'the change label')
    requireBG(integerF(h.revision,previous+1,p.revision-1),'Check the order of the saved revisions.')
    previous=h.revision
 }
 return copyF(p)
}
function reviewF(d){
 const board=cardF(d),logic=verifyLogicF(d)
 const signals=d.lanes.map((l,i)=>{
    const m=parseBench(deckF(l),addressF(i)+' filter'),plan=makeProject(m)
    const same=provePlan(m,plan.plan.map)&&validLabCircuitE(m)
    return {lane:addressF(i),plan:plan.plan.map,equivalent:same}
 })
 const pass=board.passed&&logic.passed&&signals.every(t=>t.equivalent)
 return {design:stampF(d),board,logic,signals,pass,scope:'Simulation and draft geometry only. No hardware authorization.'}
}
function outcomeF(q){
 return {passed:q.pass,cases:q.logic.total,failed:q.logic.problems,delayMs:q.logic.delay,releaseMs:q.logic.drop,reason:failReasonF(q.logic),
   boardIssues:q.board.issues,copperMm:q.board.length,boardMm:[mmF(q.board.w),mmF(q.board.h)],estimateUSD:q.board.cost,passivePlans:q.signals}
}
function inspectProposalF(base,p){
 const next=proposedF(base,p)
 const original=reviewF(base.device),result=reviewF(next)
 return {baseline:outcomeF(original),candidate:outcomeF(result),differences:differenceF(base.device,next),
    accepted:false,hardware:false,authority:'Preview for a person to inspect. Simulation only.',proposal:copyF(p)}
}
