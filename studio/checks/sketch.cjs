'use strict'
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const fresh=()=>x.fresh(a.start())
const cases=[]
let u
function test(name,run){u=fresh();x.action(u,'sketch');run();cases.push(name)}
const doSketch=(...actions)=>actions.reduce((r,cmd)=>x.action(u,'draft:'+cmd),null)
const bench=(...ids)=>ids.forEach(id=>x.action(u,'lab:'+id))
const pad=()=>x.ink(u),drawing=()=>x.drawingStatus(u)
const clean=()=>{
 const t=x.render(u)
 A(!/\b(undefined|NaN|Infinity)\b/.test(t))
 return t
}
const save=()=>JSON.parse(doSketch('save').file.body)
test('A visual low-pass filter compiles to SPICE, assembly and a fresh passive sweep',()=>{
 const sample=drawing(),original=save()
 A(sample.valid,sample.why)
 A.equal((clean().match(/ data-dot=/g)||[]).length,77)
 doSketch('blank');A(!drawing().valid)
 A.throws(()=>doSketch('assemble'))
 A.throws(()=>doSketch('spice'))
 doSketch('dot:13','dot:57','tool:R','dot:13','dot:19','tool:C','dot:19','dot:63','tool:W','dot:63','dot:57','tool:G','dot:57','tool:P','dot:19')
 const built=drawing()
 A(built.valid,built.why)
 A.equal(sample.d.normalized,built.d.normalized);A.deepEqual(sample.model,built.model)
 A(a.provePlan(built.d,built.plan.map))
 A.match(doSketch('spice').file.body,/C1 out 0 .*nonpolar/)
 doSketch('assemble')
 const q=x.currentLab(u)
 A.equal(q.tab,'Assemble');A(!x.assessedLab(q).facts.current)
 bench('fill','inspect','tab:Tester','select:C1.1','measure')
 A.equal(x.currentMeter(q).status,'identified')
 bench('tab:Plan');A.match(clean(),/Select C1 on the plan/)
 bench('select:C1.1','editDrawing');A.equal(u.modal,'sketch')
 A.deepEqual(save().drawing.pieces,original.drawing.pieces)
 doSketch('choose:R1')
 pad().edit.value='22kΩ';doSketch('change')
 A(drawing().model.step[19]<sample.model.step[19])
 doSketch('assemble')
 const changed=x.currentLab(u)
 A.notEqual(q,changed);A(!x.assessedLab(changed).facts.current)
 A(x.assessedLab(q).facts.current)
 bench('editDrawing');doSketch('undo','assemble')
 A.equal(x.currentLab(u),q)
 const roundTrip=x.action(u,'lab:save:project').file
 const copy=fresh()
 x.importData(copy,roundTrip.body,roundTrip.filename);x.action(copy,'confirm-file')
 A.deepEqual(x.currentLab(copy).sketch,q.sketch)
})
test('Edit, undo, redo, polarity, scaling, SPICE case conventions and source limit',()=>{
 doSketch('choose:C1','polarity')
 pad().edit.value='2.2 µF';doSketch('change')
 const a=drawing().d.parts.find(p=>p.ref==='C1')
 A(a.polar);A.equal(a.value,2.2e-6)
 doSketch('undo');A(!drawing().d.parts.find(p=>p.ref==='C1').polar)
 doSketch('redo');A(drawing().d.parts.find(p=>p.ref==='C1').polar)
 doSketch('choose:R1');pad().edit.value='4M7';doSketch('change')
 A.equal(save().drawing.pieces.find(p=>p.ref==='R1').value,4700000)
 doSketch('choose:V1');const before=save()
 for(const bad of ['-1','4V','1nF','1e999','/','0']){
    pad().edit.value=bad;A.throws(()=>doSketch('change'));A.deepEqual(save(),before)
 }
 doSketch('choose:R1','delete')
 A(!drawing().valid);doSketch('undo');A.deepEqual(save(),before)
 doSketch('tool:L','dot:13')
 x.action(u,'escape');A.equal(pad().edit.first,null);A.equal(u.modal,'sketch')
})
test('Crossed lines stay separate, an endpoint creates a junction and ambiguous body taps are refused',()=>{
 // The two wires intersect between their endpoints. Compile the same return
 // with a detour across the input wire, avoiding component terminals.
 doSketch('blank','tool:V','dot:11','dot:55','tool:W','dot:11','dot:17',
    'tool:R','dot:17','dot:21','tool:C','dot:21','dot:65',
    'tool:W','dot:55','dot:58','dot:58','dot:3','dot:3','dot:8',
    'dot:8','dot:65','tool:G','dot:55','tool:P','dot:21')
 A(drawing().valid,drawing().why)
 A.equal(drawing().d.parts.find(p=>p.kind==='R').nets[0],'in')
 doSketch('tool:G','dot:14');A(!drawing().valid)
 doSketch('undo');A(drawing().valid)
 doSketch('tool:W','dot:19','dot:30')
 A(!drawing().valid);A.match(drawing().why,/off R1/)
})
test('Saving unfinished work never carries an inspection or grants an action',()=>{
 doSketch('blank','dot:13','dot:57')
 const file=save();A(!drawing().valid)
 const second=fresh()
 x.importData(second,JSON.stringify(file),'unfinished.json')
 A.equal(second.imported.kind,'sketch')
 x.action(second,'confirm-file');A.equal(second.modal,'sketch');A.equal(second.lab?.active||false,false)
 A.deepEqual(x.ink(second).edit.doc,file.drawing)
 for(const attack of [
   f=>f.approved=true,f=>f.drawing.ground=80,f=>f.drawing.pieces[0].kind='R',f=>f.drawing.pieces[0].value=5,
   f=>f.drawing.pieces[0].ref='V<script>',f=>f.drawing.pieces[0].b=13,f=>f.drawing.pieces.push(f.drawing.pieces[0])
 ]){
   const d=structuredClone(file);attack(d)
   A.throws(()=>x.importData(second,JSON.stringify(d)));A(!second.imported)
   A.deepEqual(x.ink(second).edit.doc,file.drawing)
 }
})
console.log(JSON.stringify({groups:cases.length,tests:cases,physical:false}))
