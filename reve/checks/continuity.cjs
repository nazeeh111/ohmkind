'use strict'
const A=require('node:assert/strict'),a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path'),cli=require('../cli.cjs')
const {before,after}=a.recordingsE,js=JSON.stringify
const go=(s,...cmd)=>{for(const id of cmd)a.action(s,id);return s}
const fresh=()=>go(a.load(js(before),'first.json'),'e-bench:file','e-bench:edit')
const result={guards:[],recovered:[],polarities:[],fileChecks:0}
const deny=(name,op)=>{A.throws(op);result.guards.push(name)}
const blocks=(packet,step,lo=0,hi=9)=>{
 const copy=structuredClone(packet),times=copy.raw.capture.blockTimes
 for(let j=lo;j<hi;j++)times[j]=String(BigInt(times[hi])-BigInt(hi-j)*BigInt(step))
 return copy
}
for(let [key,packet] of [
  ['compressed times',blocks(after,216000000)],
  ['compressed middle run',blocks(after,250000000,2,6)],
  ['compressed early run',blocks(after,300000000,0,5)],
  ['reversed input and output',structuredClone(after)],['mismatched receiver',structuredClone(after)]
]){
 if(key.startsWith('reversed'))packet.raw.capture.pair.reverse()
 if(key.startsWith('mismatched'))packet.raw.capture.serial='different'
 for(const via of ['bench','open','studio']){
    const s=fresh(),ingest=raw=>{
       if(via==='bench')return a.addSurveyE(s,js(raw))
       if(via==='studio'){
          if(a.guidedE(s))go(s,'e-menu:studio','e-studio:resume')
          go(s,'go:import');a.assignField(s,'source',js(raw));go(s,'import')
       }else{
          go(s,'e-menu:open');a.assignField(s,'source',js(raw));go(s,'e-open','e-bench:file')
       }
    }
    deny(via+' / '+key,()=>ingest(packet))
    A(!a.reportedE(s.w)&&s.w.waitingE)
    ingest(after)
    A(a.benchFactsE(s.w).accepted)
    result.recovered.push(key+' / '+via)
 }
}
for(const stale of [true,false]){
 const s=go(fresh(),'e-menu:studio','e-studio:resume','go:station')
 const m=a.stationState(),survey=stale?before:after
 a.stationStep(m,{format:'BenchGuide-D-stream-1',seq:1,ms:3100,stream:'simulated stream',revision:survey.raw.revision,survey},3100)
 s.station=m
 if(stale){
    deny('recent station heartbeat with stale board',()=>a.action(s,'station-open'))
    A(s.w.waitingE&&!s.w.report)
 }else{
    go(s,'station-open','e-review')
    A(a.benchFactsE(s.w).accepted)
 }
}
const fault=structuredClone(after)
fault.raw.capture.samples.step[19]=0
const s=fresh()
a.addSurveyE(s,js(fault));A(!a.benchFactsE(s.w).accepted)
const project=fs.readFileSync(path.join(__dirname,'../examples/receiver-project.json'),'utf8')
const own=a.action(s,'e-bsave:project').body
a.openFileD(s,own,'same.json')
A.equal(s.w.trace.accepted,false)
deny('different project, same capture',()=>a.openFileD(s,project,'conflict.json'))
A.equal(s.w.trace.accepted,false)
go(s,'e-menu:make','e-plan','e-accept','e-menu:open')
a.assignField(s,'source',js(after))
deny('conflicting survey after project change',()=>go(s,'e-open'))
const x=go(a.load('V1 in 0 1\nR1 in out 10k\nC1 0 out 100n ; nonpolar\n.end'),'e-bench:file','e-bench:assemble','e-bench:inspect')
const asc=fs.readFileSync(path.join(__dirname,'../../examples/passive.asc'),'utf8')
for(let u of [x,go(a.load(asc.replace('polcap','cap'),'cap.asc'),'e-bench:file','e-bench:assemble','e-bench:inspect'),go(a.load(asc,'polar.asc'),'e-bench:file','e-bench:assemble','e-bench:inspect')]){
 const out=a.observedDeck(u.w),re=a.parseBench(out,'Roundtrip')
 const t=a.partsE(u.w.d).c,q=a.partsE(re).c
 A.equal(q.polar,t.polar)
 A.equal(q.nets[0]==='0',t.nets[0]==='0')
 result.polarities.push({polar:t.polar,returnFirst:t.nets[0]==='0',observed:q.nets})
}
const source='V1 in 0 1\nR1 in out 100k\nC1 out 0 100n\n.end'
const z=go(a.load(source),'e-use:lamp')
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'benchguide-inputs-'))
try{
 for(let [name,body] of [['book.json',js(a.exportE(z))],['deck.cir',source]])fs.writeFileSync(path.join(temp,name),body,{flag:'wx'})
 const book=cli.main(['compare','lamp',path.join(temp,'book.json')])
 const deck=cli.main(['compare','lamp',path.join(temp,'deck.cir')])
 A.deepEqual(book,deck)
 A.deepEqual(book.map(v=>v.setting),['1 µF','2.2 µF','4.7 µF','10 µF'])
 deny('missing lab in workbook',()=>cli.main(['compare','heat',path.join(temp,'book.json')]))
 result.fileChecks=3
}finally{
 for(let file of ['book.json','deck.cir'])if(fs.existsSync(path.join(temp,file)))fs.unlinkSync(path.join(temp,file))
 fs.rmdirSync(temp)
}
console.log('Observation identity, time windows, station, polarity and CLI consistency.',result.guards.length,'refusals and',result.recovered.length,'fresh retries passed.')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/continuity.json'),js(result)+'\n')
