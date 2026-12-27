// Studio and each experiment have separate undo stacks. Studio's mutable board, serial
// session and imported measurements are never used as data sources for a guided result.
function createE(){
 const s=initial()
 s.e={active:true,id:'lamp',labs:{lamp:labE('lamp')},menu:'',history:[],input:'',filename:'',prompt:briefsE[0][0],band:10,proposal:null,reduce:false,
      last:null,used:false,offer:null,backup:null,earlier:null,token:0,floors:new Map(),records:new Map(),sequences:new Map()}
 return s
}
function guidedE(s){return !!s.e?.active}
function currentE(s){return s.e.labs[s.e.id]}
function locationE(s){
 if(!guidedE(s))return 'studio.'+s.page
 const l=currentE(s)
 return [l.id,s.e.menu||l.tab,l.tab==='repair'?l.issue?.stage:'',s.e.token].join('.')
}
function titleE(s){
 const m=storiesE[s.e.id]
 if(s.e.menu==='bench')return 'Bench · '+s.w.d.name
 return s.e.menu?menuNamesE[s.e.menu]:m.name+' · '+tabsE.find(q=>q[0]===currentE(s).tab)[1]
}
function pauseE(s){
 if(!s.e)return
 currentE(s).replay=false;s.e.last=null
}
function liveE(s){return guidedE(s)&&currentE(s).replay}
function advanceE(s,now){
 const l=currentE(s),e=s.e
 if(!liveE(s)||e.menu||!['try','circuit'].includes(l.tab)||s.reader||e.reduce){pauseE(s);return false}
 if(e.last==null){e.last=now;return false}
 const elapsed=Math.max(0,now-e.last)
 if(elapsed<40)return false
 e.last=now
 l.at=Math.min(1,l.at+Math.min(elapsed,250)/(storiesE[l.id].plant?10400:6200))
 if(l.at>=1)pauseE(s)
 return true
}
function showMenuE(s,menu){
 requireBG(Object.hasOwn(menuNamesE,menu),'Choose a lab tool.')
 if(menu===s.e.menu)return
 if(menu==='try-part')beginSparesE(s,pinName(s.w.selected))
 pauseE(s)
 const e=s.e
 if(menu==='targets')startTargetsE(s)
 if(menu==='bench'){e.used=true;benchE(s)}
 e.history=[...e.history.slice(-7),e.menu]
 e.menu=menu
 if(menu==='input'){const l=currentE(s);e.draft={bits:l.bits,stress:l.stress}}
}
function closeMenuE(s,all=false){
 pauseE(s)
 const e=s.e
 e.menu=all?'':e.history.pop()||''
 if(all)e.history=[]
}
function selectLabE(s,id){
 requireBG(idsE.includes(id),'Choose a lab.')
 closeMenuE(s,true)
 const e=s.e
 e.id=id
 e.labs[id]??=labE(id)
}
function changeTabE(s,tab){
 requireBG(tabsE.some(q=>q[0]===tab),'Choose Try it, Circuit, Build or Repair.')
 const l=currentE(s)
 closeMenuE(s,true)
 l.tab=tab
 if(tab==='build'){
    jump(l.s,'build')
    if(l.s.w.conflict)l.s.w.selected=l.s.w.conflict.key
 }
}
function setE(l,v,undo=false){
 const m=storiesE[l.id],old=valueE(l)
 if(v===old)return
 if(!m.plant){
    const p=partsE(l.s.w.d).c
    const conflict=l.s.w.conflict
    changePart(l.s,p.ref,+Number(v*m.factor).toPrecision(11))
    if(conflict)l.s.w.conflict=conflict
    l.issue=null
 }else{
    l.s.rule=ruleE(l.id,v);l.setting=v
 }
 if(!undo)l.undo=[...l.undo.slice(-17),old]
 l.check=null;l.seen=false
 l.s.note='';l.s.alert='';l.s.probes=false
}
function eventE(l,dir=1){
 const ticks=focusEventsE(l),n=storiesE[l.id].n,i=Math.round(l.at*n)
 l.at=(dir===1?ticks.find(j=>j>i)??0:ticks.findLast(j=>j<i)??n)/n
}
function rememberViewE(s){
 const l=currentE(s)
 if(l.tab==='build')l.s.view={...s.view}
 else if(l.tab==='repair'&&l.issue)l.issue.s.view={...s.view}
}
function pointE(s,id,x,y){
 if(id==='cursor')return clip((x-s.scopeRegion.x)/s.scopeRegion.w,0,1)
 if(id==='orbit'&&s.sceneRegion){
    const l=currentE(s)
    if(l.tab==='build')return pointCommand(l.s,id,x,y)
 }
 return null
}
function moveE(s,id,k){
 if(id==='cursor'&&['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home','End','PageUp','PageDown'].includes(k)){
    const n=s.count-1,d=k==='ArrowRight'||k==='ArrowUp'||k==='PageUp'?1:-1
    const i=Math.round(s.cursor*n)+(k.startsWith('Page')?Math.max(1,Math.round(n/10)):1)*d
    actionE(s,id,k==='Home'?0:k==='End'?1:clip(i/n,0,1));return true
 }
 if(id==='orbit'){
    const l=currentE(s),u=l.tab==='build'?l.s:l.issue?.s
    if(u&&keyMove(u,id,k)){s.view={...u.view};return true}
 }
 return false
}
function shortcutE(s,key,e){
 if(e.key==='Escape')return s.alert||s.note?'dismiss':'e-close'
 if(key.startsWith('field:')){
   if(e.key==='Enter'&&key.startsWith('field:limit'))return 'e-apply-limits'
   if(e.key==='Enter'&&key==='field:nodeOut')return 'e-open'
   if(e.key==='Enter'&&key==='field:aim')return 'e-plan'
   if(e.key==='Enter'&&key==='field:spares')return 'e-rank'
   if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))return key==='field:source'?'e-open':key==='field:memo'?'e-capture':null
   return null
 }
 if(e.metaKey||e.ctrlKey){
    if(e.key.toLowerCase()==='k')return 'e-menu:menu'
    if(e.key.toLowerCase()==='s')return 'e-download:book'
    if(e.key.toLowerCase()==='z'&&!s.e.menu){
       const l=currentE(s)
       if(l.tab==='build'&&l.s.w.undo.length)return 'e-board:undo'
       if(l.tab==='try'&&l.undo.length)return 'e-undo'
    }
 }
 return null
}
function fieldE(s,key,raw){
 const e=s.e
 if(key==='limit0'||key==='limit1'){e.requirements[+key.at(-1)]=String(raw);e.reviewed=false}
 else if(key==='nodeOut')e.node=String(raw).trim().slice(0,48)
 else if(key==='aim'){e.prompt=String(raw).slice(0,140);e.proposal=null}
 else if(key==='spares'){e.spares.values=String(raw).slice(0,240);e.spares.result=null}
 else if(key==='source'){e.input=String(raw);e.filename=''}
 else if(key==='memo')currentE(s).note=String(raw).slice(0,400)
 else throw Error('This field is unavailable.')
}
function checkE(l){
 l.check=scanE(l)
 return l.check
}
function chooseTrialE(l,test){
 requireBG([0,1,2].includes(test),'Choose a test condition.')
 l.seen=false;l.trial=test;l.at=storiesE[l.id].preview[test]??.5
}
function actionE(s,id,arg){
 s.note=s.alert=''
 try{
 const e=s.e,l=currentE(s),[key,v,extra]=id.split(':'),m=storiesE[l.id]
 requireBG(guidedE(s)||['e-return','e-review','e-adopt'].includes(key),'Return to the guided labs first.')
 const was=l.replay
 if(key!=='e-play')pauseE(s)
 switch(key){
   case 'e-defaults':case 'e-apply-limits':case 'e-try-limit':return taskActionE(s,key,v)
   case 'e-draft':case 'e-band':case 'e-plan':case 'e-accept':case 'e-part':case 'e-rank':case 'e-option':case 'e-keep':return designActionE(s,key,v)
   case 'e-bench':case 'e-bmap':case 'e-bsave':case 'e-bpin':case 'e-btab':case 'e-bmode':case 'e-bpoint':return benchActionE(s,key,v)
   case 'e-lab':selectLabE(s,v);break
   case 'e-menu':showMenuE(s,v);break
   case 'e-tab':changeTabE(s,v);break
   case 'e-close':
     if(e.menu)closeMenuE(s)
     else if(l.tab!=='try')changeTabE(s,'try')
     break
   case 'dismiss':break
   case 'reader':s.reader=!s.reader;break
   case 'e-set':case 'e-undo':{
     const undo=key==='e-undo',value=undo?l.undo.at(-1):settingsE(l)[Number(v)]
     requireBG(finite(value),'Choose an available setting.')
     setE(l,value,undo)
     if(undo)l.undo.pop()
     if(e.menu==='compare')changeTabE(s,'try')
     break}
   case 'e-trial':chooseTrialE(l,+v);break
   case 'e-test':checkE(l);break
   case 'e-moment':eventE(l,v==='prev'?-1:1);break
   case 'e-next':eventE(l);break
   case 'e-rewind':l.at=0;break
   case 'e-play':
     if(s.reader||e.reduce)eventE(l)
     else{
       if(l.at>=1||!l.seen&&!was)l.at=0
       l.seen=true;l.replay=!was;e.last=null
     }
     break
   case 'cursor':{
     requireBG(finite(arg),'Choose a position on the timeline.')
     l.at=Math.round(clip(arg,0,1)*m.n)/m.n;l.seen=true;break}
   case 'e-bit':{
     const a=e.draft.bits.split('')
     requireBG(Object.hasOwn(a,v)&&Number.isInteger(+v)&&+v>=0&&+v<16,'Pick a time block.')
     a[v]=a[v]==='1'?'0':'1'
     e.draft.bits=a.join('');break}
   case 'e-pattern':
     requireBG(['empty','full','start'].includes(v),'Choose a valid pattern.')
     e.draft.bits=v==='start'?l.bits:(v==='full'?'1':'0').repeat(16);break
   case 'e-stress':requireBG([.75,1,1.25].includes(+v),'Choose a workload.');e.draft.stress=+v;break
   case 'e-custom':
     requireBG(e.menu==='input'&&/^[01]{16}$/.test(e.draft?.bits),'Make a test first.')
     l.bits=e.draft.bits;l.stress=e.draft.stress
     chooseTrialE(l,2);changeTabE(s,'try');break
   case 'e-focus':
     requireBG(['V','R','C','gate'].includes(v),'Choose a component.')
     l.focus=v
     if(v!=='gate')selectPart(l.s,partsE(l.s.w.d)[v.toLowerCase()].ref)
     break
   case 'e-why':l.why=!l.why;break
   case 'e-lead':selectLead(l.s,v);changeTabE(s,'build');break
   case 'e-board':case 'orbit':case 'hole':case 'pin':case 'bank':case 'yaw':case 'view':case 'zoom':
      boardActionE(s,id,arg);break
   case 'e-fault':case 'e-reveal':case 'e-fix':case 'e-recheck':case 'e-cases':case 'e-repair-report':
      return repairActionE(s,key,v)
   default:return fileActionE(s,key,v,extra)
 }
 }catch(err){s.alert=String(err.message||'Unable to complete that action.').slice(0,300)}
}
