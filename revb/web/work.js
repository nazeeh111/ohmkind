const $=id=>document.getElementById(id),show=(id,t)=>$(id).textContent=t
const titles={measured:'Contact and signal lab',passive:'RC low-pass filter',active:'Buffered filter',multistage:'Two-stage ladder'}
const labels={capacitance:'Wrong capacitor',contact:'Poor contact',short:'Supply short',wiring:'Misplaced lead',polarity:'Reversed capacitor',occupancy:'Missing lead',performance:'Gain loss',healthy:'Known good'}
const desc={capacitance:'DC passes because the capacitor has charged. The slow rise and extra attenuation point to the time constant. Read the value on C1.',contact:'The lead is visible but its electrical contact is poor. Inspect the socket and lead before reseating.',occupancy:'The expected lead is missing. Compare its designated socket with the physical strip.',wiring:'A lead lands on the wrong strip. Compare the blue target with the orange observed location.',short:'A measured link joins the source terminals. Keep the supply disconnected and inspect for a bridge.',polarity:'Check the stripe on C1. Its negative terminal belongs on the return strip.',performance:'The connections match. Check the input and output readings for a gain or loading error.',healthy:'The supplied evidence agrees with the loaded simulation for this revision.',unknown:'Evidence is incomplete or stale. Collect a new observation set before drawing a conclusion.',identity:'Inspect the part label and pin count against the design.'}
let stage=1,mode='step',ref='C1',pin=0,probe=false,alt=false,current,source,custom=false,history=[],trace=null,token=0
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
const netloc=n=>Object.keys(current.parts).flatMap(r=>current.parts[r].nets.map((net,i)=>net==n?current.plan[r][i]:null)).filter(Boolean)
function focusPart(r,i=0){ref=r;pin=i;paint()}
function selectCase(){
 token++;custom=false;trace=null;history=[];stage=1
 const sensor=$('circuit').value==='measured'
 for(const o of $('scenario').options)o.disabled=sensor&&!['capacitance','contact','performance','occupancy','healthy'].includes(o.value)
 if(sensor){alt=false;if($('scenario').selectedOptions[0].disabled)$('scenario').value='contact'}
 source=DB[$('circuit').value+'-'+$('scenario').value+'-'+Number(alt)]
 current=source
 ref=Object.keys(current.parts).find(r=>current.case.obs.parts[r].pins.some((p,i)=>p.occupied!==true||p.contact!='good'||p.hole!=current.plan[r][i]))||'C1'
 if(current.diagnosis=='short')ref='V1'
 pin=0;paint()
}
function chartUpdate(){
 $('graph').innerHTML=chart(current,mode)
 document.querySelectorAll('[data-mode]').forEach(b=>pressed(b,mode===b.dataset.mode))
 const tip=i=>{
   if(!current.nominal){show('graphTip','');return}
   const reading=current.case.capture.samples[mode][i],pred=current.nominal[mode][i]
   const unit={step:'V',db:'dBV',phase:'°'}[mode],pos=mode==='step'?((i+1)*current.dt*1000).toFixed(2)+' ms':current.frequencies[i]+' Hz'
   show('graphTip',pos+'　·　Observed '+reading.toFixed(3)+' '+unit+'　·　Expected '+pred.toFixed(3)+' '+unit)
 }
 tip(current.checks?.[mode]?.index||0)
 $('graph').onpointermove=e=>{if(!current.nominal)return;const rect=$('graph').firstElementChild.getBoundingClientRect(),k=((e.clientX-rect.left)/rect.width*760-65)/640
 const i=mode=='step'?Math.round(59*k):Math.round(6*k);tip(Math.min(current.nominal[mode].length-1,Math.max(i,0)))}
}
function paint(){
 const v=current,p=v.parts[ref],h=v.plan[ref][pin],k=v.diagnosis,order=Object.keys(v.parts),idx=order.indexOf(ref),record=v.case
 const built=record?.obs.parts[ref]?.pins[pin]
 show('title',custom?'Imported circuit':titles[$('circuit').value])
 show('subtitle',(custom?(record?'User-supplied record':'Assembly plan'):'Synthetic replay')+'　/　'+order.length+' parts　/　'+new Set(Object.values(v.parts).flatMap(p=>p.nets)).size+' nets')
 $('circuit').value=custom?'imported':$('circuit').value;$('scenario').disabled=custom;$('layout').disabled=custom||$('circuit').value==='measured'
 pressed($('layout'),alt);pressed($('probe'),probe)
 document.querySelectorAll('[data-stage]').forEach(b=>{pressed(b,stage==b.dataset.stage);b.disabled=+b.dataset.stage===2&&(!source?.fixed||custom)})
 show('maptitle',stage===0?'Placement guide':stage===1?'Planned placement':'Repair guide')
 $('picture').innerHTML=board(v,ref,pin,probe,stage)
 $('hint').innerHTML='<strong>'+safe(ref)+' · Pin '+(pin+1)+' '+signs(ref,pin)+'</strong>　→　<code>'+h+'</code>　'+safe(p.nets[pin])+'　<span class="quiet">Strip '+h.slice(1)+', '+('ABCDE'.indexOf(h[0])+1)+' lamp pulse(s)</span>'
 $('pinbuttons').innerHTML=v.plan[ref].map((hole,i)=>'<button data-pin="'+i+'" aria-pressed="'+(pin===i)+'">'+(i+1)+' '+signs(ref,i)+'　'+hole+'</button>').join('')
 if(probe) $('hint').innerHTML+='<br>Reference '+(netloc('0')[0]||'—')+'　·　Output '+(netloc(v.case?.out||v.output||'out')[0]||'unassigned')+'　·　Locate only. No live routing.'
 $('parts').innerHTML=order.map(r=>'<button data-part="'+r+'" class="part" aria-pressed="'+(r==ref)+'"><b>'+r+'</b><span class="mono">'+safe(v.parts[r].label)+'</span><span class="grow"></span><span>'+v.plan[r].map(h=>'<span class="pin">'+h+'</span>').join('')+'</span></button>').join('')
 show('connection','Connected to '+p.nets[pin]+'　·　'+netloc(p.nets[pin]).join('  /  '))
 show('count','Pin order →')
 const entries=[]
 $('back').disabled=false;$('next').disabled=false
 if(stage===0){
   show('eyebrow','ASSEMBLY　/　'+(idx+1)+' OF '+order.length)
   show('headline','Place '+ref+' · '+p.label)
   show('instruction',({C:'Match the marked negative lead to pin 2. Keep the supply detached.',V:'Locate the two source terminals. Leave the source disconnected.',E:'This ideal source is a simulation model. Supply a verified package mapping before physical use.'})[ref[0]]||'Either end can go first. Each numbered strip connects all five sockets vertically.')
   v.plan[ref].forEach((h,i)=>entries.push(['Pin '+(i+1)+' '+signs(ref,i)+' · '+p.nets[i],h]))
   show('reason','Select a socket label below the board to see its location and lamp pattern.')
   $('back').disabled=idx===0;show('back','Previous');show('next',idx===order.length-1?'Inspect build →':'Next part →')
 }else if(stage===1){
   show('eyebrow',record?'INSPECTION　/　REV '+record.obs.revision:'PLAN ONLY')
   show('headline',trace?'Recheck passed':labels[k]||({unobserved:'Placement ready',unknown:'No valid capture'}[k]||k))
   show('instruction',k==='unobserved'?'The strip layout matches the supplied netlist. Import an observation record to inspect the build.':custom?v.next:desc[k]||v.next)
   if(built?.ohm!=null)entries.push(['Lead resistance',built.ohm.toFixed(2)+' Ω'])
   if(built)entries.push(['Selected lead',built.hole+' · '+(built.occupied===true?'occupied':built.occupied===false?'empty':'unknown')],['Contact',built.contact,built.contact==='good'?'ok':'fail'])
   for(const [m,r] of Object.entries(v.checks||{}))entries.push([({dc:'DC · '+(record.capture.samples.dc[0]).toFixed(3)+' V',step:'Step response',db:'Magnitude',phase:'Phase'})[m],r.pass?'Pass':'Fail',r.pass?'ok':'fail'])
   if(!entries.length)entries.push(['Plan equivalence','Pass','ok'])
   show('reason',trace?'A fresh revision passed structural, identity and response checks.':v.follow_up?'Next check · '+v.follow_up.check+'. No stimulus required.':v.issues?.length?'Response withheld until structural issues are resolved.':'Hardware remains off.')
   show('back','Assemble');show('next',custom?'Import record':trace?'Replay again':source.fixed?'Guide repair →':'View evidence')
 }else{
   show('eyebrow','REPAIR　/　SIMULATION')
   show('headline',({capacitance:'Replace C1 with '+v.parts.C1.label,short:'Remove the bridge',contact:'Reseat the lead',occupancy:'Restore the lead',wiring:'Move the misplaced lead',polarity:'Correct the orientation',performance:'Restore nominal gain'})[k])
   show('instruction','The recorded repair creates a new revision. All earlier measurements are invalidated. Repeat the failed test and the functional suite.')
   entries.push(['Previous verdict',labels[k]],['Planned rechecks','6'],['Physical outputs','Locked'])
   show('reason','This uses the saved healthy fixture. No hardware is changed.')
   show('back','Inspect');show('next','Replay repair →')
 }
 $('stats').innerHTML=entries.map(([a,b,c])=>'<div><span>'+safe(a)+'</span><output class="'+(c||'')+'">'+safe(b)+'</output></div>').join('')
 show('history',JSON.stringify({history,diagnosis:k,issues:v.issues,as_built:v.as_built,checks:v.checks,repair:trace},null,2))
 chartUpdate()
}
function advance(){
 if(stage===0){const keys=Object.keys(current.parts),i=keys.indexOf(ref);if(i+1<keys.length)return focusPart(keys[i+1]);stage=1}
 else if(stage===1){if(custom)return $('import').click();if(trace)return selectCase();if(!source.fixed){document.querySelector('details').open=true;return $('history').scrollIntoView()}stage=2;ref=['short'].includes(current.diagnosis)?'V1':['contact','occupancy','wiring'].includes(current.diagnosis)?'R1':'C1';pin=0}
 else{trace=source.trace;current=source.fixed;stage=1;history.push(trace.before+' → '+trace.after)}
 paint()
}
function boot(){
 $('circuit').value='passive';Object.entries(labels).forEach(([k,t])=>$('scenario').add(new Option(t,k)))
 $('scenario').onchange=$('circuit').onchange=selectCase
 $('layout').onclick=()=>{alt=!alt;selectCase()}
 $('probe').onclick=()=>{probe=!probe;paint()}
 $('next').onclick=advance
 $('back').onclick=()=>{if(stage===0){const keys=Object.keys(current.parts);return focusPart(keys[keys.indexOf(ref)-1])}stage--;if(!stage)ref=Object.keys(current.parts)[0];pin=0;paint()}
 document.addEventListener('click',e=>{
  let t=e.target.closest('[data-part],[data-mode],[data-pin],[data-stage]')
  if(!t)return
  let d=t.dataset
  if(d.part)focusPart(d.part)
  if(d.pin!=null)focusPart(ref,+d.pin)
  if(d.mode){mode=d.mode;chartUpdate()}
  if(d.stage!=null){stage=+d.stage;if(stage===0){ref=Object.keys(current.parts)[0];pin=0}
   if(stage===2){if(trace){current=source;trace=null}stage=1;return advance()}paint()}
 })
 $('picture').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.part){e.preventDefault();focusPart(e.target.dataset.part)}}
 $('save').onclick=()=>{const a=document.createElement('a');a.download='BenchGuide-'+ref+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(current.case||{plan:current.plan,parts:current.parts},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
 $('import').onclick=()=>{show('loaderror','');$('load').showModal()}
 $('close').onclick=()=>$('load').close()
 $('file').onchange=async e=>{const f=e.target.files[0];if(!f)return
 const bytes=await f.arrayBuffer();$('deck').value=new TextDecoder(new Uint8Array(bytes)[0]==255?'utf-16le':'utf-8').decode(bytes)}
 $('example').onclick=()=>$('deck').value='V1 in 0 1\nR1 in out 10k\nC1 out 0 100n\n.end'
 show('help',online?'Linear .asc and SPICE designs, independent case files and saved records.':'Open linear LTspice or SPICE designs and bundled replay records. Run app.py to analyze external measurements.')
 $('open').onclick=async()=>{
  const src=$('deck').value.trim(),out=$('out').value.trim().toLowerCase(),seq=++token
  try{
    const is=src.startsWith('{'),q=is?{action:'check',case:JSON.parse(src)}:{action:'plan',src}
    let result
    if(online){
      const response=await fetch('/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)})
      result=await response.json();if(!response.ok)throw Error(result.error)
    }else if(is){
      result=Object.values(DB).flatMap(d=>[d,d.fixed]).find(x=>x&&JSON.stringify(x.case)===JSON.stringify(q.case))
      if(!result)throw Error('Open the Python app to check external records.')
    }else result=offlinePlan(src)
    if(seq!==token)return
    custom=true;source=current={...result,output:out};alt=false;ref=Object.keys(current.parts)[0];pin=0;trace=null;history=[];stage=is?1:0;paint();$('load').close()
  }catch(e){show('loaderror',e.message)}
 }
 selectCase()
}
function offlinePlan(src){
 if(src.length>32000||src.split('\n').length>500)throw Error('Circuit too large')
 if(/^version /i.test(src))src=ascToDeck(src)
 const parts={},plan={},nodes=new Map(),used={}
 for(let line of src.split(/\r?\n/)){
   let w=line.split(';')[0].trim().split(/\s+/),r=w[0].toUpperCase()
   if(!r||r[0]==='*'||['.TRAN','.AC','.OP'].includes(r))continue
   if(r[0]==='V'&&w.length===5&&w[3].toLowerCase()==='dc')w.splice(3,1)
   if(r==='.END')break
   const n=r[0]==='E'?4:2
   if(!/^[RVLCE][A-Z0-9_]*$/.test(r)||parts[r]||w.length!==n+2||!/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[tgkmunpf]?)$/i.test(w.at(-1)))throw Error('Unsupported model or syntax: '+line)
   const m=w.at(-1).toLowerCase().match(/^(.+?)(meg|[tgkmunpf]?)$/)
   const val=Number(m[1])*10**({'':0,t:12,g:9,meg:6,k:3,m:-3,u:-6,n:-9,p:-12,f:-15}[m[2]])
   if(!Number.isFinite(val)||Math.abs(val)<1e-15||Math.abs(val)>1e12||(r[0]!=='E'&&val<=0)||(r[0]==='V'&&val>3))throw Error('Unsupported range: '+line)
   const nets=w.slice(1,-1).map(t=>t.toLowerCase())
   parts[r]={label:w.at(-1),nets,value:val}
   plan[r]=nets.map(net=>{if(!/^[a-z0-9_+.\-]+$/.test(net))throw Error('Invalid node')
    if(!nodes.has(net))nodes.set(net,nodes.size+1)
    const col=nodes.get(net),j=used[col]||0;used[col]=j+1
    if(j>=5||col>12)throw Error('Board capacity exceeded')
    return 'ABCDE'[j]+col})
 }
 if(!nodes.has('0'))throw Error('Missing return node 0')
 return {parts,plan,checks:{},diagnosis:'unobserved'}
}
const online=typeof location!=='undefined'&&location.protocol==='http:'
if(typeof document!=='undefined')boot()
