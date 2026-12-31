// A small, explicit local language. Text never becomes executable code.
// Route intent to the same view, reviewer and proposal engine as the buttons.
function say(u,text,actions=[]){
 u.chat=[...u.chat.slice(-29),{text,actions}]
 reveal(u);u.scrollLast=true
}
function ask(u,text){
 u.chat=[...u.chat.slice(-29),{text,me:true}]
 reveal(u);u.draft='';u.scrollLast=true
}
function showPage(u,name){
 requireBG(pages.includes(name),'Choose a stage.')
 u.page=name;u.running=false;u.modal='';u.drawer=false
 if(name!=='Board')u.lesson=null
 if(name!=='Board'&&u.panel==='paths')u.panel='inspect'
 if(!['Board','Schematic'].includes(name))u.cuPins=[]
 u.start='';if(!['Schematic','Board'].includes(name))u.focusNet=''
 u.shift=[0,0]
 if(name!=='Board'&&name!=='Schematic')u.tree=false
 if(name==='Brief'&&!u.brief)u.brief=copyF(product(u).d)
}
function showView(u,id){
 requireBG(views.includes(id),'Choose a board view.')
 showPage(u,'Board');u.view=id;u.recenter=true
 if(id==='copper'&&!u.trial&&!u.lesson)u.panel='paths'
 else if(u.panel==='paths')u.panel=u.cuPins.length?'inspect':'guide'
 if(!['copper','assembled','system'].includes(id))u.cuPins=[]
 if(!['assembled','exploded','copper'].includes(id))u.lesson=null
 if(['wires','breadboard'].includes(id))u.tree=false
 if(['assembled','case','exploded','copper'].includes(id))stateBG(product(u)).scene=id
}
function components(text,f){
 const d=copyF(f.d),used=new Set()
 let tail=text.toLowerCase().replaceAll('µ','u').replaceAll('μ','u').replaceAll('ω','ohm')
    .replace(/\b([rc])([12])\s*(?:to|=|:|at|is|with)?\s*(\d+(?:\.\d+)?|\.\d+)\s*(kohms?|k|ohms?|r|nf|uf|pf|mf|f)?\b/g,
       (_,kind,num,value,unit)=>{
          const ref=kind.toUpperCase()+num,l=d.lanes[num-1]
          requireBG(!used.has(ref)&&l,'Check which part you mean. Use each reference just once.')
          const map=kind==='r'?{kohm:1000,kohms:1000,k:1000,r:1,ohm:1,ohms:1}:{nf:1,uf:1000,pf:.001,mf:1e6}
          requireBG(Object.hasOwn(map,unit),'Include units, for example “R1 to 12 kΩ” or “C1 to 470 nF”.')
          used.add(ref);l[kind]=Number((+value*map[unit]).toPrecision(10))
          return ' '
       })
 tail=tail.replace(/\b(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/g,(_,n,unit)=>{
   requireBG(!used.has('wait'),'Choose a single hold time.')
   used.add('wait');d.wait=round(+n*(unit.startsWith('m')?1:1000),6)
   return ' '
 })
 if(!used.size)return null
 const extra=tail.replace(/\b(please|can|you|use|make|set|let|change|update|my|the|and|to|a|at|hold|for|delay|then|wait|of|with|time|ms|new|give|me|use|instead|adjust)\b|[.,;?!\s]/g,'')
 requireBG(!extra,'I can combine values and a wait, like “R1 15k and wait 180 ms”. Send other changes separately.')
 return validDeviceF(d)
}
function requestTrial(u,next,label,kind='edit',note=''){
 const f=product(u)
 validDeviceF(next)
 requireBG(kind==='brief'||!u.brief||same(u.brief,f.d),'Preview or reset the changes in Brief first.')
 requireBG(kind==='new'||!same(f.d,next),'That already matches this revision.')
 const now=boardForF(f),card=cardF(next),change=differenceF(f.d,next)
 const compatible=kind!=='new'&&next.lanes.length===f.d.lanes.length&&next.lanes.every((l,i)=>l.id===f.d.lanes[i].id)
 const replay=compatible&&f.csv?.want?replayF(next,f.csv):null
 const result=reviewF(next)
 const candidate=makeWorkF(next)
 if(compatible)stateBG(candidate).caseGap=stateBG(f).caseGap
 const fit=caseBG(candidate)
 if(kind!=='fit')stateBG(f).fit=null
 u.trial={base:contextKey(f),kind,next:copyF(next),label,note,card,replay,change,compatible,fit,
    rule:result.logic,plan:result.signals.every(x=>x.equivalent),savedLength:round(now.length-card.length,3),
    from:target(f)?.errors.length??null}
 reveal(u);u.scrollLast=true;u.modal='';u.pop='';u.running=false
}
function plainIdea(text){
 // Accept familiar room-temperature phrases only when their units make
 // the sensor explicit. Keep the original limits and safety checks.
 const source=cleanTextF(text.trim(),200,'the idea')
 requireBG(!/\b(turn|switch|keep|shut)\b[^,;]*\boff\b|\bturns off\b/i.test(source),'Describe when the output turns on. For example, “Run the fan above 28 °C”.')
 requireBG(!/\b(?:pump|sprinkler|servo|valve|motor|robot|high.voltage|arduino|esp32|multimeter|mains|outlet|socket|batter(?:y|ies)|medical|heaters?|chargers?)s?\b|\b\d+\s*(?:v|volts?)\b/i.test(source),
   'Try a lamp, fan, silent chime or flag. This simulator cannot build a power circuit or motor driver.')
 let s=source.replace(/\b(?:switch|turn|put)\s+(?:on\s+)?(?:a |the )?(?:lights?|bulbs?)\s*(?:on\b)?(?=\s*(?:if|when|once|in|after|as soon as)\b)/ig,'lamp ')
   .replace(/\b(?:a|the) (?:light|bulb) (when|if|once)\b/ig,'a lamp $1')
   .replace(/\b(?:outside|it|(?:the |my )?(?:room|bedroom|office|kitchen|air|house))\s+(?:gets?|is|goes|falls|drops|rises|climbs|reaches)\s+(?=(?:(?:to|above|over|under|below|at least|at most|higher than|less than|greater than)\s+)?\d+(?:[.]\d+)?\s*(?:°\s*C|C\b|degrees?\b))/ig,'temperature ')
   .replace(/\b(?:(?:temperature|temp)\s+)(?=\d+(?:[.]\d+)?\s*(?:°\s*C|C\b|degrees?\b))/ig,'temperature above ')
   .replace(/\b(?:temp|temperature)\s*(?:>|≥|<|≤)\s*(?=\d)/ig,t=>/</.test(t)||t.includes('≤')?'temperature below ':'temperature above ')
   .replace(/\b(?:motion is detected|someone walks in|somebody walks in|people walk by)\b/ig,'motion')
 if(!/\b(?:temperature|temp|cool|warm|hot|cold|heat)\b/i.test(s)){
    s=s.replace(/\b(above|over|under|below|at least|at most)\s+(\d+(?:[.]\d+)?\s*(?:°\s*c|c\b|degrees?\b))/i,'temperature $1 $2')
 }
 return ideaF(s.replace(/\s+/g,' ').trim())
}
function newIdea(u,text){
 const seed=plainIdea(text)
 requestTrial(u,seed.device,'Start '+seed.device.name,'new',seed.assumptions.filter(t=>!t.includes('Only the rule')).join(' ').replace('in Rule','in Brief'))
}
function projectSwitch(u,f,build,go='Board',view='system',settings={}){
 const s=u.s,old=product(u)
 requireBG(!s.live&&activeF(s),'Return to the simulator and disconnect the guide first.')
 const older=projectList(u,f)
 pauseF(old);s.e.product=f
 f.checked=null;stateBG(f);homeBG(f)
 s.alert=s.note=''
 Object.assign(u,fresh(s),{older,pad:u.pad,noKeys:u.noKeys,build:build||defaultBuild(f),page:go,view,layer:settings.layer||'both',tests:settings.tests||[]})
 showPage(u,go)
}
function applyTrial(u){
 const f=product(u),p=u.trial
 requireBG(p&&p.base===contextKey(f),'The design or target changed. Preview the change again.')
 requireBG(p.card.passed&&p.plan&&cardF(p.next).passed,'Resolve the layout or plan issues before applying.')
 if(p.kind==='new'){
    const next=makeWorkF(p.next)
    if(p.preset)exampleBG(next)
    const entry=u.chat.filter(q=>q.me).at(-1)
    projectSwitch(u,next)
    if(entry)u.chat=[entry]
    say(u,'Created '+next.d.name+'. The system shows the full signal path. Try an input or review the circuit.',[['Try the inputs','page:Simulate'],['Review brief','page:Brief']])
    return
 }
 if(p.kind==='fit'){
    requireBG(same(targetBG(f)?.proposal,p.next),'The fit changed. Run the comparison again.')
    keepMatchBG(f)
 }else requireBG(modelChangeF(f,p.next,p.label,p.pattern??null),'No change to apply.')
 synchronize(u)
 u.trial=null;u.brief=copyF(f.d)
 if(!p.compatible)showView(u,'wires')
 if(p.kind==='fit')u.top=true
 const bad=target(f)?.errors.length
 say(u,'Applied revision '+f.rev+'. '+(!p.compatible?'The sensor set changed. Reconnect the virtual leads.':bad!=null?(bad?'The signal now misses '+bad+' of 400 requested samples.':'All 400 requested samples match.'):'The circuit and controller now use these settings.')+' Run a fresh review before export.',
    !p.compatible?[['Connect the leads','view:wires']]:[['Check this revision','review'],['Undo change','undo']])
}
function matchTrial(u){
 const f=product(u)
 requireBG(f.csv?.want,'This project needs a four-second trace with a desired output. Import a CSV or create a goal in the timeline.')
 const errs=target(f).errors
 if(!errs.length){say(u,'Already on target at all 400 nominal samples. Check the tolerance cases before exporting.',[['Run the checks','review']]);return}
 const a=stateBG(f),tab=a.tab
 findMatchBG(f)
 a.tab=tab
 const match=targetBG(f)
 if(!match?.proposal){
   say(u,'The search did not find settings that pass every required corner. The design is unchanged. Inspect the mismatch or edit the timing goals.',[['Next difference','error'],['Timing goals','classic:tune']])
   return
 }
 requestTrial(u,match.proposal,'Match the requested timing','fit','This combination matches this recording across the modeled tolerance corners. Try a different recording before relying on it.')
 u.page='Simulate';u.scope='logic';u.top=true
}
function explain(u,ref){
 const f=product(u),b=boardForF(f),p=b.parts.find(q=>q.ref===ref)
 requireBG(p,'Choose a reference in this project.')
 setCardPartF(f,p.ref);u.picked=true;u.focusNet=''
 const l=f.d.lanes[p.i],q=pointNowF(f)
 const where=refLetter(p.i),summary=p.type==='resistor'?p.ref+' slows the current that charges C'+(p.i+1)+'. A larger resistance makes brief changes less likely to reach the controller.':
    p.type==='capacitor'?p.ref+' stores charge. A larger capacitance smooths spikes and delays real changes.'+(l.polar?' Its positive lead goes to '+p.pads[0].net+'. The striped negative lead goes to GND.':' This part is nonpolar.'):
    'Pin 1 on '+ref+' carries '+p.pads[0].net+'. Pin 2 is the shared signal return. '+(p.pads[0].net.endsWith('_IN')?'This is the sensor side.':'This is the controller side.')
 const tau=round(l.r*l.c/1e6,3)
 say(u,summary+' Input '+where+' has a nominal RC time of '+tau+' ms. The model reads '+q.volts[p.i].toFixed(3)+' V at '+q.ms+' ms.',[['Locate on PCB','view:assembled'],['See schematic','page:Schematic'],['Inspect '+ref,'part:'+ref]])
}
const hints=[['Edit R1','example:value'],['Match timing','fit'],['Try a new project','new']]
function talk(u,text){
 const f=product(u),raw=text.trim(),s=raw.toLowerCase()
 requireBG(raw&&raw.length<=240,'Type a short request or choose a suggestion.')
 ask(u,raw)
 if(u.trial&&!/^(?:cancel|dismiss|discard)$/.test(s)){
   say(u,'There is already a change to review. Apply or discard it first.');u.draft=raw;return
 }
 try{
    if(/^(?:cancel|dismiss|discard)$/.test(s)){action(u,'discard');return}
    if(/\b(mains|medical|charger|ignition|lithium|battery|inverter|relay|robot|solar|camera|raspberry|arduino|esp32|drone|wifi|wi-fi|wireless|bluetooth|sms|internet|motor|usb|heater|smoke|safety|fire)\b|\b\d+(\.\d+)?\s*volts?\b|\b\d+v\b/.test(s)){
       say(u,'That needs hardware or connectivity beyond this local model. I can simulate one or two inputs, passive filters and a lamp, chime, flag or fan. Nothing here drives a device.',[['See examples','new'],['Import a circuit','open']]);return
    }
    const ends=s.match(/^(?:trace|compare|probe|show)(?: the path)?(?: from| between)?\s+([rcj]\d+[.][12])\s+(?:to|and|→)\s+([rcj]\d+[.][12])[.?]?$/)
    if(ends){cuAction(u,'between',ends.slice(1).map(p=>p.toUpperCase()));return}
    const span=s.match(/^(?:probe|trace|show)(?: across| both pins of| the pins of)?\s+([rcj]\d+)[.?]?$/)
    if(span&&/^(?:probe|trace|show both|show the pins)/.test(s)){cuAction(u,'component',span[1].toUpperCase());return}
    if(/^(?:show |open )?(?:logic analyzer|logic analyser|logic trace|vcd|digital timing)\??$/.test(s)){
       traceAdjust(u,'project');return
    }
    if(/^(?:how (?:does (?:it|this|the timer|the circuit) work|long is long enough)|(?:try |test |show |open )?(?:a )?(?:short )?(?:pulse|flicker|pulse test))\??$/.test(s)){
       pulseAction(u,'open');return
    }
    if(/^(?:draw|sketch|draw a circuit|draw a schematic|sketch a circuit)$/.test(s)){u.modal='sketch';return}
    if(/^(?:help|what can you do|examples|commands)\??$/.test(s)){
       say(u,'Try “A fan when temperature is above 28 °C”, “C1 to 470 nF”, “wait 200 ms”, “move R1 right”, “why C2?” or “show costs”. I use local rules. You review every design change.',hints);return
    }
    if(/^((please |can you )?(fix|match|fit|tune|optimise|optimize).*(timing|output|goal|trace|target|delay)|match|tune|repair timing|fix it)\??$/.test(s)){matchTrial(u);return}
    if(/^(?:why\b.*\b(?:miss|failed?|wrong|late|early|mismatch)|why\??$|explain timing)/.test(s)&&target(f)?.errors.length){
       const j=target(f).errors[0],q=target(f).trace[j]
       const why=q.met?'See the filtered voltages and the '+f.d.wait+' ms timer together.':'The rule is false. The on-delay cannot change this sample.'
       say(u,'At '+q.ms+' ms the controller requests '+(q.on?'on':'off')+' but the target asks for '+(q.on?'off':'on')+'. '+why,[['Follow the signal','follow:miss'],['See that sample','error'],['Compare fixes','fit']]);return
    }
    if(/^(?:(?:please |open |show |the )*)(?:component tester|impedance|measure|test part|measure a part|rlc|sweep)(?: [rcl]\d+)?[.?]?$/.test(s)){
       say(u,'You can estimate a passive value on a simulated board. A record needs a calibrated sweep on that exact pair of pins.',[['Try the RC tester','lab:tester'],['Use this input','lab:design']]);return
    }
    const id=s.match(/\b([rcj]\d+)\b/)?.[1]?.toUpperCase()
    if(id&&/\b(what|why|role|locate|find|where|show|explain|inspect|highlight)\b/.test(s)){
       explain(u,id);return
    }
    const move=s.match(/^(?:please )?move ([rcj]\d+) (up|down|left|right)(?: (\d+) (?:steps?|cells?))?$/)
    if(move){
       const ref=move[1].toUpperCase(),[dx,dy]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[move[2]],n=+(move[3]||1)
       requireBG(refsF(f.d).includes(ref)&&integerF(n,1,16),'Use a part from the list and 1–16 steps.')
       requestTrial(u,shiftedF(f.d,ref,n*dx,n*dy),'Move '+ref+' '+move[2]);return
    }
    if(/\b(shorten|compact|optimise|optimize|autoroute|auto-route)\b.*\b(board|tracks?|copper|routes?|layout|pcb)\b/.test(s)){shorten(u);return}
    if(/^(\b(?:please|can you|open|go to|show me|show|view|see|review|switch to|let me see|the|my)\b\s*)*(the )?(schematic|circuit|case|housing|3d|pcb|board|system|connections|wiring|wires|copper|parts|bill of materials|bom|budget|price|costs?|code|output|simulation|simulate|waveform|signals?|export|release|files|test|brief|design|breadboard|ad2|bench|history)[.!?]?$/.test(s)||/^how much (does|will) (this|it) cost\??$/.test(s)){
       if(/ad2|bench/.test(s)){
          say(u,'Choose an existing inspection or copy the selected input into a separate bench. The copy keeps the circuit and layout. Measurements stay on their original board.',[['Open bench','lab:launch'],['Copy input '+refLetter(f.lane),'lab:design'],['Choose a survey','lab:open']]);return
       }
       if(/breadboard|code/.test(s)){
          say(u,'This opens a dedicated tool with the current project.',[[/code/.test(s)?'Controller code':'Open tool',/code/.test(s)?'code':/breadboard/.test(s)?'practice':'classic:lab']]);return
       }
       if(/\bhistory/.test(s)){u.modal='history';return}
       if(/\b(price|parts|bill|bom|budget|cost)/.test(s)){
          showPage(u,'Parts')
          const a=stock(f,u.build)
          say(u,dollars(a.total)+' for '+u.build.count+' filter '+(u.build.count===1?'card':'cards')+' with current estimates.'+(a.pcb===null?' Enter a bare PCB price to include it.':' Includes your PCB price.')+' External devices and labor are separate.',[['Edit prices','page:Parts']]);return
       }
       if(/\b(wir|connection)/.test(s))showView(u,'wires')
       else if(/housing|case/.test(s))showView(u,'case')
       else if(/copper/.test(s))showView(u,'copper')
       else if(/system/.test(s))showView(u,'system')
       else if(/\b(3d|board|pcb)/.test(s))showView(u,'assembled')
       else showPage(u,/schematic|circuit/.test(s)?'Schematic':/export|release|files/.test(s)?'Release':/brief|design/.test(s)?'Brief':'Simulate')
       say(u,'Opened '+(u.page==='Board'?viewName(u.view):u.page)+' for '+f.d.name+'.');return
    }
    if(/^(?:run|check|run the tests|check the design|run checks|test my board)$/.test(s)){showPage(u,'Release');const r=verify(u);say(u,r.pass?'This draft passed the applicable simulation checks.':'I found items to review. Open the failed checks for a next step.');return}
    if(/^(?:undo|redo|revert)$/.test(s)){undo(u,s==='redo');say(u,'Reopened the design as revision '+f.rev+'. Review checks need to run again.');return}
    const rename=raw.match(/^(?:rename|call) (?:it |this |project |my project )?(?:to )?(.+)$/i)
    if(rename){const d=copyF(f.d);d.name=rename[1];requestTrial(u,d,'Rename the design');return}
    const out=s.match(/^(?:please )?(?:switch|change|replace|use|make|turn on) (?:the |a |an |it |output |to |with |flag |lamp |fan |bell )*(lamp|led|chime|bell|fan|flag)(?: instead)?[.!]?$/)
    if(out){const next=copyF(f.d);next.output=({chime:'bell',led:'lamp'})[out[1]]||out[1];requestTrial(u,next,'Change the output');return}
    const add=s.match(/^(add|remove) (?:a |an |the )?([a-z ]+?)(?: sensor| switch)?[.!]?$/)
    if(add){
       const key=Object.keys(inputsF).find(k=>[k,inputsF[k].short.toLowerCase(),inputsF[k].title.toLowerCase()].includes(add[2]))
       requireBG(key,'Use a known input, such as light, motion, door or soil.')
       const next=copyF(f.d)
       if(add[1]==='add'){
          requireBG(next.lanes.length<2,'There are already two inputs. In Brief, choose which one to replace.')
          next.lanes.push(laneF(key));next.logic='all'
       }else{
          const i=next.lanes.findIndex(l=>l.id===key)
          requireBG(next.lanes.length===2&&i>=0,'Keep at least one input. Choose the one you want to remove.')
          next.lanes.splice(i,1);next.logic='single';next.moves={};next.locked=[]
       }
       requestTrial(u,next,'Change the inputs','edit','Review the updated rule. This resets the patch cords.');return
    }
    if(id||/^(?:please )?(?:change|wait|set|delay|hold|use|make|adjust)\b.*\b(?:delay|hold|ms|milliseconds?|seconds?)\b/.test(s)||/^(?:please )?(?:wait|hold|delay)\b/.test(s)){
       const d=components(raw,f)
       if(d){requestTrial(u,d,'Update the circuit');return}
    }
    newIdea(u,raw)
 }catch(err){say(u,err.message||'Try a named component or start with an example.',[['Show commands','commands'],['Build with menus','page:Brief']])}
}
function shorten(u){
 const f=product(u),next=autoCardF(f.d)
 if(same(next,f.d)){say(u,'The local search found no shorter valid route with the current locks. Copper length is '+boardForF(f).length+' mm.');return}
 requestTrial(u,next,'Shorten the copper','layout','Parts with locks stay in place. Check the new port positions before applying.')
}
function undo(u,redo){
 const f=product(u)
 revisionBG(f,redo);synchronize(u);u.trial=null;u.picked=false
 const t=target(f)
 const text=(redo?'Redone':'Undone')+' · revision '+f.rev+'. '+(t?'This design differs from the recording goal at '+t.errors.length+' of 400 samples. ':'')+'Run a fresh review before export.'
 if(u.chat.length){
    const prior=u.chat.at(-1)?.revision
    u.chat=[...u.chat.slice(-29,prior?-1:undefined),{revision:f.rev,text,actions:[['Check this revision','review']]}]
    u.scrollLast=true
 }else u.notice=text
}
