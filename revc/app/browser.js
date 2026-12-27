function mount(){
 const state=initial(),root=document.getElementById('app'),imageBox=document.getElementById('image'),controls=document.getElementById('controls'),file=document.getElementById('picker')
 const guide=serialClient(state,paint),monitor=fileMonitor(state,paint)
 const say=t=>document.getElementById('announce').textContent=t
 const position=(el,{x,y,w,h},frame)=>{
    Object.assign(el.style,{left:100*x/frame.w+'%',top:100*y/frame.h+'%',width:100*w/frame.w+'%',height:100*h/frame.h+'%'})
 }
 function paint(){
   let focused=document.activeElement?.dataset?.key
   const scene=renderScreen(state,root.clientWidth)
   imageBox.innerHTML=scene.svg
   imageBox.querySelector('svg').setAttribute('aria-label',state.w.d.name+' · '+state.page)
   let list=document.createDocumentFragment()
   let toFocus
   for(let item of scene.buttons){
     const b=document.createElement('button')
     b.type='button'
     b.title=item.label;b.setAttribute('aria-label',item.label)
     b.dataset.key=item.id
     if(item.id===focused)toFocus=b
     position(b,item,scene);b.style.borderRadius=item.r+'px'
     list.appendChild(b)
   }
   for(let item of scene.fields){
      const f=document.createElement(item.kind==='textarea'?'textarea':'input')
      if(item.kind!=='textarea')f.type=item.kind
      f.className='field';f.dataset.key='field:'+item.key;f.value=item.value
      f.setAttribute('aria-label',item.label);f.spellcheck=false
      if(item.key==='goal'){f.min=10;f.max=10000;f.step='any'}
      position(f,item,scene)
      if(item.key==='source')f.oninput=()=>{state.draft=f.value;state.fileName=''}
      if(item.key==='out')f.oninput=()=>{state.output=f.value}
      f.onkeydown=e=>{if(e.key==='Enter'&&item.key==='goal'){e.preventDefault();perform('goal')}}
      list.appendChild(f)
   }
   controls.replaceChildren(list)
   if(toFocus)toFocus.focus({preventScroll:true})
   document.title='BenchGuide · '+state.w.d.name
   say(state.alert||[state.page,state.w.selected,state.w.plan.map[state.w.selected],state.w.report?.finding,state.w.trace?.accepted?'Recheck passed':''].filter(Boolean).join(', '))
 }
 setInterval(()=>{if(state.page==='tour'&&state.playing)perform('tour:next')},3400)
 function save(){
    const blob=new Blob([JSON.stringify(exportData(state),null,2)],{type:'application/json'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='BenchGuide-'+(state.page==='tester'?'sweep':'revision-'+state.w.rev)+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    say('Record exported')
 }
 async function perform(id){
   const page=state.page
   try{
    if(id==='file'){file.click();return}
    if(id==='export')return save()
    if(id==='connect'){if(!state.live)await guide.connect();return}
    if(id==='follow'){await monitor.start();return}
    if(id==='disconnect'){if(state.fileMonitor)monitor.close();else await guide.close();return}
    const goal=controls.querySelector('[data-key="field:goal"]')?.value
    handle(state,id,goal)
    paint()
    if(state.live&&!state.fileMonitor)await guide.send()
    if(state.page==='tester'&&id.startsWith('test:')&&state.sweepTop)window.scrollTo(0,state.sweepTop-12)
    else if(state.alert||state.page!==page||id==='reset'||id==='inspect'||id==='board-test')window.scrollTo(0,0)
   }catch(e){state.alert=e.message;paint();window.scrollTo(0,0)}
 }
 file.onchange=async()=>{
    const f=file.files[0];if(!f)return
    try{
      requireBG(f.size<=8*1024*1024,'Choose a record smaller than 8 MB.')
      const b=await f.arrayBuffer()
      const bytes=new Uint8Array(b)
      const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8'
      try{state.draft=new TextDecoder(encoding,{fatal:true}).decode(b)}
      catch(e){
         requireBG(/\.asc$/i.test(f.name),'Use UTF-8 or a Unicode file with a byte order mark.')
         state.draft=new TextDecoder('windows-1252').decode(b)
      }
      state.fileName=f.name;state.alert=''
    }catch(e){state.alert=e.message}
    file.value='';paint()
 }
 controls.onclick=e=>{const b=e.target.closest('button');if(b)perform(b.dataset.key)}
 window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&['device','import','projects','level','examples','lesson'].includes(state.page))perform('cancel')
 })
 let previous=root.clientWidth
 window.addEventListener('resize',()=>{if(root.clientWidth!==previous){previous=root.clientWidth;paint()}})
 window.addEventListener('pagehide',()=>{if(state.live){if(state.fileMonitor)monitor.close();else guide.close()}})
 paint()
}
mount()
