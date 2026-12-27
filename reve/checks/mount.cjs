// DOM-event fixture for offline testing. Emulates neither browser layout nor assistive technology.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const events={},elements={},timers={},downloads=[]
function bind(id,cb){events[id]=cb}
class Node {
 constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.style={};this.clientWidth=1360;this.value='';this.selectionStart=null;this.selectionEnd=null;this.scrollTop=0}
 setAttribute(k,v){this[k]=v}
 appendChild(el){this.children.push(el)}
 replaceChildren(fragment){this.children=fragment.children}
 closest(tag){return tag===this.tag?this:null}
 focus(){doc.activeElement=this}
 setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b}
 click(){if(this.tag==='a')downloads.push(this)}
 getBoundingClientRect(){return {width:this.clientWidth,height:Number(elements.image.innerHTML.match(/height="([0-9.]+)"/)?.[1]),left:0,top:0}}
}
const doc={hidden:false,activeElement:null,getElementById:id=>elements[id]??=new Node(id),createDocumentFragment:()=>new Node('fragment'),
 createElement:tag=>new Node(tag),addEventListener:bind}
const win={addEventListener:bind,scrollTo(){},matchMedia:q=>({matches:q.includes('reduced-motion')&&process.argv.includes('--reduce')})}
let now=0
const ctx=vm.createContext({window:win,document:doc,navigator:{},performance:{now:()=>now},setTimeout:cb=>cb(),
 setInterval:(cb,d)=>{(timers[d]??=[]).push(cb)},Blob,TextEncoder,TextDecoder,console,URL:{createObjectURL:b=>b,revokeObjectURL(){}}})
