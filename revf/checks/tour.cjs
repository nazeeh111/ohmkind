'use strict'
// Exercise the real offline player in a deterministic in-memory document.
// No browser layout, video codec or hardware access. Compare every composition
// with the complete source raster, including partial changes and reverse seeks.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),A=require('node:assert/strict')
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
const page=fs.readFileSync(process.argv[2]||path.join(__dirname,'../../Ohmkind-Tour.html'),'utf8')
const src=page.split('<script>')[1].split('</script>')[0]
const marker=process.argv[3]||path.join(__dirname,'../brand/film-index.json')
const expected=JSON.parse(fs.readFileSync(marker))
A(!page.includes('<script src='))
const events={},elements={},timers=new Map(),width=1600,height=900
let time=0,session=0,frameUpdates=0
class Element {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.value='';this.disabled=false;this.textContent=''}
 setAttribute(k,v){this[k]=v}
 appendChild(el){this.children.push(el)}
 replaceWith(el){this.newContent=el}
 getContext(){
    if(this.surface)return this.surface
    this.pixels=Buffer.alloc(width*height*4)
    return this.surface={
      putImageData:(img,x,y)=>{
         const data=Buffer.from(img.data.buffer,img.data.byteOffset,img.data.byteLength)
         for(let j=0;j<img.height;j++)data.copy(this.pixels,((y+j)*width+x)*4,j*img.width*4,(j+1)*img.width*4)
      },
      drawImage:(other,x,y)=>{A.equal(x,0);A.equal(y,0);other.pixels.copy(this.pixels);frameUpdates++}
    }
 }
}
const doc={hidden:false,getElementById:id=>elements[id]??=new Element(id),createElement:tag=>new Element(tag),addEventListener:(key,fn)=>events[key]=fn}
const ctx=vm.createContext({console,document:doc,atob,ImageData:class{
 constructor(data,w,h){this.data=data;this.width=w;this.height=h}
},performance:{now:()=>time},DecompressionStream,Response,Blob,
 requestAnimationFrame:fn=>{timers.set(++session,fn);return session},cancelAnimationFrame:id=>timers.delete(id)})
async function verify(){
 await vm.runInContext(src,ctx)
 const {seek,play,chapters,screen}=elements
 A.equal(chapters.children.length,6)
 A(!play.disabled&&!screen.newContent)
 const jump=async n=>{seek.value=String(n);await seek.oninput()}
 const compare=j=>A.equal(sha(screen.pixels),expected.frames[j].rgba,'Unexpected pixels at frame '+j)
 let t=0
 const index=new Map()
 for(let [i,shot] of expected.frames.entries()){
    await jump(t);compare(i);index.set(t,i);t+=shot.ticks
 }
 A.equal(t,696)
 for(let j of [5,0,3,4,1,2]){
    await chapters.children[j].onclick()
    const tick=[0,96,192,336,456,600][j]
    A.equal(+seek.value,tick)
    compare(index.get(tick))
    A.equal(chapters.children[j]['aria-current'],'true')
 }
 await jump(696);A.equal(play.textContent,'Replay')
 play.onclick();A.equal(play.textContent,'Pause')
 A.equal(timers.size,1)
 const [first,callback]=timers.entries().next().value
 timers.delete(first)
 time=2000;callback(time);A.equal(+seek.value,48)
 doc.hidden=true;events.visibilitychange();A.equal(timers.size,0)
 A.equal(play.textContent,'Play');doc.hidden=false
 let captured=false
 events.keydown({key:'ArrowLeft',target:{tagName:'BODY'},preventDefault(){captured=true}})
 A(captured);A.equal(+seek.value,47)
 A(frameUpdates>=expected.frames.length)
 console.log('Offline film controls. Decoded every one of',expected.frames.length,'frames, jumped through all six chapters, tested replay, pause on hide and keyboard stepping.')
}
verify().catch(err=>{console.error(err);process.exitCode=1})

