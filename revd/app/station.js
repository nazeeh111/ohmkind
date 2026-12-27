// A read-only follower for one user-selected station file. Every observation is imported
// via the same validator as a manual record. Follow mode owns no electrical interface.
function stationState(){
 return {seq:0,revision:0,waiting:false,tag:null,origin:null,source:null,work:null,previous:null,lastTime:null,active:false}
}
function stationStep(m,packet,now){
 try{
    requireBG(packet?.format==='BenchGuide-D-stream-1'&&typeof packet.stream==='string'&&packet.stream.length>=4&&packet.stream.length<=100&&
      Number.isSafeInteger(packet.seq)&&packet.seq>0&&Number.isSafeInteger(packet.revision)&&packet.revision>0&&
      Number.isSafeInteger(packet.ms)&&Number.isSafeInteger(now)&&now>=packet.ms&&now-packet.ms<=750,'Invalid or expired station update.')
    requireBG(!m.tag||m.tag===packet.stream,'The station was replaced.')
    if(packet.seq===m.seq){
      requireBG(m.last===stableKey(packet),'A previous station packet changed.')
      return false
    }
    requireBG(packet.seq>m.seq&&packet.revision>=m.revision&&packet.ms>(m.lastTime??-1),'Reordered station frames.')
    const fresh=packet.revision>m.revision
    let change=false
    if(fresh){m.work=null;m.saved=null;change=true}
    if(packet.survey){
      const q=packet.survey,key=stableKey(q)
      requireBG(q.format==='BenchGuide-D-survey'&&q.raw?.revision===packet.revision,'Board observation belongs to a different edit.')
      if(m.saved){
        requireBG(m.saved===key,'Conflicting surveys at one revision.')
        // Only a newer heartbeat with the same validated record can restore this view.
        if(m.waiting){m.work=m.previous;change=true}
      }else{
        if(m.source)requireBG(m.source===q.source&&m.out===q.out,'This station switched projects.')
        const w=importedSurvey({w:m.previous||{readOnly:false}},q)
        m.source=q.source;m.out=q.out;m.work=w;m.previous=w;m.saved=key;change=true
      }
    }else requireBG(packet.survey===null&&!m.saved,'An edit must advance the board revision.')
    m.waiting=false;m.seq=packet.seq;m.revision=packet.revision;m.tag=packet.stream;m.lastTime=packet.ms;m.last=stableKey(packet)
    return change
 }catch(e){m.work=null;m.saved=null;m.active=false;throw e}
}
function stationFollower(s,paint,time=()=>Date.now()){
 let busy=false,epoch=0,handle=null
 function close(why=''){
    epoch++;busy=false;handle=null;s.station=stationState()
    if(why)s.alert=why
 }
 // A delayed reader may have an active writer. Hide old observations before
 // touching the file again. Still close on a stale or conflicting packet.
 function suspend(m){
    if(m.waiting)return
    m.work=null;m.waiting=true;paint()
 }
 function expired(m,at){return m.lastTime!=null&&at-m.lastTime>750}
 async function poll(){
   if(!handle)return
   const m=s.station,now=time(),token=epoch
   if(s.page!=='station'||document.hidden){close();return}
   if(now<(m.lastTime??m.started)||busy&&now-(m.lastTime??m.started)>750){
      close('Station timed out. The last readings have expired.');paint();return
   }
   if(busy)return
   busy=true
   try{
      if(expired(m,now))suspend(m)
      const stamp=time(),file=await handle.getFile()
      if(token!==epoch)return
      requireBG(file.size>0&&file.size<=1e6,'Unexpected station packet size.')
      const text=await file.text()
      if(epoch!==token)return
      const received=time()
      requireBG(received>=stamp,'The station clock changed. Reopen the stream.')
      if(received-stamp>=350){
        // Never consume late reads. Drop the handle on a second timeout.
        requireBG(!m.waiting,'Station timed out. The last readings have expired.')
        suspend(m);return
      }
      const change=stationStep(m,JSON.parse(text),received)
      const ready=time()
      requireBG(ready>=received,'The station clock changed. Reopen the stream.')
      if(expired(m,ready)){suspend(m);return}
      if(change)paint()
      if(epoch===token&&expired(m,time()))suspend(m)
   }catch(e){if(epoch===token){close(e.message);paint()}}
   finally{if(epoch===token)busy=false}
 }
 async function start(){
    requireBG(window.showOpenFilePicker,'The file picker is unavailable. Use Import for a completed record or play the local demo.')
    close()
    const token=epoch,[file]=await window.showOpenFilePicker({multiple:false,types:[{description:'D station',accept:{'application/json':['.json']}}]})
    if(token!==epoch||s.page!=='station'||document.hidden)return
    s.alert='';s.station.active=true;s.station.started=time();handle=file;await poll()
 }
 return {start,close,poll}
}
function stationDemo(s,index){
 const m=stationState(),rows=[KIT.before,null,KIT.after]
 for(let j=0;j<=index;j++)stationStep(m,{format:'BenchGuide-D-stream-1',stream:'internal',seq:1+j,ms:1000+j*100,revision:j===0?1:2,survey:rows[j]},1000+j*100)
 s.station=m;m.demo=index
}
function stationPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<924,side=n?w:342,left=n?w:w-side-16,x=n?m:m+left+16
 const t=sectionTitle(g,s,m,y,w,'Station monitor','Follow a local stream of recorded board revisions. Your project stays separate until you open a snapshot. No commands are sent to the station.',true)
 const active=s.station?.active,work=s.station?.work,demo=s.station?.demo
 const a=x+18,iw=side-36
 let b=t
 if(work){
   const q={...s,w:work,asBuilt:true,probes:false}
   b+=precision(g,q,m,t,left,true)+12
   const report=work.report
   const height=96+work.plan.keys.length*41
   card(g,m,b,left,height)
   g.label(m+17,b+32,'Observed leads',17,D.ink,550)
   for(let [i,key] of work.plan.keys.entries()){
      const yy=b+54+i*41
      const quality=report.graph.status[key]?.state||'unknown'
      divider(g,m+17,yy,left-34)
      rowD(g,m+17,yy+26,left-34,key+'    '+(report.graph.leads[key]||'?'),quality,quality==='poor'?D.red:D.ink)
   }
   b+=height
 }else{
   card(g,m,b,left,328,D.dark,D.dark)
   g.icon('clock',m+left/2,b+104,45,D.aqua)
   g.mid(m+left/2,b+172,demo===1||active?'Waiting for a fresh survey':'No incoming data',left<410?17:21,D.white,550)
   g.para(m+25,b+214,left-50,demo===1||active?'The previous measurements have expired. Fresh contact, wiring and response evidence is required.':'Try the three demo stages or select a file written by the station replay script.',14,21,'#d6e5ed')
   b+=328
 }
 const u=n?b+14:t
 const info=work?explanationD(work):null
 const title=active?'Following a file':demo!=null?'Demo stream':'Choose a source'
 card(g,x,u,side,472)
 pill(g,a,u+16,title)
 act(g,a,u+58,iw,42,active?'stop-follow':'follow',active?'Stop following':'Follow station file','primary',active?'pause':'folder')
 segments(g,a,u+114,iw,[[0,'Fault'],[1,'Edit'],[2,'Retest']],demo,'station-step',false,38)
 if(info){
   g.label(a,u+198,ellipsis(info[0],iw,18,true),18,D.ink,600)
   g.para(a,u+230,iw,info[1],14,20,D.quiet,5)
   const origin=work.observed.at(-1).origin==='simulated'?'Simulated':'External claim'
   rowD(g,a,u+352,iw,'Revision '+work.rev,origin)
 }else g.para(a,u+202,iw,'A change immediately clears the current readings. A file that stops updating for 750 ms is dropped. Choose Fault, Edit and Retest to see the sequence.',14,21,D.quiet)
 act(g,a,u+373,iw,39,'station-open','Open snapshot',work?'mint':'off','arrowup')
 act(g,a,u+422,iw,37,'go:import','Import one record','link','upload')
 return Math.max(b,u+472)
}
