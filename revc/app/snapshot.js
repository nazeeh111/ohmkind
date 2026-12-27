// Retain only a bounded three-frame witness. Saving, parsing and replaying it cannot arm hardware.
function saveObservation(w){
 const {source,out,name}=w.d
 const packet=w.lastSnapshot
 requireBG(packet?.frames?.length===3,'Wait for three stable readings before saving.')
 const snap={format:'BenchGuide-C-snapshot',source,out,title:name,revision:w.rev,packet}
 // Reject an inconsistent witness at the point of export as well as on recovery.
 readObservation(snap)
 return snap
}
function readObservation(snap){
 const {source,out,title,revision,packet}=snap
 requireBG(Number.isSafeInteger(revision)&&revision>0,'Missing snapshot revision.')
 const d=parseDesign(source,String(title||'Adapter snapshot'),out||'')
 const work=makeProject(d)
 requireBG(!d.modelOnly&&!d.acPractice&&work.plan.keys.length<=codes.length,'This record needs a physical part map.')
 const q={w:work,live:true},watch=new Watch()
 requireBG(packet?.format==='BenchGuide-C-station'&&packet.v===3&&Array.isArray(packet.frames)&&packet.frames.length===3,'Expected three consecutive frames.')
 const {frames,optical,contact}=packet
 const last=frames[2]
 requireBG(frames.every((v,i)=>v.seq===last.seq-2+i&&Number.isSafeInteger(v.ms)&&v.ms>=0&&(!i||v.ms>frames[i-1].ms)&&last.ms-v.ms<=250),'Invalid saved frame timing.')
 for(let f of frames)takeFrame(q,watch,f,f.ms)
 const decoded=watch.current(last.ms)
 requireBG(decoded,'The recorded tags were unstable.')
 if(optical||contact){
    const rev=last.revision
    requireBG(Number.isSafeInteger(rev)&&rev>0&&frames.every(f=>f.revision===rev),'Mixed station revisions.')
    work.labelCheck=matchLabels(decoded,optical,last.seq,rev)
    watch.stationRevision=rev
 }
 if(contact)applyContact(q,watch,contact,last.ms)
 const graph=work.currentContact?.graph||reconstructEvidence({decoded,inventory:work.inventory,contacts:{},pairs:{},readings:{}})
 const bad=work.currentContact?.leads?.[0]
 const possible=d.parts.filter(p=>p.kind==='V').find(p=>{
    const [a,b]=pinsOf(p).map(k=>graph.leads[k])
    return a&&b&&column(a)===column(b)
 })
 const pin=possible?possible.ref+'.1':bad||Object.keys(graph.leads)[0]||work.selected
 const finding=possible?'possible-short':bad?'contact':'unknown'
 const qualified=Object.values(graph.status).filter(v=>v.state==='good').length
 const reason=possible?'The supply tags share a strip. Keep the source disconnected. A complete survey is missing.':
  work.labelCheck?'The printed labels match. '+qualified+' contacts passed in the file. A complete continuity survey, part values and response are still needed.':
  'Tag-only record. Confirm the labels, contacts and wiring. No component or circuit verdict is available.'
 work.readOnly=true;work.rev=revision;work.selected=pin;work.stage='inspect';work.frozen=snap
 work.report={revision,graph,finding,pin,reason,checks:{}}
 work.events=[{revision,text:'Read-only snapshot · frames '+frames[0].seq+'–'+last.seq+(work.labelCheck?' · optical labels matched':' · provisional ID')}]
 work.attempts=[{revision,finding,checks:{}}]
 return work
}
