// Read-only Rev D station. This transient view owns no instrument, source or
// switch. Opening a copy requires the ordinary bench importer a second time.
function monitorDesk(u){
 if(!u.monitor)u.monitor={page:'station',station:stationState(),alert:'',choosing:false}
 return u.monitor
}
function streamView(u,now=Date.now()){
 const owner=monitorDesk(u),m=owner.station
 const demo=m.demo!=null
 const current=demo||m.active&&!m.waiting&&m.lastTime!=null&&now>=m.lastTime&&now-m.lastTime<=750
 const work=current?m.work:null
 if(!work)return {m,owner,demo,current,work:null,facts:null}
 const root=contextLab(u)
 const session=root.files||(root.files=createE())
 // Apply the same floor and collision rules as file intake. Keep the
 // monitor uncommitted until a copy has been reviewed in the bench.
 const check={w:work}
 checkProjectFloorE(session,check,false)
 const w=check.w,facts=benchFactsE(w)
 requireBG(facts.current&&facts.revision===m.revision,'Expired station evidence.')
 return {m,owner,demo,current,work:w,facts}
}
function checkStream(u,now){
 try{return streamView(u,now)}
 catch(e){return {m:monitorDesk(u).station,owner:monitorDesk(u),current:false,demo:false,work:null,facts:null,error:e.message}}
}
function monitorOp(u,cmd,arg,now=Date.now()){
 const s=monitorDesk(u)
 requireBG(u.modal==='monitor','Open the station monitor.')
 if(cmd==='example'){
    requireBG(['0','1','2'].includes(arg),'Select a replay step.')
    requireBG(!s.station.active&&!s.choosing,'Stop the file before opening a demo.')
    s.alert='';stationDemo(s,+arg);return
 }
 if(cmd==='start')return {monitor:'start'}
 if(cmd==='stop')return {monitor:'stop'}
 if(cmd==='copy'){
    const {work}=streamView(u,now)
    requireBG(work,'Wait for a current survey before taking a snapshot.')
    const body=JSON.stringify(exportD({...initial(),w:work}))
    contextLab(u).attachment=false
    importData(u,body,'Station snapshot · revision '+work.rev)
    return {monitor:'stop'}
 }
 throw Error('Choose a station action.')
}
function bindMonitor(u,show,paint,now=()=>Date.now()){
 const s=monitorDesk(u)
 let token=0
 const visible=()=>show()&&u.modal==='monitor'&&!document.hidden
 function changed(){
    if(!visible()){stop();return}
    const view=checkStream(u,now())
    if(view.error)reader.close(view.error)
    paint()
 }
 const reader=stationFollower(s,changed,now)
 function stop(){
    token++;s.choosing=false
    reader.close()
 }
 async function start(){
    if(!visible()||s.choosing||s.station.active)return
    const id=++token
    try{
       s.alert='';s.choosing=true
       // Invoke the picker directly in the user gesture. This interface
       // exposes only getFile(), never a write handle or a serial device.
       const result=reader.start()
       paint()
       await result
    }catch(e){
       if(token===id)reader.close(e.name==='AbortError'?'No file selected.':String(e.message||e))
    }finally{
       if(token===id){s.choosing=false;if(visible())paint();else stop()}
    }
 }
 async function poll(){
    if(s.station.active){
       if(!visible())return stop()
       await reader.poll()
    }else if(s.choosing&&!visible())stop()
 }
 return {start,stop,poll}
}
function watchPanel(u){
 const {m,owner,demo,current,work,facts,error}=checkStream(u)
 const watching=m.active||owner.choosing
 const footer=watching?btn('watch:stop','Stop following','x','dg-out'):btn('watch:start','Follow station file','folder','dg-out')
 const badge=demo?'Simulated replay':owner.choosing?'Choosing…':m.active?'Following a file':'Disconnected'
 const name=!current?'No current readings':!work?'Edit received · readings expired':facts.finding==='healthy'?'New observation matches':facts.finding==='contact'?'Check the contact':(gatesD[facts.finding]||facts.finding)
 let detail=''
 if(work){
    const ctx=assessedLab({core:{w:work},tab:'Inspect',net:''})
    const art=labMap(ctx).match(/<svg [\s\S]*?<\/svg>/)[0]
    const mismatches=Object.entries(work.report.graph.status).filter(([,v])=>v.state!=='good')
    const msg=mismatches.map(([pin,s])=>pin+' at '+(work.report.graph.leads[pin]||'?')+' · '+s.state+(finite(s.r)?' · '+si(s.r,'Ω',4):'')).join(', ')
    detail=`<div class="wm-data"><div class="wm-grid">${art}</div>
     <div>${pairs([['Holes seen',facts.occupied+' / '+facts.n],['Good contacts',facts.good+' / '+facts.n],
      ['Connectivity',facts.matched?'Matches':'Unresolved'],['Identity',facts.identities+' / '+facts.expected],
      ['Origin',facts.origin==='simulated'?'Simulation':'File claim']])}</div></div>
      ${msg?'<p class="dg-warning">'+esc(msg)+'</p>':''}`
 }
 const notice=error||owner.alert
 return `<div class="dg-between"><b>${badge}</b>${footer}</div>
   ${notice?`<p role="alert">${esc(notice)}</p>`:''}
   ${!watching?`<div class="wm-steps">${['1 · Poor contact','2 · Board edit','3 · Recheck'].map((n,i)=>btn('watch:example:'+i,n,'',on(m.demo===i))).join('')}</div>`:''}
   <div class="wm-box">
    ${bar(line(name,work?'aperture':'clock'),m.revision?'<em>r'+m.revision+'</em>':'')}
    ${detail||'<p>'+(current?'The station reported a new revision. Earlier readings stay hidden until a full survey arrives.':'Try the three-step example or choose a locally updated station file.')+'</p>'}
    ${work?btn('watch:copy','Review snapshot','right','dg-primary'):''}
   </div>
   <small>Only the selected file is read. Live packets expire after 750 ms without a fresh update. Closing this window or hiding the tab stops the reader. A snapshot is a separate historical record.</small>
   <details><summary>About the station</summary>
    <p>Use a BenchGuide-D-stream-1 file from the station writer. Sequence, revision and time must advance. A heartbeat can repeat the same survey. New contact or signal data require a new revision. This monitor cannot authenticate a writer, energize a board or command a measurement.</p>
   </details>`
}
