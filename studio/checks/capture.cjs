'use strict'
// Independent comparison to the issued input-only SDK fixture. Test
// simultaneous lanes, sequential completions and invalidation separately.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),x=a.DockBG
const u=x.fresh(a.start()),act=(...ops)=>ops.forEach(k=>x.action(u,k))
const info=()=>x.assessedLab(x.currentLab(u))
const read=tag=>JSON.parse(fs.readFileSync(path.join(__dirname,'../../reve/data/'+tag+'-sdk.json'),'utf8'))
const groups=()=>x.captureMap(info().w)
let blocks=0,links=0,refused=0
function open(){act('capture:open');A.equal(u.modal,'captureMap')}
function confirm(tag){
 const data=groups(),sdk=read(tag)
 A.equal(data.origin,'simulated')
 A.deepEqual(data.lanes.map(r=>r.strip),sdk.profile.pair)
 A.equal(data.blocks.length,10)
 A.equal(data.revision,sdk.blocks[0].route.revision)
 open()
 const {q,w,raw}=info()
 for(const [i,b] of data.blocks.entries()){
    const original=sdk.blocks[i]
    A.equal(b.mode,original.mode)
    A.equal(b.frequency||0,original.frequency)
    A.equal(b.endNs,String(original.time_ns));A.equal(b.elapsedNs,String(original.time_ns-sdk.blocks[0].time_ns))
    if(i)A.equal(b.intervalNs,String(original.time_ns-sdk.blocks[i-1].time_ns))
    act('capture:pick:'+i)
    const html=x.render(u)
    A.match(html,/Block completion times/)
    A(!/\b(?:NaN|undefined|Infinity)\b/.test(html))
    blocks++
    if(!i){A.throws(()=>act('capture:plot:phase'));continue}
    if(b.frequency===10)A.match(html,/combined result/)
    for(const mode of b.frequency?['db','phase']:['step']){
       act('capture:plot:'+mode)
       const view=x.prepareSignals(q)
       A.equal(u.modal,'');A.equal(q.mode,mode)
       if(mode==='step')A.equal(view.at[view.i],.001)
       else A.equal(view.at[view.i],b.frequency)
       A.match(x.render(u),/aria-valuetext="[^"]+model [^"]+this record [^"]+model band/)
       open();links++
    }
 }
 for(const row of data.lanes){
    for(const point of row.members){
       act('capture:pin:'+point.pin)
       A.equal(w.selected,point.pin);A.equal(q.tab,'Inspect')
       A.equal(q.viz,'pins');A.equal(w.report.graph.leads[w.selected],point.site)
       A.equal(w.report.graph.nodes[w.selected],row.strip);links++
       const board=x.render(u)
       A(board.includes(point.pin+' at '+point.site+' · N'+row.strip))
       A(board.includes('>'+point.site+'</text>'))
       act('lab:tab:Signals');open()
    }
 }
 A.throws(()=>act('capture:pin:V1.2'))
 act('close')
 const old=raw.capture
 // A long wait is legal. It must not make the nine earlier timestamps pile up.
 const gap=old.blockTimes.slice()
 gap[9]=String(BigInt(gap[9])+120000000000n)
 raw.capture={...old,blockTimes:gap}
 open()
 A.match(x.render(u),/equal spacing/)
 act('capture:pick:9')
 A.equal(groups().blocks[9].elapsedNs,String(BigInt(gap[9])-BigInt(gap[0])))
 act('close')
 raw.capture=old
 for(const patch of [{pair:[7,9]},{blockTimes:[...old.blockTimes].reverse()},{sequential:false},
    {simultaneous:false},{revision:w.rev-1},{activePairs:2},{calibrated:false}]){
    raw.capture={...old,...patch}
    A.equal(groups(),null)
    A.throws(open);refused++
    raw.capture=old
 }
 A.deepEqual(groups(),data)
}
x.launchStation(u,'case')
A.throws(open);A.equal(groups(),null)
x.launchStation(u,'ad2')
confirm('before')
act('lab:edited')
A.equal(groups(),null);A.throws(open)
A.doesNotMatch(x.render(u),/cq-picks|Capture map/)
act('lab:newscan')
u.narrow=true
confirm('after')
A.equal(blocks,20)
A(info().facts.accepted)
x.launchStation(u,'passive')
act('lab:fill','lab:inspect','lab:tab:Signals')
A.equal(groups(),null);A.throws(open)
console.log(JSON.stringify({blocks,links,refused,simulated:true,physical:false}))
