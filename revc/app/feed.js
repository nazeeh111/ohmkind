// Optional local read-only integration with an independent measurement station.
// The slot controller alone cannot emit an electrical verdict.
function matchLabels(decoded,optical,seq,rev){
 requireBG(optical?.format==='BenchGuide-C-optical'&&optical.boardSeq===seq&&optical.boardRevision===rev&&
    optical.samples===3&&typeof optical.fixture==='string'&&optical.fixture.trim()&&Array.isArray(optical.uncertain)&&
    !optical.uncertain.length&&!decoded.uncertain.length,'Missing, stale or unclear optical labels. Check the camera and all adapters.')
 const fromTags=Object.fromEntries(Object.entries(decoded.found).map(([i,h])=>[h,KIT.labels[+i-1]]))
 requireBG(Object.values(fromTags).every(Number.isSafeInteger)&&stableKey(fromTags)===stableKey(optical.codes),'The printed labels and adapter readings disagree. Inspect the tag contacts before continuing.')
 return true
}
function applyContact(s,watch,packet,now){
 const w=s.w,decoded=watch.current(now)
 delete w.currentContact
 requireBG(s.live&&decoded&&!watch.dirty,'Wait for stable locations.')
 requireBG(packet&&packet.format==='BenchGuide-C-contact'&&packet.boardSeq===watch.lastSeq&&
   packet.boardRevision===(watch.stationRevision??watch.revision)&&stableKey(packet.found)===stableKey(decoded.found),'Out-of-date contact packet.')
 requireBG(packet.cold===true&&packet.isolation===true&&packet.discharged===true&&
   packet.profile==='contact'&&packet.zeroChecked===true,'Missing independent cold fixture evidence.')
 const contacts={}
 for(const h of Object.values(decoded.found)){
   if(packet.contacts?.[h]){
     if(watch.stationRevision!=null)requireBG(packet.contacts[h].revision===watch.stationRevision,'Stale contact reading.')
     contacts[h]=packet.contacts[h]
   }
 }
 const e={revision:watch.stationRevision??watch.revision,decoded,inventory:w.inventory,contacts,pairs:{},readings:{}}
 const g=reconstructEvidence(e)
 const suspect=Object.keys(g.status).filter(k=>g.status[k].state==='poor')
 const state=Object.entries(g.status).map(([k,v])=>[k,v.state])
 const stamp=stableKey(state)
 if(w.contactStamp!==stamp){
   invalidate(w,'Independent contact update · '+suspect.length+' suspect leads')
   w.contactStamp=stamp
 }
 w.currentContact={graph:g,stamp:now,leads:suspect,seq:watch.lastSeq}
 if(suspect.length){
    const key=suspect[0]
    w.selected=key
    s.linkNote='Poor contact at '+g.leads[key]+' · '+si(g.status[key].r,'Ω')+'. Keep power disconnected.'
 }else{
    const good=Object.values(g.status).filter(x=>x.state==='good').length
    s.linkNote=good+' individually checked contacts. Other connections remain unknown.'
 }
 return g
}
function updateContactAge(s,now){
 if(s.w.currentContact&&(now<s.w.currentContact.stamp||now-s.w.currentContact.stamp>700)){
   delete s.w.currentContact;delete s.w.contactStamp
   invalidate(s.w,'Contact evidence expired')
   s.linkNote='Fresh contact readings required. Tags show location only.'
   return true
 }
 return false
}
// Host can watch a single, user-selected JSON file. It cannot write it or start a measurement.
function fileMonitor(s,paint){
 let busy=false,closed=true,prior,handle,watch,beat,version=-1,lastChange,priorFrames=[],epoch=0
 function close(reason=''){
    if(closed)return
    closed=true;epoch++;busy=false;clearInterval(beat)
    s.w=prior;s.live=false;s.asBuilt=false;s.linkNote='';s.alert=reason
    s.fileMonitor=false;jump(s,'bench');paint()
 }
 async function poll(){
    if(closed)return
    const started=performance.now(),token=epoch
    if(started-lastChange>1500){close('Sensor file stopped updating. Previous readings are stale.');return}
    if(!watch.current(started)&&(s.w.currentContact||Object.keys(s.w.placed).length)){
       clearLive(s,'No fresh frames.');paint()
    }
    if(updateContactAge(s,started))paint()
    if(busy)return
    busy=true
    try{
       const f=await handle.getFile()
       if(closed||token!==epoch)return
       if(f.size>140000)throw Error('Unexpected telemetry size.')
       const packet=JSON.parse(await f.text())
       if(closed||token!==epoch)return
       const t=performance.now()
       requireBG(t>=started&&t-started<=300&&t-lastChange<=1500,'Sensor file read was too slow. Reopen the station.')
       requireBG(packet?.format==='BenchGuide-C-station'&&packet.v===3&&Array.isArray(packet.frames)&&packet.frames.length===3,'Expected a three-frame BenchGuide C station packet.')
       const end=packet.frames.at(-1).seq
       const frames=packet.frames
       requireBG(frames.every((a,i)=>Number.isSafeInteger(a.seq)&&a.seq>0&&a.seq===end-2+i&&Number.isSafeInteger(a.ms)&&a.ms>=0&&(!i||a.ms>frames[i-1].ms)&&frames[2].ms-a.ms<=250),'Invalid frame spacing.')
       for(const f of frames){
          const same=priorFrames.find(a=>a.seq===f.seq)
          requireBG(!same||stableKey(same)===stableKey(f),'A previous sensor frame was changed.')
       }
       if(end===version)return
       requireBG(version<end&&(!priorFrames.length||frames[2].ms>priorFrames[2].ms),'Duplicate or reordered sensor sequence.')
       if(watch.stationRevision!=null&&frames[2].revision!==watch.stationRevision&&s.w.currentContact){
          delete s.w.currentContact;delete s.w.contactStamp
          invalidate(s.w,'New station revision. Fresh contact evidence required.')
          s.linkNote='Contact evidence expired. Only tag positions are available.'
       }
       lastChange=t;version=end;priorFrames=frames
       // Subtract integral device times first. The newest reading must be stamped exactly t.
       for(const f of frames)if(f.seq>watch.lastSeq)takeFrame(s,watch,f,t+(f.ms-frames[2].ms))
       const stable=watch.current(t)
       s.w.labelCheck=false
       if(stable&&(packet.contact||packet.optical)){
          const rev=frames[2].revision
          requireBG(Number.isSafeInteger(rev)&&rev>0&&frames.every(f=>f.revision===rev),'Mixed station revisions.')
          requireBG(watch.stationRevision==null||rev>=watch.stationRevision,'Station revision decreased.')
          s.w.labelCheck=matchLabels(stable,packet.optical,end,rev)
          watch.stationRevision=rev
          if(packet.contact)applyContact(s,watch,packet.contact,t)
          else updateContactAge(s,t)
       }else if(s.w.currentContact){
          delete s.w.currentContact;delete s.w.contactStamp
          invalidate(s.w,'No current optical match')
          s.linkNote='Fresh labels and contact readings needed.'
       }
       if(stable)s.w.lastSnapshot=packet
       paint()
    }catch(e){if(token===epoch)close(e.message)}
    finally{if(token===epoch)busy=false}
 }
 async function start(){
   requireBG(!s.live&&closed,'Disconnect the previous reader first.')
   requireBG(!s.w.d.modelOnly&&!s.w.d.acPractice&&s.w.plan.keys.length<=codes.length,'This build needs a physical pin map and at most twenty coded leads.')
   requireBG(typeof window.showOpenFilePicker==='function','This browser cannot watch local files. Use Import for saved readings.')
   ;[handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'BenchGuide station snapshot',accept:{'application/json':['.json']}}]})
   prior=s.w;s.w=makeProject(prior.d);s.w.readOnly=true
   s.fileMonitor=true;s.live=true;s.asBuilt=true;s.linkNote='Waiting for fresh station data.'
   watch=new Watch();version=-1;priorFrames=[];epoch++;closed=false;lastChange=performance.now()
   jump(s,'bench');paint()
   beat=setInterval(poll,100)
   await poll()
 }
 return {start,close}
}
