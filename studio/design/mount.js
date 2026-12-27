function attach(s,el,bridge,classic,callbacks){
 const u=fresh(s)
 const hash=(window.location?.hash||'').slice(1)
 const ids=new Map(presetsF.map(p=>['project-'+p[0],p[0]]))
 let visible=!hash||hash==='design'||ids.has(hash)
 let showing='',gesture=null,pending=0,clock=null,runningFrame=0,initial=null
 let returnFocus=null,lastFile=0,noticeTimer,painted=null,pointerClick=false,afterClick=0
 const $=selector=>el.querySelector(selector)
 const all=selector=>Array.from(el.querySelectorAll(selector))
 const controls=()=>all('input,select,button,textarea,[data-canvas]')
 const focusId=x=>x?.dataset?.do?'a/'+x.dataset.do:x?.dataset?.field?'f/'+x.dataset.field:
     x?.dataset?.change?'s/'+x.dataset.change:x?.dataset?.range?'r/'+x.dataset.range:x?.hasAttribute?.('data-canvas')?'drawing':''
 function focusBy(key){
   const it=controls().find(x=>focusId(x)===key&&!x.disabled&&x.getClientRects().length)
   it?.focus({preventScroll:true});return it
 }
 function warn(e){
    u.running=false;u.error=(e?.message||String(e)||'Choose a setting to continue.').slice(0,360)
 }
 function scene(){
    const board=$('[data-canvas]')
    if(!board)return
    const w=Math.floor(board.clientWidth),h=Math.floor(board.clientHeight)
    if(w<1||h<1)return
    u.width=w;u.height=h
    board.innerHTML=artwork(u)
 }
 function align(){
    const c=$('[data-canvas]')
    if(c&&(c.clientWidth!==u.width||c.clientHeight!==u.height))scene()
 }
 function present(){
    const a=document.activeElement,key=focusId(a)
    const activeModal=showing
    const begin=a?.selectionStart,end=a?.selectionEnd
    const pos=new Map(all('[data-scroll]').map(node=>[node.dataset.scroll,node.scrollTop]))
    const horiz=new Map(all('[data-scroll-x]').map(node=>[node.dataset.scrollX,node.scrollLeft]))
    const prev=el.dataset.page
    if(u.modal&&!activeModal)returnFocus=key
    const nextCompact=window.innerWidth<=960
    u.narrow=window.innerWidth<=690
    if(u.compact!==nextCompact){u.drawer=false;u.collapsed=false;u.compact=nextCompact}
    el.innerHTML=render(u);el.dataset.page=u.page
    document.title=product(u).d.name+' · '+u.page+' · BenchGuide'
    showing=u.modal
    for(const node of all('[data-scroll]')){
       if(node.dataset.scroll==='chat'&&u.scrollLast)node.scrollTop=node.scrollHeight
       else if(pos.has(node.dataset.scroll))node.scrollTop=pos.get(node.dataset.scroll)
    }
    for(const node of all('[data-scroll-x]'))node.scrollLeft=horiz.get(node.dataset.scrollX)||0
    u.scrollLast=false
    if(u.top){const paper=$('.dg-document');if(paper)paper.scrollTop=0;u.top=false}
    if(prev!==u.page||u.recenter){
       const nav=$('nav'),tab=$('nav [aria-current]')
       if(nav&&tab)nav.scrollLeft=tab.offsetLeft-(nav.clientWidth-tab.clientWidth)/2
       const menu=$('.dg-modes'),sel=$('.dg-modes .is-on')
       if(menu&&sel)menu.scrollLeft=sel.offsetLeft-(menu.clientWidth-sel.clientWidth)/2
       u.recenter=false
    }
    if(u.compact&&u.drawer&&$('.dg-center'))$('.dg-center').inert=true
    if(u.modal==='tools')searchTools()
    if(showing)for(const child of all('.dg-head,.dg-split,.dg-foot'))child.inert=true
    if(showing!==activeModal){
       if(showing)($('.dg-modal [data-field]')||$('.dg-modal button'))?.focus({preventScroll:true})
       else focusBy(returnFocus)
    }else if(key){
       const current=focusBy(key)
       if(key.startsWith('a/socket:')){
          const next=$('[data-grid][tabindex="0"]')
          next?.focus({preventScroll:true})
       }
       if(current?.setSelectionRange&&begin!=null&&current.value===a.value){
          try{current.setSelectionRange(begin,end)}catch{}
       }
    }
    if(u.notice||u.error){
       clearTimeout(noticeTimer)
       noticeTimer=setTimeout(()=>{u.error=u.notice='';$('.dg-toast')?.remove()},u.error?8000:3800)
    }
    align()
 }
 function switchMode(next){
    visible=next
    el.hidden=!next;classic.hidden=next
    bridge.hidden=next||!activeF(s)||!!s.live
    document.getElementById('jump').hidden=next
    document.documentElement.classList.toggle('dg-mode',next)
    if(!next){gesture=null;u.running=false;el.innerHTML=''}
 }
 function redraw(){
    if(!visible){
       bridge.hidden=!activeF(s)||!!s.live
       return false
    }
    try{
       if(document.hidden)u.running=false
       synchronize(u);present()
       return true
    }catch(err){
       // A visualization error must never strand a project or bypass the
       // existing bench session's independent connection checks.
       switchMode(false)
       s.alert='Could not draw the designer. '+String(err.message||err).slice(0,120)
       return false
    }
 }
 function leave(result){
    requireBG(!s.live&&activeF(s),'Disconnect the board guide first.')
    const f=product(u),kind=result.external
    pauseF(f)
    if(kind!=='prepared'){
       s.alert=s.note=''
       if(kind==='practice')beginPracticeBG(f)
       else if(kind==='walk')enterToolsF(s,result.value)
       else if(result.value==='bench')homeBG(f)
       else goF(f,result.value)
    }
    switchMode(false)
    callbacks.paint()
    window.scrollTo(0,0)
 }
 function resume(){
    if(!activeF(s)||s.live)return
    const f=product(u)
    if(f.guide)leaveGuideF(s)
    pauseF(f);homeBG(f);u.modal=''
    s.alert=s.note=''
    synchronize(u);switchMode(true);callbacks.paint()
    window.scrollTo(0,0)
 }
 function searchTools(){
    const query=u.search.trim().toLowerCase()
    let count=0
    for(const item of all('.dg-modal .dg-tool-list button')){
       item.hidden=!item.textContent.toLowerCase().includes(query)
       if(!item.hidden)count++
    }
    const empty=$('.dg-modal .dg-no-tools')
    if(empty)empty.hidden=count>0
 }
 function immediate(){
    if(!redraw())callbacks.paint()
 }
 async function read(file){
    if(!file)return
    const id=++lastFile,f=product(u),stamp=contextKey(f)
    try{
       requireBG(file.size<=8000000,'Choose one file up to 8 MB.')
       const bytes=new Uint8Array(await file.arrayBuffer())
       if(id!==lastFile||!visible||f!==product(u)||contextKey(f)!==stamp)return
       importData(u,decodeInput(bytes,file.name),file.name)
    }catch(e){if(id===lastFile)warn(e)}
    if(visible&&id===lastFile)immediate()
 }
 function send(id,arg){
    if(!visible)return
    try{
       const already=u.running
       const result=action(u,id,arg)
       if(id.startsWith('view:')||id.startsWith('page:'))u.recenter=true
       if(!already&&u.running)clock=null
       if(result?.external){leave(result);return}
       if(result?.file){
          callbacks.exportLocal(result.file);u.notice='Download requested for '+result.file.filename
       }
       if(result?.offline){callbacks.offline();u.notice='Requested the offline app. Save your project separately.'}
       if(result?.pick){callbacks.picker.click();return}
    }catch(err){warn(err)}
    immediate()
 }
 const uv=(evt,c)=>{
    const box=c.getBoundingClientRect(),{w,h}=u.canvas
    const scale=Math.min(box.width/w,box.height/h)
    return [(evt.clientX-box.left-box.width/2)/scale+w/2,(evt.clientY-box.top-box.height/2)/scale+h/2]
 }
 el.addEventListener('pointerdown',ev=>{
    pointerClick=!!ev.target.closest('button,select,input,textarea')
    const bit=ev.target.closest('.dg-paint button')
    if(bit&&ev.button===0&&ev.pointerType!=='touch'){
       const [,track,cell]=bit.dataset.do.split(':').map(Number)
       painted={id:ev.pointerId,track,cell,value:1-u.sequence.rows[track][cell],moved:false}
       bit.setPointerCapture(ev.pointerId)
       return
    }
    const c=ev.target.closest('[data-canvas]')
    if(!c||!visible||ev.button!==0||ev.isPrimary===false)return
    const [x,y]=uv(ev,c)
    const target=ev.target.closest('[data-aim]')?.dataset.aim
    const hit=u.page==='Board'&&u.view!=='wires'?pickBG(s,x,y):null
    const place=!!(hit&&u.canvas.flat&&!ev.shiftKey)
    gesture={x,y,px:x,py:y,id:ev.pointerId,c,aim:target,hit,place,pan:ev.shiftKey,moved:false}
    u.running=false
    c.focus({preventScroll:true});c.setPointerCapture(ev.pointerId)
 })
 el.addEventListener('pointermove',ev=>{
    if(painted?.id===ev.pointerId){
       const hit=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.dg-paint button')
       if(!hit)return
       const [,track,cell]=hit.dataset.do.split(':').map(Number)
       if(track!==painted.track||cell===painted.cell)return
       painted.moved=true
       for(let j=Math.min(cell,painted.cell);j<=Math.max(cell,painted.cell);j++){
          u.sequence.rows[track][j]=painted.value
          const square=$('[data-do="bit:'+track+':'+j+'"]')
          square.classList.toggle('lit',!!painted.value)
          square.setAttribute('aria-pressed',String(!!painted.value))
       }
       painted.cell=cell
       return
    }
    const r=gesture
    if(!r||ev.pointerId!==r.id)return
    const [x,y]=uv(ev,r.c)
    if(!r.moved&&Math.hypot(x-r.x,y-r.y)<4)return
    r.moved=true
    if(r.place){
       r.dx=Math.round((x-r.x)/u.canvas.k);r.dy=Math.round((y-r.y)/u.canvas.k)
       r.c.dataset.delta=r.hit+' · '+r.dx+', '+r.dy+' steps'
    }else if(u.canvas?.ports&&r.aim?.startsWith('end:')){
       const [cx,cy]=u.canvas.ports.get(r.aim.slice(4))
       const svg=r.c.querySelector('svg')
       let jumper=svg.querySelector('.dg-jumper')
       if(!jumper){
          jumper=document.createElementNS('http://www.w3.org/2000/svg','path')
          jumper.setAttribute('class','dg-jumper')
          svg.appendChild(jumper)
       }
       jumper.setAttribute('d','M'+cx+' '+cy+' Q'+(cx+x)/2+' '+(Math.min(y,cy)-55)+' '+x+' '+y)
    }else if(u.page!=='Board'||u.view!=='wires'){
       slide(u,x-r.px,y-r.py,r.pan)
       u.turning=true
       if(!pending)pending=requestAnimationFrame(()=>{pending=0;if(gesture&&visible)scene()})
    }
    r.px=x;r.py=y
 })
 window.addEventListener('pointerup',()=>{
    pointerClick=false
    if(afterClick){
       clearTimeout(afterClick)
       afterClick=setTimeout(()=>{if(visible&&!gesture)immediate();afterClick=0},0)
    }
 })
 el.addEventListener('pointerup',ev=>{
    if(painted?.id===ev.pointerId){
       const changed=painted.moved;painted=null
       if(changed)immediate()
       return
    }
    const r=gesture
    if(!r||ev.pointerId!==r.id)return
    const [x,y]=uv(ev,r.c)
    gesture=null;u.turning=false
    try{
       if(!r.moved){
          if(r.aim)return send(r.aim)
          if(r.hit)return send('part:'+r.hit)
       }else if(r.place&&(r.dx||r.dy)){
          setCardPartF(product(u),r.hit);movePart(u,r.hit,r.dx,r.dy)
       }else if(u.canvas.ports&&r.aim?.startsWith('end:')){
          const dest=[...u.canvas.ports.entries()].find(([,p])=>Math.hypot(p[0]-x,p[1]-y)<24)
          const start=r.aim.slice(4)
          if(dest&&dest[0]!==start){
             requireBG(!u.build.wires.some(w=>w.includes(start)||w.includes(dest[0])),'Detach the existing lead before dragging a new one.')
             u.start=start;chooseEnd(u,dest[0])
          }
       }
    }catch(err){warn(err)}
    immediate()
 })
 el.addEventListener('pointercancel',()=>{gesture=null;painted=null;pointerClick=false;u.turning=false;if(visible)immediate()})
 el.addEventListener('wheel',ev=>{
    if(!ev.target.closest('[data-canvas]')||ev.ctrlKey||ev.metaKey||u.canvas?.ports)return
    ev.preventDefault()
    zoom(u,ev.deltaY>0?-1:1);scene()
 },{passive:false})
 el.addEventListener('click',ev=>{
    if(!visible)return
    if(ev.target.classList.contains('dg-scrim'))return send('close')
    const b=ev.target.closest('button[data-do]')
    if(!b||b.disabled)return
    clearTimeout(afterClick);afterClick=0
    send(b.dataset.do)
 })
 el.addEventListener('input',ev=>{
    const t=ev.target,k=t.dataset.field,r=t.dataset.range
    if(r){
       const f=product(u)
       try{
          u.running=false
          if(r==='sample')setAtF(f,Number(t.value))
          else{
             const i=Number(r.split(':')[1])
             if(!initial)initial={before:pointNowF(f).drive.slice(),key:r}
             f.dragOrigin=initial.before
             try{adjustSensorF(f,i,Number(t.value)/1000)}finally{delete f.dragOrigin}
          }
          // Keep the native slider alive until release.
          const a=$('.dg-time svg')
          if(a){
             a.outerHTML=waveform(u,u.page==='Simulate').match(/<svg [\s\S]*?<\/svg>/)[0]
          }
          t.setAttribute('aria-valuetext',r==='sample'?pointNowF(f).ms+' milliseconds':unitF(f.d.lanes[f.lane],Number(t.value)/1000))
          if(r!=='sample'){
             const val=t.closest('.dg-slider')?.querySelector('.dg-between>em')
             if(val)val.textContent=unitF(f.d.lanes[f.lane],Number(t.value)/1000)
          }
       }catch(e){warn(e);immediate()}
    }else if(k==='request')u.draft=t.value
    else if(k==='component')u.component=t.value
    else if(k==='paste')u.paste=t.value
    else if(k==='idea')u.idea=t.value
    else if(k==='search'){u.search=t.value;searchTools()}
 })
 el.addEventListener('change',ev=>{
    if(ev.target.dataset.range){initial=null;immediate();return}
    const key=ev.target.dataset.change
    if(!key)return
    try{change(u,key,ev.target.value)}catch(err){warn(err)}
    // Defer until a pending click has had a chance to reach its button.
    if(!ev.target.matches('select')&&pointerClick){
       clearTimeout(afterClick)
       afterClick=setTimeout(()=>{if(visible&&!gesture)immediate();afterClick=0},500)
    }else immediate()
 })
 function key(ev){
    if(!visible||ev.isComposing||ev.altKey)return
    const k=ev.key.toLowerCase(),field=ev.target.dataset?.field,cmd=ev.metaKey||ev.ctrlKey
    if(ev.target.closest?.('.dg-paint')&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const [,i,j]=ev.target.dataset.do.split(':').map(Number)
       const dx=Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft')
       const dy=Number(ev.key==='ArrowDown')-Number(ev.key==='ArrowUp')
       const cell=$('[data-do="bit:'+(i+dy)+':'+(j+dx)+'"]')
       if(cell){ev.target.tabIndex=-1;cell.tabIndex=0;cell.focus()}
       return
    }
    if(u.modal&&ev.key==='Tab'){
       const els=controls().filter(x=>x.closest('.dg-modal')&&!x.disabled&&x.getClientRects().length)
       if(els.length&&(ev.shiftKey&&ev.target===els[0]||!ev.shiftKey&&ev.target===els.at(-1))){
          ev.preventDefault();els[ev.shiftKey?els.length-1:0].focus()
       }
       return
    }
    let id=null
    if(ev.target.dataset?.grid&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const h=ev.target.dataset.grid,rows='ABCDE'
       const i=clip(rows.indexOf(h[0])+Number(ev.key==='ArrowDown')-Number(ev.key==='ArrowUp'),0,4)
       const j=clip(column(h)+Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft'),1,12)
       const cell=$('[data-grid="'+rows[i]+j+'"]')
       if(cell){ev.target.tabIndex=-1;cell.tabIndex=0;cell.focus()}
       return
    }
    if(ev.key==='Escape')id='escape'
    else if(ev.target.matches?.('input,textarea,select')){
       if(ev.key==='Enter'&&!ev.shiftKey){
          id=({request:'send',component:'value',idea:'make'})[field]
          if(field==='search')id=all('.dg-modal .dg-tool-list button').find(v=>!v.hidden)?.dataset.do
          if(!id&&ev.target.dataset.change&&ev.target.tagName==='INPUT'){ev.preventDefault();ev.target.blur()}
       }
    }else if(u.modal)return
    else if(cmd){
       if(k==='z')id=ev.shiftKey?'redo':'undo'
       if(k==='y')id='redo'
       if(k==='s')id='download:save'
       if(k==='k')id='tools'
    }else if(ev.target.matches?.('[data-canvas]')&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const delta={ArrowLeft:[-22,0],ArrowRight:[22,0],ArrowUp:[0,-22],ArrowDown:[0,22]}[ev.key]
       if(delta){slide(u,...delta,ev.shiftKey);scene()}
       return
    }else if(k===' '&&!ev.target.closest?.('button,summary'))id='run'
    else if(k==='g')id='toggle-guide'
    else if(k==='?')id='commands'
    else if(/^[1-6]$/.test(k))id='page:'+pages[+k-1]
    else if(ev.target.matches?.('[data-canvas]'))id=({'+':'zoom:1','=':'zoom:1','-':'zoom:-1',home:'center'})[k]
    if(id){ev.preventDefault();send(id)}
 }
 function tick(now){
    if(!visible||!u.running||gesture||document.hidden)return
    if(clock==null){clock=now;runningFrame=product(u).at;return}
    const f=product(u)
    const j=clip(runningFrame+Math.floor((now-clock)/10),0,399)
    if(j===f.at)return
    setAtF(f,j)
    if(j>=399)u.running=false
    immediate()
 }
 bridge.querySelector('button').onclick=resume
 if(ids.has(hash)){
    const f=makeWorkF(presetF(ids.get(hash)));exampleBG(f);projectSwitch(u,f);u.older=[]
 }
 switchMode(visible)
 return {active:()=>visible,redraw,key,tick,read,stop(){u.running=false;clock=null}}
}
