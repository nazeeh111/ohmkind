// The studio shares the validated device and board with the instrument and
// assembly tools. The assistant, camera and temporary proposals stay local.
const pages=['Brief','Parts','Schematic','Board','Simulate','Release']
const views=['system','assembled','copper','exploded','case','wires','breadboard']
const product=u=>u.s.e.product
const refLetter=i=>i?'B':'A'
const round=(n,k=2)=>Number(n.toFixed(k))
const dollars=cents=>'$'+(cents/100).toFixed(2)
const inputName=(d,i)=>inputsF[d.lanes[i].id].title
const outputName=d=>outputsF[d.output].title
const viewName=v=>({assembled:'PCB',system:'System',copper:'Copper',exploded:'Exploded',case:'Case',wires:'Wire',breadboard:'Breadboard'})[v]
const sizeOf=b=>mmF(b.w)+' × '+mmF(b.h)+' mm'
const same=(a,b)=>stampF(a)===stampF(b)
const target=f=>f.csv?.want?recordResultF(f):null
const contextKey=f=>stampF([f.rev,f.d,f.pattern,f.csv?.text])
const linkedParts=(f,key)=>boardForF(f).parts.filter(p=>p.pads.some(q=>q.net===key))
const pinList=f=>boardForF(f).pads.filter(p=>p.ref[0]==='J')
function endpoints(f){
 return pinList(f).map(p=>{
    const n=+p.ref.slice(1)-1,i=Math.floor(n/2),output=!!(n%2),letter=refLetter(i)
    return {name:p.key,remote:(output?'ADC':'S')+letter+'.'+p.no,
      port:output?'Controller '+letter:inputName(f.d,i),out:output,ground:p.no===2,i,net:p.net}
 })
}
function harness(f){
 return endpoints(f).map(p=>[p.name,p.remote])
}
// Terminal names are identities, not colors. Traverse the observed patch
// cords and plated header nets independently of their expected partners.
function inspect(f,wires){
 const points=endpoints(f),labels=new Map(),expected=new Map(),used=new Set(),graph=new Map()
 const connect=(a,b)=>{graph.get(a).push(b);graph.get(b).push(a)}
 for(const p of points){
   graph.set(p.name,[]);graph.set(p.remote,[])
   labels.set(p.name,p);labels.set(p.remote,p);expected.set(p.remote,p.net)
 }
 const groups=new Map()
 for(const p of points){
   if(groups.has(p.net))connect(groups.get(p.net),p.name)
   else groups.set(p.net,p.name)
 }
 requireBG(Array.isArray(wires)&&wires.length<=points.length,'Choose one cord per socket.')
 for(const pair of wires){
   requireBG(Array.isArray(pair)&&pair.length===2,'Choose a pair of terminals.')
   const [a,b]=pair
   requireBG(typeof a==='string'&&typeof b==='string'&&labels.get(a)?.name===a&&labels.get(b)?.remote===b&&!used.has(a)&&!used.has(b),'Use one free board pin and one free device pin.')
   connect(a,b);used.add(a);used.add(b)
 }
 const missing=points.filter(p=>!used.has(p.name)),bad=[],nets={}
 for(const p of points){
   const q=[p.remote],seen=new Set()
   for(const name of q){
     if(seen.has(name))continue
     seen.add(name)
     for(const other of graph.get(name))if(!seen.has(other))q.push(other)
   }
   const from=[...seen].filter(k=>!expected.has(k)).map(k=>labels.get(k).net)
   const net=from[0]||null
   nets[p.remote]=net
   if(net&&net!==expected.get(p.remote)){
      const wire=wires.find(w=>w[1]===p.remote)
      const reason=net==='GND'?'The signal is tied to the return.':p.ground?'The return would carry a signal.':'The controller would read the wrong signal.'
      bad.push({wire,reason,net,wanted:p.net,point:p})
   }
 }
 return {nets,missing,bad,complete:!missing.length&&!bad.length,points,
   next:missing.map(pin=>{
      const other=points.find(q=>!used.has(q.remote)&&q.net===pin.net)
      return other?{...pin,remote:other.remote}:null
   }).find(Boolean)||null}
}
function defaultBuild(f){
 return {wires:harness(f),count:1,prices:{},bare:null}
}
function partKey(p){return [p.type,p.type==='header'?'2P':p.value,p.detail].join('/')}
function stock(f,build){
 const groups=new Map()
 for(const p of boardForF(f).parts){
    const key=partKey(p)
    if(!groups.has(key))groups.set(key,{key,refs:[],p,price:build.prices[key]??Math.round(100*p.cost)})
    groups.get(key).refs.push(p.ref)
 }
 const rows=[...groups.values()].map(r=>({...r,qty:r.refs.length*build.count,total:r.refs.length*build.count*r.price}))
 const parts=rows.reduce((n,r)=>n+r.total,0),pcb=build.bare===null?null:build.bare*build.count
 return {rows,parts,pcb,total:parts+(pcb??0)}
}
function sanitize(f,b){
 checkKeysF(b,['count','bare','prices','wires'],'build plan')
 const validPrice=n=>integerF(n,0,999999)
 requireBG(integerF(b.count,1,1000)&&(b.bare===null||validPrice(b.bare)),'Use 1 to 1,000 boards and valid prices.')
 requireBG(b.prices&&typeof b.prices==='object'&&!Array.isArray(b.prices),'Check the parts worksheet.')
 const keys=new Set(boardForF(f).parts.map(partKey))
 for(const [k,v] of Object.entries(b.prices))requireBG(keys.has(k)&&validPrice(v),'Check which prices match this board.')
 inspect(f,b.wires)
 return copyF(b)
}
const saveVersion='BenchGuide-design-2',legacySave='BenchGuide-design-1'
const desktops=new WeakMap()
function workspaceId(f){
 if(!desktops.has(f))desktops.set(f,{})
 return desktops.get(f)
}
function retain(from,to){
 desktops.set(to,workspaceId(from))
 return to
}
function sessionFor(u){
 return {f:u.bound,build:u.build,page:u.page,view:u.view,layer:u.layer,tests:u.tests,topology:u.topology}
}
function projectList(u,next){
 const sessions=u.older.filter(o=>workspaceId(o.f)!==workspaceId(next)&&workspaceId(o.f)!==workspaceId(u.bound))
 return [...sessions.slice(-7),sessionFor(u)]
}
function pendingEdit(u){return !!(u.trial||u.brief&&!same(u.brief,product(u).d))}
function settled(u){
 requireBG(!pendingEdit(u),'Apply or discard the preview or brief changes first.')
}
function portable(u){
 settled(u)
 const f=product(u)
 const body=JSON.stringify({format:saveVersion,workspace:JSON.parse(saveDeskBG(f).body),
   build:sanitize(f,u.build),page:u.page,view:u.view,layer:u.layer,tests:validateTests(u.tests)},null,2)+'\n'
 requireBG(new TextEncoder().encode(body).length<=8e6,'Use a smaller signal or export the project on its own.')
 return {filename:'benchguide-design.json',mime:'application/json',body}
}
function restore(data){
 const old=data?.format===legacySave
 checkKeysF(data,['format','workspace','build','page','view',...(old?[]:['layer','tests'])],'design')
 requireBG((old||data.format===saveVersion)&&pages.includes(data.page)&&views.includes(data.view),'Check the workspace version and view.')
 const f=openDeskBG(data.workspace),scene=stateBG(f).scene
 const layer=old?(['front','back'].includes(scene)?scene:'both'):data.layer
 requireBG(['front','back','both'].includes(layer),'Choose a copper layer.')
 return {f,build:sanitize(f,data.build),view:data.view,page:data.page,layer,tests:old?[]:validateTests(data.tests)}
}
function sheet(f,b){
 const data=stock(f,b)
 const out=[['Item','References','Specification','Boards','Total quantity','Unit USD','Subtotal USD','Price basis']]
 for(const {p,refs,key,qty,price,total} of data.rows){
    out.push([p.type,refs.join(' '),p.type==='header'?p.detail:p.value+' '+p.detail,b.count,qty,(price/100).toFixed(2),(total/100).toFixed(2),Object.hasOwn(b.prices,key)?'Entered':'Estimate'])
 }
 if(b.bare!==null)out.push(['Bare PCB','',sizeOf(boardForF(f)),b.count,b.count,(b.bare/100).toFixed(2),(data.pcb/100).toFixed(2),'Entered'])
 out.push(['Subtotal','','Filter card only','','','',(data.total/100).toFixed(2),'No fabrication quote'])
 return out.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
}
function checkContext(u){
 const f=product(u)
 return stampF([contextKey(f),u.build,u.tests,exerciseSummary(f),stateBG(f).caseGap,f.d.lanes.map((l,i)=>{
    const w=f.boards?.[i]?.u&&currentE(f.boards[i].u).s.w
    return w&&w.rev>1?[w.rev,w.placed]:null
 })])
}
function currentReview(u){
 return u.check&&!pendingEdit(u)&&u.check.id===checkContext(u)&&checkedF(product(u))?u.check:null
}
function verify(u){
 settled(u)
 const f=product(u),r=testWorkF(f),patch=inspect(f,u.build.wires),mechanical=caseBG(f)
 const bad=target(f)?.errors.length??null
 const results=[{key:'copper',title:'PCB connections',passed:r.board.passed,detail:r.board.issues[0]||r.board.nets.length+' nets reconstructed from both copper layers.'},
   {key:'diagram',title:'Circuit plan',passed:r.signals.every(t=>t.equivalent),detail:r.signals.length+' input plans compared with their SPICE networks.'},
   {key:'logic',title:'Controller timing',passed:r.logic.passed,detail:r.logic.problems?r.logic.problems+' of '+r.logic.total+' simulated cases failed.':r.logic.total+' simulated cases across component tolerances.'},
   {key:'wires',title:'Virtual wiring',passed:patch.complete,detail:patch.bad[0]?.reason|| (patch.missing.length?patch.missing.length+' missing connections.':u.build.wires.length+' cords traced to the intended nets.')},
   {key:'case',title:'Case clearance',passed:!mechanical.issues.length,detail:mechanical.issues[0]||'Nominal openings and pad clearance checked.'},
   {key:'target',title:'Recorded goal',passed:bad==null?null:bad===0,detail:bad===null?'No desired output supplied.':(bad===1?'1 sample differs':bad+' of 400 samples differ')+' at nominal values.'}]
 const named=testResults(u),passed=named.filter(q=>q.pass).length
 if(named.length)results.push({key:'tests',title:'Saved tests',passed:passed===named.length,
    detail:passed+' / '+named.length+' passing across all modeled component settings.'})
 u.check={id:checkContext(u),results,pass:results.every(r=>r.passed!==false),
    study:proofSummary(f),practice:exerciseSummary(f),named}
 return u.check
}
function file(u,kind){
 const f=product(u)
 if(kind==='save')return portable(u)
 if(kind==='bom')return {filename:'benchguide-parts.csv',mime:'text/csv',body:sheet(f,u.build)}
 if(kind==='packet'){
    settled(u)
    const q=currentReview(u)
    requireBG(q?.pass,'Run the checks and resolve findings before exporting the review.')
    const files=dossierBG(f)
    files['design.json']=portable(u).body
    files['parts-budget.csv']=sheet(f,u.build)
    files['virtual-wiring.json']=JSON.stringify({model:'Simulated connectors only',patch:u.build.wires,trace:inspect(f,u.build.wires).nets},null,2)
    files['design-review.json']=JSON.stringify({revision:f.rev,simulation:true,physical:false,
       checks:q.results,savedTests:q.named,timingStudy:q.study,practice:q.practice,status:'draft reviewed'},null,2)
    files['READ-ME-FIRST.txt']+='\nDESIGN REVIEW\n'+'Draft reviewed in simulation.'+
       ' No manufacturing or power approval. Project traces assume correct virtual wiring. The patch exercise and user-entered parts budget are separate. The timing study varies inputs outside the fitted trace. Only saved tests have user-selected timing rules. Practice observations are simulations and are not restored as evidence. Open design.json in the design workspace to resume.\n'
    return {filename:'benchguide-draft-r'+f.rev+'.zip',mime:'application/zip',body:zipF(files)}
 }
 return ['cover','tray','vcd','proposal','stress'].includes(kind)?sendBG(f,kind):downloadF(f,kind)
}
function fresh(s){
 const f=s.e.product
 return {s,bound:f,topology:topology(f),base:contextKey(f),build:defaultBuild(f),page:'Board',view:'system',layer:'both',panel:'guide',
   tree:false,modal:'',draft:'',chat:[],tests:[],testCache:null,lastTest:null,patches:[],start:'',focusNet:'',
   trial:null,check:null,running:false,error:'',notice:'',plot:true,compact:false,narrow:false,drawer:false,
   cuPins:[],cuPlain:false,cuNoScale:false,cuScope:false,
   pose:{yaw:-15,tilt:48,zoom:1},shift:[0,0],older:[],signals:[],sequence:null,brief:null,scope:'volts',
   focus:false,lesson:null,exercise:false,orbited:false,search:'',component:null,imported:null,
   pad:null,schematicZoom:1,shiftCell:0,paste:'',idea:'',top:false}
}
function synchronize(u){
 const f=product(u),changed=f!==u.bound
 if(changed){
    if(workspaceId(f)===workspaceId(u.bound))u.bound=f
    else{
       const older=projectList(u,f),state=u.older.find(o=>workspaceId(o.f)===workspaceId(f))
       const saved=state?{build:state.build,page:state.page,view:state.view,layer:state.layer,tests:state.tests,topology:state.topology}:{}
       Object.assign(u,fresh(u.s),{older,...saved,pad:u.pad,noKeys:u.noKeys})
    }
 }
 if(!changed&&contextKey(f)===u.base)return
 u.check=u.trial=u.brief=null;u.lesson=null;u.running=false;u.component=null;u.exercise=false
 u.base=contextKey(f);u.start=u.focusNet='';u.cuPins=[]
 const vars=new Set(boardForF(f).parts.map(partKey))
 u.build.prices=Object.fromEntries(Object.entries(u.build.prices).filter(([k])=>vars.has(k)))
 try{inspect(f,u.build.wires)}catch{u.build.wires=[];u.patches=[]}
 if(u.topology!==topology(f)){
   u.build.wires=[];u.patches=[];u.view='wires'
 }
 u.topology=topology(f)
}
function topology(f){return stampF(f.d.lanes.map(l=>l.id))}
function changedPatch(u,wires){
 const f=product(u)
 inspect(f,wires)
 if(same(u.build.wires,wires)){u.start='';return}
 u.patches=[...u.patches.slice(-31),u.build.wires]
 u.build.wires=wires;u.start='';u.check=null;u.running=false
}
function chooseEnd(u,name){
 const f=product(u)
 requireBG(endpoints(f).some(p=>[p.name,p.remote].includes(name)),'Choose a terminal on this project.')
 const cord=u.build.wires.find(w=>w.includes(name))
 if(cord){changedPatch(u,u.build.wires.filter(w=>w!==cord));return}
 if(!u.start){u.start=name;return}
 if(u.start===name){u.start='';return}
 requireBG(name.startsWith('J')!==u.start.startsWith('J'),'Connect a device pin to a board pin. Select the same pin to cancel.')
 const pair=name.startsWith('J')?[name,u.start]:[u.start,name]
 changedPatch(u,[...u.build.wires,pair])
}
