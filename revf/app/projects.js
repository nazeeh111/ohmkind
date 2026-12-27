// The starter gallery and the draft in progress use the real device models.
const showcaseF=new Map()
function thumbnailF(d){
 const key=stampF(d)
 if(showcaseF.has(key))return showcaseF.get(key)
 const result=motionF(d,presetTraceF(d,'hands',null,d.lanes.map(()=>1))).at(-1)
 if(showcaseF.size>=20)showcaseF.delete(showcaseF.keys().next().value)
 showcaseF.set(key,result)
 return result
}
function deviceTileF(g,x,y,w,h,d,key,caption,project=false){
 const t=toneF,compact=w<260,ph=compact?Math.min(w*.475,110):w*.475
 // Thumbnail art is descriptive. The whole tile is one target.
 g.rect(x,y,w,h,t.base,13,t.edge)
 const size=compact?ph/.475:w
 sceneF(g,d,thumbnailF(d),x+(w-size)/2,y,size,ph)
 const y0=y+ph+24
 g.label(x+13,y0,ellipsis(d.name,w-42,16,true),16,t.deep,600)
 g.icon('nextF',x+w-18,y0-5,15,t.teal)
 g.para(x+13,y0+23,w-24,caption,14,19,t.muted,project?4:3)
 g.hit(x,y,w,h,key,(project?'Return to ':'Start with ')+d.name+'. '+caption,13)
}
function previewIdeaF(g,x,y,w,f){
 const t=toneF
 try{
    const {device:d}=ideaF(f.idea),q=thumbnailF(d)
    const ratio=w*.475
    sceneF(g,d,q,x,y,w,ratio)
    y+=ratio+12
    y=titleBarF(g,x,y,w,'Rule preview',timeF(d.wait))
    return teeF(g,x,y,w,sentenceF(d),14,440,t.muted,6)
 }catch(err){
    const head=!f.idea.trim()?'Start with one change':'Still working on it?'
    const copy=!f.idea.trim()?'Try “Raise a flag when the water level is above 60%”.':err.message
    y=noteF(g,x,y,w,head,copy)+14
    return teeF(g,x,y,w,'Inputs can be soil, light, temperature, sound, motion, water level, a button or a door switch. Choose a flag, lamp, fan or chime.',14,400,t.muted,7)
 }
}
function newPageF(g,s,z,y){
 const f=s.e.product,t=toneF,wide=z.iw>=735,space=wide?Math.round(Math.min(z.iw*.41,470)):0
 const x=z.x,w=wide?z.iw-space-40:z.iw,top=y
 y=titleBarF(g,x,y,w,'What should it do?')
 y=teeF(g,x,y,w,'Describe what you want to sense and how your device should respond.',16,430,t.muted)+10
 g.field(x,y,w,95,'ideaF','Describe one or two inputs and an output, up to 200 characters',f.idea,'textarea')
 y+=106
 if(wide){
    const left=Math.max(w*.57,w-191)
    buttonF(g,x,y,left,'f-plan','Review idea','main','arrowF','Review the locally interpreted rule',52)
    buttonF(g,x+left+5,y,w-left-5,'f-page:open','Open a file','normal','folder','Start from a circuit or project file',52)
    y+=60
 }else{
    const lead=Math.round(w*.57)
    buttonF(g,x,y,lead,'f-plan','Review idea','main','arrowF','Review the locally interpreted rule',50)
    buttonF(g,x+lead+6,y,w-lead-6,'f-page:open','Open a file','normal',w>370?'folder':'','Open a file',50)
    y+=56
 }
 y=teeF(g,x,y,w,'Uses a small local vocabulary. Check the rule before keeping it. Your words stay here.',14,400,t.muted,5)
 if(wide)y=Math.max(y,previewIdeaF(g,x+z.iw-space,top,space,f))
 else{
    try{
       const d=ideaF(f.idea).device
       y=noteF(g,x,y+6,w,'Rule preview',sentenceF(d))
    }catch{y=teeF(g,x,y+8,w,'Try “Run the fan when it gets warm”. You can also start with an example.',14,430,t.muted,5)}
 }
 y=ruleLineF(g,x,y,z.iw,20)
 y=titleBarF(g,x,y,z.iw,'Start from an example','8 devices')+6
 const cols=z.iw>=1068?4:z.iw>=788?3:z.iw>=504?2:1,gap=16
 const cw=(z.iw-gap*(cols-1))/cols
 for(let i=0;i<presetsF.length;i+=cols){
    const group=presetsF.slice(i,i+cols)
    const lines=Math.max(...group.map(([,name,txt])=>wrap(txt,cw-28,14).length))
    const h=(cw<260?Math.min(cw*.475,110):cw*.475)+47+19*Math.min(3,lines)
    for(let [j,[id,name,txt]] of group.entries())deviceTileF(g,x+j*(cw+gap),y,cw,h,presetF(id),'f-seed:'+id,txt)
    y+=h+gap
 }
 return y
}
function openPageF(g,s,z,y){
 const f=s.e.product,t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Drop one file here')
    y=actionButtonF(g,x,y,w,'file-open','Choose a local file',f.text?'normal':'main','folder')+11
    y=teeF(g,x,y,w,f.filename?'Selected · '+f.filename.slice(0,64):'Or paste a design here',15,550,t.ink,4)+6
    g.field(x,y,w,186,'textF','Project, SPICE, lab file or proposed edit',f.text,'textarea')
    y+=203
    y=teeF(g,x,y,w,'Output node for a circuit (optional)',14,500,t.muted)+8
    g.field(x,y,w,46,'nodeF','Output node',f.node||'')
    return actionButtonF(g,x,y+59,w,'f-open','Review file','main','testsF')
 },(x,y,w)=>{
    const issues=s.alert?issuesE(f.text):[]
    if(issues.length){
       y=titleBarF(g,x,y,w,'Review these lines')
       for(let u of issues)y=teeF(g,x,y+9,w,'Line '+u.line+' · '+u.name+' · '+u.why,14,500,t.amber,6)
       y=ruleLineF(g,x,y,w)
    }
    if(!f.text){y=exampleFilesF(g,x,y,w);y=ruleLineF(g,x,y,w,10)}
    y=titleBarF(g,x,y,w,'Supported files')
    for(let [h,c] of [['Projects','Ohmkind project, shelf or proposal JSON, sensor CSV, BenchGuide workbooks, Studio projects and surveys.'],
       ['Circuits','LTspice .asc, linear SPICE, KiCad netlist exports and simple CircuitJS files. Use BenchGuide for VCD traces.'],
       ['Using a circuit in a device','One grounded 1 V source, one series resistor and one shunt capacitor. More complex linear circuits stay in Studio.']]){
       y=teeF(g,x,y,w,h,15,600)+3
       y=teeF(g,x,y,w,c,14,400,t.muted,7)+12
    }
    y=actionButtonF(g,x,y,w,'f-page:replay','CSV example and format','link','waveE')
    return actionButtonF(g,x,y,w,'f-walk:intake','Open in BenchGuide','link','pinF')
 })
}
function loadF(g,s,z,y){
 const f=s.e.product,p=f.offer,t=toneF
 if(!p)return noteF(g,z.x,y,z.iw,'Preview expired','Go back and open the file again.','bad')
 if(p.type==='shelf')return folderPreviewF(g,f,z,y,p.projects)
 if(p.type==='bench'){
    const obj=p.checked,u=obj?.state,work=u?.w
    const isProject=u&&['studio','test','build'].includes(u.page)
    return splitF(g,z,y,(x,y,w)=>{
       y=titleBarF(g,x,y,w,obj.type==='book'?'Learning workbook':isProject?'Circuit checked':'Studio data')
       y=teeF(g,x,y,w,obj.type==='book'?'Saved experiments and practice builds':isProject?work.d.name:'Inspect the original data in Studio.',18,600,t.deep)+16
       if(isProject){
          if(work.plan&&provePlan(work.d,work.plan.map))y=planPreviewF(g,u,x,y,w)
          y=statLineF(g,x,y,w,'Model parts',work.d.parts.length)
          y=statLineF(g,x,y,w,'Output',work.d.out)
          y=statLineF(g,x,y,w,'Planned nets',provePlan(work.d,work.plan.map)?'Equivalent':'Check the plan')
          y=statLineF(g,x,y,w,'Status',work.readOnly?'Record only':'Editable design')
          for(let part of work.d.parts)y=statLineF(g,x,y,w,part.ref,partValue(part))
       }
       return y
    },(x,y,w)=>{
       const survey=obj.type==='studio'&&work?.readOnly&&u.page!=='logic'
       if(survey)y=actionButtonF(g,x,y,w,'f-inspect-file','Inspect this record','main','scope')+7
       y=actionButtonF(g,x,y,w,'f-confirm','Review in BenchGuide',survey?'normal':'main','pinF')
       if(isProject&&validLabCircuitE(work.d)&&!work.readOnly){
          y=ruleLineF(g,x,y,w)
          y=titleBarF(g,x,y,w,'Or try the filter here')
          y=laneRowF(g,x,y,w,f)
          y=actionButtonF(g,x,y,w,'f-adapt:import','Compare with input '+addressF(f.lane),'normal','compareE')
       }
       return teeF(g,x,y+16,w,'BenchGuide handles full circuit and record review. Only compatible passive component values can transfer to a device.',14,420,t.muted,6)
    })
 }
 const d=p.doc?.device||p.device,preview=presetTraceF(d,'hands',null,d.lanes.map(()=>1))
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Proposed device')
    y=teeF(g,x,y,w,d.name,23,600,t.deep)+16
    const height=w*.475
    sceneF(g,d,preview[320],x,y,w,height)
    y=teeF(g,x,y+height+16,w,promiseF(d),17,500,t.deep)+10
    return teeF(g,x,y,w,sentenceF(d),15,430,t.muted)
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Check the details')
    for(let [i,l] of d.lanes.entries())y=statLineF(g,x,y,w,'Input '+addressF(i),describeLaneF(l))
    y=statLineF(g,x,y,w,'Hold time',timeF(d.wait))
    y=statLineF(g,x,y,w,'Output',outputsF[d.output].title)
    for(let msg of p.assumptions||['The saved settings will be restored. Run fresh checks after opening.'])y=teeF(g,x,y+9,w,msg,14,420,t.muted,7)
    y=actionButtonF(g,x,y+15,w,p.doc?'f-confirm':'f-create',p.doc?'Open project':'Make this device','main','tickF')
    return actionButtonF(g,x,y+6,w,'f-back','Go back','normal')
 })
}
function shelfF(g,s,z,y){
 const f=s.e.product,t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Current device','Revision '+f.rev)
    y=shelfPictureF(g,x,y,w,f.d,pointNowF(f),f.lane,'f-page:home','Resume at '+timeF(pointNowF(f).ms))
    y=ruleLineF(g,x,y,w)
    y=titleBarF(g,x,y,w,'Other projects in this session')
    if(!f.scratch.length)y=teeF(g,x,y,w,'Open another example or your own design. Your last eight projects stay here until you reload.',15,400,t.muted)+14
    for(let i=f.scratch.length-1;i>=0;i--){
       const item=f.scratch[i],p=item.doc,d=p.device
       y=shelfPictureF(g,x,y,w,d,item.poster||thumbnailF(d),item.lane,'f-swap:'+i,'Rev '+p.revision+' · '+timeF((item.at+1)*tickF))
       if(i)y=ruleLineF(g,x,y,w,8)
    }
    y=actionButtonF(g,x,y+12,w,'f-page:new','New device','main','plusF')
    return actionButtonF(g,x,y+5,w,'f-page:open','Open a saved file','normal','folder')
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Earlier revisions')
    if(!f.past.length)y=teeF(g,x,y,w,'Change the design to see its history. Keep up to 20 changes with this project.',14,400,t.muted)+18
    for(let i=f.past.length-1;i>=0;i--){
       const p=f.past[i]
       y=listChoiceF(g,x,y,w,'f-revert:'+i,'Compare with revision '+p.revision,'Before · '+p.why)
    }
    y=ruleLineF(g,x,y,w)
    y=titleBarF(g,x,y,w,'Keep your place')
    y=teeF(g,x,y,w,'The shelf clears on reload. Save a private copy with all projects, notes, sensor CSV data, paused views and practice layouts.',14,450,t.muted,7)+7
    y=actionButtonF(g,x,y,w,'f-save-shelf','Save the shelf','main','save')
    y=actionButtonF(g,x,y+6,w,'f-page:files','Save only this project','normal','folder')
    return teeF(g,x,y+9,w,'Save observations and repair traces separately. Reopening a project always requires new checks.',14,430,t.muted,6)
 })
}
function savePageF(g,s,z,y){
 const f=s.e.product,t=toneF,ready=checkedF(f)&&f.checked.pass
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Your working copy','Rev '+f.rev)
    y=teeF(g,x,y,w,f.d.name,20,600,t.deep)+7
    y=teeF(g,x,y,w,'Add a note for the next person, or yourself. This device, 20 earlier revisions, the custom test and your note travel together.',15,400,t.muted)+13
    g.field(x,y,w,120,'noteF','Project note up to 800 characters',f.note,'textarea')
    y=actionButtonF(g,x,y+131,w,'f-download:project','Save editable project','main','save')+5
    y=actionButtonF(g,x,y,w,'f-download:paper','Save printable record','normal','notesE')
    y=actionButtonF(g,x,y+4,w,'f-page:shelf','Save all projects and layouts','link','stackK')
    y=ruleLineF(g,x,y,w)
    y=titleBarF(g,x,y,w,'Share individual files')
    y=listChoiceF(g,x,y,w,'f-download:csv','Current signal trace','CSV with 400 sample times, ADC values and decisions.')
    y=listChoiceF(g,x,y,w,'f-download:bom','Passive parts list','CSV with pin maps, positions and illustrative costs.')
    y=listChoiceF(g,x,y,w,'f-download:code','Controller logic','C++17 header without hardware I/O.')
    return y
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Design archive')
    y=boardThumbnailF(g,f.d,boardForF(f),x,y,w)
    if(ready){
       y=noteF(g,x,y,w,'Draft ready for review','Simulated behavior, planned nets and routed geometry passed for revision '+f.rev+'. Check real parts and fabrication separately.','ok')+12
       y=actionButtonF(g,x,y,w,'f-download:zip','Download review ZIP','main','folder')
    }else{
       y=noteF(g,x,y,w,checkedF(f)?'Checks need attention':'Run the tests first','The archive needs current timing and layout checks. You can always save an editable project.',checkedF(f)?'bad':'plain')+12
       y=actionButtonF(g,x,y,w,'f-test','Check this revision','main','testsF')
    }
    y=teeF(g,x,y+16,w,'Includes KiCad board and schematic drafts, Gerber layers, drill data, dimensions, SPICE, parts, controller, test traces and a report.',15,400,t.muted,8)+12
    y=noteF(g,x,y,w,'Keep it unpowered','Only the passive card is laid out. Sensors, protection, power, processor and actuators are external. No factory or physical checks are complete.','bad')+14
    return listChoiceF(g,x,y,w,'f-page:lab','Looking for a bench record?','Save observations and lab work separately in BenchGuide.','pinF')
 })
}
function agentPageF(g,s,z,y){
 const f=s.e.product,t=toneF
 return splitF(g,z,y,(x,y,w)=>{
   y=titleBarF(g,x,y,w,'Ask for a second design')
   y=teeF(g,x,y,w,'A person or a model can propose a change without taking control of your project. Run a local test, then share only the brief you choose.',16,420,t.muted)+16
   y=noteF(g,x,y,w,'1   ·   Save a brief','It contains your current device, goals and any current test summary. It excludes your notes, project history and bench measurements.')+8
   y=actionButtonF(g,x,y,w,'f-download:brief','Save review brief','main','save')
   y=noteF(g,x,y+19,w,'2   ·   Open a proposal','Bring back a change file for this exact design and revision. The app simulates both versions. Old proposals and attempts to change the tests are rejected.')+8
   y=actionButtonF(g,x,y,w,'f-page:open','Open a proposal','normal','folder')
   return teeF(g,x,y+15,w,'3   ·   Compare the effects. Only you can keep a new revision. Test it again before exporting the PCB.',15,500,t.deep)
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Local by default')
    y=teeF(g,x,y,w,'No model is connected. The optional command-line tools and MCP server can simulate a suggestion from JSON with no cloud account or hardware access.',15,400,t.muted,8)+16
    y=noteF(g,x,y,w,'What can change?','Existing sensor thresholds, trigger direction, wait time, parts, logic and output. The app owns the checks. Data files cannot run commands.')+10
    return actionButtonF(g,x,y,w,'f-test','Check before sharing','normal','testsF')
 })
}
const destinationsF=[
 ['home','Try the device','homeG','play simulate waveform sensor levels input output flag light fan chime'],
 ['new','New device','plusF','start create example gallery idea template plant door motion temperature water soil'],
 ['open','Open a file','folder','file import netlist ltspice asc kicad spice project json circuitjs csv'],
 ['shelf','My projects','stackF','history versions recover previous session undo save all workspace shelf resume snapshot'],
 ['files','Save and export','save','download gerber project archive zip print parts bill materials bom files share'],
 ['rule','Edit a rule','ruleF','change sensor timing hold logic and or threshold actuator alarm'],
 ['circuit','Follow a signal','schematicF','diagram circuit schematic resistor capacitor resistance capacitance filter rc current voltage scope'],
 ['teach','Teach by example','pathK','teach examples train rule demonstrate truth table conditions input outputs and or'],
 ['experiment','What if?','forkG','compare changing a sensor at the cursor shortest hold input shadow timing change different outcome experiment'],
 ['probe','Probe lab','scope','loading measure source impedance reference probe calibration accuracy phase high z measurement scope'],
 ['receiver','Compare receivers','pcbF','buffer delay node high impedance receiver hidden error measurement loading phase'],
 ['stock','Compare parts I have','compareE','spares substitute replace compare parts drawer cutoff filter resistance capacitance frequency'],
 ['card','Lay out the PCB','pcbF','board route traces 3d lift copper pin header move layout footprints'],
 ['code','Read controller code','codeF','adc counts programming cpp c++ firmware controller'],
 ['check','Run tests','testsF','check compare pass failed variation timing tolerance simulation'],
 ['insight','Explain this moment','infoF','why trigger current timer digital reading time instant output'],
 ['timeline','Draw a test signal','liveG','pulse interval pattern custom behavior'],
 ['replay','Replay a sensor CSV','waveE','fit compare data want differences waveform recorded signals'],
 ['tune','Change test goals','clockF','exact milliseconds limits timing wait release deadline'],
 ['records','Compare bench records','scope','analog discovery 2 ad2 waveforms observed as built netlist measurement contact evidence compare recheck stale'],
 ['lab','BenchGuide and AD2','pinF','probe bench analog discovery ad2 waveforms impedance observations measured test repair'],
 ['practice','Build on a breadboard','cube','place pins insertion jumper socket hole assemble polarity how breadboard'],
 ['debug','Find and fix a fault','wrench','debug mistake poor contact wrong capacitor wiring fix repair short broken'],
 ['tester','Read a part','sliders','component tester identify resistance capacitance inductance rlc markings colour code'],
 ['labs','Learning labs','labF','lessons examples basics beginner experiment learn study'],
 ['studio','Advanced Studio','studio','advanced editor schematic systems logic analyzer trace vcd'],
 ['agent','Design review','agentF','review proposal agent mcp model assistant simulation'],
 ['help','Quick guide','helpE','keyboard shortcuts help tutorial beginner guide start']
]
function destIdF(key){return ['tester','studio','labs'].includes(key)?'f-walk:'+key:'f-page:'+key}
function matchesF(search){
 const words=(search||'').toLowerCase().replace(/[^a-z0-9+]+/g,' ').trim().split(' ').filter(word=>word&&!['how','can','do','i','to','the','an','a','my','show','me','and','with'].includes(word))
 if(!words.length)return destinationsF
 const rank=(q,kw)=>words.reduce((v,w)=>v+(q.toLowerCase().includes(w)?4:kw.includes(w)?1:0),0)
 return destinationsF.map(row=>({row,score:rank(row[1],row[3])})).filter(q=>q.score>0).sort((a,b)=>b.score-a.score).map(q=>q.row)
}
function pickerF(g,s,z,y){
 const f=s.e.product,t=toneF,found=matchesF(f.query)
 const hint='Search tools by name or task'
 y=teeF(g,z.x,y,z.iw,hint,15,540,t.deep)+3
 g.field(z.x,y,z.iw,49,'searchF',hint,f.query||'','text')
 y+=60
 y=titleBarF(g,z.x,y,z.iw,f.query?'Matches':'Where next?',f.query?found.length+(found.length===1?' tool':' tools'):'Ctrl / ⌘ K')
 if(!found.length){
    y=noteF(g,z.x,y,z.iw,'No tools found','Try “breadboard”, “signals”, “AD2” or “save”.')+8
    return actionButtonF(g,z.x,y,z.iw,'f-reset-query','Show all tools','normal')
 }
 const cols=z.iw>1100?3:z.iw>=615?2:1,step=(z.iw+22)/cols
 const n=Math.ceil(found.length/cols)
 for(let i=0;i<found.length;i++){
    const [key,title,icon]=found[i]
    const u=z.x+(i%cols)*step,v=y+Math.floor(i/cols)*55
    listChoiceF(g,u,v,step-22,destIdF(key),title,'',icon,!!f.query&&i===0)
    g.line(u+8,v+52,u+step-28,v+52,t.rule)
 }
 y+=55*n+11
 if(f.past.length)y=actionButtonF(g,z.x,y,z.iw,'f-undo','Undo last design edit','normal','undoF')
 return actionButtonF(g,z.x,y+9,z.iw,'reader',s.reader?'Show graphics':'Use text view','normal','textE')
}
function helpF(g,s,z,y){
 const t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Make a device react')
    for(let [hd,body] of [['1   Change the world','Tap a condition such as Dry or Damp. Select Play or drag along the signal plot. Tap the illustration to explain that instant.'],
      ['2   Make a rule','A trigger switches on at a limit. A smaller reset band prevents rapid changes near the limit. A wait can reject a quick disturbance.'],
      ['3   Follow the signal','The analog filter smooths each input. An ideal digital converter reads the voltage every 10 ms. The controller checks one or both inputs.'],
      ['4   Test and keep it','Test the disturbance, delay, turn-off time and draft geometry. Save your project before closing. Hardware always needs separate review.']]){
       y=noteF(g,x,y,w,hd,body)+10
    }
    return actionButtonF(g,x,y,w,'f-page:home','Try my device','main','deviceF')
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Keyboard and text')
    for(let [key,msg] of [['Tab','Next control'],['Enter','Activate'],['Arrows','Time or 3D view'],['Esc','Go back'],['Ctrl / ⌘ K','All tools'],['Ctrl / ⌘ S','Save project'],['Ctrl / ⌘ Z','Undo a design edit']])y=statLineF(g,x,y,w,key,msg)
    y=teeF(g,x,y+12,w,'Text view and reduced motion step between events. The project shelf lasts until the app closes or reloads. There is no background save.',14,400,t.muted)+16
    y=actionButtonF(g,x,y,w,'reader',s.reader?'Show graphics':'Try text view','normal','textE')
    y=actionButtonF(g,x,y,w,'f-page:lab','Explore BenchGuide','link','pinF')
    return actionButtonF(g,x,y,w,'f-page:welcome','Meet Ohmkind','link','deviceF')
 })
}
