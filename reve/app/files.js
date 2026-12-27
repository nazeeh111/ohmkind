// Explicit transfers keep an earlier project available. Imported files are never
// executed. A preview separates checking a file from switching workspaces.
function studioStateE(s){
 const {e,reader,live,...studio}=s
 return {...studio,live:false,playing:false,tourPlaying:false,camera:null}
}
function installStudioE(s,next){
 const e=s.e,reader=s.reader
 requireBG(!s.live,'Disconnect the guide before changing workspaces.')
 if(next)checkProjectFloorE(s,next)
 restoreViewE(s)
 if(next){
    const old=e.used?studioStateE(s):null
    for(const k of Object.keys(s))if(k!=='e')delete s[k]
    Object.assign(s,next,{reader,live:false})
    e.earlier=old
 }
 closeMenuE(s,true);e.used=true;e.active=false
 s.alert='';s.playing=false;s.tourPlaying=false
}
function copyStudioE(s){
 const l=currentE(s),u=restoreD(clone(exportD(l.s)))
 jump(u,'studio')
 u.note='You have a copy. Changes in Studio leave your lab intact.'
 installStudioE(s,u)
}
function importE(s){
 const e=s.e,text=e.input.trim()
 requireBG(text&&text.length<=8e6,'Choose a file or paste your design first.')
 const obj=text[0]==='{'?JSON.parse(text):null
 if(obj?.format==='BenchGuide-E-1'){
    const next=restoreE(obj)
    e.offer={type:'book',labs:next.e.labs,id:next.e.id}
    showMenuE(s,'restore')
    return
 }
 // A raw survey or feature-only file must stay bound to the correct Studio session.
 if(obj&&(obj.format==='BenchGuide-D-vision'||obj.port&&obj.samples)){
    requireBG(!e.used,'Open measurements in Studio using Import so earlier evidence can be checked.')
 }
 const u=initial()
 if(obj?.format==='BenchGuide-D-survey'){
    // Global Open can start an unrelated fixture. Only matching records can
    // carry an existing repair history or minimum revision into this project.
    const old=reportedE(s.w.waitingE?.prior||s.w)
    const same=old&&old.fixture===obj.raw?.fixture&&old.origin===obj.raw?.origin
    const base=same?s:{w:{readOnly:false},e:s.e}
    const w=importedSurvey(base,obj)
    enter(u,w)
 }else if(obj?.format==='BenchGuide-E-practice'){
    requireBG(obj.origin==='simulated'&&obj.physicalOutputs===false&&obj.project?.readOnly===false,'Choose a simulated repair trace.')
    const q=restoreD(obj.project)
    requireBG(q.w.observed?.every(r=>r.origin==='simulated')&&q.w.trace?.accepted,'This practice trace does not reproduce a verified repair.')
    Object.assign(u,q)
 }else openFileD(u,text,e.filename.slice(0,100)||'My circuit.cir',e.node||'')
 checkProjectFloorE(s,u,false)
 e.offer={type:'studio',state:u}
 showMenuE(s,'source')
}
function replaceLabsE(e,labs,id){
 const prior={labs:e.labs,id:e.id}
 e.labs=labs;e.id=id;e.backup=prior;e.token++
}
function fromStudioE(s){
 const e=s.e
 requireBG(!s.w.readOnly&&validLabCircuitE(s.w.d),'This lab needs an editable 1 V RC circuit.')
 e.active=true;s.playing=false;s.tourPlaying=false;e.offer={type:'design',design:s.w.d}
 closeMenuE(s,true);showMenuE(s,'adopt')
}
function fileActionE(s,key,v){
 const e=s.e,l=currentE(s)
 switch(key){
   case 'e-capture':keepE(l);s.note='Saved in this session. Download a workbook to keep it after closing.';break
   case 'e-recall':recallE(l,l.saved[+v]);changeTabE(s,'try');break
   case 'e-forget':{
     requireBG(l.saved[+v],'Choose a saved run.')
     l.removed={item:l.saved.splice(+v,1)[0],i:+v}
     break}
   case 'e-restore-note':requireBG(l.removed&&l.saved.length<12,'The notebook is full.')
     l.saved.splice(l.removed.i,0,l.removed.item);l.removed=null;break
   case 'e-download':return downloadE(s,v)
   case 'e-review':case 'e-return':
      requireBG(!s.live,'Disconnect the lights before returning to the labs.')
      s.playing=false;s.tourPlaying=false;e.active=true;closeMenuE(s,true)
      if(key==='e-review')startBenchE(s,null,s.w.report||s.w.waitingE?'evidence':'plan')
      break
   case 'e-studio':
     if(v==='copy')copyStudioE(s)
     else if(v==='prior'&&e.earlier)installStudioE(s,e.earlier)
     else if(v==='resume'&&e.used)installStudioE(s)
     else if(v==='import'&&e.offer?.type==='studio'){installStudioE(s,e.offer.state);e.offer=null;e.input=e.filename=''}
     else throw Error('Choose a Studio project.')
     break
   case 'e-tool':{
     requireBG(['draw','goals','editor','projects','commands','markings','sweep','logic','hardware','systems','challenge','probes'].includes(v),'Choose a Studio tool.')
     installStudioE(s)
     handle(s,'go:'+v)
     break}
   case 'e-adopt':fromStudioE(s);break
   case 'e-use':{
     const offer=e.offer,q=offer?.state
     requireBG(offer?.type==='design'||offer?.type==='studio'&&q.page==='studio'&&!q.w.readOnly,'Check a design first.')
     const d=offer.type==='design'?offer.design:q.w.d
     const next=labE(v,d)
     replaceLabsE(e,{...e.labs,[v]:next},v)
     closeMenuE(s,true);e.offer=null
     s.note='Opened your design as a new simulation. Undo the import from Save.'
     break}
   case 'e-open':importE(s);break
   case 'e-confirm':
      requireBG(e.offer?.type==='book','Choose a workbook first.')
      replaceLabsE(e,e.offer.labs,e.offer.id);e.offer=null;e.input=e.filename=''
      closeMenuE(s,true)
      s.note='Workbook opened. Run the checks again for a fresh result.'
      break
   case 'e-previous':
      requireBG(e.backup,'No earlier workbook is available.')
      replaceLabsE(e,e.backup.labs,e.backup.id);closeMenuE(s,true);break
   case 'e-reset':{
     const next=labE(l.id)
     replaceLabsE(e,{...e.labs,[l.id]:next},l.id);closeMenuE(s,true)
     s.note='Restored the original lab. Undo from Save.';break}
   default:throw Error('Choose a tool in this view.')
 }
}
function modelNoteE(l){
 const m=storiesE[l.id],r=partsE(l.s.w.d).r
 const common='Every reference test runs at the stated values and at four combinations of ±1% resistance and ±5% capacitance. Values between those samples can behave differently. The receiver adds 1.8 pF at each signal strip and 4.7 kΩ in series with 1 GΩ in parallel with 8 pF.'
 if(m.plant){
    const p=parseProgram(l.s.rule)
    return 'The sensor feeds the '+partValue(r)+' filter. A 12-bit, 3.3 V virtual input averages three readings every '+timeE(l.id,m.dt)+'. Two consecutive averages at or above '+p.above+' V turn the output on. Two at or below '+p.below+' V turn it off. The high load scales input by 1.25. '+common
 }
 return 'Read every '+timeE(l.id,m.dt)+'. The virtual switch turns on at 0.60 V and off at 0.40 V. '+(l.id==='lamp'?'Both inputs begin at 0.20 s. The quick one ends at 0.45 s.':'A valid point needs one rise within 3.5 ms of each press and a reset after release. ')+common
}
function optionListE(g,x,y,w,options){
 const t=inkE
 for(let [id,title,desc,icon] of options){
    const avail=w-73
    const h=44+wrap(desc,avail-4,14).length*20+12
    g.line(x,y,x+w,y,t.line)
    g.icon(icon,x+18,y+27,20,t.green)
    g.label(x+42,y+30,ellipsis(title,avail,15,true),15,t.ink,600)
    g.para(x+42,y+53,avail,desc,14,20,t.soft)
    g.icon('right',x+w-12,y+h/2,17,t.soft)
    g.hit(x,y,w,h,id,title+'. '+desc)
    y+=h
 }
 return y
}
function columnsE(g,f,y,left,right){
 const a=left(f.x,y,f.split),b=right(f.rx,f.r?y:a+26,f.rw)
 dividerE(g,f,y,Math.max(a,b))
 return Math.max(a,b)
}
function makeTestE(g,s,f,y){
 const l=currentE(s),m=storiesE[l.id],d=s.e.draft,t=inkE
 const alt={...l,...d,trial:2},row=sampleE(alt)
 const intro=m.plant?'Choose a workload. Watch the controller respond to the new demand.':'Each block is '+timeE(l.id,lengthE(l)/16)+'. Tap a block to switch it between '+m.custom.toLowerCase()+' and '+m.other.toLowerCase()+'. Time runs left to right, row by row.'
 return columnsE(g,f,y,(x,b,w)=>{
   b=g.para(x,b+11,w,intro,15,22,t.ink)+9
   if(m.plant){
      b=rowE(g,x,b,w,[['e-stress:0.75','75%'],['e-stress:1','100%'],['e-stress:1.25','125%']],'e-stress:'+d.stress)
   }else{
      const cols=w<440?4:8,h=56,ww=(w+6)/cols
      for(let i=0;i<16;i++){
         const a=x+i%cols*ww,c=b+Math.floor(i/cols)*h,high=d.bits[i]==='1',fg=high?t.white:t.ink
         g.rect(a,c,ww-6,h-6,high?t.green:t.pale,8,high?t.green:t.edge)
         g.mid(a+(ww-6)/2,c+14,i+1,12,fg,500,true)
         g.mid(a+(ww-6)/2,c+33,high?m.custom:m.other,ww<65?12:13,fg,600)
         g.hit(a,c,ww-6,h-6,'e-bit:'+i,'From '+timeE(l.id,i*lengthE(l)/16)+', '+(high?m.custom:m.other))
         pressE(g,high)
      }
      b+=16/cols*h
      b=rowE(g,x,b,w,[['e-pattern:empty','All '+m.other.toLowerCase()],['e-pattern:full','All '+m.custom.toLowerCase()],['e-pattern:start','Restore']],null,'normal')
   }
   g.label(x,b+34,'Preview',16,t.ink,600)
   b=timelineE(g,s,alt,x,b+53,w,true)
   return b
 },(x,b,w)=>{
   const h=clip(w/2.4,136,265)
   illustrationE(g,alt,row,x,b,w,h)
   b=g.para(x,b+h+27,w,readingE(alt,row),14,21,t.ink)+15
   b=messageE(g,x,b,w,'Your own experiment','This input changes the preview and the exported trace. Your two reference tests stay the same.')+12
   buttonE(g,x,b,w,'e-custom','Use my test','main','check','',53)
   return b+57
 })
}
function comparePageE(g,l,f,y){
 const t=inkE,m=storiesE[l.id],rows=compareE(l),ok=rows.find(q=>q.pass)
 return columnsE(g,f,y,(x,b,w)=>{
    b=g.para(x,b+12,w,'See both reference conditions at each setting. Choose a row to try it in the experiment.',15,22,t.ink)+14
    for(const [i,r] of rows.entries()){
       const chosen=Math.abs(r.value-valueE(l))<1e-8,c=r.pass?t.green:t.ink
       g.line(x,b,x+w,b,t.line)
       g.label(x+6,b+27,settingE(l,r.value),16,c,600)
       if(chosen)g.icon('checkD',x+99,b+21,16,t.green)
       g.label(x+w-31,b+26,r.hits+'/10 '+(r.pass?'passed':'runs'),14,r.pass?t.green:t.soft,550,'end')
       g.icon('right',x+w-10,b+22,16,t.soft)
       const details=r.trials.slice(0,2).map((a,i)=>m.tests[i]+' · '+statsE(l,a))
       let end=b+53
       for(const text of details)end=g.para(x+6,end,w-14,text,14,21,t.soft)
       g.hit(x,b,w,end-b,'e-set:'+i,'Try '+settingE(l,r.value)+'. '+details.join('. ')+'. '+r.hits+' of ten runs passed.')
       pressE(g,chosen)
       b=end
    }
    return b
 },(x,b,w)=>{
    b=messageE(g,x,b,w,ok?'One setting that works':'Try a wider range',ok?settingE(l,ok.value)+' passed the two reference tests, including the four tolerance combinations.':'None of the four choices passed every test. Studio can change the resistor or capacitor beyond these choices.',ok?'ok':'warn')+24
    b=g.para(x,b,w,'The two readings in each row use the nominal parts. The score also counts tests with slightly smaller and larger parts.',14,21,t.soft)+12
    buttonE(g,x,b,w,'e-menu:logic','Where the numbers come from','normal','graph')
    buttonE(g,x,b+50,w,'e-menu:targets','Try my own limits','link','sliders')
    return b+98
 })
}
function detailsPageE(g,l,f,y){
 const m=storiesE[l.id],r=scanE(l),t=inkE
 return columnsE(g,f,y,(x,b,w)=>{
    b=sectionE(g,x,b,w,'Both conditions',r.hits+'/10 passed')
    b=g.para(x,b+12,w,'For each test the first row uses the stated part values. The next four vary the resistor by 1% and the capacitor by 5%.',14,20,t.soft)+6
    for(let i=0;i<2;i++){
       g.label(x,b+25,m.tests[i],15,t.ink,600)
       b+=44
       for(const q of r.trials.filter(v=>v.test===i)){
          const label=[q.rm,q.cm].map((a,j)=>(j?'C ':'R ')+(a===0?'0':a>0?'+':'−')).join('   ')
          g.line(x,b,x+w,b,t.line)
          g.label(x,b+22,label,13,t.soft,500,'start',true)
          const end=g.para(x+93,b+22,w-123,statsE(l,q),14,20,t.ink)
          g.icon(q.pass?'checkD':'warning',x+w-12,b+17,17,q.pass?t.green:t.amber)
          b=end+1
       }
    }
    return b
 },(x,b,w)=>{
   b=sectionE(g,x,b,w,'How the test works')
   for(const text of [...m.targets,modelNoteE(l),'All actuators are virtual. The switch reads a buffered signal. No drive circuit, sensor errors or electrical safety are demonstrated.']){
      b=g.para(x,b+12,w,text,14,21,t.ink)+7
   }
   buttonE(g,x,b,w,'e-download:paper','Save results','main','save','Download results as a print-ready HTML file',52)
   return b+60
 })
}
function notesPageE(g,s,f,y){
 const l=currentE(s),m=storiesE[l.id],t=inkE
 return columnsE(g,f,y,(x,b,w)=>{
    b=sectionE(g,x,b,w,m.name,settingE(l))
    b=g.para(x,b+13,w,(m.tests[l.trial]||'Custom')+' · '+readingE(l),14,20,t.soft)+11
    g.field(x,b,w,108,'memo','What did you expect? What changed?',l.note,'textarea')
    b+=120
    buttonE(g,x,b,Math.min(w,228),'e-capture','Keep this run','main','notesE','Save the current settings, time and note in this session',51)
    b+=75
    b=sectionE(g,x,b,w,'Saved runs',l.saved.length+' / 12')
    if(!l.saved.length)b=g.para(x,b+12,w,'Keep a prediction before you change a setting. You can return to this instant later.',14,20,t.soft)+9
    for(const [i,q] of l.saved.entries()){
       g.line(x,b,x+w,b,t.line)
       b=g.para(x,b+24,w,settingE(l,q.setting)+' · '+(m.tests[q.trial]||'Custom')+' · '+timeE(l.id,q.at*lengthE(l)),15,21,t.ink,3,550)
       if(q.note)b=g.para(x,b+4,w,q.note,14,20,t.soft,32)
       b=rowE(g,x,b,w,[['e-recall:'+i,'Return to run','history'],['e-forget:'+i,'Remove','minus']],null,'link')+10
    }
    if(l.removed&&l.saved.length<12){buttonE(g,x,b,184,'e-restore-note','Undo removal','normal','undo');b+=49}
    return b
 },(x,b,w)=>{
   b=messageE(g,x,b,w,'Keep a copy','Runs stay here until you close or reload the app. Download the workbook to keep all your labs and notes.')+14
   return optionListE(g,x,b,w,[['e-download:book','Download workbook','Open it later in BenchGuide.','save'],['e-download:paper','Print or share','Save an offline page with your notes, chart, board and reference tests.','book'],['e-download:trace','Save the trace','CSV of every sample in this scene.','scope']])
 })
}
function menuE(g,s,f,y){
 const e=s.e,l=currentE(s),m=storiesE[l.id],t=inkE
 if(e.menu==='bench')return benchViewE(g,s,f,y)
 if(e.menu==='moment')return momentPageE(g,s,f,y)
 if(e.menu==='targets')return targetsPageE(g,s,f,y)
 if(e.menu==='input')return makeTestE(g,s,f,y)
 if(e.menu==='compare')return comparePageE(g,l,f,y)
 if(e.menu==='logic')return detailsPageE(g,l,f,y)
 if(e.menu==='notes')return notesPageE(g,s,f,y)
 const menus=idsE.map(id=>['e-lab:'+id,storiesE[id].name,storiesE[id].app,storiesE[id].icon])
 const actionList=(entries,second)=>columnsE(g,f,y,(x,b,w)=>optionListE(g,x,b,w,entries),(x,b,w)=>optionListE(g,x,b,w,second))
 switch(e.menu){
   case 'menu':return actionList(menus,[
     ['e-menu:bench','Bench & AD2','Review a board and its evidence.','probe'],
     ['e-menu:notes','Lab notebook','Save predictions and revisit runs.','notesE'],
     ['e-menu:make','New design','Draw, open an example or start from a goal.','edit'],
     ['e-menu:read','Read a part','Explore markings and simulated measurements.','sliders'],
     ['e-menu:studio','Circuit studio','Open the advanced tools.','studio'],
     ['e-menu:help','Help & keys','Find your way and change views.','helpE'],
     ['reader','Text view','Switch to a reflowing page.','textE']])
   case 'save':return actionList([
     ...(e.used?[['e-bsave:project','Save bench project','Store your current Studio circuit and evidence separately.','studio']]:[]),
     ['e-download:book','Download workbook','All guided labs, notes, board placements and practice steps in a local JSON file. Studio work is saved separately.','save'],
     ['e-download:paper','Printable results','Save a self-contained page with the chart, goals and notebook for '+m.name+'.','book'],
     ['e-download:trace','Export signal samples','CSV of the current scene, including custom input.','scope'],
     ['e-download:project','Lab circuit only','Circuit and practice board in the Rev D project format.','studio'],
     ['e-download:netlist','SPICE netlist','Plain text circuit for another simulator.','code'],
     ['e-download:parts','Parts and holes','CSV of the component values and placements.','listE']
   ],[...(e.backup?[['e-previous','Previous workbook','Swap back to the labs from before the last import or reset.','undo']]:[]),
      ['e-menu:open','Open a file','Continue from a saved file.','folder'],['e-menu:reset','Reset this lab','Review before restoring the example.','reset']])
   case 'open':return intakePageE(g,s,f,y)
   case 'restore':{
      const q=e.offer,items=Object.values(q.labs)
      let b=g.para(f.x,y+12,f.iw,'Checked '+items.length+(items.length===1?' lab.':' labs.')+' You can switch back to your current workbook from Save.',15,22,t.ink)+13
      for(const a of items)b=g.para(f.x,b+16,f.iw,storiesE[a.id].name+' · '+settingE(a)+' · '+a.saved.length+(a.saved.length===1?' saved run':' saved runs'),15,21,t.soft)
      b+=22
      buttonE(g,f.x,b,Math.min(f.iw,230),'e-confirm','Open workbook','main','folder','',52)
      return b+60}
   case 'adopt':case 'source':{
      const u=e.offer.state,d=e.offer.design||u.w.d,offer=e.menu==='adopt'||u.page==='studio'&&!u.w.readOnly&&validLabCircuitE(d)
      const entries=offer?menus.map(([id,...rest])=>[id.replace('e-lab','e-use'),...rest]):[]
      return columnsE(g,f,y,(x,b,w)=>{
         const logic=u?.page==='logic',title=logic?'Digital recording':d.name
         b=g.para(x,b+11,w,title,18,23,t.ink,4,600)+10
         if(!logic)b=g.para(x,b+10,w,d.parts.length+' parts · '+d.nets.length+' nets · '+(d.out?'Output '+d.out:'No output selected'),14,21,t.soft)+10
         if(u){
           if(u.note)b=g.para(x,b+10,w,u.note,14,20,t.soft)+10
           if(!logic&&(['studio','test'].includes(u.page)||u.w.waitingE)){
             buttonE(g,x,b,Math.min(w,256),'e-bench:file','Open on my bench','main','probe','',52)
             b+=56
           }
           buttonE(g,x,b,Math.min(w,236),'e-studio:import','Open in Studio',logic?'main':'normal','studio','',52)
           b+=67
         }
         if(offer){
           b=g.para(x,b+16,w,'Or choose a lab for a new simulation with these values. The lab uses its own virtual input and layout. Save keeps a way back to your previous labs.',14,21,t.soft)+14
           b=optionListE(g,x,b,w,entries)
         }else b=g.para(x,b+16,w,'This file uses Studio tools. The guided experiments stay available from the top bar.',14,21,t.soft)
         return b
      },(x,b,w)=>messageE(g,x,b,w,'Before switching',e.used?'Switch between the two most recent Studio projects from Full studio. Save your work before another import.':'A file can describe a simulated circuit or recorded evidence. It cannot turn on hardware.'))
   }
   case 'reset':{
      const b=g.para(f.x,y+11,f.iw,'Restore '+m.name+' to its original values and clear its placements and notebook. The other labs stay unchanged. You can swap back from Save.',15,22,t.ink)+12
      return rowE(g,f.x,b,Math.min(f.iw,405),[['e-close','Keep my work'],['e-reset','Restore lab']],null)}
   case 'studio':return actionList([
     ...(e.used?[['e-studio:resume','Continue in Studio',s.w.d.name+' · '+labelsD[s.page],'history']]:[]),
     ['e-studio:copy','Open a copy of '+m.name,'Take the current circuit and board to Studio. The lab keeps its own copy.','studio'],
     ...(e.earlier?[['e-studio:prior','Previous Studio project',e.earlier.w.d.name,'undo']]:[]),
     ['e-tool:commands','Find a Studio tool','Search the full list.','grid']
   ],[['e-menu:bench','Bench & AD2','Review circuit plans and board observations.','probe'],['e-tool:probes','Signal explorer','Probe circuit nodes in Studio.','probe'],['e-tool:logic','Logic analyzer','Inspect a signal recording or decode serial data.','scope'],['e-tool:hardware','Guide board & costs','Review prototype limits and costs.','usb']])
   case 'make':return designPageE(g,s,f,y)
   case 'try-part':return sparesPageE(g,s,f,y)
   case 'read':return actionList([
     ['e-tool:markings','Read a marking','Decode resistor stripes or capacitor markings.','sliders'],
     ['e-tool:sweep','Try a component test','See when the circuit makes a measurement ambiguous.','tester']
   ],[['e-tool:challenge','Solve a mystery','Choose clues and diagnose a simulated circuit in Studio.','lamp'],['e-menu:studio','Full studio','Use your own circuit or transfer this lab.','studio']])
   case 'help':return columnsE(g,f,y,(x,b,w)=>{
      for(const [title,text] of [['Try a change','Press Play. Watch the lamp or motor react. Choose a different setting, then test both conditions. Tap the picture for an explanation at that instant. Each lab keeps its own work.'],
       ['Look inside','Select a symbol in Circuit. The time marker, voltage and output all refer to the same instant. Build and Repair are optional practice.'],
       ['Move around','Tab moves between controls. Enter selects one. Arrows move the time marker, rotate the board or move between holes. Page Up and Page Down skip through the trace. Home and End reach its limits.'],
       ['Keep your work','Ctrl or Command + S saves a workbook. Ctrl or Command + K opens the lab menu. Escape goes back. Undo a setting or placement with Ctrl or Command + Z.'],
       ['Simulation only','No actual source, actuator or instrument is connected in a guided lab. Hardware interlocks and physical performance are unverified.']]){
         b=sectionE(g,x,b,w,title)
         b=g.para(x,b+8,w,text,14,21,t.soft)+19
      }
      return b
   },(x,b,w)=>optionListE(g,x,b,w,[['reader',s.reader?'Return to graphics':'Text view','Use larger type and tables. Playback moves one change at a time.','textE'],
      ['e-menu:menu','Labs & tools','Find an experiment or design tool.','grid'],['e-menu:reset','Restore this example','Reset this lab after confirmation.','reset']]))
   default:throw Error('Choose an experiment.')
 }
}
