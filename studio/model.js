// BenchGuide works on the same objects as the simulator, layout engine and labs.
// The workspace is deliberately transient. A file can never restore "passed".
function locationForOfflineBG(loc){
 const url=new URL(loc.href)
 url.hash='';url.search=''
 if(url.protocol!=='file:'&&url.pathname.endsWith('/'))url.pathname+='index.html'
 return url.href
}
const tabsBG=[
 ['device','Device','deviceF'],['circuit','Schematic','schematicF'],['pcb','PCB','pcbF'],
 ['build','Breadboard','pinF'],['code','Code','codeF'],['test','Review','testsF']
]
function stateBG(f){
 if(!f.workspaceBG)f.workspaceBG={
   tab:'pcb',scene:'assembled',scope:'analog',window:0,labels:true,
   panel:'part',draft:null,redo:[],impact:null,caseGap:1,connectorRoom:0.6,
   buildView:'plan',pin:0,stress:null,activeLog:null,showStress:false,
   fit:null
 }
 return f.workspaceBG
}
function homeBG(f,tab){
 const a=stateBG(f)
 if(tab){
    requireBG(tabsBG.some(t=>t[0]===tab),'Choose an available workspace.')
    a.tab=tab
 }
 if(f.page!=='bench')goF(f,'bench',true)
 f.prior=[]
 f.change=f.offer=null
 if(!refsF(f.d).includes(f.ref)||boardForF(f).parts.find(q=>q.ref===f.ref)?.i!==f.lane)setCardPartF(f,'R'+(f.lane+1))
}
function openBG(s,fragment){
 s.studioBG=true
 const f=s.e.product
 const target=String(fragment||'').slice(1)
 f.view={yaw:-28,tilt:53,zoom:1}
 stateBG(f)
 // The first output transition in a short, labelled simulation is useful
 // even with motion disabled. No fictitious "live" measurements are attached.
 exampleBG(f)
 homeBG(f,tabsBG.find(q=>q[0]===target)?.[0])
 if(['open','new','debug','records','lab','practice','more','help'].includes(target))goF(f,target)
}
function exampleBG(f){
 const a=stateBG(f)
 loadDriveF(f,starterCsvF(f.d),'Example target')
 a.fit=null;a.window=0
 setAtF(f,recordResultF(f).errors?.[0]??99)
}
function partBG(f){
 return boardForF(f).parts.find(p=>p.ref===f.ref)
}
function stagePinsBG(f,p=partBG(f)){
 const w=currentE(practiceF(f)).s.w
 const kind=p.ref[0],names=kind==='J'?(p.pads[0].net.endsWith('_IN')?['V1.1','V1.2']:['C1.1','C1.2']):[kind+'1.1',kind+'1.2']
 // Header pads have NO counterpart in the six-lead rehearsal. For the
 // headers report the reference nodes, never pretend they were inserted.
 return p.pads.map((pin,i)=>({id:pin.key,net:pin.net,local:names[i],
    target:w.plan.map[names[i]],placed:w.placed[names[i]]||null,reference:kind==='J',
    role:i?kind==='R'?'Output':kind==='C'&&f.d.lanes[p.i].polar?'Negative':'Return':
      kind==='C'&&f.d.lanes[p.i].polar?'Positive':kind==='R'?'Input':'Signal'}))
}
function cueBG(f){
 const w=currentE(practiceF(f)).s.w,items=stagePinsBG(f)
 const wanted=stateBG(f).pin
 if(w.conflict)return {local:w.conflict.key,target:w.plan.map[w.conflict.key],conflict:true}
 return (wanted?items[wanted-1]:null)||items.find(q=>!q.placed)||items[0]
}
function beginPracticeBG(f){
 const u=practiceF(f),l=currentE(u),w=l.s.w
 const cue=cueBG(f)
 if(!w.conflict&&w.plan.keys.includes(cue.local)){
    w.selected=cue.local
    l.pick=null
    l.s.bank=null
    l.s.probes=false
 }
 goF(f,'practice')
}
function dirtyBG(f,prev,why){
 const a=stateBG(f),lanes=Array.from({length:Math.max(prev.lanes.length,f.d.lanes.length)},(_,i)=>i)
 a.fit=a.draft=a.stress=a.activeLog=null;a.pin=0;a.showStress=false
 if(!a.restore)a.redo=[]
 a.impact={rev:f.rev,why,previous:prev,
   lanes:lanes.filter(i=>!prev.lanes[i]||!f.d.lanes[i]||deckF(prev.lanes[i])!==deckF(f.d.lanes[i])),
   geometry:stampF([prev.size,prev.moves,prev.locked])!==stampF([f.d.size,f.d.moves,f.d.locked])}
}
function revisionBG(f,redo){
 const a=stateBG(f),stack=redo?a.redo:f.past
 const entry=stack.at(-1)
 requireBG(entry,redo?'Nothing left to redo.':'There is no earlier edit.')
 const kept=f.past.slice(0,-1)
 const current={device:copyF(f.d),pattern:[...f.pattern],why:entry.why}
 a.restore=true
 try{
    requireBG(modelChangeF(f,entry.device,(redo?'Redo · ':'Undo · ')+entry.why.slice(0,260),entry.pattern),'No revision change.')
    if(redo)a.redo.pop()
    else {a.redo=[...a.redo.slice(-19),current];f.past=kept}
 }finally{delete a.restore}
}
function fieldBG(f,key,value){
 const a=stateBG(f)
 if(key==='bgValue')a.draft={id:f.ref,value:String(value).slice(0,24)}
}
function readPartBG(f){
 const p=partBG(f),a=stateBG(f)
 requireBG(p.type!=='header','The header uses a fixed pitch.')
 const l=f.d.lanes[p.i],res=p.type==='resistor',input=a.draft?.id===p.ref?a.draft.value:String(res?l.r/1000:l.c/1000)
 const match=input.trim().match(/^(\d+(?:\.\d+)?|\.\d+)\s*([a-zA-ZµμΩ]*)$/)
 requireBG(match,'Use a decimal value with a unit, such as 4.7 kΩ or 220 nF.')
 const unit=match[2].replace(/[μµ]/g,'u')
 const factors=res?{'':1000,'Ω':1,R:1,ohm:1,k:1000,'kΩ':1000,kohm:1000,K:1000}:{'':1000,u:1000,uF:1000,n:1,nF:1,pF:.001,mF:1e6}
 requireBG(Object.hasOwn(factors,unit),res?'Use kΩ or Ω.':'Use µF, nF or pF.')
 const n=Number((+match[1]*factors[unit]).toPrecision(10))
 requireBG(Number.isFinite(n)&&(res?n>=1000&&n<=100000:n>=1&&n<=1e6),res?'Choose 1 to 100 kΩ.':'Choose 1 nF to 1000 µF.')
 editWorkF(f,(_,m)=>{m[res?'r':'c']=n},'Set '+p.ref+' to '+(res?fmtRF(n):fmtCF(n)))
 a.draft=null
}
function targetBG(f){
 if(!f.csv?.want)return null
 const a=stateBG(f)
 if(!a.fit||a.fit.base!==stampF(packetF(f.d,f.rev))||a.fit.text!==f.csv.text)return null
 return a.fit
}
function findMatchBG(f){
 requireBG(f.csv?.want,'Open a CSV with a want column or load the example target.')
 const a=stateBG(f),base=packetF(f.d,f.rev)
 const report=tuneBG(base,f.csv.text)
 const proposal=report.proposal?proposedF(base,report.proposal):null
 const trial=proposal?replayF(proposal,f.csv):null
 a.fit={base:stampF(base),text:f.csv.text,report,proposal,trial}
 a.scope='logic';f.mode='recorded';a.showStress=false;a.stress=null
 const errors=recordResultF(f).errors
 if(errors.length){setAtF(f,errors[0]);a.window=51}
 a.tab='test';a.panel='part'
}
function keepMatchBG(f){
 const item=targetBG(f)
 requireBG(item?.proposal,'This proposal expired. Compare again.')
 const next=proposedF(packetF(f.d,f.rev),item.report.proposal)
 requireBG(stampF(next)===stampF(item.proposal)&&reviewF(next).pass,'The proposed revision needs further checks.')
 requireBG(combinationsF(next).every(c=>simulationF(next,400,(i,j)=>f.csv.rows[j].input[i],c,true)
    .every((q,i)=>+q.on===f.csv.rows[i].want)),'The fit no longer matches this target.')
 const a=stateBG(f),proof=a.stress?.key===stampF(next)?a.stress:null
 modelChangeF(f,next,'Matched the supplied target in simulation')
 a.stress=proof;a.activeLog={rev:f.rev,text:f.csv.text,settings:item.report.selected.exact}
 testWorkF(f)
}
function nextErrorBG(f){
 requireBG(f.csv?.want,'Choose a test with requested outputs.')
 const errors=recordResultF(f).errors
 requireBG(errors.length,'This trace already matches your target.')
 f.mode='recorded'
 setAtF(f,errors.find(i=>i>f.at)??errors[0])
 const a=stateBG(f);a.scope='logic';a.window=51
}
function keyBG(s,key,e){
 if(!s.studioBG||!activeF(s))return null
 const f=s.e.product
 if(key.startsWith('field:')){
    if(key==='field:bgValue')return e.key==='Enter'?'bg:apply':e.key==='Escape'?'bg:cancel':null
    return null
 }
 const cmd=e.metaKey||e.ctrlKey
 if(cmd&&e.key.toLowerCase()==='z'&&f.page==='bench')return e.shiftKey?'bg:redo':'bg:undo'
 if(cmd&&e.key.toLowerCase()==='y'&&f.page==='bench')return 'bg:redo'
 if(e.key==='Escape'&&f.page==='bench'&&!s.alert&&!s.note)return 'bg:escape'
 if(e.key==='Escape'&&f.page!=='bench'&&!s.alert&&!s.note&&!f.prior.length)return 'bg:home'
 if(f.page!=='bench'||e.altKey||cmd)return null
 if(/^[1-6]$/.test(e.key))return 'bg:tab:'+tabsBG[+e.key-1][0]
 if(e.key===' '&&!key)return 'f-play'
 if(e.key==='?'&&!e.ctrlKey)return 'bg:learn'
 return null
}
// The general placement engine advances in netlist order. When someone starts
// with a different component, finish the part they have in hand first.
function placementIntentBG(f,id){
 if(f.page!=='practice'||!(/^(?:hole:|orbit$|e-board:(?:place|correct)$)/.test(id)))return null
 const u=practiceF(f),l=currentE(u),w=l.s.w
 const lead=w.selected,keys=pinsOf(activePart(w))
 if(l.s.probes||w.placed[lead]||!keys.includes(lead))return null
 return {l,w,lead,keys}
}
function continuePartBG(intent){
 if(!intent)return
 const {l,w,lead,keys}=intent
 if(l.s.w!==w||w.conflict||!w.placed[lead]||l.s.probes)return
 const next=keys.find(k=>!w.placed[k])
 if(!next)return
 w.selected=next
 l.s.bank=null
 l.pick=null
}
function actBG(s,id,arg){
 const f=s.e.product,a=stateBG(f)
 if(!id.startsWith('bg:')){
    if(f.page==='bench'&&id==='f-page:practice'){
       s.alert=s.note='';beginPracticeBG(f);return
    }
    const held=shiftedPlotBG(f)
    if(held&&id.startsWith('f-next:')){
      const events=transitionListF(held.points)
      pauseF(f)
      setAtF(f,id.endsWith(':back')?(events.filter(j=>j<f.at).at(-1)??events.at(-1)):(events.find(j=>j>f.at)??0))
      a.anchor=f.at
      return
    }
    const wasPractice=f.page==='practice',intent=placementIntentBG(f,id)
    const file=onActionF(s,id,arg),after=s.e.product
    if(!s.alert)continuePartBG(intent)
    if(!s.alert&&wasPractice&&['pin','hole','e-board','orbit'].includes(id.split(':')[0])){
       const lead=currentE(practiceF(f)).s.w.selected
       const number=f.lane+1
       const part=lead[0]==='V'?'J'+(f.lane*2+1):lead[0]+number
       if(refsF(f.d).includes(part))setCardPartF(f,part)
       a.pin=0
    }
    if(!s.alert&&id.startsWith('f-next:'))a.anchor=f.at
    if(!s.alert&&after!==f){
        const desk=stateBG(after)
        homeBG(after,desk.resume?desk.tab:'device')
        if(desk.resume)delete desk.resume
    }
    if(!s.alert&&f.page==='bench'&&(id==='orbit'||id.startsWith('f-part:'))){a.draft=null;a.pin=0;a.panel='part'}
    if(file?.filename)file.filename=file.filename.replace(/^ohmkind-/i,'benchguide-')
    return file
 }
 s.alert=s.note=''
 pauseF(f)
 const [,action,x]=id.split(':')
 try{
    switch(action){
      case 'home':a.panel='part';a.pin=0;homeBG(f);break
      case 'tab':
        if(x==='test'&&f.csv?.want&&f.mode!=='recorded'){
           f.mode='recorded';setAtF(f,recordResultF(f).errors?.[0]??f.at)
           a.window=0;a.scope='logic'
        }
        homeBG(f,x);a.panel='part';a.showStress=false;f.epoch++;break
      case 'part':setCardPartF(f,x);a.draft=null;a.pin=0;a.panel='part';break
      case 'pin':a.pin=Number(x);break
      case 'plan':a.buildView=x;break
      case 'cycle':{
        const refs=refsF(f.d);setCardPartF(f,refs[(refs.indexOf(f.ref)+Number(x)+refs.length)%refs.length]);a.pin=0;a.draft=null;break
      }
      case 'lane':setCardPartF(f,'R'+(+x+1));a.draft=null;a.pin=0;break
      case 'mode':a.scene=x;a.panel='part';homeBG(f,'pcb');break
      case 'ratio':a.ratio=Number(x);break
      case 'labels':a.labels=!a.labels;break
      case 'zoom':f.view.zoom=clip(+(f.view.zoom+.15*Number(x)).toFixed(2),.55,2.8);break
      case 'reset':f.view={yaw:-28,tilt:53,zoom:1};break
      case 'panel':a.panel=a.panel===x?'part':x;break
      case 'learn':a.panel=a.panel==='guide'?'part':'guide';break
      case 'escape':a.draft=null;a.panel='part';break
      case 'undo':case 'redo':revisionBG(f,action==='redo');break
      case 'apply':readPartBG(f);break
      case 'cancel':a.draft=null;break
      case 'trace':a.scope=x;break
      case 'window':a.window=a.window?0:51;a.anchor=f.at;break
      case 'stress':a.beforeStress=f.at;stressViewBG(f);break
      case 'stress-close':a.showStress=false;setAtF(f,a.beforeStress??f.at);a.anchor=f.at;break
      case 'stress-example':stressPickBG(f,Number(x));break
      case 'stress-zoom':stressAdvanceBG(f);break
      case 'target':
        if(!f.csv?.want){
           if(f.csv)f.scratch=[...f.scratch.slice(-7),rememberF(f)]
           exampleBG(f)
        }
        f.mode='recorded';a.scope='logic';a.window=0
        setAtF(f,recordResultF(f).errors?.[0]??99)
        homeBG(f,'test');break
      case 'run':testWorkF(f);homeBG(f,'test');break
      case 'fit':findMatchBG(f);a.anchor=f.at;homeBG(f,'test');break
      case 'keep':keepMatchBG(f);a.showStress=false;break
      case 'skip':a.fit=null;break
      case 'error':nextErrorBG(f);a.anchor=f.at;break
      case 'resume':return saveDeskBG(f)
      case 'grab':return sendBG(f,x)
      case 'case':a.caseGap=a.caseGap===1?2:1;break
      case 'move':return onActionF(s,'f-move:'+x+':'+id.split(':')[3])
      case 'pattern':f.mode='sweep';setAtF(f,151);a.window=0;a.scope='analog';break
      default:throw Error('Choose a tool from this workspace.')
    }
 }catch(err){s.alert=err.message||'Check the selected setting.'}
}
