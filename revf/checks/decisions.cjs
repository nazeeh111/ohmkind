'use strict'
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),a=require('../index.cjs')
const before=process.argv.includes('--baseline')
const input=key=>JSON.parse(fs.readFileSync(path.join(__dirname,'../examples',key+'.json'),'utf8'))
const s=a.open(input('fern')),proposal=input('fern-change'),f=s.e.product
const goal='Raise a flag if the soil is dry and light above 50%'
const alternate=goal.replace('light above','light level above')
const dv=[goal,alternate,'Raise a flag if soil below 30% and light above 50%'].slice(0,before?2:3).map(q=>a.ideaF(q).device)
const test=(d,u,v)=>a.simulationF(d,120,i=>i?v:u,[],true).at(-1).on
const behaviors=dv.map(d=>[a.sentenceF(d),test(d,.1,.9),test(d,.9,.1)])
proposal.edits.push({control:'A.ohms',value:'10004'})
a.action(s,'f-page:open');a.assignField(s,'textF',JSON.stringify(proposal));a.action(s,'f-open')
const delta=f.change.delta,exposed=a.renderScreen(s,390,true).svg
const first=d=>a.simulationF(d,80,i=>i?.90:.11138,[],true).find(q=>q.on)?.ms
const times=[first({...f.d,wait:190}),first(f.change.next)]
const guards={behaviors,delta,times}
if(before){console.log(JSON.stringify(guards));process.exit(0)}
A.deepEqual(times,[210,220])
A(dv.every(d=>d.logic==='all'&&d.lanes.length===2&&d.lanes[0].id==='soil'&&d.lanes[1].id==='light'))
A(behaviors.every(r=>r[1]&&!r[2]&&r[0]===behaviors[0][0]))
A(delta.some(q=>q.label==='R1'&&q.to.includes('10004')&&q.from.includes('10000')))
A(exposed.includes('10004')&&exposed.includes('10000')&&a.renderA11y(s,a.renderScreen(s,320)).includes('10004'))
a.action(s,'f-use');A(!a.checkedF(f))
a.action(s,'f-test');const out=a.filesF(f)
A(out['parts.csv'].includes('10004'))
A.equal(a.parseBench(out['input-A.cir'],'checked').parts.find(q=>q.kind==='R').value,10004)
A.equal(a.open(JSON.parse(out['device.json'])).e.product.d.lanes[0].r,10004)
const prec=a.copyF(f.d);prec.lanes[0].c=2200.01
A(a.differenceF(f.d,prec).some(q=>q.label==='C1'&&q.to.includes('2200.01')))
for(const [id,_,phrase] of a.presetsF){
 const d=a.presetF(id),q=a.ideaF(phrase)
 A.equal(a.sentenceF(q.device),a.sentenceF(d),id)
}
for(let text of ['dry soil and pressure above 50%', 'dry soil and voltage above 50%', 'light at 20 and soil at 30','plant when dry unless door is shut','controller 230V and sound','plant for 3 seconds'])A.throws(()=>a.ideaF(text),undefined,text)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/decisions.json'),JSON.stringify(guards,null,2)+'\n')
console.log('Proposal values, timing sensitivity, exports, precision and both interpretations passed.')

