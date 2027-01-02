function importData(u,raw,name='Pasted text'){
 resetImport(u)
 const f=product(u)
 requireBG(typeof raw==='string'&&raw.trim()&&new TextEncoder().encode(raw).length<=8e6,'Choose a nonempty text file up to 8 MB.')
 const text=raw.trim()
 const q={name,raw,base:contextKey(f),kind:'workbench'}
 const parsed=text.startsWith('{')?JSON.parse(text):null
 if(u.lab?.attachment)requireBG(parsed?.format==='BenchGuide-D-survey','Choose a converted survey for this circuit.')
 if(u.transfer)requireBG(isCircuitInput(text,parsed)&&!parsed&&!/^time_ms\s*,/.test(text),'Use a text circuit for this waveform. Open saved projects and observations separately.')
 if(!u.lab?.attachment&&(/^\$(date|version|timescale|var|comment|scope)\b/.test(text)||/[.]vcd$/i.test(name))){
    // VCD is a passive digital recording. It cannot supply observations.
    const next=openEvents(raw,name)
    u.eventView=next;u.modal='eventView';u.running=false;u.paste='';return
 }
 if(!/^time_ms\s*,/.test(text)&&isCircuitInput(text,parsed)){
    const stage=prepareCircuit(u,raw,name,parsed)
    if(u.transfer)fxParts(stage.candidate.d)
    u.imported={...q,...stage};u.modal='reviewFile';return
 }
 if(text.startsWith('{')){
    const data=parsed
    if(data.format===sketchVersion){q.drawing=readSketch(data);q.kind='sketch'}
    if([saveVersion,legacySave].includes(data.format))q.project=restore(data)
    if(data.format===resumeVersionBG){
       const next=openDeskBG(data)
       const scene=stateBG(next).scene
       q.project={f:next,build:defaultBuild(next),page:'Board',view:['front','back'].includes(scene)?'copper':scene}
    }
    if(data.format===versionF){
       const loaded=validateBookF(data),next=makeWorkF(loaded.device)
       Object.assign(next,{rev:loaded.revision,past:loaded.history,pattern:loaded.pattern,note:loaded.note})
       q.project={f:next,build:defaultBuild(next),page:'Board',view:'system'}
    }
    if(data.format===proposalVersionF){
       requestTrial(u,proposedF(packetF(f.d,f.rev),data),data.reason)
       return
    }
 }else if(/^time_ms\s*,/.test(text)){
    q.driver=parseDriveF(raw,f.d);q.kind='csv'
 }
 u.imported=q;u.modal='reviewFile'
}
function confirmImport(u){
 const q=u.imported,f=product(u)
 requireBG(q&&q.base===contextKey(f),'This project changed. Open the file again.')
 if(q.kind==='sketch'){
    replaceDrawing(u,q.drawing);u.modal='sketch';u.imported=null;u.paste='';return
 }
 if(q.kind==='circuit'||q.kind==='attach')return confirmCircuit(u,q)
 if(u.lab)u.lab.active=u.lab.attachment=false
 if(q.project){
    const {f:next,build,page,view}=q.project
    projectSwitch(u,next,build,page,view,q.project)
    if(!q.project.layer&&view==='copper'&&['front','back'].includes(stateBG(next).scene))u.layer=stateBG(next).scene
    u.notice='Opened a local project. Run a fresh review.'
 }else if(q.kind==='csv'){
    commitDrive(u,q.raw,q.name)
    if(Number.isInteger(q.pulseIndex)){setAtF(f,q.pulseIndex);u.scope='volts';u.top=true}
 }else{
    goF(f,'open');f.text=q.raw;f.node='';f.filename=q.name;f.offer=null
    u.s.alert='';u.s.note='File read. Check and open the contents to continue.'
    u.modal='';u.imported=null;u.paste=''
    return {external:'prepared'}
 }
 u.imported=null;u.paste='';u.modal=''
}
function asUSD(v){
 requireBG(/^\d{1,4}(\.\d{1,2})?$/.test(v),'Use a price from 0 to 9999.99 in USD.')
 return Math.round(100*Number(v))
}
function change(u,key,value){
 const f=product(u),[op,at]=key.split(':'),i=+at
 if(op==='fx'){
    const v=fxSession(u)
    requireBG(u.modal==='diagnosis'&&v?.edit&&['mode','id','node'].includes(at),'Open your readings first.')
    const ok=at==='mode'?['ac','volts','dc','part'].includes(value):at==='id'?
       passives(v.bank.d).some(p=>p.ref===value):v.bank.nodes.includes(value)
    requireBG(ok,'Choose a known measurement.')
    Object.assign(v.form,{[at]:value,level:'',phase:''});v.error='';return
 }
 if(op==='logicLane'||op==='logicRef'||op==='logicBaud'){
    traceAdjust(u,op==='logicLane'?'lane':op==='logicRef'?'ref':'baud',value);return
 }
 if(op==='cu')return cuAction(u,at,value)
 if(op==='selected'){pick(u,value);return}
 if(['count','bare','price'].includes(op)){
    const next=copyF(u.build)
    if(op==='count')next.count=Number(value)
    else if(op==='bare')next.bare=value===''?null:asUSD(value)
    else {
       const part=stock(f,next).rows[i]
       requireBG(part,'Choose a part from this list.')
       if(value==='')delete next.prices[part.key]
       else next.prices[part.key]=asUSD(value)
    }
    u.build=sanitize(f,next);u.check=null
    return
 }
 const d=copyF(u.brief||f.d)
 if(op==='sensor'){
    const current=d.lanes[i]
    d.lanes[i]={...laneF(value),r:current.r,c:current.c,polar:current.polar}
 }else if(op==='side')d.lanes[i].side=value
 else if(op==='limit'){requireBG(value.trim(),'Enter a threshold.');d.lanes[i].trip=Number(value)}
 else if(['name','size','output','logic'].includes(op))d[op]=value
 else if(['deadline','release','noise','wait'].includes(op)){
    requireBG(value.trim(),'Enter a time in milliseconds.')
    d[op]=Number(value)
 }else throw Error('Choose a setting on this page.')
 validDeviceF(d);u.brief=d;u.trial=null;stateBG(f).fit=null
}
function reveal(u,panel='guide'){
 u.panel=panel;u.drawer=true;u.collapsed=false;u.focus=false
}
function pick(u,ref){
 const f=product(u)
 setCardPartF(f,ref);u.component=null;u.picked=true;u.focusNet='';u.cuPins=[]
 if(u.lesson){
    const r=u.lesson,goal=r.refs[r.index]
    if(goal!==ref){r.attempts++;r.message='That is '+ref+'. Look for '+goal+'.';return}
    r.index++;r.attempts++
    if(r.index<r.refs.length){r.message='Correct. ';return}
    u.lesson=null;u.notice='You found '+r.refs.length+' parts in '+r.attempts+' tries.'
 }
 reveal(u,'inspect')
}
function center(u){
 const f=product(u)
 u.shift=[0,0];u.schematicZoom=1;u.orbited=false
 if(u.view==='system')u.pose={yaw:-15,tilt:48,zoom:1}
 else f.view={yaw:-28,tilt:53,zoom:1}
}
function zoom(u,sign){
 const f=product(u),v=u.view==='system'?u.pose:f.view
 const n=x=>clip(round(x+sign*.13,3),.55,2.8)
 if(u.page==='Schematic')u.schematicZoom=n(u.schematicZoom||1)
 else v.zoom=n(v.zoom)
}
function slide(u,x,y,pan=false){
 if(u.page==='Schematic'||u.view==='copper'||pan){
   const w=u.width||840,h=u.height||400
   u.shift=[clip(u.shift[0]+x,-w*.74,w*.74),clip(u.shift[1]+y,-h*.74,h*.74)]
 }else{
   const v=u.view==='system'?u.pose:product(u).view
   if(u.view==='system'&&u.narrow&&!u.orbited){v.yaw=-60;v.tilt=58;u.orbited=true}
   v.yaw=round((v.yaw+x*.44)%360,2)
   v.tilt=clip(round(v.tilt-y*.35,2),19,90)
 }
}
function movePart(u,ref,dx,dy){
 const f=product(u),d=shiftedF(f.d,ref,dx,dy)
 requestTrial(u,d,'Move '+ref,'layout','The circuit is rerouted on the placement grid.')
}
function previewValue(u){
 const f=product(u),p=partBG(f),temp=makeWorkF(f.d)
 setCardPartF(temp,p.ref)
 stateBG(temp).draft={id:p.ref,value:u.component??p.value}
 readPartBG(temp)
 requestTrial(u,temp.d,'Set '+p.ref+' to '+partBG(temp).value)
}
function runReview(u){
 settled(u)
 showPage(u,'Release')
 const report=verify(u)
 for(const item of u.chat)if(item.actions?.length)item.archived=true
 u.chat=u.chat.filter(q=>q.kind!=='verdict')
 const issues=report.results.filter(v=>v.passed===false)
 const message=report.pass?'All applicable simulation checks passed for this revision. You can export the draft or keep experimenting.':
   issues.map(row=>row.title+' · '+row.detail).join(' ')
 u.chat.push({kind:'verdict',text:message,revision:product(u).rev,actions:report.pass?[['Export ZIP','download:packet','save']]:[['Open '+issues[0].title,'finding:'+issues[0].key,'right']]})
 u.scrollLast=true
 if(!u.compact&&!u.collapsed)u.panel='guide'
}
function reviewFinding(u,key){
 const f=product(u)
 switch(key){
    case 'tests':testAction(u,'tests');break
    case 'wires':showView(u,'wires');break
    case 'diagram':showPage(u,'Schematic');break
    case 'logic':showPage(u,'Brief');break
    case 'case':showView(u,'case');break
    case 'copper':showView(u,'copper');break
    case 'target':
       if(target(f)){f.mode='recorded';setAtF(f,target(f).errors[0]??0)}
       showPage(u,'Simulate');break
 }
}
function setMode(u,v){
 const f=product(u)
 requireBG(['sweep','recorded','hands'].includes(v)&&(v!=='recorded'||f.csv),'Choose a valid drive.')
 u.running=false;f.mode=v
 setAtF(f,v==='recorded'?target(f)?.errors[0]??0:v==='hands'?f.stopAt??155:151)
}
function action(u,id,arg){
 const f=product(u),a=stateBG(f),[op,x,y]=id.split(':'),n=+x
 u.error=u.notice=''
 if(op==='open'||id==='lab:open'||id==='lab:attach')u.inputHome=u.modal==='start'
 if((op==='close'||op==='escape')&&u.transfer&&['open','reviewFile'].includes(u.modal)){
    const match=u.transfer.v===fxSession(u)
    resetImport(u);u.transfer=null;u.modal=match?'diagnosis':'';u.paste='';return
 }
 if(op==='intake-node')return reviewOutput(u,x)
 if(op==='intake-back'){
    requireBG(u.modal==='reviewFile'&&u.imported?.name==='Pasted text'&&u.paste===u.imported.raw,'Review the current source first.')
    resetImport(u);return
 }
 if((op==='close'||op==='escape')&&u.inputHome&&['open','reviewFile'].includes(u.modal)){
    resetImport(u);u.inputHome=false;contextLab(u).attachment=false;u.modal='start';return
 }
 if(op==='light'){
    requireBG(x==='stop'||x==='connect'&&u.modal==='lights'&&lampState(u).eligible,'Open the indicator preview first.')
    return {light:x}
 }
 if(op==='orbit')return orbitAction(u,x,y)
 if(op==='arrange')return arrangeAction(u,x,y)
 if(u.modal==='arrange'&&['close','escape'].includes(op))u.arrange=null
 if(op==='split')return splitAction(u,x,y)
 if(u.modal==='parallel'&&(op==='close'||op==='escape'))u.split=null
 if(op==='capture')return captureAction(u,x,id.split(':').slice(2).join(':'))
 if(op==='events')return traceAdjust(u,x,y)
 if(op==='tone')return toneAction(u,x,y)
 if(op==='fx')return fxAction(u,x,y)
 if(op==='cu')return cuAction(u,x,y)
 if(op==='pulse')return pulseAction(u,x,y)
 if(op==='follow')return followDecision(u,x,y)
 if(op==='compare')return experimentOp(u,x,y)
 if(u.modal==='experiment'&&(op==='escape'||op==='close'))return experimentOp(u,'back')
 if(op==='table')return tableAction(u,x)
 if(op==='probe')return probeOp(u,x,y)
 if(op==='watch')return monitorOp(u,x,y)
 if(op==='draft')return drawingOp(u,x,y)
 if(op==='lab')return labAction(u,x,id.split(':').slice(2).join(':'))
 if(op==='open')contextLab(u).attachment=false
 if(op==='close'||op==='escape')contextLab(u).attachment=false
 if(!['cursor','zoom','labels','tree','run','plot','focus','toggle-guide','hide-guide','scope','center'].includes(op))u.running=false
 if(['inputs','drive','source','run','mode'].includes(op)&&!inspect(f,u.build.wires).complete){
    showView(u,'wires')
    throw Error('Finish the virtual wiring to run the model.')
 }
 if(['tests','add-test','test-limit','remove-test','restore-test','inspect-test'].includes(op))return testAction(u,op,x)
 if(Object.hasOwn(drawers,op)&&!['sequence','signals','shifts','decision','captureMap','parallel','arrange','pulse','diagnosis'].includes(op)){
    u.modal=op
    if(op==='new')u.idea=''
    if(op==='tools')u.search=''
    if(op==='open'){u.issue=null;u.imported=null}
    return
 }
 switch(op){
    case 'try-value':stationFromDesign(u);return compareOpen(u,'bench')
    case 'begin':return enterStory(u,x)
    case 'story':u.story=x;break
    case 'page':showPage(u,x);break
    case 'view':if(x==='breadboard')goPractice(u);else showView(u,x);break
    case 'tree':u.tree=!u.tree;break
    case 'plot':if(u.page==='Board'&&u.view==='copper')u.cuScope=!u.cuScope;else u.plot=!u.plot;break
    case 'layer':u.layer=x;break
    case 'center':center(u);break
    case 'zoom':zoom(u,n);break
    case 'labels':a.labels=!a.labels;break
    case 'gap':a.caseGap=a.caseGap===1?2:1;u.check=null;break
    case 'panel':reveal(u,x);break
    case 'focus':u.focus=!u.focus;u.drawer=false;break
    case 'toggle-guide':
       if(u.focus){u.focus=false;u.drawer=u.compact;u.collapsed=false}
       else if(u.compact)u.drawer=!u.drawer
       else u.collapsed=!u.collapsed
       if(u.drawer)u.collapsed=false
       break
    case 'hide-guide':u.drawer=false;u.collapsed=!u.compact;break
    case 'close-toast':break
    case 'close':u.modal='';u.imported=null;break
    case 'escape':
       if(u.modal==='sketch'&&ink(u).edit.first!=null){ink(u).edit.first=null;break}
       if(u.modal){u.modal='';u.imported=null}
       else if(u.start)u.start=''
       else if(u.focus)u.focus=false
       else if(u.lesson)u.lesson=null
       else if(u.drawer)u.drawer=false
       else if(u.tree)u.tree=false
       else{u.focusNet='';u.cuPins=[]}
       break
    case 'part':pick(u,x);if(u.compact)u.tree=false;break
    case 'net':
       requireBG(boardForF(f).nets.includes(x),'Choose a network on this board.')
       u.cuPins=[];u.focusNet=x;reveal(u,'inspect');break
    case 'trace':{
       const net=refLetter(n)+'_OUT',sameNet=u.focusNet===net
       requireBG(f.d.lanes[n]&&boardForF(f).nets.includes(net),'Choose a signal.')
       setCardPartF(f,'R'+(n+1));u.component=null
       u.cuPins=[];u.focusNet=sameNet?'':net;reveal(u,'inspect');break
    }
    case 'shortcuts':u.noKeys=!u.noKeys;break
    case 'unnet':u.cuPins=[];u.focusNet='';break
    case 'move':{
       const [dx,dy]={left:[-1,0],up:[0,-1],right:[1,0],down:[0,1]}[x]
       movePart(u,f.ref,dx,dy);break
    }
    case 'lock':{
       const d=copyF(f.d)
       d.locked=d.locked.includes(f.ref)?d.locked.filter(q=>q!==f.ref):[...d.locked,f.ref]
       requestTrial(u,d,'Change placement lock');break
    }
    case 'value':previewValue(u);break
    case 'shorten':shorten(u);break
    case 'undo':case 'redo':undo(u,op==='redo');u.modal='';break
    case 'fit':matchTrial(u);break
    case 'why':talk(u,'Why does the output miss the target?');break
    case 'explain':explain(u,f.ref);break
    case 'send':talk(u,u.draft);break
    case 'example':{
       const text={value:'Set R1 to 15k and wait 180 ms',move:'Move R1 right',why:'Why C1?',budget:'How much does it cost?',shorten:'Shorten the layout'}[x]
       u.modal='';talk(u,text);break
    }
    case 'make':newIdea(u,u.idea||'');ask(u,u.idea);break
    case 'preset':{
       const entry=presetsF.find(p=>p[0]===x)
       requireBG(entry,'Choose an example.')
       ask(u,entry[2])
       requestTrial(u,presetF(x),'Start '+entry[1],'new')
       u.trial.preset=x;break
    }
    case 'older':{
       const o=u.older[n];requireBG(o,'This session has changed.')
       projectSwitch(u,o.f,o.build,o.page,o.view,o);break
    }
    case 'restore':{
       const q=f.past[n];requireBG(q,'This revision expired.')
       requestTrial(u,q.device,'Restore the earlier design','edit','Review before restoring. A new revision will be created.')
       u.trial.pattern=q.pattern;break
    }
    case 'accept':applyTrial(u);u.component=null;break
    case 'discard':if(u.trial?.kind==='brief')u.brief=copyF(f.d);a.fit=null;u.trial=null;u.component=null;say(u,'Discarded the preview. Your design is unchanged.');break
    case 'add':{
       const d=copyF(u.brief||f.d)
       d.lanes.push(laneF(d.lanes[0].id==='light'?'motion':'light'));d.logic='all';u.brief=validDeviceF(d);u.trial=null;a.fit=null;break
    }
    case 'remove':{
       const d=copyF(u.brief||f.d)
       d.lanes.splice(n,1);d.logic='single';d.moves={};d.locked=[];u.brief=validDeviceF(d);u.trial=null;a.fit=null;break
    }
    case 'plan':requestTrial(u,u.brief,'Update the project brief','brief');break
    case 'reset-brief':u.brief=copyF(f.d);u.trial=null;a.fit=null;break
    case 'reset-budget':u.build.prices={};u.build.bare=null;u.check=null;break
    case 'start-lesson':showView(u,'assembled');u.lesson={index:0,attempts:0,refs:boardForF(f).parts.map(p=>p.ref).sort((x,y)=>x[0].localeCompare(y[0])),message:''};break
    case 'stop-lesson':u.lesson=null;break
    case 'end':chooseEnd(u,x);break
    case 'connectall':changedPatch(u,harness(f));break
    case 'clear':u.modal='patch';break
    case 'clear-now':changedPatch(u,[]);u.modal='';break
    case 'removebad':{
       const bad=inspect(f,u.build.wires).bad[0]
       requireBG(bad,'No swapped cords found.')
       changedPatch(u,u.build.wires.filter(p=>p!==bad.wire));break
    }
    case 'hint':{
       const q=inspect(f,u.build.wires)
       requireBG(!q.bad.length&&q.next,'Remove the incorrect lead before adding another.')
       changedPatch(u,[...u.build.wires,[q.next.name,q.next.remote]]);break
    }
    case 'patch-undo':
       requireBG(u.patches.length,'There are no earlier wiring edits.')
       u.build.wires=u.patches.pop();u.start='';u.check=null;break
    case 'scope':u.scope=x;break
    case 'mode':setMode(u,x);break
    case 'cursor':u.running=false;nextStepF(f,x==='prev');break
    case 'error':case 'next-error':{
       const t=target(f)
       requireBG(t?.errors.length,'The current goal has no mismatches.')
       showPage(u,'Simulate');f.mode='recorded'
       const groups=errorStarts(t)
       setAtF(f,op==='error'?groups[0]:groups.find(i=>i>f.at)??groups[0]);u.scope='logic';break
    }
    case 'drive':{
       const l=f.d.lanes[n];presentF(f,n,sourceF(l,(y==='1')===(l.side==='high')),false);break
    }
    case 'source':setCardPartF(f,'R'+(n+1));u.modal='inputs';break
    case 'run':
       if(!['Board','Schematic','Simulate'].includes(u.page))showPage(u,'Simulate')
       if(u.view==='wires'&&u.page==='Board')showView(u,'system')
       if(u.view==='breadboard'&&u.page==='Board')showPage(u,'Simulate')
       u.modal='';u.plot=true;u.running=!u.running
       if(u.running&&f.at>=399)setAtF(f,0)
       break
    case 'pin-timing':saveTimingCase(u,n);return
    case 'sequence':case 'signals':case 'example-signal':case 'signal':case 'goal-toggle':
    case 'bit':case 'flip':case 'clear-track':case 'use-sequence':case 'sequence-csv':
    case 'shifts':case 'shift-cell':case 'heat':return experimentCommand(u,op,x,y)
    case 'review':runReview(u);break
    case 'finding':reviewFinding(u,x);break
    case 'download':{
       const out=file(u,x);u.modal='';return {file:out}
    }
    case 'file':return {pick:true}
    case 'offline':u.modal='';return {offline:true}
    case 'review-text':
       requireBG(u.modal==='open','Open the import panel first.')
       try{importData(u,u.paste||'')}catch(e){importProblem(u,e,u.paste)}
       break
    case 'import-line':
       requireBG(u.modal==='open'&&u.issue?.pasted&&u.issue.location,'Review the current text first.')
       return {selection:u.issue.location}
    case 'confirm-file':{const result=confirmImport(u);u.inputHome=false;u.outNode='';return result}
    case 'practice':goPractice(u);break
    case 'puzzle':case 'drill':case 'lead':case 'socket':case 'lane':case 'bench':case 'practice-file':return practiceOp(u,id)
    case 'classic':case 'walk':case 'classic-practice':{
       contextLab(u).active=false;u.modal='';return {external:op==='classic-practice'?'practice':op,value:x}
    }
    default:throw Error('Choose a control from this project.')
 }
}
