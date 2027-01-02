function attach(s,el,bridge,classic,callbacks){
 const u=fresh(s)
 const hash=(window.location?.hash||'').slice(1)
 const ids=new Map(presetsF.map(p=>['project-'+p[0],p[0]]))
 let visible=!hash||hash==='start'||hash==='draw'||hash==='design'||ids.has(hash)||['bench','repair-lab','assembly','ad2','tester','monitor','loading','compare','digital','explain','pulse','parallel','mini','diagnose','scope','recheck','balance','dispute','choose','copper','locate','lookalike'].includes(hash)
 let showing='',gesture=null,sceneFrame=0,clock=null,runningFrame=0,initial=null
 let returnFocus=null,lastFile=0,noticeTimer,painted=null,pointerClick=false,afterClick=0
 const lamps=bindLights(u,()=>visible,()=>immediate())
 const stream=bindMonitor(u,()=>visible,()=>immediate())
 const $=selector=>el.querySelector(selector)
 const all=selector=>Array.from(el.querySelectorAll(selector))
 const controls=()=>all('input,select,button,textarea,summary,[data-canvas],[data-orbit]')
 const keyFor=x=>x?.hasAttribute?.('data-orbit')?'orbit':x?.tagName==='SUMMARY'?'detail/'+x.textContent:x?.dataset?.grid?'hole/'+x.dataset.grid:x?.dataset?.do?'a/'+x.dataset.do:x?.dataset?.field?'f/'+x.dataset.field:
     x?.dataset?.change?'s/'+x.dataset.change:x?.dataset?.range?'r/'+x.dataset.range:x?.hasAttribute?.('data-canvas')?'drawing':''
 function region(x){
   return ['dg-modal','dg-head','dg-aside','dg-foot','dg-plotdock','dg-tree','lb-char','lb-board','dg-center'].find(c=>x?.closest?.('.'+c))||''
 }
 function focusId(x){
   const key=keyFor(x)
   if(!key)return null
   const area=region(x)
   const index=controls().filter(i=>keyFor(i)===key&&region(i)===area).indexOf(x)
   return {key,area,index}
 }
 function focusBy(id){
   if(!id)return
   const candidates=controls().filter(x=>keyFor(x)===id.key&&!x.disabled&&!x.closest('[inert]')&&x.getClientRects().length)
   const local=candidates.filter(x=>region(x)===id.area)
   const it=local[id.index]||local[0]||candidates[0]
   if(it?.closest('.dg-paint')){
      for(const other of all('.dg-paint button[tabindex="0"]'))other.tabIndex=-1
      it.tabIndex=0
   }
   it?.focus({preventScroll:true});return it
 }
 let lastSpeech=''
 function announce(message){
    const node=document.getElementById('announce')
    if(!node||!message)return
    lastSpeech=lastSpeech===message?message+' ':message
    node.textContent=lastSpeech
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
    const paging=a?.closest?.('.fr-paging')
    const arrow=paging?Array.from(paging.querySelectorAll('button')).indexOf(a):-1
    lamps.sync()
    const activeModal=showing
    if(showing==='monitor'&&u.modal!=='monitor')stream.stop()
    const view=u.lab?.active?'lab/'+u.lab.key+'/'+currentLab(u).tab:u.page+'/'+u.view
    const expanded=el.dataset.place===view?new Map(all('details').map(it=>[it.querySelector('summary')?.textContent,it.open])):new Map()
    const prevDrawer=!!$('.dg-drawer')
    const begin=a?.selectionStart,end=a?.selectionEnd
    const pos=new Map(all('[data-scroll]').map(node=>[node.dataset.scroll,node.scrollTop]))
    const horiz=new Map(all('[data-scroll-x]').map(node=>[node.dataset.scrollX,node.scrollLeft]))
    const prev=el.dataset.page
    const currentTitle=u.lab?.active?currentLab(u).title+' · Circuit bench':product(u).d.name+' · '+u.page
    if(u.modal&&!activeModal)returnFocus=key
    const nextCompact=window.innerWidth<=960
    u.narrow=window.innerWidth<=690
    if(u.compact!==nextCompact){u.drawer=false;u.collapsed=false;u.compact=nextCompact}
    el.innerHTML=render(u);el.dataset.page=u.page;el.dataset.place=view
    for(const item of all('details')){
       const label=item.querySelector('summary')?.textContent
       if(expanded.has(label))item.open=expanded.get(label)
    }
    if(!$('[data-grid][tabindex="0"]')){
       const first=$('[data-grid]')
       if(first)first.tabIndex=0
    }
    document.title=(u.modal==='start'?'Workbench':u.modal==='diagnosis'&&currentLab(u)?.fx?.tone?'Waveform reader':drawers[u.modal]||currentTitle)+' · BenchGuide'
    showing=u.modal
    for(const node of all('[data-scroll]')){
       if(node.dataset.scroll==='modal:arrange'&&u.returnToMap)node.scrollTop=0
       else if(node.dataset.scroll==='modal:diagnosis'&&u.fxJump)node.scrollTop=0
       else if(node.dataset.scroll==='modal:decision'&&u.sampleJump)node.scrollTop=0
       else if(node.dataset.scroll==='chat'&&u.scrollLast)node.scrollTop=node.scrollHeight
       else if(pos.has(node.dataset.scroll))node.scrollTop=pos.get(node.dataset.scroll)
    }
    for(const node of all('[data-scroll-x]'))node.scrollLeft=horiz.get(node.dataset.scrollX)||0
    u.scrollLast=false;u.sampleJump=false
    if(u.top){for(const paper of all('.dg-document,.lb-scroll,.lb-shell .dg-split'))paper.scrollTop=0;u.top=false}
    if(prev!==u.page||u.recenter||u.lab?.active){
       const nav=$('nav'),tab=$('nav [aria-current]')
       if(nav&&tab)nav.scrollLeft=tab.offsetLeft-(nav.clientWidth-tab.clientWidth)/2
       const menu=$('.dg-modes'),sel=$('.dg-modes .is-on')
       if(menu&&sel)menu.scrollLeft=sel.offsetLeft-(menu.clientWidth-sel.clientWidth)/2
       u.recenter=false
    }
    if(u.compact&&u.drawer&&!u.lab?.active&&$('.dg-center'))$('.dg-center').inert=true
    if(u.modal==='tools')searchTools()
    if(showing)for(const child of all('.dg-head,.dg-split,.dg-foot'))child.inert=true
    if(showing!==activeModal){
       const resume=$('[data-do="fx:resume"]')
       if(showing==='diagnosis')u.fxJump=false
       if(showing==='diagnosis'&&u.fxReturn){
          const target=all('.fx-dialog button').find(b=>b.dataset.do===u.fxReturn)||$('.fx-advice')
          u.fxReturn=null
          target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'})
       }
       else if(showing)($('.hs-dialog')||$('.fx-advice')||$('.pu-lanes [aria-pressed="true"]')||$('.ar-choices [aria-pressed="true"]')||$('.im-drop button')||$('.cp-intro button')||$('.sk-tools [aria-pressed="true"]')||$('.dg-modal [data-field]')||$('.dg-modal button'))?.focus({preventScroll:true})
       else if(resume&&/^a\/fx:locate/.test(key?.key||''))resume.focus({preventScroll:true})
       else if(!focusBy(returnFocus))$('nav [aria-current]')?.focus({preventScroll:true})
    }else if(u.modal==='experiment'&&key?.key==='a/compare:separate'&&u.comparison?.separation){
       $('.cg-answer')?.focus({preventScroll:true})
    }else if(u.modal==='experiment'&&key?.key==='a/compare:unpick'){
       $('.cg-find')?.focus({preventScroll:true})
    }else if(u.modal==='arrange'&&u.returnToMap){
       $('.ar-choices [aria-pressed="true"]')?.focus({preventScroll:true})
    }else if(u.modal==='diagnosis'&&arrow>=0&&/^a\/fx:(pairPoint|curve):/.test(key?.key||'')){
       const buttons=all('.fr-plot .fr-paging button')
       const target=buttons[arrow]?.disabled?buttons[1-arrow]:buttons[arrow]
       target?.focus({preventScroll:true})
       target?.closest('.fr-plot')?.scrollIntoView({block:'nearest'})
    }else if(u.modal==='diagnosis'&&u.jointFocus){
       const target=$(u.jointFocus==='repairCap'?'.jt-restore':'.jt-verdict')
       u.jointFocus=null
       target?.focus({preventScroll:true})
       target?.scrollIntoView({block:'nearest'})
    }else if(u.modal==='diagnosis'&&u.fxMapJump){
       const target=$('[data-do="fx:pinMap"]')
       u.fxMapJump=false
       target?.focus({preventScroll:true})
       $('.rs-pane')?.scrollIntoView({block:'nearest'})
    }else if(u.modal==='diagnosis'&&u.fxJump){
       const follow=currentLab(u)?.fx?.follow
       const index=follow?.returnRow
       const field=index!=null&&!follow?.result?$('[data-field="fr-'+index+'-level"]'):null
       const notes=u.fxLine&&$('[data-field="fxNotes"]')
       if(notes){
          const lines=[...notes.value.matchAll(/^.*\S.*$/gm)]
          const row=lines[u.fxLine-1]
          notes.focus()
          if(row){notes.setSelectionRange(row.index,row.index+row[0].length);notes.scrollTop=notes.scrollHeight*row.index/notes.value.length}
          u.fxLine=0
       }else if(field){field.focus({preventScroll:true});field.scrollIntoView({block:'nearest'});follow.returnRow=null}
       else ($('[data-field="fxAfter"]')||$('[data-field="tnRaw"]')||$('[data-field="fxNotes"]')||$('[data-field="fx-level"]')||$('.fx-advice'))?.focus({preventScroll:true})
       u.fxJump=false
    }else if(u.modal==='pulse'&&key?.key==='a/pulse:test'){
       $('.pu-keep button')?.focus({preventScroll:true})
    }else if(u.modal==='decision'&&key?.key==='a/follow:remaining'){
       $('.ds-head')?.focus({preventScroll:true})
    }else if(u.compact&&u.drawer&&!prevDrawer&&!u.lab?.active){
       $('.dg-aside [data-field="request"],.dg-aside [data-do="hide-guide"]')?.focus({preventScroll:true})
    }else if(key){
       const current=focusBy(key)
       if(!current&&u.modal==='diagnosis'&&/^a\/fx:(passPair|returnPoints)/.test(key.key)){
          const point=$('[data-do="fx:takePair"]')||$('[data-do="fx:returnPoints"]')
          point?.focus({preventScroll:true});point?.scrollIntoView({block:'nearest'})
       }
       if(key.key.startsWith('a/lab:stripPick:')){
          const target=$('.sr-current[data-do]')||$('.sr-cell[data-do]')||$('[data-do="lab:strip"]')||$('[data-do="lab:inspect"]')
          target?.focus({preventScroll:true})
       }else if(!current&&key.key.startsWith('a/orbit:'))$('[data-orbit]')?.focus({preventScroll:true})
       else if(!current&&u.modal==='pulse')$('.pu-slider')?.focus({preventScroll:true})
       else if(!current&&u.modal==='decision')$('.ds-head')?.focus({preventScroll:true})
       else if(key.key.startsWith('hole/')){
          const next=$('[data-grid][tabindex="0"]')
          next?.focus({preventScroll:true})
       }else if(!current&&prevDrawer&&!u.drawer){
          $('[data-do="toggle-guide"]')?.focus({preventScroll:true})
       }else if(!current&&!showing){
          $('nav [aria-current]')?.focus({preventScroll:true})
       }
       if(current?.setSelectionRange&&begin!=null&&current.value===a.value){
          try{current.setSelectionRange(begin,end)}catch{}
       }
    }
    u.returnToMap=false
    if(u.jumpToTimer){
       u.jumpToTimer=false
       const timer=$('.ds-study')
       timer?.scrollIntoView({block:'center'})
       timer?.focus({preventScroll:true})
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
    if(!next){lamps.stop();stream.stop();gesture=null;u.running=false;el.innerHTML=''}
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
    // A drop into the reader belongs to that observation, never to the
    // general project importer. Do not replace a fit or a typed draft.
    if(u.modal==='diagnosis'){
       const t=fxSession(u)?.tone
       if(!t){announce('Open the waveform reader before dropping a recording.');return}
       if(t.answer||t.pending||t.text.trim()){
          t.error=t.pending?'A file is still loading.':t.locator?'Choose Add another CSV first or return to the waveform reader.':t.answer?'Choose Change samples before dropping another recording.':'Clear the pasted samples before dropping another recording.'
          immediate();announce(t.error);return
       }
       return readPair(file)
    }
    resetImport(u)
    if(u.modal==='open')immediate()
    const id=++lastFile,f=product(u),stamp=contextKey(f)
    let text=''
    try{
       requireBG(file.size<=8000000,'Choose one file up to 8 MB.')
       const bytes=new Uint8Array(await file.arrayBuffer())
       if(id!==lastFile||!visible||f!==product(u)||contextKey(f)!==stamp)return
       text=decodeInput(bytes,file.name)
       importData(u,text,file.name)
    }catch(e){
       if(id===lastFile&&visible&&f===product(u)&&contextKey(f)===stamp){
          if(u.modal==='open'||!u.modal)importProblem(u,e,text,file.name||'File')
          else warn(e)
       }
    }
    if(visible&&id===lastFile){immediate();if(u.issue)$('#im-issue')?.focus()}
 }
 function speakDiagnosis(id){
    const v=fxSession(u)
    if(!v)return
    const content=selector=>$(selector)?.innerText?.trim()
    const heading=$('.fx-dialog .dg-scroll h2')?.textContent
    const t=v.tone
    if(t){
       announce(t.error||(id==='tone:scale'?(t.equal?'Equal heights for timing.':'Shared voltage scale.'):heading))
    }else if(v.duo){
       announce(['.pr-panel h2','.pr-panel>.fx-near','.pr-panel .fr-title','.pr-panel .pr-summary','.rp-main h3','.rp-main .pr-test p','.rs-leads'].map(content).filter(Boolean).join(' '))
    }else if(v.edit)announce(v.error||'Enter your saved reading.')
    else if(v.assumed){
       const result=jointCurrent(v)
       const test=content('.jt-restore')||content('.jt-verdict')
       const gap=content('.jt-gap')
       const point=result.assignment
       const summary=point?portCaption(point):content('.jt-grid h3')
       announce(test||[...jointDecision(result),summary,gap].filter(Boolean).join(' '))
    }else if(id.startsWith('fx:curve:'))announce(content('.fr-title'))
    else if(v.follow||v.theory)announce(v.follow?.error||heading)
    else announce(v.answer?fxAdvice(v).join(' '):heading)
 }
 function send(id,arg){
    if(!visible)return
    let reportAfterPaint=false
    try{
       if(['close','escape','open','lab:open','lab:attach','lab:leave','review-text','confirm-file'].includes(id))lastFile++
       const already=u.running,reply=u.chat.at(-1),proposal=u.trial
       const result=action(u,id,arg)
       if(result?.selection){
          const field=$('[data-field="paste"]'),p=result.selection
          if(field){
             field.focus()
             field.setSelectionRange(p.start,p.end)
             const lines=field.value.split('\n').length
             field.scrollTop=Math.max(0,(p.number-1)*field.scrollHeight/lines-field.clientHeight/2)
             field.scrollLeft=0
          }
          return
       }
       if(id.startsWith('view:')||id.startsWith('page:'))u.recenter=true
       if(id.startsWith('intake-node:'))announce('Output '+u.imported.candidate.d.out+'. The circuit is still a preview.')
       if(!already&&u.running)clock=null
       if(result?.light==='connect'){lamps.connect().catch(e=>{warn(e);immediate()});return}
       if(result?.light==='stop'){lamps.stop();u.modal=''}
       if(result?.monitor==='start'){stream.start();return}
       if(result?.monitor==='stop')stream.stop()
       if(result?.external){leave(result);return}
       if(result?.file){
          callbacks.exportLocal(result.file);u.notice='Download requested for '+result.file.filename
       }
       if(result?.offline){callbacks.offline();u.notice='Requested the offline app. Save your project separately.'}
       if(result?.pick){callbacks.picker.click();return}
       const last=u.chat.at(-1)
       if(u.trial&&proposal!==u.trial)announce('Change ready to review. '+u.trial.label+'. Apply or discard it in Guide.')
       else if(last&&last!==reply&&!last.me)announce(last.text)
       else if(id.startsWith('orbit:')&&u.lab?.active){
          const q=currentLab(u),w=q.core.w,p=scenePoint(q)
          announce(p?'Preview. '+p.k+' at '+p.h+'. '+p.note:w.selected+' at '+(w.placed[w.selected]||w.plan.map[w.selected])+'. '+pending(w).length+' pins left.')
       }
       else if(id.startsWith('arrange:')&&u.modal==='arrange'){
          const a=u.arrange,v=a.options[a.index]
          if(id.startsWith('arrange:package:'))announce($('.fg-status')?.textContent)
          else if(id==='arrange:room')announce(a.options.length===1&& !meetsSpacing(v.metrics,a.min)?
             'No wider layout was found. The plan is unchanged.':layoutName(v,a.index,a.options)+'. Shortest resistor span '+v.metrics.resistor+' millimeters.')
          else if(v)announce(layoutName(v,a.index,a.options)+'. '+a.focus+' at '+
             pinsOf(labPart(a.q.core.w,a.focus+'.1')).map(k=>v.map[k]).join(' and ')+'. '+v.changed.length+' holes change.')
       }
       else if(id.startsWith('cu:')&&u.view==='copper'){
          const info=cuInfo(u)
          announce(cuDescription(info)+(info.path?' '+info.path.mm+' millimeters of planned copper.':''))
       }
       else if((id.startsWith('tone:')||id.startsWith('fx:'))&&u.modal==='diagnosis'){
          // This handler runs before immediate() replaces the panel. Reading
          // the old DOM here could announce a verdict that just expired.
          reportAfterPaint=true
       }
       else if(id.startsWith('pulse:')&&u.modal==='pulse'){
          announce(id==='pulse:test'?'Stay-off test saved. '+(u.pulse.v.trips?'This design fails the test.':'This design passes the test.'):pulseSpoken(product(u).d,u.pulse.v))
       }
       else if(id==='compare:separate'){
          const study=currentSeparation(u,u.comparison),p=study?.selected
          if(study)announce(p?checkTime(p)+'. Gap '+checkValue(p.gap,p)+'.':study.detail)
       }
       else if(id.startsWith('follow:')&&u.modal==='decision'){
          const v=decisionAt(product(u))
          announce(v.q.ms+' milliseconds. '+v.title+'. '+v.reason)
       }else if(id.startsWith('bit:')){
          const v=scenarioData(u)
          if(v.errors)announce(v.errors.length+' of 400 samples differ.')
       }else if((id.startsWith('lab:')||id.startsWith('capture:')||id==='split:pin'||id==='arrange:apply')&&u.lab?.active&&!u.modal){
          const {q,w,state,lead,facts}=assessedLab(currentLab(u))
          if(id==='lab:strip'){
             const strip=stripContext(assessedLab(q))
             announce(q.strip&&strip?'Strip '+strip.n+'. '+strip.heading+'. '+strip.note:'All strips.')
          }else if(q.tab==='Assemble'){
             const remaining=pending(w).length
             announce(lead+' at '+(w.placed[lead]||w.plan.map[lead])+'. '+remaining+(remaining===1?' pin':' pins')+' left.')
          }
          else if(q.tab==='Inspect'){
             const pin=facts.current&&facts.full?measuredCircuit(w)?.pins.get(lead):null
             const location=pin?pin.lead+' at '+pin.site+'. '+(pin.net==='0'?'Return':'Group '+pin.net)+'. ':''
             announce(state+'. Revision '+w.rev+'. '+location+(facts.finding||''))
          }else if(q.tab==='Signals'&&id.startsWith('capture:plot:')){
             const curve=prepareSignals(q)
             if(curve)announce((q.mode==='step'?'Step':q.mode==='phase'?'Phase':'Gain')+'. '+spokenSample(curve))
          }
          else announce(q.tab+'. '+q.title)
       }else if(id==='add-test'||id==='remove-test'||id==='restore-test'){
          const rows=testResults(u)
          announce(rows.filter(r=>r.pass).length+' of '+rows.length+' saved tests pass.')
       }
    }catch(err){warn(err)}
    immediate()
    if(reportAfterPaint&&u.modal==='diagnosis')speakDiagnosis(id)
    if(id==='review-text'&&u.issue)$('#im-issue')?.focus()
 }
 const uv=(evt,c)=>{
    const box=c.getBoundingClientRect(),{w,h}=u.canvas
    const scale=Math.min(box.width/w,box.height/h)
    return [(evt.clientX-box.left-box.width/2)/scale+w/2,(evt.clientY-box.top-box.height/2)/scale+h/2]
 }
 el.addEventListener('pointerdown',ev=>{
    pointerClick=!!ev.target.closest('button,select,input,textarea')
    const part=ev.target.closest('[data-orbit]')
    if(part&&visible&&!u.modal&&u.lab?.active&&ev.button===0&&ev.isPrimary!==false){
       const q=currentLab(u)
       if(!sceneReady(q))return
       gesture={orbit:q,id:ev.pointerId,c:part,x:ev.clientX,y:ev.clientY,px:ev.clientX,py:ev.clientY,moved:false}
       part.focus({preventScroll:true});part.setPointerCapture(ev.pointerId)
       return
    }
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
    const onCopper=u.page==='Board'&&u.view==='copper'
    const hit=onCopper&&target?(target.startsWith('part:')?target.slice(5):null):u.page==='Board'&&u.view!=='wires'?pickBG(s,x,y):null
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
    if(r.orbit){
       if(!sceneReady(r.orbit)||r.orbit!==currentLab(u)||u.modal||!r.c.isConnected){gesture=null;return}
       if(Math.hypot(ev.clientX-r.x,ev.clientY-r.y)<5&&!r.moved)return
       r.moved=true
       turnBoard(r.orbit,ev.clientX-r.px,ev.clientY-r.py)
       r.px=ev.clientX;r.py=ev.clientY
       if(!sceneFrame)sceneFrame=requestAnimationFrame(()=>{
          sceneFrame=0
          if(gesture===r&&visible&&r.c.isConnected&&sceneReady(r.orbit))r.c.innerHTML=sceneDrawing(r.orbit,u.narrow)
       })
       return
    }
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
       if(!sceneFrame)sceneFrame=requestAnimationFrame(()=>{sceneFrame=0;if(gesture&&visible)scene()})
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
    if(r.orbit){
       gesture=null
       if(!visible||u.modal||!u.lab?.active||r.orbit!==currentLab(u)||!sceneReady(r.orbit)||!r.c.isConnected)return
       if(!r.moved&&Math.hypot(ev.clientX-r.x,ev.clientY-r.y)<5){
          const site=projectedSocket(r.orbit,r.c.getBoundingClientRect(),ev.clientX,ev.clientY)
          if(site)return send('orbit:peek:'+site)
       }
       r.c.innerHTML=sceneDrawing(r.orbit,u.narrow);return
    }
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
    if(k==='rpSlide'&&u.modal==='diagnosis'){
       const v=fxSession(u),m=v?.duo?.plan
       if(!m||!Number.isInteger(+t.value)||+t.value<0||+t.value>1000)return
       m.at=+t.value
       const pos=readingCursor(v)
       $('.rp-plot strong').textContent=pos.label
       $('.rp-lines').style.setProperty('--mark',pos.at/10+'%')
       all('.rp-row').forEach((e,i)=>e.classList.toggle('rp-hit',pos.match.includes(m.result.names[i])))
       t.setAttribute('aria-valuetext',pos.description);return
    }
    if(k?.startsWith('fr-')&&u.modal==='diagnosis'){followField(fxSession(u),k,t.value);return}
    if(k==='tnRaw'||k==='tnHz'){
       const p=fxSession(u)?.tone
       if(p){
          toneClear(p);p[k==='tnRaw'?'text':'hz']=t.value
          const demo=$('[data-do="tone:demo"]'),fit=$('[data-do="tone:fit"]')
          if(demo)demo.disabled=!!p.text.trim()
          if(fit)fit.disabled=false
       }
       return
    }
    if(r){
       const f=product(u)
       try{
          u.running=false
          if(r==='tnIndex'&&u.modal==='diagnosis'){
             const tone=fxSession(u)?.tone
             if(!tone?.answer?.plot[+t.value])return
             tone.at=+t.value
             const mark=toneMarker(tone.answer,tone.at,tone.equal,!tone.sample&&!tone.repeat)
             $('.tn-cursor').innerHTML=mark.line
             $('.tn-read').textContent=mark.label
             t.setAttribute('aria-valuetext',mark.label)
             return
          }
          if(r==='eventTime'){
             traceAdjust(u,'point',t.value)
             const v=u.eventView
             $('.lg-trace svg').outerHTML=logicGraph(v,u.narrow)
             $('.lg-points').innerHTML=traceStats(v)
             $('.lg-note').innerHTML='<span>'+esc(eventExplanation(v))+'</span>'+eventLink(v)
             for(const [key,enabled] of [['prev',v.t>0],['next',v.summary.edges.some(n=>n>v.t)],
                ['prior',v.summary.different.some(p=>p.start<v.t)],['later',v.summary.different.some(p=>p.start>v.t)]]){
                const control=$('[data-do="events:'+key+'"]')
                if(control)control.disabled=!enabled
             }
             t.setAttribute('aria-valuetext',eventSpoken(v))
             return
          }
          if(r==='pulse'){
             const v=pulseAction(u,'set',t.value)
             $('.pu-dial').innerHTML=pulseControls(f.d,v)
             $('.pu-read').innerHTML=pulseReadout(f.d,v,u.narrow)
             const expanded=$('.pu-story details')?.open
             $('.pu-story').innerHTML=pulseWalk(u)
             if(expanded)$('.pu-story details').open=true
             t.setAttribute('aria-valuetext',pulseSpoken(f.d,v))
             return
          }
          if(r==='split'){
             const v=splitAction(u,'share',t.value)
             $('.sp-figures').innerHTML=splitFigures(v)
             const expanded=$('.sp-detail')?.open
             $('.sp-result').innerHTML=splitFinding(v)
             if(expanded)$('.sp-detail').open=true
             const omit=$('[data-do="split:omit"]')
             omit.disabled=!v.extra
             omit.innerHTML=icon('minus')+'<span>Exclude extra path</span>'
             t.setAttribute('aria-valuetext',splitSpoken(v))
             return
          }
          if(r==='compare'){
             experimentOp(u,'sample',t.value)
             const v=u.comparison
             $('.cp-chart svg').outerHTML=experimentChart(v,u.narrow)
             $('.cp-read').innerHTML=experimentReadout(v)
             $('.cp-chart .lb-scrub span').textContent=experimentTime(v)
             t.setAttribute('aria-valuetext',experimentReadout(v,true))
             return
          }
          if(r==='bench'){
             const q=currentLab(u)
             q.index=Number(t.value)
             const z=prepareSignals(q)
             if(!z)return
             const tmp=document.createElement('div')
             tmp.innerHTML=stationChart(q,z,u.narrow)
             $('.lb-chart svg').outerHTML=tmp.querySelector('svg').outerHTML
             $('.lb-readout').innerHTML=tmp.querySelector('.lb-readout').innerHTML
             $('.lb-scrub span').textContent=z.xLabel(z.i)
             $('.lb-readout + .dg-sub').textContent=tmp.querySelector('.lb-readout + .dg-sub').textContent
             t.setAttribute('aria-valuetext',spokenSample(z))
             return
          }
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
             const update=document.createElement('div')
             update.innerHTML=waveform(u,u.page==='Simulate')
             a.outerHTML=update.querySelector('svg').outerHTML
             $('.dg-channels').innerHTML=update.querySelector('.dg-channels').innerHTML
             const clock=$('.dg-scopebar em')
             if(clock)clock.textContent=pointNowF(f).ms+' ms'
          }
          const why=$('.ds-explain span')
          if(why)why.textContent='Why at '+pointNowF(f).ms+' ms?'
          t.setAttribute('aria-valuetext',r==='sample'?spokenScope(f):unitF(f.d.lanes[f.lane],Number(t.value)/1000))
          if(r==='sample'&&(u.page==='Schematic'||u.page==='Board'&&['system','assembled','copper'].includes(u.view)))scene()
          if(r==='sample'&&$('.cu-signal')){
             const next=document.createElement('div')
             next.innerHTML=cuScope(u,cuInfo(u))
             for(const selector of ['.cu-signal b','.cu-signal>div:last-child span','.cu-trace svg']){
                const from=next.querySelector(selector),to=$(selector)
                if(from&&to)to.outerHTML=from.outerHTML
             }
             for(const slide of all('[data-range="sample"]')){
                slide.value=f.at;slide.setAttribute('aria-valuetext',slide.closest('.cu-trace')?next.querySelector('input').getAttribute('aria-valuetext'):spokenScope(f))
             }
          }
          if(r!=='sample'){
             t.style.setProperty('--amount',Number(t.value)/10+'%')
             const val=t.closest('.dg-slider')?.querySelector('.dg-between>em')
             if(val)val.textContent=unitF(f.d.lanes[f.lane],Number(t.value)/1000)
          }
       }catch(e){warn(e);immediate()}
    }else if(k==='fitLead'||k==='fitPitch'){
       try{
          sizingEdit(u,k,t.value)
          const status=$('.fg-status')
          if(status)status.innerHTML=sizingTable(u.arrange)
          for(const button of all('.fg-box [data-do]'))button.setAttribute('aria-pressed',String(button.dataset.do==='arrange:package:mine'))
       }catch(e){warn(e);immediate()}
    }else if(k==='request')u.draft=t.value
    else if(k==='component')u.component=t.value
    else if(k==='paste'||k==='outNode'){
       lastFile++
       u[k]=t.value
       if(u.issue){
          u.issue=null
          $('#im-issue')?.remove()
          const field=$('[data-field="paste"]')
          if(field){field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby')}
       }
    }
    else if(k==='idea'){u.idea=t.value;u.ideaError='';$('.hs-try')?.remove()}
    else if(k==='draftValue')ink(u).edit.value=t.value
    else if(['fx-hz','fx-level','fx-phase'].includes(k)&&u.modal==='diagnosis'&&currentLab(u)?.fx?.edit)currentLab(u).fx.form[k.slice(3)]=t.value
    else if(k==='fxAfter'&&u.modal==='diagnosis'&&currentLab(u)?.fx?.follow)currentLab(u).fx.follow.text=t.value
    else if(k==='fxNotes'&&u.modal==='diagnosis'&&currentLab(u)?.fx?.edit)currentLab(u).fx.notes=t.value
    else if(k==='comparison')u.comparison.text=t.value
    else if(k==='compareGoal')u.comparison.goal=t.value
    else if(k==='testName')u.testName=t.value
    else if(k==='search'){u.search=t.value;searchTools()}
 })
 async function readPair(file){
    const v=fxSession(u),t=v?.tone
    if(!t||!file||!visible||u.modal!=='diagnosis')return
    toneClear(t);t.pending=true
    const seq=t.seq,context=++lastFile
    const current=()=>visible&&context===lastFile&&u.modal==='diagnosis'&&fxSession(u)===v&&v.tone===t&&t.seq===seq
    immediate()
    try{
       requireBG(file.size<=1800000,'Choose a recording under 1.8 MB.')
       const bytes=await file.arrayBuffer()
       if(!current())return
       t.text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
       toneEvaluate(t)
    }catch(e){if(current())t.error='Could not read these samples. Use one UTF-8 file up to 1.8 MB.'}
    finally{
       if(t.seq===seq)t.pending=false
       if(current()){
          u.fxJump=true;immediate()
          announce(t.error||'Two channels fitted. '+round(t.answer.db,2)+' decibels. '+round(t.answer.phase,2)+' degrees.')
       }
    }
 }
 el.addEventListener('change',ev=>{
    if(ev.target.hasAttribute?.('data-tone-file')){readPair(ev.target.files?.[0]);return}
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
    if(u.modal==='sketch'&&ev.target.dataset?.dot!=null&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const [x,y]=xyDot(+ev.target.dataset.dot)
       const a=clip(x+Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft'),0,10)
       const b=clip(y+Number(ev.key==='ArrowDown')-Number(ev.key==='ArrowUp'),0,6)
       const id=ptDot(a,b),dot=$('[data-dot="'+id+'"]')
       if(dot){ev.target.tabIndex=-1;dot.tabIndex=0;ink(u).edit.focus=id;dot.focus()}
       return
    }
    if(u.modal==='sketch'&&cmd&&!ev.target.matches?.('input,textarea,select')&&(k==='z'||k==='y')){
       ev.preventDefault();return send(k==='y'||ev.shiftKey?'draft:redo':'draft:undo')
    }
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
       const els=controls().filter(x=>x.closest('.dg-modal')&&x.tabIndex>=0&&!x.disabled&&x.getClientRects().length)
       if(els.length&&(ev.shiftKey&&ev.target===els[0]||!ev.shiftKey&&ev.target===els.at(-1))){
          ev.preventDefault();els[ev.shiftKey?els.length-1:0].focus()
       }
       return
    }
    let id=null
    if(ev.target.hasAttribute?.('data-orbit')&&!u.modal&&u.lab?.active&&!cmd){
       const q=currentLab(u)
       if('ArrowLeft ArrowRight ArrowDown ArrowUp'.split(' ').includes(ev.key)&&!q.core.probes){
          ev.preventDefault();return send('orbit:peek:'+sceneStep(q,ev.key))
       }
       if(k==='escape'||k==='home'){
          ev.preventDefault();return send(k==='escape'?'orbit:clear':'orbit:home')
       }
    }
    if(ev.target.dataset?.grid&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const h=ev.target.dataset.grid,rows='ABCDE'
       const i=clip(rows.indexOf(h[0])+Number(ev.key==='ArrowDown')-Number(ev.key==='ArrowUp'),0,4)
       const j=clip(column(h)+Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft'),1,12)
       let cell=$('[data-grid="'+rows[i]+j+'"]')
       if(!cell){
          // Observations may have unresolved or unoccupied sockets. Move to
          // the closest selectable point in the requested direction.
          const dx=j-column(h),dy=i-rows.indexOf(h[0])
          const distance=c=>{
             const k=c.dataset.grid,a=column(k)-column(h),b=rows.indexOf(k[0])-rows.indexOf(h[0])
             return a*dx+b*dy>0?Math.abs(a*dy-b*dx)*15+Math.abs(a*dx+b*dy):Infinity
          }
          cell=all('[data-grid]').filter(c=>Number.isFinite(distance(c))).sort((a,b)=>distance(a)-distance(b))[0]
       }
       if(cell){ev.target.tabIndex=-1;cell.tabIndex=0;cell.focus()}
       return
    }
    if(ev.key==='Escape')id='escape'
    else if(ev.target.matches?.('input,textarea,select')){
       if(ev.key==='Enter'&&!ev.shiftKey){
          id=({request:'send',component:'value',idea:'make',testName:'add-test'})[field]
          if(cmd&&field==='paste'&&u.modal==='open')id='review-text'
          if(field==='comparison')id='compare:value'
          if(u.modal==='diagnosis'&&['fx-hz','fx-level','fx-phase'].includes(field))id='fx:add'
          if(cmd&&u.modal==='diagnosis'&&(field==='fxAfter'||field?.startsWith('fr-')))id='fx:check'
          if(cmd&&u.modal==='diagnosis'&&field==='fxNotes')id='fx:read'
          if(field==='compareGoal')id='compare:fit'
          if(field==='idea'&&u.modal==='start')id='table:propose'
          if(field==='draftValue'&&ink(u).ref)id='draft:change'
          if(field==='search')id=all('.dg-modal .dg-tool-list button').find(v=>!v.hidden)?.dataset.do
          if(!id&&ev.target.dataset.change&&ev.target.tagName==='INPUT'){ev.preventDefault();ev.target.blur()}
       }
    }else if(u.modal)return
    else if(u.lab?.active){
       if(cmd&&k==='s')id='lab:files'
       else if(cmd&&k==='k')id='lab:drawer'
       else if(!cmd&&!u.noKeys&&/^[1-6]$/.test(k))id='lab:tab:'+benchTabs[+k-1]
    }else if(cmd){
       if(k==='z')id=ev.shiftKey?'redo':'undo'
       if(k==='y')id='redo'
       if(k==='s')id='download:save'
       if(k==='k')id='tools'
    }else if(ev.target.matches?.('[data-canvas]')&&ev.key.startsWith('Arrow')){
       ev.preventDefault()
       const delta={ArrowLeft:[-22,0],ArrowRight:[22,0],ArrowUp:[0,-22],ArrowDown:[0,22]}[ev.key]
       if(delta){slide(u,...delta,ev.shiftKey);scene()}
       return
    }else if(u.noKeys&&k.length===1)return
    else if(k===' '&&!ev.target.closest?.('button,summary'))id='run'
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
 function route(name,first=false){
    if(!['','start','design','draw','loading','monitor','tester','bench','repair-lab','assembly','ad2','compare','digital','explain','pulse','parallel','mini','diagnose','scope','recheck','balance','dispute','choose','copper','locate','lookalike'].includes(name)&&!ids.has(name))return
    // Never take an action specified by arbitrary URL text. Changing tabs
    // cannot load a file, authorize a guide, or discard a physical record.
    if(!first){
       if(!visible||s.live)return
       lastFile++;u.running=false;gesture=null;u.modal='';u.error='';u.notice=''
       lamps.stop();stream.stop();resetImport(u);u.inputHome=false;u.transfer=null
       if(u.lab){u.lab.attachment=false;u.lab.active=false}
    }
    if(!name||name==='start')u.modal='start'
    if(name==='draw')u.modal='sketch'
    if(name==='loading')openProbe(u,'receiver')
    if(name==='monitor'){u.modal='monitor';monitorOp(u,'example','0')}
    if(ids.has(name)){
       if(first){
          const f=makeWorkF(presetF(ids.get(name)));exampleBG(f);projectSwitch(u,f);u.older=[]
       }else action(u,'preset:'+ids.get(name))
    }
    if(name==='digital')traceAdjust(u,'project')
    if(name==='diagnose')fxAction(u,'demo')
    if(name==='recheck')fxAction(u,'recheck')
    if(name==='locate'||name==='lookalike')portOpen(u,name==='lookalike')
    if(name==='copper')cuAction(u,'example','A')
    if(name==='balance')fxAction(u,'balance')
    if(name==='dispute'||name==='choose')fxAction(u,name)
    if(name==='scope')toneAction(u,'desk')
    if(name==='parallel')splitAction(u,'example')
    if(name==='explain')followDecision(u,'open')
    if(name==='pulse')pulseAction(u,'open')
    if(name==='tester')labAction(u,'tester')
    if(name==='mini')launchStation(u,'mini')
    if(['bench','repair-lab','assembly','ad2'].includes(name))launchStation(u,name==='assembly'?'passive':name==='ad2'?'ad2':'case')
    if(name==='compare'){launchStation(u,'passive');action(u,'compare:open')}
    if(!first){immediate();if(visible)announce(document.title)}
 }
 route(hash,true)
 window.addEventListener('hashchange',()=>{
    try{route((window.location?.hash||'').slice(1))}
    catch(e){warn(e);immediate()}
 })
 switchMode(visible)
 return {active:()=>visible,redraw,key,tick,read,watch:stream.poll,light:lamps.tick,stop(){lamps.stop();stream.stop();u.running=false;clock=null}}
}
