function mountD(){
 const s=initial(),byId=id=>document.getElementById(id)
 const root=byId('app'),imageBox=byId('image'),controls=byId('controls'),picker=byId('picker'),video=byId('viewfinder')
 const reader=byId('readerInfo'),say=txt=>{byId('announce').textContent=txt}
 const guide=lampLink(s,paint),camera=cameraIO(s,video,paint),feed=stationFollower(s,paint)
 let view=null,drag=null,last=0,lastTour=0,rendering=false,skipClick=false
 let keyboard=false
 const position=(el,box)=>{
   const {x,y,w,h}=box
   Object.assign(el.style,{left:100*x/view.w+'%',top:100*y/view.h+'%',width:100*w/view.w+'%',height:100*h/view.h+'%'})
 }
 function focusKey(key,idx=0){
    const dest=Array.from(controls.children).filter(e=>e.dataset.key===key)[idx]
    if(dest)dest.focus({preventScroll:true})
    return dest
 }
 function paint(quiet=false){
    if(rendering)return
    rendering=true
    try{
      const focus=document.activeElement,prior=focus?.dataset?.key,ordinal=focus?.dataset?.idx||0
      const oldCursor=focus?.selectionStart,sel=focus?.selectionEnd,scroll=focus?.scrollTop
      root.className=s.reader?'reader':''
      view=renderScreen(s,s.reader?1080:root.clientWidth)
      reader.className=s.reader?'':'sr'
      if(!quiet||s.reader)reader.innerHTML=renderA11y(s,view)
      if(!s.reader)imageBox.innerHTML=view.svg
      else imageBox.innerHTML=''
      video.hidden=!s.cameraBox||s.reader
      byId('overlay').hidden=video.hidden
      if(!video.hidden){
         position(video,s.cameraBox);position(byId('overlay'),s.cameraBox)
         byId('overlay').innerHTML=overlayDots(s,video.videoWidth,video.videoHeight)
      }
      const cmd=[...view.buttons,...view.fields]
      cmd.sort((a,b)=>a.y-b.y||a.x-b.x)
      const list=document.createDocumentFragment(),counts={}
      for(let item of cmd){
        const field=!!item.key,key=field?'field:'+item.key:item.id
        const el=document.createElement(field?(item.kind==='textarea'?'textarea':'input'):'button')
        const idx=counts[key]||0;counts[key]=idx+1
        el.dataset.key=key;el.dataset.idx=String(idx)
        el.setAttribute('aria-label',item.label)
        el.title=item.label
        if(field){
           el.className='field';el.id='in-'+item.key;el.value=item.value
           if(item.kind!=='textarea')el.type=item.kind
           if(item.kind==='number'){el.step='any';el.inputMode='decimal'}
           if(item.key==='runName'||item.key==='runNote'){
             el.maxLength=item.key==='runName'?48:600
             el.placeholder=item.key==='runName'?'Example · Original filter':'Try a prediction or describe your change.'
           }
           el.spellcheck=item.key==='runNote'
           el.oninput=()=>{
              assignField(s,item.key,el.value)
              if(item.key==='source')s.fileName=''
              if(item.key==='search')paint()
           }
           if(s.reader){
             const label=document.createElement('label')
             label.htmlFor=el.id;label.textContent=item.label;list.appendChild(label)
           }
        }else{
           el.type='button'
           if(s.reader)el.textContent=item.label
           if(typeof item.pressed==='boolean'){
             el.setAttribute('aria-pressed',String(item.pressed))
             if(s.reader&&item.pressed)el.textContent='✓ '+item.label
           }
           if(key==='cursor'||key==='values'){
             el.setAttribute('role','slider')
             const choices=key==='values'?s.valueRegion.presets:null
             const val=choices?choices.reduce((prev,x,i)=>Math.abs(x-activePart(s.w).value)<Math.abs(choices[prev]-activePart(s.w).value)?i:prev,0):Math.round(s.cursor*(s.count-1))
             el.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight PageUp PageDown Home End')
             el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String((choices?choices.length:s.count)-1))
             el.setAttribute('aria-valuenow',String(Math.max(0,val)))
             el.setAttribute('aria-valuetext',choices?partValue(activePart(s.w)):s.cursorText)
           }
           if(key==='go:'+s.page)el.setAttribute('aria-current','page')
           if(key==='drawing-grid'||key==='orbit')el.setAttribute('aria-keyshortcuts','ArrowUp ArrowRight ArrowLeft ArrowDown')
           el.style.borderRadius=item.r+'px'
        }
        if(!s.reader)position(el,item)
        list.appendChild(el)
      }
      controls.replaceChildren(list)
      if(prior){
        const dst=focusKey(prior,ordinal)
        if(dst&&oldCursor!=null&&dst.setSelectionRange){
           try{dst.setSelectionRange(oldCursor,sel);dst.scrollTop=scroll}catch{}
        }
      }
      document.title=labelsD[s.page]+' · '+s.w.d.name+' · BenchGuide'
      if(!quiet)say(s.alert||s.note||labelsD[s.page]+'. '+panelSummary(s))
    }finally{rendering=false}
 }
 function exportLocal(file){
   const b=new Blob([file.body],{type:file.mime+';charset=utf-8'})
   const a=document.createElement('a')
   const url=URL.createObjectURL(b);a.href=url;a.download=file.filename;a.click()
   setTimeout(()=>URL.revokeObjectURL(url),3000)
   say('Download requested for '+file.filename)
 }
 async function dispatch(id,arg){
   const page=s.page,prior=s.w
   try{
     if(id==='file-open'){picker.click();return}
     if(id==='connect'){await guide.connect();return}
     if(id==='follow'){await feed.start();return}
     if(id==='stop-follow'){feed.close();paint();return}
     if(id.startsWith('station-step:'))feed.close()
     if(id==='disconnect'){await guide.close();return}
     if(id==='camera-start'){s.alert='';await camera.enable();return}
     if(id==='camera-stop')camera.stop()
     else if(id==='camera-blank')camera.blank()
     else if(id==='mark-corner')camera.corner(arg)
     else{
       const file=handle(s,id,arg)
       if(file){exportLocal(file);return}
     }
     if(page==='station'&&s.page!=='station')feed.close()
     if(s.page!=='camera'||s.reader||prior!==s.w)camera.stop()
     if(s.page==='tour'&&s.tourPlaying)lastTour=performance.now()
     if(s.playing)last=performance.now()
     if(id==='compile'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)s.playing=false
     paint()
     if(s.live)guide.send()
     if(page!==s.page||s.alert||id==='reader'||id==='inspect'||id==='first-start'||id.startsWith('first:')){
       window.scrollTo(0,0)
       if(s.page==='commands')focusKey('field:search')
       else if(keyboard||s.reader)byId('heading')?.focus({preventScroll:true})
     }
   }catch(e){s.alert=e.message;paint();window.scrollTo(0,0)}
 }
 let seq=0
 picker.onchange=async()=>{
   const f=picker.files[0]
   if(!f)return
   const tag=++seq
   try{
     requireBG(f.size<=8e6,'Choose a file smaller than 8 MB.')
     const bytes=new Uint8Array(await f.arrayBuffer())
     if(s.page!=='import'||tag!==seq)return
     s.draft=decodeInput(bytes,f.name);s.fileName=f.name;s.alert='';s.note='Loaded '+f.name.slice(0,64)+'. Check and open to continue.'
   }catch(e){s.alert=e.message}
   finally{picker.value='';paint()}
 }
 function xy(e){
    const box=root.getBoundingClientRect()
    return [(e.clientX-box.left)*view.w/box.width,(e.clientY-box.top)*view.h/box.height]
 }
 function down(e){
    keyboard=false;skipClick=false
    if(s.reader||e.button!==0||e.isPrimary===false)return
    const id=e.target.closest('button')?.dataset.key
    if(!['orbit','cursor','values'].includes(id))return
    const [x,y]=xy(e)
    drag={x,y,at:e.pointerId,id,yaw:s.view.yaw,tilt:s.view.tilt,moved:false,previous:null}
 }
 function move(e,end=false){
   const d=drag
   if(!d||e.pointerId!==d.at)return
   if(end)drag=null
   const [x,y]=xy(e)
   if(Math.hypot(x-d.x,y-d.y)>=3)d.moved=true
   if(d.moved&&d.id==='orbit'){
     s.view.yaw=(d.yaw+(x-d.x)*.57)%360
     s.view.tilt=clip(d.tilt-(y-d.y)*.44,19,90)
     s.explode=!!s.explode
     paint(!end)
   }else if(end||d.moved){
     const v=pointCommand(s,d.id,x,y)
     if(v!=null&&(v!==d.previous||end)){
       handle(s,d.id,v);d.previous=v;paint(!end)
       if(s.alert&&end)window.scrollTo(0,0)
     }
   }
   if(end){
      skipClick=true
      setTimeout(()=>{skipClick=false},0)
      if(s.live)guide.send()
   }
 }
 controls.onpointerdown=down
 window.addEventListener('pointermove',e=>move(e))
 window.addEventListener('pointerup',e=>move(e,true))
 window.addEventListener('pointercancel',()=>{drag=null})
 controls.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||skipClick&&e.detail!==0)return
   const id=b.dataset.key
   if(id==='bit-cursor'){
      if(e.detail===0||s.reader)dispatch('edge:next')
      else dispatch(id,pointCommand(s,id,...xy(e)))
   }else if(id==='drawing-grid'||id==='mark-corner'){
      if(e.detail===0||s.reader){dispatch(id);return}
      const pair=xy(e)
      dispatch(id,id==='mark-corner'?pair:pointCommand(s,id,...pair))
   }else if(['orbit','cursor','values'].includes(id)){
      if(e.detail&&!s.reader){
        const v=pointCommand(s,id,...xy(e))
        if(v!=null)dispatch(id,v)
      }else if(id==='orbit')dispatch('yaw:15')
      else{keyMove(s,id,'ArrowRight');paint()}
   }else dispatch(id)
 }
 window.addEventListener('keydown',e=>{
   keyboard=true
   const key=e.target?.dataset?.key||''
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
     e.preventDefault();dispatch(s.page==='commands'?'back':'go:commands');return
   }
   if(e.key==='Escape'){
     e.preventDefault()
     if(s.page==='draw'&&s.edit.first!=null)dispatch('draw-undo')
     else if(s.alert||s.note)dispatch('dismiss')
     else dispatch('back')
     return
   }
   if(key.startsWith('field:')){
      if(e.key==='Enter'&&!e.isComposing){
         const action={markCode:'read-code',specTarget:'spec-run',goal:'tune',target:'synthesize',value:'value',brief:'brief',out:'import',frequency:'set-hz',editOut:'apply-editor',drawName:'draw-apply',
           search:commandList.find(v=>v[1].toLowerCase().includes(s.search.toLowerCase()))?.[0]}[key.slice(6)]
         if(action){e.preventDefault();dispatch(action)}
      }
      return
   }
   if(keyMove(s,key,e.key)){e.preventDefault();paint()}
 })
 byId('jump').onclick=e=>{e.preventDefault();if(!s.reader)dispatch('reader');else byId('heading')?.focus()}
 let width=root.clientWidth
 window.addEventListener('resize',()=>{
    if(width!==root.clientWidth){width=root.clientWidth;drag=null;paint()}
 })
 const closeAll=()=>{drag=null;camera.stop();feed.close();guide.close();s.playing=false;s.tourPlaying=false}
 window.addEventListener('pagehide',closeAll)
 document.addEventListener('visibilitychange',()=>{if(document.hidden){closeAll();paint()}})
 setInterval(()=>{if(!document.hidden)feed.poll()},100)
 setInterval(()=>{if(!document.hidden)guide.send()},200)
 setInterval(()=>{if(!document.hidden)camera.tick()},50)
 setInterval(()=>{
   if(document.hidden||drag)return
   const now=performance.now()
   if(s.playing&&['program','systems','probes'].includes(s.page)&&now-last>=73){
      const n=s.page==='systems'?720:s.page==='probes'?181:240,idx=Math.round(s.cursor*(n-1))
      s.cursor=((idx+(n===720?5:4))%n)/(n-1);last=now;paint(true)
   }
   if(s.tourPlaying&&s.page==='tour'&&now-lastTour>=3200){
      s.eventStep=(s.eventStep||0)+1
      if(s.eventStep>=9)s.tourPlaying=false
      lastTour=now;paint()
   }
 },50)
 if(window.matchMedia?.('(forced-colors: active)').matches)s.reader=true
 paint()
}
mountD()
