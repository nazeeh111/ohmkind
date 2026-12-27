'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const d=a.parseBench('V1 in 0 1\nR1 in out 10k\nC1 out 0 100n\n.end','RC fixture')
const w=a.makeProject(d)
let n=0
const examples=[]
for(const flip of [false,true])for(let input=1;input<=12;input++)for(let output=1;output<=12;output++)for(let gnd=1;gnd<=12;gnd++){
 if(new Set([input,output,gnd]).size!==3)continue
 const placement={'V1.1':'A'+input,'V1.2':'A'+gnd,'R1.1':'C'+(flip?output:input),'R1.2':'C'+(flip?input:output),'C1.1':'E'+output,'C1.2':'E'+gnd}
 w.plan.map=placement;w.placed=placement
 const probes=a.probePoints(w)
 A.deepEqual(probes.map(v=>Number(v.slice(1))),[input,output,gnd])
 A(probes.every(h=>!Object.values(placement).includes(h)))
 A.equal(a.netAtE(w,'R1.1'),flip?'out':'in')
 A.equal(a.netAtE(w,'R1.2'),flip?'in':'out')
 if(n%264===0)examples.push({flip,placement,probes})
 n++
}
A.equal(n,2640)
const s=a.createE()
for(const id of ['e-tab:build','pin:R1.1','hole:A4','pin:C1.1','hole:B4','e-board:assemble','e-board:inspect','e-board:probes'])a.action(s,id)
const l=a.currentE(s)
for(let width of [320,390,848,1170,1440]){
 const v=a.renderScreen(s,width,true)
 A(v.svg.includes('OUT C4'))
 A(v.svg.includes('IN B2'))
 A(v.svg.includes('0 V A6'))
}
const parts=a.downloadE(s,'parts').body
A(parts.includes('out in,A4 A2'))
a.action(s,'e-bench:lab')
A(a.benchPaperE(s).includes('<th scope="row">R1.1</th><td>Lead 1</td><td>10 kΩ</td><td>out</td>'))
a.action(s,'e-bench:contact')
A.throws(()=>a.probePoints(s.w))
A.equal(a.contactMapE(s.w).filter(q=>q.contact==='poor').length,1)
a.action(s,'e-bench:edit')
A.throws(()=>a.probePoints(s.w))
a.action(s,'e-bench:fresh')
A.equal(a.probePoints(s.w).length,3)
console.log(n,'ordered RC placements. Reversed terminals, free probe holes, 3D labels, export, poor contact and post-edit refusal passed.')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/pin-map.json'),JSON.stringify({n,examples},null,2)+'\n')
