// Local DOM contract exercise for the actual packaged mount and event handlers.
// No browser connection, external web requests, folders, serial ports or GUIs.
const vm=require('node:vm'),fs=require('fs'),A=require('node:assert/strict')
class El{
 constructor(name){this.name=name;this.value='';this.style={};this.dataset={};this.children=[];this.clientWidth=1360}
 setAttribute(k,x){this[k]=x}
 appendChild(e){this.children.push(e)}
 querySelector(query){
   if(query==='svg')return new El('svg')
   return this.children.find(e=>e.dataset.key==='field:goal')||null
 }
 replaceChildren(fragment){this.children=fragment.children}
 closest(q){return this.name===q?this:null}
 focus(){doc.activeElement=this}
 click(){if(this.name==='a')downloaded=this.href}
}
const elements={},doc={activeElement:null,getElementById(id){return elements[id]??=new El(id)},createElement:n=>new El(n),createDocumentFragment:()=>new El('fragment')}
let downloaded=null
const win={addEventListener:()=>{},scrollTo:()=>{}}
const ctx=vm.createContext({window:win,document:doc,navigator:{},setTimeout:()=>{},setInterval:()=>{},Blob,TextEncoder,TextDecoder,console,URL:{createObjectURL:b=>b}})
const code=fs.readFileSync('BenchGuide-C.html','utf8').split('<script>')[1].split('</script>')[0]
vm.runInContext(code,ctx)
function ctrl(id){
 const el=elements.controls.children.find(c=>c.dataset.key===id)
 A(el,'Missing button '+id)
 return el
}
async function click(...ids){for(let id of ids){
 const el=ctrl(id);A(Number.parseFloat(el.style.width)>0)
 await elements.controls.onclick({target:el})
}}
async function test(){
 for(let i=0;i<6;i++)await click('place')
 await click('inspect','mode:phase','export')
 const record=JSON.parse(await downloaded.text())
 A.equal(record.attempts.at(-1).finding,'healthy')
 await click('import')
 const edit=ctrl('field:source')
 edit.value=JSON.stringify(record);edit.oninput();await click('load')
 A.match(elements.image.innerHTML,/All six checks passed/)
 await click('examples','examples-pick:capacitance','repair','choose:1','fix','inspect')
 A.match(elements.image.innerHTML,/Repair verified/)
 await click('nav:tester','test:1','try-value')
 A.match(elements.image.innerHTML,/All six checks passed/)
 await click('nav:tune')
 ctrl('field:goal').value='420'
 await click('goal','apply-tune')
 A.match(elements.image.innerHTML,/variant/)
 await click('import')
 const picker=elements.picker,bytes=fs.readFileSync('revc/examples/filter.net')
 picker.files=[{name:'imported.net',size:bytes.length,arrayBuffer:async()=>bytes}]
 await picker.onchange()
 await click('load')
 A.match(elements.image.innerHTML,/imported/)
 await click('device','connect')
 A.match(elements.image.innerHTML,/Web Serial is unavailable/)
 await click('dismiss','tour:start','tour:next')
 A.match(elements.image.innerHTML,/Resistor in place/)
 console.log('Offline app mount, native controls, assembly, graph tabs, save/reopen, repair, part tryout, tune, file import, unsupported serial and replay passed.')
}
test().catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').slice(-5));process.exitCode=1})
