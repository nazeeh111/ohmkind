// First-party APNG. Every image is composed at its recorded sample time.
// Decode only the current frame and the next. Large backward seeks can begin at a chapter.
function unpackTour(data){
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),v=new DataView(bytes.buffer),parts=[]
 let cursor=8,t=0,layout=null
 while(cursor+12<=bytes.length){
    const start=cursor+8,size=v.getUint32(cursor)
    const key=String.fromCharCode(...bytes.subarray(cursor+4,start))
    if(key==='fcTL'){
       const [w,h,x,y]=[4,8,12,16].map(n=>v.getUint32(start+n))
       const ticks=v.getUint16(start+20),scale=v.getUint16(start+22)
       if(w<1||h<1||x+w>1600||y+h>900||scale!==24||!ticks||bytes[start+24]||bytes[start+25])throw Error('Invalid frame metadata')
       layout={w,h,x,y,at:t,ticks}
       t+=ticks
    }else if(key==='fdAT'||key==='IDAT'){
       if(!layout)throw Error('Missing frame')
       parts.push({...layout,data:bytes.subarray(start+(key==='fdAT'?4:0),start+size)})
       layout=null
    }
    cursor=start+size+4
 }
 if(t!==696||parts.length<6)throw Error('Incomplete animation')
 return parts
}
async function decodeTour(q){
 const stream=new Blob([q.data]).stream().pipeThrough(new DecompressionStream('deflate'))
 const pixels=new Uint8Array(await new Response(stream).arrayBuffer())
 if(pixels.length!==q.h*(q.w*4+1))throw Error('Unexpected pixels')
 const row=q.w*4
 for(let y=0;y<q.h;y++){
    const p=(row+1)*y
    if(pixels[p]!==0)throw Error('Unknown row')
    pixels.copyWithin(row*y,p+1,p+1+row)
 }
 return new ImageData(new Uint8ClampedArray(pixels.buffer,0,row*q.h),q.w,q.h)
}
function mountTour(){
 const byId=id=>document.getElementById(id),play=byId('play'),screen=byId('screen'),caption=byId('caption'),slider=byId('seek'),time=byId('time'),nav=byId('chapters')
 const stage=document.createElement('canvas')
 stage.width=1600;stage.height=900
 const frame=stage.getContext('2d',{alpha:false}),target=screen.getContext('2d',{alpha:false})
 let running=false,origin=0,position=0,clockId=0,busy=false,desired=0,decoded=-1,drawn=-1,failed=false
 const cache=new Map()
 let frames
 function pause(){
    running=false;play.textContent=position===696?'Replay':'Play'
    if(clockId)cancelAnimationFrame(clockId)
    clockId=0
 }
 function issue(){
    pause();failed=true
    const el=byId('problem')
    el.hidden=false;el.textContent='Interactive playback is unavailable in this viewer. Open the transcript below or play the animated PNG in a compatible viewer.'
    byId('transport').hidden=true;nav.hidden=true
    // Keep a static poster here to honor motion preferences in older viewers.
    const img=document.createElement('img')
    img.alt='The fern and controller before the soil dries.'
    img.src='data:image/png;base64,'+story.poster
    screen.replaceWith(img)
 }
 function pixels(i){
    if(!cache.has(i))cache.set(i,decodeTour(frames[i]))
    return cache.get(i)
 }
 async function show(){
    if(busy||failed||desired===drawn)return
    busy=true
    try{
       while(drawn!==desired&&!failed){
          let base=desired
          while(base>0&&(frames[base].w<1600||frames[base].h<900))base--
          if(decoded>desired||decoded<base-1)decoded=base-1
          while(decoded<desired){
             const j=decoded+1,picture=await pixels(j)
             const part=frames[j]
             frame.putImageData(picture,part.x,part.y)
             cache.delete(j);decoded=j
             if(desired<decoded)break
          }
          if(desired!==decoded)continue
          target.drawImage(stage,0,0)
          drawn=decoded
          for(const i of cache.keys())if(i!==drawn+1)cache.delete(i)
          if(frames[drawn+1])pixels(drawn+1).catch(issue)
       }
       play.disabled=false
    }catch{issue()}
    finally{busy=false}
 }
 function move(raw){
    position=Math.max(0,Math.min(696,Math.round(raw)))
    const seconds=Math.floor(position/24)
    const elapsed='0:'+String(seconds).padStart(2,'0')
    slider.value=String(position)
    slider.setAttribute('aria-valuetext',elapsed+' of 29 seconds')
    time.textContent=elapsed+' / 0:29'
    let section=0
    for(let [i,desc] of story.chapters.entries())if(position>=desc.at)section=i
    caption.textContent=story.chapters[section].text
    for(let [i,child] of [...nav.children].entries())child.setAttribute('aria-current',String(section===i))
    let i=0
    while(i+1<frames.length&&frames[i+1].at<=position)i++
    desired=i
    if(!running||position===696)pause()
    return show()
 }
 function tick(now){
    clockId=0
    if(!running)return
    move((now-origin)*.024)
    if(running)clockId=requestAnimationFrame(tick)
 }
 function toggle(){
    if(running)return pause()
    if(position===696)move(0)
    origin=performance.now()-position/.024
    running=true;play.textContent='Pause'
    clockId=requestAnimationFrame(tick)
 }
 try{
    if(!target||!frame||typeof DecompressionStream==='undefined')throw Error('No decoder')
    frames=unpackTour(file)
    for(let [i,scene] of story.chapters.entries()){
       const child=document.createElement('button')
       child.innerHTML='<span>0'+(i+1)+'</span>'+scene.label
       child.onclick=()=>{pause();return move(scene.at)}
       child.setAttribute('aria-label','Chapter '+(i+1)+'. '+scene.label)
       nav.appendChild(child)
    }
    slider.oninput=()=>{pause();return move(Number(slider.value))}
    play.onclick=toggle
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
    document.addEventListener('keydown',e=>{
       if(e.altKey||e.metaKey||e.ctrlKey||e.target===slider)return
       if(e.key===' '&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='SUMMARY'){e.preventDefault();toggle()}
       if(e.key==='ArrowLeft'||e.key==='ArrowRight'){pause();e.preventDefault();move(position+(e.key==='ArrowLeft'?-1:1))}
    })
    return move(0)
 }catch{issue()}
}
mountTour()
