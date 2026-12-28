'use strict'
// Exercise both the simulator and the actual "use as input" path.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const api=require('../api.cjs')
const read=file=>fs.readFileSync(path.resolve(__dirname,'../..',file),'utf8')
const asc=read('examples/passive.asc'),net=read('revc/examples/filter.net'),xml=read('revc/examples/filter.xml')
const parse=(text,out='')=>api.parseBench(text,'Import check',out)
const part=(design,ref)=>design.parts.find(p=>p.ref===ref)
function open(text,name,refusal){
 const s=api.start(),f=s.e.product,before=JSON.stringify(f.d)
 api.action(s,'f-page:open')
 api.fileReadE(s,Buffer.from(text),name)
 if(refusal){
    assert.throws(()=>api.action(s,'f-open'),refusal)
    assert.equal(f.offer,null)
    assert.equal(JSON.stringify(f.d),before)
    return
 }
 api.action(s,'f-open')
 assert.equal(f.offer.type,'bench')
 return s
}
function adopt(text,name){
 const s=open(text,name)
 api.action(s,'f-adapt:import')
 api.action(s,'f-use')
 return s.e.product.d.lanes[0]
}
for(const src of [net,xml]){
 const d=parse(src,'/out')
 assert.equal(d.normalized,parse(asc).normalized)
 assert.equal(d.out,'out')
 assert.equal(part(parse(src.replace('10k','4M7')),'R1').value,4700000)
 assert.equal(part(parse(src.replace('10k','4.7M')),'R1').value,4700000)
 assert.equal(part(parse(src.replace('10k','4m7')),'R1').value,.0047)
}
assert.equal(part(parse(asc.replace('10k','1M')),'R1').value,.001)
assert.equal(part(parse('V1 in 0 1\nR1 in out 1M'),'R1').value,.001)
const splitNet=net.replace('(node (ref "C1")(pin "1"))','')
 .replace('(net (code "3")','(net (code "4")(name "out")(node (ref "C1")(pin "1"))) (net (code "3")')
const splitXml=xml.replace('<node ref="C1" pin="1"/>','')
 .replace('</nets>','<net code="4" name="/out"><node ref="C1" pin="1"/></net></nets>')
open(splitNet,'split.net',/Separate KiCad nets/)
open(splitXml,'split.xml',/Separate KiCad nets/)
const splitSpice='* Two distinct signals\nV1 in 0 1\nR1 in /out 10k\nC1 out 0 100n\n.end'
const d=parse(splitSpice,'/out')
assert.equal(d.out,'/out')
assert.deepEqual(d.nets,['in','0','/out','out'])
assert.equal(parse(d.normalized,d.out).normalized,d.normalized)
assert.throws(()=>api.action(open(splitSpice,'split.cir'),'f-adapt:import'),/series resistor/)
assert.deepEqual(part(parse('V1 in 0 1\nR1 in out 1k\nR2 out ground 1k'),'R2').nets,['out','ground'])

const symbol=part=>net.replace('(value "100nF")','(value "100nF")(libsource (lib "Device")(part "'+part+'"))')
open(net.replace('(value "1V")','(value "1V")(fields (field (name "Sim.Pins") "1=- 2=+"))'),'mapped.net',/pin assignment/)
open(xml.replace('</comp>','<property name="Spice_Model" value="vendor.lib"/></comp>'),'model.xml',/pin assignment/)
open(symbol('D'),'mismatch.net',/Unresolved KiCad symbol/)
assert.equal(adopt(symbol('C'),'plain.net').polar,false)
assert.equal(adopt(symbol('C_Polarized'),'polar.net').polar,true)
const plainXml=xml.replace('100nF</value>','100nF</value><libsource lib="Device" part="C"/>')
assert.equal(part(parse(plainXml),'C1').polar,false)
assert.equal(part(parse(parse(plainXml).normalized),'C1').polar,false)

const block=asc+'\nTEXT 32 32 Left 2 !.tran 1m\\n'
for(const cmd of ['R2 out 0 10k','.include external.lib','D1 out 0 D']){
 open(block+cmd,'mixed.asc',/Unsupported model or schematic record/)
}
open(asc.replace('Version 4','Version 400'),'future.asc',/Unsupported model or schematic record/)
assert.equal(adopt(block+'.op','analyses.asc').r,10000)
const mirrored=parse(read('revc/examples/mirror.asc'))
assert(mirrored.acPractice)
assert.equal(part(mirrored,'C1').polar,false)
assert.equal(part(mirrored,'R1').value,6800)
console.log('Import checks passed for KiCad values, nets, model overrides, polarity, SPICE node identity and LTspice command groups.')
