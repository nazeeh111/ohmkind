// Direct manipulation affects only virtual stimuli. Editing the rule reuses the
// same drive. Device checks have their own independent reference input domain.
function spanDriveF(f){
 const trace=traceForF(f)
 return {before:[...trace[0].drive],after:[...trace.at(-1).drive]}
}
function manualTraceF(d,m){
 requireBG([m.before,m.after].every(a=>Array.isArray(a)&&a.length===d.lanes.length&&a.every(v=>finite(v)&&v>=0&&v<=1)),'Check the manual input levels.')
 const turns=m.edges||[{at:50,drive:m.after}]
 let step=-1
 return simulationF(d,400,(i,j)=>{
    if(i===0&&turns[step+1]?.at===j)step++
    return (turns[step]?.drive||m.before)[i]
 },[],true,m.before)
}
function presentF(f,i,val,animate){
 const d=f.d,l=d.lanes[i]
 const sample=pointNowF(f),before=[...(f.dragOrigin||sample.drive)],after=[...before]
 after[i]=val
 const continuous=animate&&f.replay&&f.event&&f.mode==='hands'&&f.manual?.edges&&f.at<398
 // A second tap while the timer is running is another edge in the same
 // simulation, preserving capacitor charge, hysteresis and mechanical motion.
 if(continuous&&before[i]===after[i])return
 const at=continuous?f.at+1:50
 const edge={at,drive:after}
 f.manual=continuous?{...f.manual,after,edges:[...f.manual.edges,edge]}:{before,after,edges:[edge],angle:sample.rotation}
 f.states=d.lanes.map((p,j)=>+(p.side==='high'?after[j]>=p.trip/inputsF[p.id].max:after[j]<=p.trip/inputsF[p.id].max))
 f.mode='hands';f.trace=null;f.lane=i;f.ref='R'+(i+1)
 const rows=traceForF(f),change=rows.findLastIndex((q,j)=>j>=at&&q.on!==rows[j-1].on)
 // Complete the actual travel. A pulse may end without producing a request.
 const last=change>=0?change:at
 const settled=d.output==='flag'?rows.findIndex((r,j)=>j>=last+18&&r.pose===8*Number(r.on)):-1
 const tail=d.output==='fan'?(rows[last].on?46:62):12
 const stop=change<0?at+Math.max(65,22+d.wait/tickF):change+tail
 f.stopAt=clip(Math.max(stop,settled),at,399)
 pauseF(f)
 f.event=!!(animate&&f.page==='home'&&before[i]!==after[i])
 setAtF(f,f.event?at:f.stopAt)
 f.replay=f.event
}
function adjustSensorF(f,i,volts){
 requireBG(f.d.lanes[i]&&!inputsF[f.d.lanes[i].id].binary&&finite(volts)&&volts>=0&&volts<=1,'Select a numeric input.')
 presentF(f,i,Math.round(volts*1000)/1000,false)
}
function slideKeyF(s,key,code){
 const f=s.e.product,i=Number(key.split(':')[1])
 if(!['Home','End','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown'].includes(code)||!f.d.lanes[i])return false
 const value=pointNowF(f).drive[i],step=code.startsWith('Page')?.10:.01
 const next=code==='Home'?0:code==='End'?1:clip(value+(code==='ArrowUp'||code==='ArrowRight'||code==='PageUp'?step:-step),0,1)
 adjustSensorF(f,i,next)
 return true
}
function sliderAriaF(s,el,key){
 const i=Number(key.split(':')[1]),f=s.e.product,t=inputsF[f.d.lanes[i].id],v=pointNowF(f).drive[i]
 el.setAttribute('role','slider')
 el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String(t.max))
 el.setAttribute('aria-valuenow',String(+((v*t.max).toFixed(3))))
 el.setAttribute('aria-valuetext',unitF(f.d.lanes[i],v))
 el.setAttribute('aria-keyshortcuts','ArrowRight ArrowLeft ArrowUp ArrowDown PageUp PageDown Home End')
}
function prepareGestureF(s,key){
 if(!activeF(s))return
 const f=s.e.product
 if(key?.startsWith('sensor:')){
    f.dragOrigin=[...pointNowF(f).drive];pauseF(f)
 }else f.dragOrigin=null
}
function clearGestureF(s){if(s.e?.product)s.e.product.dragOrigin=null}
function quickCauseF(f){
 const row=pointNowF(f),d=f.d
 const who=f.mode==='hands'?row.gates.findIndex((q,i)=>!q&&readDriveF(f)[i]===0):-1
 const lane=who<0?0:who
 return {id:'f-hot:'+lane,label:toggleLabelF(d.lanes[lane],row.drive[lane]),lane}
}
// Maintain a single set of embedded images so pausing and scrubbing don't decode
// every JPEG again. A self-contained SVG is used outside the browser.
let photoLibraryF=false
function bootArtworkF(){
 if(typeof document==='undefined'||typeof document.createElementNS!=='function'||typeof window?.SVGUseElement==='undefined')return
 const svg=document.getElementById('ohm-photo-defs')
 if(!svg)return
 try{
   const ns='http://www.w3.org/2000/svg',ln='http://www.w3.org/1999/xlink'
   for(let [key,spec] of Object.entries(photosF)){
      const image=document.createElementNS(ns,'image')
      image.setAttribute('id','ohm-sample-'+key)
      image.setAttribute('width','1');image.setAttribute('height','1')
      image.setAttribute('preserveAspectRatio','none')
      image.setAttributeNS(ln,'xlink:href',spec.data)
      image.addEventListener('error',()=>{photoLibraryF=false},{once:true})
      svg.appendChild(image)
   }
   photoLibraryF=true
 }catch{photoLibraryF=false}
}
