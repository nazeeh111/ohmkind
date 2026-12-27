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
const win={addEventListener:bind,scrollTo(){},matchMedia:()=>({matches:false})}
let now=0
const ctx=vm.createContext({window:win,document:doc,navigator:{},performance:{now:()=>now},setTimeout:cb=>cb(),
 setInterval:(cb,d)=>{(timers[d]??=[]).push(cb)},Blob,TextEncoder,TextDecoder,console,URL:{createObjectURL:b=>b,revokeObjectURL(){}}})
const code=fs.readFileSync(path.join(__dirname,'../../BenchGuide-D.html'),'utf8').split('<script>')[1].split('</script>')[0]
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
async function test(){
 A(doc.title.includes('Circuit studio'));A(elements.readerInfo.innerHTML.includes('C1'))
 const range=find('cursor')
 A.equal(range.role,'slider');pointer('cursor',.2,.68);A(+find('cursor')['aria-valuenow']>110)
 key(find('cursor'),'ArrowRight')
 key(find('cursor'),'Home');A.equal(find('cursor')['aria-valuenow'],'0')
 key(find('cursor'),'PageUp');A.equal(find('cursor')['aria-valuenow'],'18')
 key(find('cursor'),'ArrowUp');A.equal(find('cursor')['aria-valuenow'],'19')
 key(find('cursor'),'End');A.equal(find('cursor')['aria-valuenow'],find('cursor')['aria-valuemax'])
 key(find('cursor'),'PageDown');A.equal(find('cursor')['aria-valuenow'],'162')
 key(find('cursor'),'ArrowDown');A.equal(find('cursor')['aria-valuenow'],'161')
 key(find('values'),'End');A.equal(find('values')['aria-valuenow'],find('values')['aria-valuemax'])
 key(find('values'),'Home');A.equal(find('values')['aria-valuenow'],'0')
 A.equal(find('mode:step')['aria-pressed'],'true')
 A.equal(find('mode:db')['aria-pressed'],'false')
 pointer('values',.1,.6);await click('undo-design','mode:db')
 input('value','220n');app.clientWidth=390;events.resize()
 A.equal(find('field:value').value,'220n');A.equal(doc.activeElement.selectionStart,4)
 key(find('field:value'),'Enter')
 await click('save')
 const project=JSON.parse(await downloads.at(-1).href.text())
 A.equal(project.controls.mode,'db')
 A(Math.abs(project.generated.values.C1-220e-9)<1e-18)
 key(app,'k',{metaKey:true});A.equal(doc.activeElement.dataset.key,'field:search')
 input('search','diagnose');key(find('field:search'),'Enter')
 await click('go:cases','fault:capacitance','trace:db','repair','replace:1','repair-do','inspect')
 A.match(elements.image.innerHTML,/Repair verified/)
 await click('go:notebook','file:report','back','go:history','go:studio','go:build','view:top')
 pointer('orbit',.3,.5)
 await click('go:access','reader')
 A.equal(app.className,'reader');A(ctrl.children.some(v=>v.textContent==='Return to graphics'))
 await click('go:program','program:servo')
 input('rule','average 3\nabove 0.9\nbelow 0.35\nhold 1\noutput servo')
 await click('compile')
 now=500;for(let cb of timers[50])cb()
 await click('restart','file:serial','go:access','reader','go:import','file-open')
 const data=Buffer.from(await downloads[0].href.text())
 elements.picker.files=[{name:'sim.json',size:data.length,arrayBuffer:()=>data}]
 await elements.picker.onchange()
 await click('import');A.equal(doc.title.split(' · ')[0],'Circuit studio')
 await click('go:notebook')
 input('runName','Lab test');input('runNote','Predicted result')
 await click('book:add','book-chart:step','file:paper')
 const paper=await downloads.at(-1).href.text()
 A(paper.startsWith('<!doctype html>')&&paper.includes('Predicted result'))
 A.match(elements.readerInfo.innerHTML,/Simulated comparison/)
 A.equal(find('run:0')['aria-pressed'],'true')
 await click('go:studio','go:editor','draw-example','draw-apply','go:hardware','connect')
 A.match(elements.announce.textContent,/Web Serial/)
 await click('dismiss','go:camera','camera-demo','confirm-lead','camera-twin')
 A.match(elements.image.innerHTML,/More evidence needed/)
 await click('go:import');input('source','<style>bad</style> <img src=x onerror=x>');await click('import')
 A(!elements.image.innerHTML.includes('<style>'));A(!elements.readerInfo.innerHTML.includes('<img'))
 doc.hidden=true;events.visibilitychange();events.pagehide()
 console.log('Actual application mount, pointer drag, keyboard, focus, resizing, files, diagnosis and controller passed.',downloads.length,'downloads tested.')
}
test().catch(e=>{console.error(e);process.exitCode=1})
