// The only USB serial dialect emitted here is BG4 lighting. Never send a command
// until the user has selected a port and it has sent the guide's heartbeat.
function lampLink(s,redraw,now=()=>performance.now()){
 let active=null
 async function close(message=''){
   const peer=active
   if(!peer)return
   s.live=false;active=null
   if(peer.ready&&!peer.writing&&peer.writer){
     try{await peer.writer.write(new TextEncoder().encode('BG4 DARK '+(++peer.seq)+' - -\n'))}catch{}
   }
   try{await peer.reader?.cancel()}catch{}
   try{peer.reader?.releaseLock()}catch{}
   try{peer.writer?.releaseLock()}catch{}
   try{await peer.port.close()}catch{}
   if(message)s.alert=message
   redraw()
 }
 async function send(){
   const p=active
   if(!p)return
   if(now()-p.lastBeat>1900||p.issued!=null&&now()-p.issued>630)return close('The guide stopped responding. Lamp cues cancelled.')
   if(!p.ready||p.writing||p.issued!=null)return
   const holes=document.hidden?[]:guideSites(s)
   if(holes.length>4||holes.some(h=>!sockets.includes(h))||p.seq>=9999999997)return close('The lamp request was invalid.')
   const seq=++p.seq
   const command=holes.length?'CUE '+seq+' '+holes[0]+' '+(holes.slice(1).join(',')||'-'):'DARK '+seq+' - -'
   p.writing=true;p.issued=now()
   try{await p.writer.write(new TextEncoder().encode('BG4 '+command+'\n'))}
   catch{if(p===active)await close('The serial link failed. Guide disconnected.')}
   finally{p.writing=false}
 }
 async function read(p){
   let line=''
   try{
     while(p===active){
       const {value,done}=await p.reader.read()
       if(p!==active)return
       if(done)throw Error('The guide disconnected.')
       for(let c of new TextDecoder().decode(value)){
         if(c==='\r')continue
         if(c!=='\n'){line+=c;requireBG(line.length<=54,'Wrong device. No further cues.');continue}
         const z=/^BG4 (ACK|LIGHTS) (-1|\d{1,10})$/.exec(line)
         requireBG(z,'Only the BG4 guide is supported.')
         line=''
         if(z[1]==='LIGHTS'){
           p.lastBeat=now()
           if(!p.ready){
             p.ready=true;p.seq=+z[2];s.live=true;s.note='Guide linked. Only lamp positions are sent.';redraw();await send()
           }else requireBG(+z[2]===p.seq||p.issued!=null&&+z[2]===p.seq-1,'Guide sequence reset.')
         }else{
           requireBG(p.ready&&Number(z[2])===p.seq&&p.issued!=null,'Unexpected guide reply.')
           p.issued=null
         }
       }
     }
   }catch(e){if(p===active)await close(e.message)}
 }
 async function connect(){
   requireBG(!active,'Already linking a guide.')
   requireBG(navigator.serial?.requestPort,'This browser does not expose Web Serial. You can still use all simulated tools.')
   const port=await navigator.serial.requestPort()
   const p=active={port,issued:null,ready:false,seq:-1,lastBeat:now()}
   try{
     await port.open({baudRate:115200})
     if(p!==active){await port.close();return}
     p.reader=port.readable.getReader();p.writer=port.writable.getWriter()
     s.note='Waiting for a BG4 guide heartbeat.';redraw();read(p)
   }catch(err){await close('Guide link unavailable. '+err.message)}
 }
 return {connect,close,send}
}
function cameraIO(s,video,redraw){
 const frame=document.createElement('canvas')
 let media=null,serial=0,lastTime=-1,presented=0,callbacks=false
 function stop(){
    serial++
    if(media)for(let track of media.getTracks())track.stop()
    media=null;video.srcObject=null;video.hidden=true;lastTime=-1;presented=0;callbacks=false
    const c=s.camera
    if(c?.running){c.running=false;clearOptical(c,'Camera stopped. Re-register to acquire new observations.');c.corners=[];c.reference=null}
 }
 async function enable(){
    requireBG(!s.reader,'Use the graphical view to register the four camera positions.')
    requireBG(navigator.mediaDevices?.getUserMedia,'The camera API is unavailable. Try a simulated insertion.')
    stop()
    const num=serial
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false})
    if(num!==serial||s.page!=='camera'||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
    try{
      media=stream;video.srcObject=stream;await video.play()
      if(num!==serial)return
      s.camera=startOptical();s.camera.running=true
      callbacks=typeof video.requestVideoFrameCallback==='function'
      if(callbacks){
        const next=(_t,meta)=>{
           if(serial!==num)return
           presented=meta.presentedFrames
           video.requestVideoFrameCallback(next)
        }
        video.requestVideoFrameCallback(next)
      }else requireBG(typeof video.getVideoPlaybackQuality==='function','This browser does not expose a unique video frame counter.')
      redraw()
    }catch(err){stop();throw err}
 }
 function corner(pt){
    const c=s.camera,b=s.cameraBox,w=video.videoWidth,h=video.videoHeight
    requireBG(c.running&&w&&h&&pt,'Click the corner centers on the camera view.')
    const scale=Math.min(b.w/w,b.h/h)
    const x=(pt[0]-b.x-b.w/2)/scale+w/2,y=(pt[1]-b.y-b.h/2)/scale+h/2
    requireBG(x>=7&&y>=7&&x<w-7&&y<h-7,'Click within the frame, away from the edge.')
    if(c.corners.length===4){
       clearOptical(c,'Starting a new registration.');c.corners=[];c.reference=null;c.stable=null
    }
    const points=[...c.corners,[x,y]]
    if(points.length===4){
      try{c.map=cameraCorners(points,w,h)}catch(e){c.corners=[];throw e}
    }
    c.corners=points
    c.message=points.length+' of 4 corners marked. '+(points.length===4?'Capture the empty board. Click the image to restart.':'')
 }
 function pixels(){
   requireBG(media&&video.readyState>=2&&video.videoWidth===frame.width&&video.videoHeight===frame.height,'Camera framing changed. Restart registration.')
   const ctx=frame.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(video,0,0)
   return measurePixels(ctx.getImageData(0,0,frame.width,frame.height),s.camera.map)
 }
 function blank(){
   const c=s.camera
   requireBG(c?.running&&c.corners.length===4&&c.map,'Complete registration first.')
   frame.width=video.videoWidth;frame.height=video.videoHeight
   clearOptical(c,'Empty reference captured. Waiting for 3 stable frames.')
   c.stable=null;c.reference=pixels();c.last=null
 }
 function tick(){
    if(!media)return
    if(document.hidden||s.page!=='camera'||s.reader){stop();return}
    const c=s.camera
    if(!c?.running||!c.reference)return
    const now=Math.round(performance.now())
    const stamp=callbacks?presented:video.getVideoPlaybackQuality().totalVideoFrames
    if(!Number.isSafeInteger(stamp)||stamp<1||stamp===lastTime){
       if(c.last!=null&&now-c.last>250&&!c.stale){clearOptical(c,'Image stalled. Labels invalidated.');redraw()}
       return
    }
    try{
      if(stamp<lastTime)throw Error('Camera restarted. Register again.')
      lastTime=stamp
      const scores=cameraDelta(c.reference,pixels())
      if(cameraTick(c,scores,now))redraw()
    }catch(e){stop();s.alert=e.message;redraw()}
 }
 return {enable,stop,corner,blank,tick}
}
function decodeInput(bytes,name=''){
 const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8'
 try{return new TextDecoder(encoding,{fatal:true}).decode(bytes)}
 catch{
   requireBG(/\.asc$/i.test(name),'Use UTF-8 or Unicode with a byte order mark.')
   return new TextDecoder('windows-1252').decode(bytes)
 }
}
