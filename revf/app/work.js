// The product studio uses the same renderer and input handlers as the labs.
// Keep its state in the workspace that survives Studio project switches.
const pagesF={receiver:'Compare receivers',experiment:'What if?',teach:'Teach by example',probe:'Probe lab',stock:'Match a filter',records:'Bench records',example:'Test replay',debug:'Find and fix a fault',practice:'Build on a breadboard',welcome:'Welcome',replay:'Replay a signal',home:'Device',rule:'Rule',circuit:'Circuit',card:'PCB',code:'Controller',check:'Tests',new:'New device',shelf:'My projects',open:'Open',files:'Project files',more:'All tools',trial:'Compare',timeline:'Make a test',insight:'Why did it change?',agent:'Design review',help:'Quick guide',inputs:'Choose a sensor',lab:'BenchGuide',tune:'Test goals',load:'Review file'}
const tabsF=['home','rule','circuit','card','code','check']
function makeWorkF(d=presetF()){
 validDeviceF(d)
 return {d:copyF(d),rev:1,past:[],scratch:[],note:'',checked:null,pattern:defaultPatternF(d),
   page:'home',prior:[],open:true,ref:'R1',lane:0,states:localDemoF(d),mode:'hands',at:155,replay:false,last:null,exploded:false,face:'3d',layer:'both',view:{yaw:-24,tilt:48,zoom:1},stored:null,
   epoch:0,idea:presetsF[0][2],text:'',filename:'',offer:null,change:null,learn:false,ready:null,fieldName:d.name,fields:{}}
}
function createF(id='fern'){
 const s=createE()
 s.e.product=makeWorkF(presetF(id))
 holdViewE(s)
 return s
}
function activeF(s){return !!(s.e?.active&&s.e.product?.open)}
function checkedF(f){return !!f.checked&&f.checked.design===stampF(f.d)&&f.checked.revision===f.rev}
function traceForF(f){
 if(f.mode==='recorded'&&f.csv)return motionF(f.d,recordResultF(f).trace)
 const key=JSON.stringify([f.d,f.mode,f.states,f.pattern,f.start,f.manual])
 if(f.trace?.key!==key)f.trace={key,samples:f.mode==='hands'&&f.manual?manualTraceF(f.d,f.manual):presetTraceF(f.d,f.mode,f.pattern,f.states,f.start)}
 return motionF(f.d,f.trace.samples,f.mode==='hands'?f.manual:null)
}
function pointNowF(f){return traceForF(f)[f.at]}
function boardForF(f){
 if(checkedF(f))return f.checked.board
 const key=stampF(f.d)
 if(f.cachedBoard?.key!==key)f.cachedBoard={key,board:cardF(f.d)}
 return f.cachedBoard.board
}
function pauseF(f){f.replay=false;f.event=false;f.last=null}
function goF(f,page,undo=false){
 requireBG(Object.hasOwn(pagesF,page),'Choose a view from the menu.')
 pauseF(f)
 if(!undo&&page!==f.page)f.prior=[...f.prior.slice(-8),f.page]
 f.page=page;f.epoch++
 if(page==='replay'&&f.csv)f.mode='recorded'
 if(page==='experiment'&&!undo)startExperimentF(f)
 if(page==='rule')f.fieldName=f.d.name
 if(page==='records'&&!undo)f.recordSource=''
 if(page==='more'&&!undo)f.query=''
 if(page==='tune')f.fields=Object.fromEntries(['wait','noise','deadline','release'].map(k=>[k,String(f.d[k])]))
}
function backF(f){
 if(f.page==='trial')f.change=null
 if(f.page==='load')f.offer=null
 let page
 do{page=f.prior.pop()}while(page&&(page==='trial'&&!f.change||page==='load'&&!f.offer))
 goF(f,page||'home',true)
}
function setAtF(f,index){
 f.at=clip(Math.round(index),0,cellsF*perCellF-1)
 if(f.zoom){
    const [l,h]=focusSpanF(f,traceForF(f))
    if(f.at<l||f.at>h)f.center=f.at
 }
}
function nextStepF(f,reverse=false){
 const times=transitionListF(traceForF(f))
 pauseF(f)
 setAtF(f,reverse?(times.filter(q=>q<f.at).at(-1)??times.at(-1)):(times.find(q=>q>f.at)??0))
}
function tickFrameF(s,now){
 const f=timelineForF(s)
 if(!f.replay||s.e.reduce||s.reader||!['home','insight'].includes(f.page)){pauseF(f);return false}
 if(f.last===null){f.last=now;return false}
 const close=f.at>=50&&(f.d.output==='flag'&&f.at>=f.stopAt-30||f.d.output==='fan'&&f.at>=f.stopAt-63)
 const speed=f.event?(close?1:clip(Math.round(f.stopAt/38),1,8)):3
 const n=Math.floor(clip(now-f.last,0,240)*speed/50)
 if(!n)return false
 const until=f.event?f.stopAt:cellsF*perCellF-1
 f.last=now;setAtF(f,Math.min(until,f.at+n))
 if(f.at===until)pauseF(f)
 return true
}
function modelChangeF(f,d,why,pattern=null){
 validDeviceF(d);cleanTextF(why,300,'the edit')
 if(stampF(d)===stampF(f.d)&&(!pattern||stampF(pattern)===stampF(f.pattern)))return false
 const p=pattern||d.lanes.map((l,i)=>f.pattern[i]||defaultPatternF(d)[i])
 validPatternF(d,p)
 requireBG(f.rev<99999990,'Make a new project before adding more revisions.')
 f.past=[...f.past.slice(-19),{revision:f.rev,device:copyF(f.d),pattern:[...f.pattern],why}]
 const keep=f.d.lanes.length===d.lanes.length&&d.lanes.every((l,i)=>l.id===f.d.lanes[i].id)
 if(keep&&f.mode==='hands'&&!f.manual)f.manual=spanDriveF(f)
 if(f.boards)f.boards=f.boards.map((board,i)=>d.lanes[i]&&board?.source===deckF(d.lanes[i])?board:null)
 f.rev++;f.d=copyF(d);f.pattern=p.slice()
 f.checked=f.change=f.ready=f.cachedBoard=f.trace=f.caseData=null
 if(!keep){
    f.start=null;f.manual=null;f.zoom=false;f.states=localDemoF(d);f.mode='hands';f.at=Math.min(399,80+d.wait/10)
    if(f.csv&&(f.csv.source.length!==d.lanes.length||f.csv.source.some((id,i)=>id!==d.lanes[i].id)))f.csv=f.replayCache=null
 }
 if(!d.lanes[f.lane])f.lane=0
 if(!refsF(d).includes(f.ref))f.ref='R1'
 f.fieldName=d.name
 pauseF(f)
 return true
}
function rememberF(f){
 return {doc:projectF(f),poster:copyF(pointNowF(f)),inside:!!f.inside,at:f.at,mode:f.mode,start:f.start,manual:f.manual,zoom:f.zoom,center:f.center,csv:f.csv,states:[...f.states],
    lane:f.lane,ref:f.ref,boards:f.boards?copyF(f.boards):null}
}
function switchProjectF(s,p,remember=true){
 const prev=s.e.product
 const obj=validateBookF(p),next=makeWorkF(obj.device)
 Object.assign(next,{rev:obj.revision,past:obj.history,note:obj.note,pattern:obj.pattern,epoch:prev.epoch+1})
 next.scratch=remember?[...prev.scratch.slice(-7),rememberF(prev)]:prev.scratch
 next.idea=prev.idea
 s.e.product=next
 s.note='Opened a local copy. Run the tests for a fresh check.'
}
function compareF(f,next,why,source='edit',pattern=null){
 validDeviceF(next)
 const delta=differenceF(f.d,next)
 if(pattern&&stampF(pattern)!==stampF(f.pattern))delta.push({label:'Test pattern',from:'Current',to:'Saved'})
 requireBG(delta.length||source==='new','This would leave your design unchanged.')
 const a=checkedF(f)?f.checked:reviewF(f.d),b=reviewF(next)
 f.change={base:stampF(packetF(f.d,f.rev)),next:copyF(next),snapshot:stampF(next),why,source,pattern,delta,a,b,file:source==='recorded'?f.csv:null}
 goF(f,'trial')
}
function testWorkF(f){
 f.checked={...reviewF(f.d),revision:f.rev}
 return f.checked
}
function editWorkF(f,change,why){
 const d=copyF(f.d)
 change(d,d.lanes[f.lane])
 return modelChangeF(f,d,why)
}
function enterToolsF(s,name){
 const f=s.e.product
 requireBG(!s.live,'Disconnect the guide first.')
 pauseF(f)
 if(name==='to-card'){
    const next=initial(),lane=f.d.lanes[f.lane],deck=deckF(lane)
    openFileD(next,deck,'Input '+addressF(f.lane)+'.cir','out')
    requireBG(validLabCircuitE(next.w.d)&&provePlan(next.w.d,next.w.plan.map),'Check this filter before transferring it.')
    startBenchE(s,next)
    s.note='Input '+addressF(f.lane)+' copied from revision '+f.rev+'. This is a separate bench project.'
 }else if(name==='bench')startBenchE(s,null,s.w.report||s.w.waitingE?'evidence':'plan')
 else if(name==='repair') {startBenchE(s);benchActionE(s,'e-bench','ad2')}
 else if(name==='studio')showMenuE(s,'studio')
 else if(name==='labs')closeMenuE(s,true)
 else if(name==='intake'){closeMenuE(s,true);showMenuE(s,'open')}
 else if(name==='tester'){closeMenuE(s,true);showMenuE(s,'read')}
 else throw Error('Choose a studio tool.')
 f.open=false
}
function returnProductF(s){
 requireBG(!s.live&&guidedE(s),'Return to the labs and disconnect any guide first.')
 pauseE(s)
 const f=s.e.product
 f.open=true;f.epoch++;s.alert=s.note=''
}
function consumeF(s){
 const f=s.e.product,txt=f.text.trim()
 requireBG(txt&&txt.length<=8e6,'Choose a local project, a proposal or a circuit file first.')
 if(/^time_ms\s*,/.test(txt)||/\.csv$/i.test(f.filename)&&!txt.startsWith('{')){loadDriveF(f,txt,f.filename||'Pasted CSV');return}
 const obj=txt[0]==='{'?JSON.parse(txt):null
 if(obj?.format===proposalVersionF){
    compareF(f,proposedF(packetF(f.d,f.rev),obj),obj.reason,'proposal');return
 }
 if(obj?.format===folderVersionF){f.offer=reviewFolderF(obj);goF(f,'load');return}
 if(obj?.format===versionF){
    const doc=validateBookF(obj)
    f.offer={type:'file',doc};goF(f,'load');return
 }
 // Let the existing lab parser check syntax, models and acquisition provenance.
 const prior={input:s.e.input,filename:s.e.filename,node:s.e.node,offer:s.e.offer,menu:s.e.menu,history:s.e.history}
 try{
   s.e.input=f.text;s.e.filename=f.filename;s.e.node=f.node||''
   importE(s)
   f.offer={type:'bench',checked:s.e.offer,menu:s.e.menu}
 }finally{Object.assign(s.e,prior)}
 goF(f,'load')
}
function acceptFileF(s){
 const f=s.e.product,p=f.offer
 requireBG(p&&f.page==='load','Review a file first.')
 if(p.type==='file'){switchProjectF(s,p.doc);return}
 requireBG(p.type==='bench','Open a valid design or observation.')
 s.e.input=f.text;s.e.filename=f.filename;s.e.node=f.node||'';s.e.offer=p.checked
 closeMenuE(s,true);showMenuE(s,p.menu);f.open=false
}
function fieldWorkF(f,key,raw){
 const v=String(raw)
 if(['cutoffF','shelfRF','shelfCF'].includes(key))return stockAdjustF(f,key,v)
 if(key==='searchF')f.query=v.slice(0,80)
 else if(key==='ideaF')f.idea=v.slice(0,200)
 else if(key==='textF'){f.text=v;f.filename='';f.offer=null}
 else if(key==='nodeF'){f.node=v.trim().slice(0,48);f.offer=null}
 else if(key==='noteF')f.note=v.slice(0,800)
 else if(key==='nameF')f.fieldName=v.slice(0,36)
 else if(['xwait','xnoise','xdeadline','xrelease'].includes(key))f.fields[key.slice(1)]=v
 else throw Error('That field is unavailable.')
}
function readFileF(s,bytes,name){
 const f=s.e.product
 if(f.page==='records')return readNextF(s,bytes,name)
 if(f.page!=='open')return
 f.text=decodeInput(bytes,name);f.node='';f.filename=name;f.offer=null
 s.alert='';s.note='Read '+name.slice(0,60)+'. Review the contents before keeping them.'
}
function shiftStepF(v,values,sign){
 return sign>0?values.find(x=>x>v)??v:values.filter(x=>x<v).at(-1)??v
}
function setCardPartF(f,ref){
 requireBG(refsF(f.d).includes(ref),'Choose a part on this card.')
 f.ref=ref
 f.lane=boardForF(f).parts.find(t=>t.ref===ref).i
}
function onActionF(s,id,arg){
 s.note=s.alert=''
 const f=s.e.product,d=f.d,[k,v,j]=id.split(':'),a=+v
 const l=d.lanes[f.lane],t=inputsF[l.id]
 if(!['f-play','f-hot','f-switch'].includes(k))pauseF(f)
 if(f.page==='welcome'&&!['f-demo-start','f-demo-toggle'].includes(k))pauseF(introF(s))
 try{
   if(k==='f-try'||k==='f-alt'||k==='cursor'&&f.page==='experiment')return trialCommandsF(s,id,arg)
   if(k==='cursor'&&f.page==='probe'){
      requireBG(finite(arg)&&probeSetF(f).row,'Choose a supported source.')
      probeDeskF(f).tone=clip(Math.round(arg*(tones.length-1)),0,tones.length-1)
      return
   }
   if(k==='f-show')return lessonActionF(f,id)
   if(k==='f-lead')return receiverActionF(f,id)
   if(k==='f-meter')return probeActionF(f,id)
   if(['f-target','f-standard','f-rank','f-pair','f-preview-pair'].includes(k))return stockActionF(f,id)
   if(k==='f-inspect-file'||f.page==='records'&&['f-series','f-record-view','f-fit-evidence','f-survey','f-reset-series','e-bpin','e-bpoint','e-bmode','e-bsave'].includes(k))return recordActionsF(s,id)
   if(['f-cases','f-case','f-near','f-event','f-case-save'].includes(k)||f.page==='example'&&k==='cursor')return caseActionF(s,id,arg)
   if(k==='f-fault'||f.page==='debug'&&['e-reveal','e-fix','e-recheck','e-bpoint','orbit','f-probe','f-other','f-trail','f-find'].includes(k))return challengeActionF(s,id)
   if(f.page==='practice'&&['e-board','orbit','hole','pin','bank','yaw','view','zoom','e-bench'].includes(k))
    return practiceActionF(s,id,arg)
   switch(k){
     case 'f-demo-pick':case 'f-demo-toggle':case 'f-demo-start':case 'f-demo-resume':return demoActionF(s,k,v)
     case 'reader':s.reader=!s.reader;return
     case 'dismiss':return
     case 'f-page':goF(f,v);return
     case 'f-back':backF(f);return
     case 'f-look':f.inside=!f.inside;return
     case 'f-size':{
        const fitted=!s.fullDesk&&(s.fitDesk||s.screenHeight>0&&s.screenHeight<1080)
        s.fullDesk=!!fitted;s.fitDesk=!fitted;return
     }
     case 'f-walk':enterToolsF(s,v);return
     case 'f-fit':case 'f-sample':case 'f-record':case 'f-template':case 'f-difference':return recordingActionF(f,k)
     case 'f-download':return downloadF(f,v)
     case 'f-plan':{
        const p=ideaF(f.idea)
        f.offer={type:'idea',...p};goF(f,'load');return
     }
     case 'f-seed':{
        const p=presetsF.find(q=>q[0]===v)
        requireBG(p,'Choose an example.')
        f.offer={type:'idea',device:presetF(v),assumptions:['The original reference tests are included. Your previous project stays on the shelf in this session.']}
        goF(f,'load');return
     }
     case 'f-reset-query':f.query='';return
     case 'f-create':{
        requireBG(f.page==='load'&&f.offer?.type==='idea','Preview an idea first.')
        switchProjectF(s,projectF(makeWorkF(f.offer.device)));return
     }
     case 'f-resume':return importShelfF(s,v)
     case 'f-save-shelf':return shelfFileF(f)
     case 'f-file':return openExampleF(s,v)
     case 'f-open':consumeF(s);return
     case 'f-confirm':acceptFileF(s);return
     case 'f-adapt':{
        const model=v==='bench'?s.w.d:f.offer?.checked?.state?.w.d
        const ro=v==='bench'?s.w.readOnly:f.offer?.checked?.state?.w.readOnly
        requireBG(model&&!ro,'Choose an editable signal design. Readings stay in BenchGuide.')
        compareF(f,importLaneF(d,f.lane,model),'Try this circuit in input '+addressF(f.lane)+'. No measurement is imported.','circuit')
        return
     }
     case 'f-name':{
        const name=cleanTextF(f.fieldName.trim(),36,'the device name')
        editWorkF(f,x=>{x.name=name},'Renamed device');return
     }
     case 'f-swap':{
        const p=f.scratch[a]
        requireBG(p,'Choose a project on this shelf.')
        const kept=f.scratch.filter((_,i)=>i!==a)
        const back=rememberF(f);switchProjectF(s,p.doc,false)
        Object.assign(s.e.product,{scratch:[...kept,back],inside:!!p.inside,at:p.at,mode:p.mode,start:p.start,manual:p.manual,zoom:p.zoom,center:p.center,csv:p.csv,states:[...p.states],lane:p.lane,ref:p.ref,boards:p.boards});return
     }
     case 'f-revert':{
        const p=f.past[a]
        requireBG(p,'Choose a saved revision.')
        compareF(f,p.device,'Restore revision '+p.revision+' as a new revision.','prior',p.pattern);return
     }
     case 'f-undo':{
        const p=f.past.at(-1)
        requireBG(p,'Make an edit before undoing it.')
        const prev=copyF(f.past.slice(0,-1))
        f.scratch=[...f.scratch.slice(-7),rememberF(f)]
        modelChangeF(f,p.device,'Undo',p.pattern);f.past=prev
        if(['trial','load','inputs','tune','practice','example','debug'].includes(f.page))goF(f,'home',true)
        s.note='Undone. The previous version is on the shelf. Run fresh tests.';return
     }
     case 'f-play':{
        if(s.e.reduce||s.reader){nextStepF(f);return}
        if(f.replay){pauseF(f);return}
        if(f.at===399||f.page==='home'&&f.mode==='hands'&&(f.at===155||f.at===f.stopAt))setAtF(f,0)
        f.replay=true;f.last=null;return
     }
     case 'cursor':requireBG(finite(arg),'Choose a point on the trace.');setAtF(f,arg*399);return
     case 'f-mark':followMomentF(f,a);return
     case 'f-zoom':f.center=f.at;f.zoom=!f.zoom;return
     case 'sensor':adjustSensorF(f,a,arg);return
     case 'f-hot':respondF(f,a,1-readDriveF(f)[a],!s.reader&&!s.e.reduce);return
     case 'orbit':if(arg)setCardPartF(f,arg);return
     case 'f-next':nextStepF(f,v==='back');return
     case 'f-world':{
        requireBG(['hands','sweep','pulse','custom'].includes(v),'Choose a test pattern.')
        f.zoom=false;f.mode=v;setAtF(f,v==='pulse'?49+d.noise/10:v==='sweep'?205:155)
        if(f.page==='timeline')goF(f,'home')
        return
     }
     case 'f-switch':{
        requireBG(d.lanes[a]&&['0','1'].includes(j),'Choose a sensor state.')
        respondF(f,a,+j,!s.reader&&!s.e.reduce);return
     }
     case 'f-bit':{
       requireBG(d.lanes[a]&&integerF(+j,0,15),'Choose a test interval.')
       const bits=[...f.pattern[a]];bits[+j]=bits[+j]==='1'?'0':'1'
       f.pattern[a]=bits.join('');f.mode='custom';setAtF(f,(+j+1)*perCellF-1);return
     }
     case 'f-pattern':{
        f.pattern=v==='reset'?defaultPatternF(d):d.lanes.map(()=>v==='on'?'1'.repeat(16):'0'.repeat(16))
        f.mode='custom';return
     }
     case 'f-channel':{
        requireBG(d.lanes[a],'Choose an available input.')
        f.lane=a;f.ref='R'+(a+1);return
     }
     case 'f-input':{
        requireBG(integerF(a,0,1)&&a<=d.lanes.length,'Choose a sensor slot.')
        f.slot=a;goF(f,'inputs');return
     }
     case 'f-sensor':{
        requireBG(f.page==='inputs'&&integerF(f.slot,0,1)&&Object.hasOwn(inputsF,v),'Choose a sensor first.')
        editWorkF(f,x=>{if(x.lanes[f.slot]?.id!==v)x.lanes[f.slot]=laneF(v);if(x.lanes.length===2&&x.logic==='single')x.logic='all'},'Changed input '+addressF(f.slot))
        f.lane=f.slot;f.ref='R'+(f.slot+1);backF(f);return
     }
     case 'f-remove':{
        requireBG(d.lanes.length===2,'Keep at least one sensor.')
        editWorkF(f,x=>{
           x.lanes.pop();x.logic='single'
           x.locked=x.locked.filter(r=>refsF(x).includes(r))
           x.moves=Object.fromEntries(Object.entries(x.moves).filter(([r])=>refsF(x).includes(r)))
        },'Removed input B')
        return
     }
     case 'f-side':editWorkF(f,(_,m)=>{m.side=v},'Changed the trigger direction');return
     case 'f-threshold':editWorkF(f,(_,m)=>{m.trip=clip(m.trip+(a>0?1:-1)*(t.max===50?1:5),t.max*.1,t.max*.9)},'Adjusted the trigger');return
     case 'f-logic':editWorkF(f,x=>{x.logic=v},'Changed the rule');return
     case 'f-output':editWorkF(f,x=>{x.output=v},'Changed the output');return
     case 'f-wait':editWorkF(f,x=>{x.wait=shiftStepF(x.wait,holdStockF,a)},'Changed the hold time');return
     case 'f-apply':{
        editWorkF(f,x=>{for(let k of ['wait','noise','deadline','release']){
           requireBG(/^\d+$/.test(f.fields[k]),'Enter whole milliseconds for '+k+'.')
           x[k]=+f.fields[k]
        }},'Changed timing and test goals')
        goF(f,'check');return
     }
     case 'f-ohms':case 'f-cap':{
        const field=k==='f-ohms'?'r':'c'
        editWorkF(f,(_,m)=>{m[field]=shiftStepF(m[field],field==='r'?rStockF:cStockF,a)},'Changed '+field.toUpperCase()+(f.lane+1));return
     }
     case 'f-polar':editWorkF(f,(_,m)=>{m.polar=!m.polar},'Changed capacitor type');return
     case 'f-part':setCardPartF(f,v);return
     case 'f-layer':requireBG(['front','back','both'].includes(v),'Choose a layer.');f.layer=v;return
     case 'f-face':requireBG(['top','3d'].includes(v),'Choose a camera view.');f.face=v;return
     case 'f-turn':f.view.yaw=(f.view.yaw+a)%360;f.face='3d';return
     case 'f-explode':f.exploded=!f.exploded;f.face='3d';return
     case 'f-lock':editWorkF(f,x=>{if(x.locked.includes(f.ref))x.locked=x.locked.filter(r=>r!==f.ref);else x.locked.push(f.ref)},'Changed the lock on '+f.ref);return
     case 'f-move':{
        requireBG(Math.abs(a)+Math.abs(+j)===1,'Move by one grid step.')
        modelChangeF(f,shiftedF(d,f.ref,a,+j),'Moved '+f.ref+' and rerouted the card')
        return
     }
     case 'f-size':{
        const x=copyF(d)
        requireBG(!x.locked.length,'Unlock parts before resizing the card.')
        x.size=v;x.moves={}
        compareF(f,x,'Compare a fresh layout on the new outline.','layout');return
     }
     case 'f-route':{
        const next=autoCardF(d)
        requireBG(next!==d,'This search found no shorter valid route. Move a part or try another outline.')
        compareF(f,next,'Shorten traces while keeping each locked part in place.','layout');return
     }
     case 'f-test':testWorkF(f);if(f.page!=='check')goF(f,'check');return
     case 'f-suggest':{
        requireBG(checkedF(f),'Check this revision first.')
        const next=suggestF(d,f.checked.logic)
        requireBG(next,'No matching setting was found. Review the goal times or try a different filter.')
        compareF(f,next,'Try a new wait or capacitor value. Keep your original tests.','suggest');return
     }
     case 'f-use':{
        const q=f.change
        requireBG(f.page==='trial'&&q&&(q.source!=='recorded'||f.csv===q.file)&&stampF(packetF(d,f.rev))===q.base&&stampF(q.next)===q.snapshot,'This comparison expired. Run it again.')
        requireBG(q.source!=='proposal'||q.b.pass,'This suggestion failed a check. Keep the current device.')
        modelChangeF(f,q.next,q.why,q.pattern);goF(f,'check');f.prior=['home']
        s.note='Saved as revision '+f.rev+'. Run the tests again to confirm this version.';return
     }
     case 'f-more':f.learn=!f.learn;return
     default:throw Error('Choose a tool that is available on this page.')
   }
 }catch(err){s.alert=err.message||'Check your entry.'}
}
