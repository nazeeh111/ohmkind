// Component-level event and SVG markup checks. No browser or rendering engine.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const page=fs.readFileSync('BenchGuide.html','utf8')
const code=page.split('<script>')[1].split('</script>')[0]
class Field{
  value='';attributes={};innerHTML='';options=[];textContent=''
  setAttribute(k,v){this.attributes[k]=v}
  add(o){this.options.push(o);if(!this.value)this.value=o.value}
  get selectedOptions(){return this.options.filter(o=>o.value===this.value)}
  click(){this.onclick()}
  close(){} showModal(){} scrollIntoView(){}
}
const ui=Object.fromEntries([...page.matchAll(/\bid="([a-zA-Z]+)"/g)].map(m=>[m[1],new Field]))
const events={}
const document={getElementById:id=>ui[id],addEventListener:(t,cb)=>events[t]=cb,querySelectorAll:()=>[],querySelector:()=>new Field}
const ctx=vm.createContext({document,Option:class{constructor(label,value){this.value=value}},console})
const run=s=>vm.runInContext(s,ctx)
run(code)
assert.match(ui.headline.textContent,/Wrong capacitor/)
assert.match(ui.graph.innerHTML,/polyline/)
let repairs=0
for(const key of run('Object.keys(DB)')){
 const [family,kind,moved]=key.split('-')
 ui.circuit.value=family;ui.scenario.value=kind
 run('alt='+!!+moved+';selectCase()')
 assert.equal(run('current.diagnosis'),kind)
 assert.equal((ui.picture.innerHTML.match(/href="#socket"/g)||[]).length,60)
 for(const r of run('Object.keys(current.plan)')){
   for(let i=0;i<run('current.plan["'+r+'"].length');i++){
    events.click({target:{closest:()=>({dataset:{part:r}})}})
    events.click({target:{closest:()=>({dataset:{pin:String(i)}})}})
    assert.ok(ui.hint.innerHTML.includes(run('current.plan[ref][pin]')))
    assert.doesNotMatch(ui.picture.innerHTML,/NaN|undefined/)
   }
 }
 for(let mode of ['step','phase','db']){
   events.click({target:{closest:()=>({dataset:{mode}})}})
   assert.doesNotMatch(ui.graph.innerHTML,/NaN|undefined/)
 }
 if(kind!='healthy'){
  ui.next.click();assert.equal(run('stage'),2)
  ui.next.click();assert.equal(run('current.diagnosis'),'healthy')
  assert.match(ui.headline.textContent,/Recheck passed/);repairs++
 }
 ui.back.click();assert.equal(run('stage'),0)
}
const asc=fs.readFileSync('examples/passive.asc','utf8')
ui.deck.value=asc;ui.out.value='out'
await ui.open.onclick()
assert.equal(run('current.parts.R1.nets.join()'),'in,out')
assert.equal(run('current.plan.C1.join()'),'B3,B2')
ui.deck.value='X1 foo 0 missing'
await ui.open.onclick()
assert.match(ui.loaderror.textContent,/Unsupported/)
assert.equal(repairs,46)
console.log('53 fixture combinations, all pins, plots, 46 repairs, ASC import and invalid model passed')
