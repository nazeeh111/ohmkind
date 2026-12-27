function initial(){
 let w=projectD('passive');w.selected='C1.1'
 return {w,book:emptyBookD(),spec:null,page:'studio',kit:'passive',mode:'step',hz:100,cursor:.38,window:1,asBuilt:false,symPage:0,technical:false,
   plant:'heat',stress:1,systemTrace:'physical',disturbance:'none',mastery:[],recent:[],goalType:'lowpass',target:330,brief:'Filter noise at 330 Hz',search:'',view:{yaw:-17,tilt:49,zoom:1.03},explode:false,alert:'',note:'',back:[],baseline:null,undo:[],checkMode:'step',
   probes:false,choice:null,goal:330,rule:programs.light,draftRule:null,testKey:'Capacitor in circuit',out:'',draft:null,
   stim:'pulse',tech:false,mainFrame:0,playing:false,bank:null,ab:null,signal:150,layer:'scope',camera:null,live:false}
}
function jump(s,page){s.page=page;s.playing=false;s.symPage=0;s.probes=false;s.bank=null;s.tourPlaying=false
 if(page!=='test'){s.repair=false;s.choice=null}
 if(page==='probes'&&!['step','pulse','sine'].includes(s.mode))s.mode='step'
 if(page==='editor'){s.deck=designDeck(s.w.d);s.editTitle=s.w.d.name;s.editOut=s.w.d.out||''}
 if(page==='markings'&&!s.markerMode)markingModeD(s,activePart(s.w).kind==='C'?'cap':'four')
 if(page==='logic'&&!s.vcd){s.vcd=parseVCD(sampleVCD(),'Serial example');s.lane=0;s.timepoint=.25;s.baud=9600;s.logicZoom=1}
 if(page==='camera'&&!s.camera)s.camera=startOptical()
 if(page==='challenge'&&!s.mystery)newMystery(s)
 if(page==='spec'){
   if(!s.spec)s.spec={mode:'magnitude',target:.15,band:10}
   s.specType=s.spec.mode;s.specTarget=String(s.spec.target);s.specBand=s.spec.band
 }
 if(page==='commands')s.search=''
 if(page==='goals'&&s.proposal===undefined)s.proposal=autoDesign(s.goalType,Number(s.target))
 if(page==='lab')s.freqText=null
 if(page==='loading')s.cursor=Math.log10(s.loadHz||10000)/4
 if(page==='optimize'&&Number(s.goal)>=10)s.cursor=clip(Math.log10(s.goal)/4,0,1)
 if(page==='goals'&&s.proposal)s.cursor=goalCursor(s.proposal)
}
function visit(s,page){
 if(page!==s.page)s.back=[...s.back.slice(-9),s.page]
 jump(s,page)
}
function enter(s,w,kit=null,keepBook=false){
 if(!keepBook){s.book=emptyBookD();s.undoneRun=null}
 if(s.w.d.normalized!==w.d.normalized||s.w.d.out!==w.d.out)s.spec=null
 s.w=w;s.kit=kit;s.tutorial=null;s.mark=null;s.stepBase=null;s.overlayNet=s.netProbe=null;s.compare=null;s.previousRule=null;s.camera=null;s.repair=false;s.choice=null;s.undo=[];s.baseline=null;s.back=[];s.drawing=null;s.valueText=null;s.symPage=0;s.asBuilt=w.readOnly;s.mode='step'
 s.edit=null;s.optRef=null;s.ingredient=null;s.draft=null;s.out='';s.testKey='Capacitor in circuit';s.checkMode='step'
 jump(s,w.report?'test':'studio')
}
function renderScreen(s,width,sim=false){
 const g=new Canvas(clip(Math.round(width),320,1640))
 s.margin=g.w>=1180?Math.round(g.w*.027):g.w>=700?22:12
 s.scopeRegion=s.sceneRegion=s.valueRegion=s.gridRegion=s.cameraBox=null
 s.cursorText=null
 let y=labTitle(g,s)
 if(['studio','build','test'].includes(s.page))y=projectTitle(g,s,y)
 else y+=14
 y=drawNotice(g,s,y,s.alert||s.note,!!s.alert)
 y=coachPanel(g,s,y)
 let end
 switch(s.page){
    case 'studio':end=studio(g,s,y);break
    default:end=otherPage(g,s,y)
 }
 end=footerD(g,s,end)
 g.icon('lock',s.margin+8,end+27,15,D.quiet)
 const text=s.live?'Guide lights only. Physical test outputs locked.':s.w.readOnly?'Imported data. No electrical action is authorized.':'Simulated signals. Physical outputs locked.'
 const h=g.para(s.margin+22,end+31,g.w-2*s.margin-22,text,12,18,D.quiet)+12
 return {w:g.w,h,svg:g.svg(h,sim),buttons:g.buttons,texts:g.texts,fields:g.fields}
}
const sectionsD={
 notebook:notebookPage,
 station:stationPage,markings:markingPage,logic:logicPage,probes:probesPage,
 recordings:recordingPage,spec:specPage,systems:systemsPage,build:buildPage,test:testPage,program:programPage,learn:learnPage,parts:partsPage,evidence:evidencePage,
 sweep:sweepPage,history:historyPage,import:importPage,projects:projectsPage,hardware:hardwarePage,loading:loadingPage,
 tour:tourPage,lab:experimentPage,optimize:optimizePage,goals:goalsPage,challenge:mysteryPage,draw:drawPage,
 editor:editorPage,commands:commandPage,camera:cameraPage,access:accessPage,cases:casesPage
}
function otherPage(g,s,y){
 const draw=sectionsD[s.page]
 requireBG(Object.hasOwn(sectionsD,s.page),'Missing page '+s.page)
 return draw(g,s,y)
}
function footerD(g,s,y){
 const m=s.margin,w=g.w-m*2,n=w<596
 divider(g,m,y+17,w)
 const list=[['go:commands',n?'Tools':'Find tools   ⌘K','grid'],['go:access',n?'Text':'Text & keys','book'],['go:notebook',n?'Notes':'Lab notebook','book']]
 let left=m
 for(let [id,text,icon] of list){
    const size=n?w/3:147
    act(g,left,y+26,size,38,id,text,'link',w>330?icon:'')
    left+=size
 }
 if(!n)g.label(m+w,y+49,'BenchGuide   /   Rev D',13,D.quiet,450,'end')
 return y+61
}
function assignField(s,key,raw){
 const v=String(raw)
 const attr={markCode:'markCode',specTarget:'specTarget',source:'draft',out:'out',value:'valueText',rule:'draftRule',drawName:'editName',frequency:'freqText',deck:'deck',editTitle:'editTitle',editOut:'editOut',target:'target',brief:'brief',goal:'goal',search:'search'}
 if(key==='runName'||key==='runNote')s.book[key==='runName'?'name':'note']=v.slice(0,key==='runName'?48:600)
 else if(key==='drawVal')s.edit.value=v
 else{requireBG(Object.hasOwn(attr,key),'Unknown field.');s[attr[key]]=v}
 if(key==='target')s.proposal=null
 if(key==='source')s.fileName=''
}
function stepPart(s,dir,parts=s.w.plan.pieces){
 requireBG(parts.length,'No component is available.')
 const i=parts.findIndex(p=>p.ref===pinName(s.w.selected))
 selectPart(s,parts[(i+dir+parts.length)%parts.length].ref)
}
function loadVariant(s,d){
 const prior=s.w.d
 if(s.w.readOnly){enter(s,makeProject(d));s.note='Opened a separate practice design.'}
 else replaceDesign(s,d,false)
 s.baseline=prior;visit(s,'studio');s.mode='db'
}
function chooseHole(s,h){
 if(s.page==='camera'){optMap(s,h);return}
 const w=s.w
 const key=w.plan.keys.find(k=>w.placed[k]===h)
 if(key){selectLead(s,key);return}
 if(s.page!=='build'||w.readOnly||s.probes){
   const planned=w.plan.keys.find(k=>w.plan.map[k]===h)
   if(planned)selectLead(s,planned)
   return
 }
 place(w,w.selected,h);s.bank=null
}
function simulateImage(s){
 const w=s.w
 const c=s.camera?.replay&&!s.camera.saved?s.camera:startOptical()
 c.replay=true;s.camera=c
 const held=Object.keys(c.stable||{})
 const site=(c.plan||w.plan).map[w.selected]
 if(held.includes(site))held.splice(held.indexOf(site),1)
 else held.push(site)
 for(let i=0;i<3;i++)cameraTick(c,sockets.map(h=>held.includes(h)?.96:.05),(c.last||0)+50)
 c.message='Practice. '+c.message
}
function checkpointD(s){
 // A small in-memory shelf makes project changes reversible without disk or browser storage.
 const data=clone(exportD(s))
 const key=JSON.stringify(data)
 return [{data,key},...s.recent.filter(v=>v.key!==key)].slice(0,6)
}
function handle(s,id,argument){
 const [k,v]=id.split(':'),w=s.w,d=w.d
 s.note=s.alert=''
 const take=id==='book:restore'||['kit','fault','use-proposal','copy','import','draw-apply','apply-editor','open-mystery','try-sweep','recent','camera-twin','sys-example','surface','match-demo','station-open','mark-try','first-start','rec-open'].includes(k)
 const shelf=take?checkpointD(s):null
 try{
  switch(k){
  case 'book':bookCommandD(s,v);break
  case 'book-chart':requireBG(['db','step','system'].includes(v),'Select a chart.');s.book.chart=v;s.mark=null;break
  case 'run':requireBG(Number.isInteger(+v)&&s.book.runs[+v],'Choose a saved run.');s.book.selected=+v;s.mark=null;break
  case 'first-start':startFirst(s);break
  case 'first':firstAction(s,v);break
  case 'first-end':s.tutorial=null;break
  case 'dismiss':break
  case 'back':jump(s,s.back.pop()||'studio');break
  case 'go':
    requireBG(v==='studio'||Object.hasOwn(sectionsD,v),'Choose an available workspace.')
    if(v==='draw'&&!s.edit)startGrid(s)
    else visit(s,v)
    break
  case 'kit':enter(s,projectD(v),v);break
  case 'recent':{
    const next=restoreD(s.recent[+v].data)
    Object.assign(s,next,{reader:s.reader,live:s.live})
    s.note='Reopened an earlier project from this session.'
    break}
  case 'part':selectPart(s,v);break
  case 'pin':selectLead(s,v);break
  case 'see-pin':selectLead(s,v);visit(s,'build');break
  case 'prev-part':case 'next-part':stepPart(s,k==='prev-part'?-1:1);break
  case 'schema':s.asBuilt=v==='actual';s.symPage=0;break
  case 'sym-page':s.symPage=(s.symPage+1)%(s.symPages||Math.ceil(w.plan.pieces.length/4));break
  case 'mode':s.mode=v;if(['db','phase'].includes(v))s.cursor=Math.log10(s.hz)/4;break
  case 'trace':s.checkMode=v;break
  case 'probe-node':s.netProbe=d.nets[+v];if(s.overlayNet===s.netProbe)s.overlayNet=null;break
  case 'overlay-node':s.overlayNet=s.overlayNet===d.nets[+v]?null:d.nets[+v];break
  case 'mark':s.mark=s.mark?.scope===s.cursorMarker.scope?null:{...s.cursorMarker};break
  case 'cursor':
    s.cursor=clip(Number(argument),0,1);s.playing=false
    if(s.page==='loading'){
       const i=Math.round(s.cursor*120)
       s.cursor=i/120;s.loadHz=10**(i/30)
    }
    break
  case 'hz':case 'set-hz':{
    const hz=Number(v??s.freqText??s.hz)
    requireBG(finite(hz)&&hz>=1&&hz<=10000,'Choose a frequency from 1 to 10,000 Hz.')
    s.hz=hz;s.freqText=null
    if(s.mode==='step')s.mode='sine'
    if(['db','phase'].includes(s.mode))s.cursor=Math.log10(hz)/4
    break}
  case 'fit-time':s.stepBase=null;s.window=1;s.mark=null;break
  case 'window':s.window=+v;break
  case 'reset-loading':s.loadR=1e5;s.loadHz=1e4;s.taps=1;s.extraPF=0;s.loadMode='phase';s.mark=null;s.cursor=1;break
  case 'extra-pf':requireBG([0,.5,1,2,5,10].includes(+v),'Choose a stray capacitance.');s.extraPF=+v;s.mark=null;break
  case 'load-mode':requireBG(['phase','db'].includes(v),'Choose phase or gain.');s.loadMode=v;s.mark=null;break
  case 'source-ohms':requireBG([1e3,1e4,1e5,1e6].includes(+v),'Choose a source resistance.');s.loadR=+v;s.mark=null;break
  case 'taps':requireBG([1,2,3].includes(+v),'Choose one to three strips.');s.taps=+v;s.mark=null;break
  case 'load-hz':requireBG([100,1000,10000].includes(+v),'Choose a test tone.');s.loadHz=+v;s.cursor=Math.log10(+v)/4;break
  case 'layer':s.layer=v;s.explode=true;break
  case 'yaw':s.view.yaw=(s.view.yaw+Number(v))%360;break
  case 'zoom':s.view.zoom=clip(s.view.zoom*Number(v),.7,2.9);break
  case 'view':{
    if(v==='top')s.view={yaw:0,tilt:90,zoom:1}
    else s.view={yaw:-17,tilt:v==='explode'?39:49,zoom:1.03}
    s.explode=v==='explode';break}
  case 'orbit':if(argument)chooseHole(s,argument);break
  case 'value':case 'values':{
    const p=activePart(w)
    const num=k==='values'?Number(argument):uiScalar(s.valueText??editable(p),p)
    changePart(s,p.ref,num);s.valueText=null;break}
  case 'apply-editor':{
    const d0=parseBench(s.deck,s.editTitle.trim()||'My circuit',s.editOut.trim())
    const q=makeProject(d0)
    if(d0.normalized===d.normalized&&d0.out===d.out&&!w.readOnly){
      w.d=d0;visit(s,'studio')
    }else{enter(s,q,null,true);s.note='Checked the netlist and planned a new layout.'}
    break}
  case 'draw-new':startGrid(s);break
  case 'draw-current':startGrid(s,s.drawing);break
  case 'draw-example':startGrid(s,exampleGrid());break
  case 'draw-tool':Object.assign(s.edit,{tool:v,value:defaults[v]||'',first:null});break
  case 'draw-polar':s.edit.polar=!s.edit.polar;break
  case 'drawing-grid':gridClick(s,argument??s.edit.focus);break
  case 'draw-undo':if(s.edit.first!=null)s.edit.first=null;else if(s.edit.undo.length)s.edit.doc=s.edit.undo.pop();break
  case 'draw-clear':s.edit.undo.push(clone(s.edit.doc));s.edit.doc=modelGrid();s.edit.first=null;break
  case 'draw-apply':{
    const doc={...clone(s.edit.doc),name:s.editName.trim().slice(0,44)||'My circuit'}
    const design=compileGrid(doc)
    enter(s,makeProject(design));s.drawing=doc;break}
  case 'lane':case 'logic-program':case 'logic-demo':case 'bit-cursor':case 'decode':case 'logic-zoom':case 'edge':case 'baud':
    logicCommand(s,k,v,argument);break
  case 'recording':s.recording=v;s.recordIndex=0;s.recordTrace='step';s.bank=null;break
  case 'rec-step':s.recordIndex=+v;s.bank=null;break
  case 'rec-trace':s.recordTrace=v;break
  case 'mark-mode':markingModeD(s,v);break
  case 'read-code':readingD(s);break
  case 'band-index':s.bandAt=+v;break
  case 'band-color':s.bandValues[s.bandAt]=+v;s.bandAt=(s.bandAt+1)%s.bandValues.length;break
  case 'mark-try':{
    const r=readingD(s),p=markPartD(s,r)
    requireBG(p,'Choose a circuit with that part type.')
    const q=exercise(s.w.d);q.device.values[p.ref]=r.value
    q.events.push({revision:q.rev,text:'Practice value from printed marking at '+p.ref})
    inspectD(q);enter(s,q,s.kit,true);break}
  case 'station-step':stationDemo(s,+v);s.alert='';break
  case 'station-open':{
    requireBG(s.station?.work,'Wait for an observation.')
    requireBG(!s.station.active||Date.now()>=s.station.lastTime&&Date.now()-s.station.lastTime<=750,'The station expired.')
    enter(s,clone(s.station.work));s.note='Archived a read-only observation. The station is no longer being followed.';break}
  case 'match-demo':enter(s,matchDemoD(s));visit(s,'evidence');break
  case 'rec-open':enter(s,clone(recordD(s).history[s.recordIndex||0]));break
  case 'spec-mode':{
    const c=criteriaD.find(a=>a[0]===v)
    s.specType=v;s.specTarget=String(c[3]);break}
  case 'spec-band':s.specBand=+v;break
  case 'spec-run':{
    const spec={mode:s.specType,target:Number(s.specTarget),band:s.specBand}
    const z=evaluateSpec(s.w.d,spec,s.w.evidence?.load||defaultLoad)
    s.spec=spec;s.assessment=null;break}
  case 'spec-part':selectPart(s,v);visit(s,'studio');break
  case 'goal-type':{
    const row=choicesD.find(a=>a[0]===v)
    const goal=autoDesign(v,row[3])
    s.goalType=v;s.target=row[3];s.proposal=goal;s.cursor=goalCursor(goal);break}
  case 'synthesize':case 'brief':{
    const [mode,target]=k==='brief'?parseBrief(s.brief):[s.goalType,Number(s.target)]
    const goal=autoDesign(mode,target)
    s.goalType=mode;s.target=target;s.proposal=goal;s.cursor=goalCursor(goal);break}
  case 'use-proposal':{
    const goal=s.proposal
    requireBG(goal&&goal.target===Number(s.target),'Find matching parts before opening this design.')
    enter(s,makeProject(goal.d));s.spec={mode:goal.mode,target:goal.target,band:10}
    if(goal.mode==='lowpass')s.goal=goal.target
    if(goal.mode.endsWith('pass')){s.mode='db';s.hz=goal.target;s.cursor=Math.log10(goal.target)/4}
    break}
  case 'next-node':{
    const nodes=d.nets.filter(n=>n!=='0'&&!d.parts.some(p=>p.kind==='V'&&p.nets[0]===n))
    requireBG(nodes.length>1,'This design has only one independent output node.')
    const out=nodes[(nodes.indexOf(d.out)+1)%nodes.length]
    const changed=parseBench(d.source,d.name,out)
    if(w.readOnly){s.recent=checkpointD(s);enter(s,makeProject(changed));visit(s,'lab');s.note='Separate practice copy. The record remains in Projects.'}
    else replaceDesign(s,changed,true)
    break}
  case 'sweep-part':stepPart(s,1,passiveChoice(w).options);break
  case 'sweep-set':{
    const {picked}=passiveChoice(w),row=sweepExperiment(d,picked.ref,s.hz)[+v]
    changePart(s,picked.ref,row.value)
    s.baseline=s.baseline||d;selectPart(s,picked.ref);visit(s,'studio');break}
  case 'tune-next':{
    const at=d.parts.filter(p=>'RC'.includes(p.kind))
    const ref=s.optRef||at.find(p=>p.kind==='C')?.ref||at[0]?.ref
    s.optRef=at[(at.findIndex(p=>p.ref===ref)+1)%at.length].ref
    break}
  case 'tune':{
    const goal=Number(s.goal)
    requireBG(finite(goal)&&goal>=10&&goal<=10000,'Use a cutoff between 10 and 10,000 Hz.')
    s.goal=goal;s.cursor=Math.log10(s.goal)/4;s.lastOpt=null;break}
  case 'tune-apply':{
    const z=s.candidate
    requireBG(z?.better&&z.goal===Number(s.goal),'Update your target to calculate a new part.')
    loadVariant(s,parseBench(writeDesign(z.alt.parts),d.name+' · tuned',d.out))
    selectPart(s,z.ref);break}
  case 'pin-design':s.baseline=s.baseline?null:clone(d);break
  case 'undo-design':{
    const prev=s.undo.pop()
    requireBG(prev,'There is no earlier edit.')
    const q=clone(prev.project)
    q.rev=w.rev;q.events=w.events.slice()
    invalidate(q,'Restored an earlier design. Repeat all observations.')
    q.observed=[];delete q.failureD;q.history=[];q.attempts=[];q.stage='build'
    s.w=q;s.drawing=prev.drawing;s.camera=null;s.valueText=null;s.asBuilt=false;break}
  case 'copy':enter(s,makeProject(d),s.kit,true);break
  case 'bank':s.bank=Number(v);break
  case 'place':chooseHole(s,w.plan.map[w.selected]);break
  case 'hole':chooseHole(s,v);break
  case 'remove':removeLead(w,w.selected);s.probes=false;break
  case 'undo':undoEvent(w);s.probes=false;break
  case 'surface':changeSurface(s,v);s.explode=false;s.view={yaw:-17,tilt:49,zoom:1.03};break
  case 'layout':adjustLayout(w,1-w.variant);if(w.surface==='mini'&&!w.variant&&!Object.keys(w.placed).length)distributeD(w,true);s.probes=false;break
  case 'resume':selectNext(w);s.bank=null;break
  case 'correct':if(w.conflict)place(w,w.conflict.key,w.plan.map[w.conflict.key]);break
  case 'assemble':{
    requireBG(!w.readOnly&&!w.conflict,'Resolve the conflicting lead or make a practice copy first.')
    const plan=clone(w.plan.map)
    for(let key of pending(w))place(w,key,plan[key])
    s.probes=false;s.bank=null;s.note='Practice build complete. Check the connections and response.';break}
  case 'probes':if(!s.probes)s.probeSites=probePoints(w);s.probes=!s.probes;break
  case 'inspect':inspectD(w);s.repair=false;s.asBuilt=true;s.choice=null;visit(s,'test');break
  case 'fault':enter(s,practiceCase(s,v),s.kit,true);s.asBuilt=true;break
  case 'repair':s.repair=true;s.choice=null;break
  case 'replace':s.choice=+v;break
  case 'repair-do':{
    const p=w.plan.pieces.find(p=>p.ref===pinName(faultPin(w)))
    fix(w,p?.value*s.choice);s.repair=false;s.choice=null;break}
  case 'measure':{
    const {picked}=passiveChoice(w)
    requireBG(picked&&!w.readOnly,'Choose a passive part on a practice build.')
    selectPart(s,picked.ref);s.testKey='Board';visit(s,'sweep');break}
  case 'sample-sweep':s.testKey=Object.keys(KIT.impedances)[+v];break
  case 'try-sweep':{
    const r=identifyD(resolveSweep(s))
    requireBG(r.status==='identified','The part is ambiguous.')
    const at=d.parts.filter(p=>p.kind===r.kind)
    const p=at.find(p=>p.ref===pinName(w.selected))||at[0]
    requireBG(p,'Choose a compatible component.')
    const next=exercise(d)
    next.device.values[p.ref]=r.value
    next.events.push({revision:next.rev,text:'Tried the sweep estimate at '+p.ref})
    inspectD(next);enter(s,next,s.kit,true);break}
  case 'level':s.technical=v==='tech';break
  case 'lesson':s.lesson=+v;s.answer=null;break
  case 'answer':s.answer=+v;if(lessonBank[s.lesson||0][4]===+v&&!s.mastery.includes(s.lesson||0))s.mastery.push(s.lesson||0);break
  case 'clue':if(!s.mystery.revealed.includes(+v))s.mystery.revealed.push(+v);break
  case 'guess':{
    const m=s.mystery
    requireBG(m.revealed.length,'Review an observation before choosing a diagnosis.')
    if(!m.guesses.includes(v))m.guesses.push(v)
    if(v===m.w.report.finding)m.won=true
    break}
  case 'mystery':newMystery(s,(s.mystery.index+1+Math.floor(Math.random()*(mysteryList.length-1)))%mysteryList.length);break
  case 'open-mystery':requireBG(s.mystery.won,'Find the fault first.');enter(s,clone(s.mystery.w),'passive');s.mystery=null;break
  case 'tour-next':s.eventStep=((s.eventStep||0)+1)%10;break
  case 'tour-prev':s.eventStep=Math.max(0,(s.eventStep||0)-1);break
  case 'tour-play':s.tourPlaying=!s.tourPlaying;if(s.eventStep===9)s.eventStep=0;break
  case 'plant':case 'disturbance':case 'stress':case 'sys-trace':case 'sys-search':case 'sys-apply':case 'sys-undo':case 'sys-reset':plantAction(s,k,v);break
  case 'sys-example':enter(s,projectD('passive'),'passive');s.rule=programs.light;s.draftRule=null;s.programId='light';visit(s,'systems');break
  case 'program':s.rule=programs[v];s.draftRule=null;s.programId=v;s.playing=false;s.cursor=0;break
  case 'compile':{
    const src=s.draftRule??s.rule
    parseProgram(src);digitalRun(d,src,s.stim,s.hz)
    s.rule=src;s.draftRule=null;s.programId=Object.keys(programs).find(k=>programs[k]===src)||'custom'
    s.cursor=0;s.playing=true;break}
  case 'play':s.playing=!s.playing;break
  case 'restart':s.playing=false;s.cursor=0;break
  case 'tick':{s.playing=false;const span=s.page==='systems'?720:s.page==='probes'?181:240;s.cursor=((Math.round(s.cursor*(span-1))+1)%span)/(span-1);break}
  case 'stim':s.stim=v;s.cursor=0;s.playing=false;break
  case 'sample':s.draft=KIT.decks.multistage;s.out='';break
  case 'import':openFileD(s,s.draft??'',s.fileName||'',s.out||'');break
  case 'camera-twin':{
    const survey=positionSurvey(s)
    const next=importedSurvey({w:{readOnly:false}},survey)
    enter(s,next);s.asBuilt=true;s.note='Open the board to see the labelled leads. This snapshot contains no electrical results.';break}
  case 'camera-demo':simulateImage(s);break
  case 'confirm-lead':confirmLead(s);break
  case 'reader':s.reader=!s.reader;break
  case 'file':case 'save':return downloadData(s,k==='save'?'project':v)
  default:throw Error('Unknown tool '+k)
  }
  if(take)s.recent=shelf
 }catch(err){s.alert=String(err.message||'Action could not be completed.').slice(0,300)}
}
