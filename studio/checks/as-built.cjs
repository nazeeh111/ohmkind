'use strict'
// The net names, roles, sites and values shown in As built must be the
// ones supplied by the qualified record, including unfamiliar group names.
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const u=()=>x.fresh(api.start())
const act=(v,...commands)=>commands.forEach(id=>x.action(v,'lab:'+id))
const info=v=>x.assessedLab(x.currentLab(v))
const tests=[]
function test(title,fn){fn(u());tests.push(title)}
const groups=w=>x.measuredCircuit(w)
const render=v=>{
 const h=x.render(v)
 A(!/\b(?:undefined|NaN|Infinity)\b/.test(h))
 return h
}
test('Show the cause of an incomplete graph and expire the evidence on both edits',v=>{
 act(v,'launch:case','viz:measured')
 A.equal(groups(info(v).w),null)
 A.match(render(v),/ab-missing/)
 A.doesNotMatch(render(v),/class="cp-map"/)
 act(v,'edited')
 A.throws(()=>act(v,'viz:measured'))
 A.equal(groups(info(v).w),null)
 act(v,'newscan','tab:Inspect','viz:measured')
 const {w,facts}=info(v),q=groups(w)
 A.equal(w.rev,7);A.equal(facts.finding,'performance')
 A.match(render(v),/class="cp-map"/)
 A.equal(q.ground,5)
 A.deepEqual(q.groups.get('N7').map(p=>p.site).sort(),['C7','E7'])
 A.deepEqual(q.groups.get('0').map(p=>p.site).sort(),['D5','E5'])
 const cap=q.parts.find(p=>p.ref==='C1')
 A.equal(cap.value,w.evidence.readings.C1);A.notEqual(cap.value,w.d.parts.find(p=>p.ref==='C1').value)
 A.equal(q.pins.get('R1.1').site,'E9')
 act(v,'follow:R1.1')
 A.equal(info(v).q.viz,'pins');A.equal(w.selected,'R1.1')
 act(v,'edited')
 A.doesNotMatch(render(v),/ab-net|class="cp-map"/)
 act(v,'newscan','tab:Inspect','viz:measured');A(groups(info(v).w))
 A.equal(info(v).w.rev,8);A(info(v).facts.accepted)
 act(v,'tab:History')
 A.doesNotMatch(render(v),/See repair history/)
 const history=render(v)
 A.match(history,/Compare the signals/)
 A.equal(history.split('class="hs-repeat"').length-1,2)
 A.equal(history.split('<b>Fail</b>').length-1,3)
 A.equal(history.split('<b>Pass</b>').length-1,5)
})
test('Editing the independent record or the intended labels cannot supply a missing observation',v=>{
 act(v,'launch:ad2','tab:Inspect','viz:measured')
 const {w}=info(v),real=groups(w),d=w.d
 // Leave every graph endpoint alone. Change the desired component
 // values and signal labels. The reconstruction must stay identical.
 w.d={...d,parts:d.parts.map(p=>({...p,value:p.kind==='C'?2.2e-6:p.value,
    nets:p.nets.map(n=>n==='out'?'elsewhere':n)}))}
 A.deepEqual(groups(w),real)
 w.d=d
 const g=w.report.graph
 const hold=g.leads['C1.1'];g.leads['C1.1']='A1'
 A.equal(groups(w),null)
 g.leads['C1.1']=hold
 A.deepEqual(groups(w),real)
 const id=g.nodes['C1.1'];delete g.nodes['C1.1']
 A.equal(groups(w),null)
 g.nodes['C1.1']=id
 const trusted=w.evidence.profile.cold
 w.evidence.profile.cold=false
 A.equal(groups(w),null)
 w.evidence.profile.cold=trusted
 A.deepEqual(groups(w),real)
})
test('Guide pictures use planned terminals. Inspection uses recorded pins, including a moved capacitor.',v=>{
 for(const k of ['passive','coil','multistage','active']){
    act(v,'launch:'+k,'tab:Assemble')
    const {w}=info(v)
    for(const p of w.d.parts){
       act(v,'select:'+p.ref+'.1')
       const h=render(v)
       A.match(h,/class="ab-key"/)
       const key=h.split('class="ab-key"')[1].split('</p>')[0]
       for(let i=1;i<=p.nets.length;i++)A(key.includes(w.plan.map[p.ref+'.'+i]),p.ref+' lead '+i)
    }
    if(k==='passive')act(v,'select:C1.1','socket:E7')
    act(v,'fill','inspect','viz:measured')
    A.doesNotMatch(render(v),/class="ab-key"/)
    const graph=groups(w)
    A.equal(graph.parts.length,w.d.parts.length)
    if(k==='passive')A.equal(graph.pins.get('C1.1').site,'E7')
    for(const lead of w.plan.keys){
       const reading=graph.pins.get(lead)
       A.equal(reading.site,w.report.graph.leads[lead])
       A.equal(reading.node,w.report.graph.nodes[lead])
    }
    act(v,'tab:Assemble','remove')
    A.equal(groups(w),null)
    act(v,'undo')
    A.equal(groups(w),null)
 }
})
test('No button proposes a change to the same designer input, and a new project can always be previewed',v=>{
 act(v,'design')
 A.doesNotMatch(render(v),/Preview on input A/)
 A.match(render(v),/match the designer/)
 act(v,'leave');x.action(v,'start');x.action(v,'table:propose')
 A.equal(v.trial.next.lanes[0].trip,28);A.equal(v.trial.next.output,'fan')
})
test('Mobile planning uses a compact diagram with both ends of the circuit visible',v=>{
 for(const k of ['passive','multistage','active']){
    act(v,'launch:'+k);v.narrow=true
    A.match(render(v),/min-width:0px;aspect-ratio:368\/212/)
    x.action(v,'compare:open')
    A.match(render(v),/min-width:0px;aspect-ratio:368\/212/)
    x.action(v,'close')
 }
})
console.log(JSON.stringify({groups:tests.length,tests,physical:false}))