const code=fs.readFileSync(path.join(__dirname,'../../BenchGuide-E.html'),'utf8').split('<script>')[1].split('</script>')[0]
vm.runInContext(code,ctx)
const ctrl=elements.controls,app=elements.app
const wait=()=>new Promise(resolve=>setImmediate(resolve))
function find(id){const el=ctrl.children.find(b=>b.dataset.key===id);A(el,'Missing '+id+' on '+doc.title+' / '+elements.announce.textContent);return el}
const input=(id,v)=>{const el=find('field:'+id);el.focus();el.value=v;el.setSelectionRange(v.length,v.length);el.oninput()}
const key=(target,key,mods={})=>events.keydown({key,target,preventDefault(){},...mods})
async function click(...ids){for(let id of ids){
 const b=find(id);A(b['aria-label']);b.focus();ctrl.onclick({target:b,detail:0});await wait()
}}
function pointer(id,f1,f2){
 const el=find(id),field=el.style,r=app.getBoundingClientRect()
 const x=(parseFloat(field.left)+f1*parseFloat(field.width))*r.width/100,y=(parseFloat(field.top)+.5*parseFloat(field.height))*r.height/100
 const a={pointerId:2,button:0,isPrimary:true,target:el,clientX:x,clientY:y}
 const b={...a,clientX:x+(f2-f1)*parseFloat(field.width)*r.width/100}
 ctrl.onpointerdown(a);events.pointermove(b);events.pointerup(b)
}
async function tick(ms){
 now+=ms
 for(const f of timers[50])f()
 await wait()
}
async function upload(name,body){
 const data=Buffer.from(body)
 elements.picker.files=[{name,size:data.length,arrayBuffer:async()=>data}]
 await elements.picker.onchange()
}
const screen=rx=>A.match(elements.image.innerHTML,rx)
async function benchTest(){
 await click('e-menu:bench','e-btab:evidence','e-bench:contact')
 screen(/5 good/);screen(/poor contact/)
 A(!ctrl.children.some(k=>k.dataset.key==='e-bsave:observed'))
 await click('e-bench:edit');screen(/Readings expired/)
 await click('e-bsave:pending')
 const pending=await downloads.at(-1).href.text()
 A.equal(JSON.parse(pending).format,'BenchGuide-E-pending-1')
 await click('e-bench:fresh');screen(/Repair passed in simulation/)
 await click('e-bench:ad2','e-bmap:holes')
 screen(/N9/);screen(/98.82 nF/)
 await click('e-btab:scope','e-bench:hypothesis')
 screen(/988 nF/);screen(/Estimate/)
 await click('e-bench:edit','e-bench:fresh','e-btab:scope','e-bmode:db','e-bmode:phase','e-bench:details')
 screen(/Before edit/);screen(/100 kΩ/)
 await click('e-btab:files','e-bsave:sheet')
 const report=await downloads.at(-1).href.text()
 A(report.includes('Before edit')&&report.includes('As-built SPICE')&&!report.includes('<script'))
 await click('e-menu:make')
 input('aim','High-pass at 1 kHz')
 key(find('field:aim'),'Enter');await wait();screen(/Inside the target range/)
 await click('e-accept','e-menu:try-part')
 input('spares','50n, 100n, 160n')
 key(find('field:spares'),'Enter');await wait();screen(/Closest response first/)
 await click('e-keep','e-bench:build','e-review')
 screen(/Planned layout/)
 await click('e-menu:open')
 input('source','* A small model\nV1 in 0 1\nX1 in out 0 missingOpAmp\nD1 out 0 unknown\n.end')
 await click('e-open')
 screen(/Review these lines/);screen(/Line 3/);screen(/Line 4/)
 await click('file-open')
 await upload('before.json',fs.readFileSync(path.join(__dirname,'../examples/before.json')))
 await click('e-open');screen(/predate/)
 console.log('Stored revision floor still applies after switching projects. Design, substitutions and report passed.')
}
async function fileTest(){
 await click('e-menu:open','file-open')
 await upload('before.json',fs.readFileSync(path.join(__dirname,'../examples/before.json')))
 await click('e-open','e-bench:file')
 screen(/Response outside the band/)
 await click('e-bench:edit','file-open')
 await upload('before.json',fs.readFileSync(path.join(__dirname,'../examples/before.json')))
 screen(/predate/);screen(/Readings expired/)
 await click('dismiss','file-open')
 await upload('after.json',fs.readFileSync(path.join(__dirname,'../examples/after.json')))
 screen(/Repair passed in simulation/)
 await click('e-btab:files','e-bsave:project')
 const saved=JSON.parse(await downloads.at(-1).href.text())
 A.equal(saved.surveys.length,2);A.equal(saved.recordVersionE,1)
 app.clientWidth=320;events.resize()
 await click('e-menu:bench','e-btab:scope','e-bpoint:next','e-bpoint:prev')
 screen(/0.637 V/)
 console.log('Packaged mount, two-file update, expired record and 320 px interaction passed.')
}
async function test(){
 if(process.argv.includes('--bench'))return benchTest()
 if(process.argv.includes('--files'))return fileTest()
 A.match(doc.title,/Night light/)
 A(elements.readerInfo.innerHTML.includes('capacitor'))
 A.equal(find('cursor').role,'slider')
 await click('e-play')
 const pauseNode=find('e-play')
 await tick(80);await tick(160)
 if(process.argv.includes('--reduce')){
    A.equal(find('cursor')['aria-valuenow'],'226')
    A.match(find('e-play')['aria-label'],/Step/)
    await click('e-rewind');A.equal(+find('cursor')['aria-valuenow'],0)
    console.log('Reduced motion steps by event and never autoplays.')
    return
 }
 A(+find('cursor')['aria-valuenow']>0)
 A.equal(find('e-play'),pauseNode,'Playback replaced the pause button')
 await click('e-play')
 pointer('cursor',.3,.52);A(+find('cursor')['aria-valuenow']>=410)
 key(find('cursor'),'Home');A.equal(+find('cursor')['aria-valuenow'],0)
 key(find('cursor'),'PageUp');A.equal(+find('cursor')['aria-valuenow'],80)
 await click('e-next');A(+find('cursor')['aria-valuenow']>=100)
 await click('e-menu:moment');screen(/Why did that happen/)
 await click('e-moment:next','e-moment:prev','e-tab:try')
 await click('e-test');screen(/The lamp flashes/)
 await click('e-menu:compare','e-set:2','e-test')
 screen(/The lamp is ready/)
 await click('e-trial:1','e-tab:circuit','e-focus:C','e-why')
 screen(/Time constant/)
 await click('e-lead:C1.1','e-board:place','e-board:map')
 const holes=ctrl.children.filter(c=>c.dataset.key?.startsWith('hole:'))
 A.equal(holes.filter(h=>h.tabIndex===0).length,1)
 key(find('hole:B5'),'ArrowRight');A.equal(doc.activeElement.dataset.key,'hole:B6')
 await click('hole:C5')
 await click('e-board:assemble','e-board:inspect')
 screen(/Practice build passed/)
 await click('e-board:probes');screen(/Virtual probe points/)
 await click('e-board:probes','view:orbit')
 pointer('orbit',.15,.64)
 await click('e-tab:repair','e-fault:contact','e-reveal:look')
 screen(/Presence alone/)
 await click('e-reveal:contact');screen(/12.4/)
 await click('e-fix:apply');screen(/Readings cleared/)
 await click('e-recheck','e-repair-report')
 const trace=await downloads.at(-1).href.text()
 A(JSON.parse(trace).recheck.accepted)
 await click('e-tab:try','e-menu:input','e-pattern:empty','e-bit:4','e-bit:5','e-custom','e-menu:notes')
 input('memo','Wait for a real night. <script>unsafe</script>')
 app.clientWidth=390;events.resize()
 A.match(find('field:memo').value,/real night/)
 await click('e-capture','e-download:paper')
 const paper=await downloads.at(-1).href.text()
 A(paper.includes('real night')&&!paper.includes('<script>'))
 await click('e-download:book')
 const book=await downloads.at(-1).href.text()
 A.equal(JSON.parse(book).format,'BenchGuide-E-1')
 await click('e-close','e-menu:menu','e-lab:tank','e-set:2','e-test')
 screen(/Enough water/)
 key(app,'k',{metaKey:true});await wait()
 await click('e-lab:key','e-set:2','e-trial:1','e-test')
 screen(/Every press counts/)
 await click('e-menu:open','file-open')
 await upload('saved.json',book)
 await click('e-open','e-confirm')
 A.match(doc.title,/Night light/)
 await click('e-menu:notes');A(!elements.readerInfo.innerHTML.includes('<script>'))
 await click('e-recall:0','e-tab:repair')
 screen(/Repair verified in simulation/)
 await click('e-tab:try','e-menu:open')
 await upload('passive.asc',fs.readFileSync(path.join(__dirname,'../../examples/passive.asc')))
 await click('e-open','e-use:key')
 A.match(doc.title,/Score button/)
 await click('e-test','e-menu:studio','e-studio:copy')
 A.match(doc.title,/Circuit studio/)
 await click('go:build','view:top','go:studio','go:commands','go:logic','e-return')
 A.match(doc.title,/Score button/)
 await click('e-menu:studio','e-studio:resume');A.match(doc.title,/Logic analyzer/)
 await click('e-return','e-menu:open')
 await upload('repair.json',trace)
 await click('e-open','e-studio:import')
 A.match(doc.title,/Test and repair/)
 await click('e-return','e-menu:help','reader')
 A.equal(app.className,'reader')
 A(ctrl.children.some(b=>b.textContent==='Return to graphics'))
 await click('e-close','e-play','reader')
 A.equal(app.className,'')
 await click('e-menu:open')
 input('source','<img src=x onerror=evil()>')
 await click('e-open')
 A(!elements.image.innerHTML.includes('<img'))
 A(!elements.readerInfo.innerHTML.includes('<img'))
 await click('dismiss','e-close','e-play')
 doc.hidden=true;events.visibilitychange();events.pagehide()
 const past=find('cursor')['aria-valuenow']
 doc.hidden=false;await tick(900)
 A.equal(find('cursor')['aria-valuenow'],past)
 console.log('Packaged mount passed. Pointer, keyboard, 3D, text mode, resize, repair, downloads, files, Studio, custom challenge and visibility tested. Downloads',downloads.length)
}
test().catch(e=>{console.error(e);process.exitCode=1})
