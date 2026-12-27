// Guide protocol has no opcode for DUT power, stimulus, routing or a safety override.
function serialMask(s,seq){
 const holes=cueFor(s)
 requireBG(holes.length<=4&&holes.every(h=>sockets.includes(h)),'Invalid guide mask.')
 return 'BG3 GUIDE '+seq+' '+(holes[0]||'-')+' '+(holes.slice(1).join(',')||'-')+'\n'
}
function clearLive(s,why){
 const w=s.w
 delete w.lastSnapshot;delete w.currentContact;delete w.contactStamp;w.labelCheck=false
 w.placed={};w.report=null;w.evidence=null;w.trace=null;w.conflict=null
 s.linkNote=why
}
function takeFrame(s,watch,frame,time){
 requireBG(s.live,'No guide is connected.')
 const w=s.w
 let sample
 try{sample=watch.ingest(frame,time)}
 catch(err){clearLive(s,err.message);throw err}
 watch.frames=[...(watch.frames||[]),frame].slice(-3)
 if(!sample.decoded){clearLive(s,'Waiting for a stable tag reading. Electrical data are stale.');return}
 w.lastSnapshot={format:'BenchGuide-C-station',v:3,frames:watch.frames}
 if(!sample.changed)return
 const {leads,kinds,unnamed}=decodeParts(sample.decoded,w.inventory)
 w.placed=leads
 invalidate(w,'Tag revision '+watch.revision+' · '+Object.keys(leads).length+' leads present')
 let conflict=null
 try{w.plan=adapt(w.d,leads,w.plan)}
 catch(e){
   const key=w.plan.keys.find(k=>leads[k]&&leads[k]!==w.plan.map[k])
   conflict={key,site:leads[key],why:e.message}
 }
 w.conflict=conflict
 if(conflict)w.selected=conflict.key
 else selectNext(w)
 const count=Object.keys(leads).length
 s.linkNote=unnamed.length?'Unrecognized adapter at '+unnamed.join(', ')+'. Confirm each label.':conflict?conflict.why:count+' tagged lead'+(count===1?'':'s')+'. Contact and value need separate checks.'
}
function serialClient(s,paint){
 let port,writer,reader,beat,lease,watch,closed=true,sequence=0,previous,ready=false,writing=false
 async function send(){
   if(!writer||closed||!ready||writing)return
   writing=true
   try{await writer.write(new TextEncoder().encode(serialMask(s,++sequence)))}
   finally{writing=false}
 }
 async function close(reason){
   if(closed)return
   closed=true;clearInterval(beat);clearTimeout(lease)
   if(previous){s.w=previous;previous=null;s.asBuilt=false}
   s.live=false;s.linkNote='';s.alert=reason||''
   jump(s,'bench');paint()
   try{if(writer&&ready)await writer.write(new TextEncoder().encode('BG3 DARK '+(++sequence)+' - -\n'))}catch{}
   try{await reader?.cancel()}catch{}
   try{reader?.releaseLock()}catch{}
   try{writer?.releaseLock()}catch{}
   try{await port?.close()}catch{}
   writer=reader=port=null;ready=false
 }
 async function connect(){
   if(!navigator.serial)throw Error('Web Serial is unavailable here. Use the practice bench or import saved evidence.')
   requireBG(closed,'A guide connection is already active.')
   requireBG(!s.w.d.acPractice,'AC-only sources are for simulated practice.')
   requireBG(!s.w.d.modelOnly,'This ideal amplifier has no physical pin map. Use a passive design for the guide.')
   requireBG(s.w.plan.keys.length<=codes.length,'This reader supports twenty coded leads. Use a smaller design.')
   port=await navigator.serial.requestPort()
   await port.open({baudRate:115200})
   closed=false;ready=false
   watch=new Watch()
   writer=port.writable.getWriter();reader=port.readable.getReader()
   const decoder=new TextDecoder()
   let buf='',lostAt=null
   lease=setTimeout(()=>close('No BenchGuide C beacon. No command was issued.'),3500)
   try{
     while(!closed){
       const {value,done}=await reader.read()
       if(done)break
       buf+=decoder.decode(value,{stream:true})
       if(buf.length>8192)throw Error('Oversized serial frame.')
       while(buf.includes('\n')){
         const index=buf.indexOf('\n'),text=buf.slice(0,index);buf=buf.slice(index+1)
         if(!text.trim())continue
         let data
         try{data=JSON.parse(text)}catch{if(!ready)continue;throw Error('Unreadable sensor frame.')}
         if(!ready){
           if(data.device!=='BenchGuide-C'||data.v!==3||data.mode!=='tag-only'||!Number.isSafeInteger(data.last))continue
           clearTimeout(lease);ready=true;sequence=Math.max(0,data.last)
           previous=s.w;s.w=makeProject(previous.d,previous.variant);s.w.plan=clone(previous.plan);s.w.readOnly=true;s.asBuilt=true
           s.live=true;clearLive(s,'Connected. Waiting for three stable frames.')
           jump(s,'bench');paint()
           await send()
           beat=setInterval(()=>{
             if(closed)return
             if(!watch.current(performance.now())){
               if(lostAt==null)lostAt=performance.now()
               if(performance.now()-lostAt>1600){close('No stable guide frames. Check the USB connection.');return}
             }else lostAt=null
             if(!watch.stable&&Object.keys(s.w.placed).length){
               clearLive(s,'Stream interrupted. All locations are stale.');paint()
             }
             send().catch(()=>close('Guide communication lost.'))
           },200)
           continue
         }
         if(data.device==='BenchGuide-C')continue
         if(data.error||!Number.isSafeInteger(data.ack)||data.ack>sequence||data.ack<sequence-2)throw Error('Guide stopped or missed a command.')
         const was=watch.stable
         takeFrame(s,watch,data,performance.now())
         if(was!==watch.stable)paint()
       }
     }
     await close('Guide disconnected.')
   }catch(e){await close(e.message)}
 }
 return {connect,close,send}
}
