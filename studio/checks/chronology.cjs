'use strict'
// Exercise the shipped Studio reader with two independently recorded simulation surveys.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const app=require('../api.cjs')
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'../../reve/examples',name+'.json'),'utf8'))
const before=read('before'),after=read('after')
function timed(survey,times){
  const item=structuredClone(survey),cap=item.raw.capture
  cap.blockTimes=times.map(String)
  cap.id=cap.serial+'-'+cap.blockTimes.at(-1)
  return item
}
function review(first,second){
  const s=app.start()
  const upload=item=>app.fileReadE(s,Buffer.from(JSON.stringify(item)),'survey.json')
  app.action(s,'f-page:open')
  upload(first)
  for(const key of ['f-open','f-inspect-file','f-survey:edit'])app.action(s,key)
  upload(second)
  if(s.alert)throw Error(s.alert)
  const saved=JSON.parse(app.action(s,'e-bsave:project').body)
  assert.deepEqual(saved.surveys.map(q=>q.revision),[7,8])
  assert.equal(s.w.trace.accepted,true)
}
review(before,after)
// The old open-to-open rule admitted this impossible 3,469 ms span.
const compressed=timed(after,[189,140,140,140,140,50,50,13,13,13].map((v,i)=>(6000+405*i+v)*1e6))
assert.throws(()=>review(before,compressed),/cadence|timing|waveform|block|acquisition/i)

// Nanosecond limits above the safe integer range. First completion is at
// the maximum delay. All following completions use the shortest legal timing.
const start=1700000000000000000n,spacing=408000001n
const delays=[185000000n,28479979n,107999899n,107999899n,107999899n,27999979n,27999979n,11999995n,11999995n,11999995n]
const times=offset=>delays.map((d,i)=>start+offset+spacing*BigInt(i)+d)
const first=timed(before,times(0n)),next=10n*spacing
review(first,timed(after,times(next)))
// Both packets work separately. Moving the second one 1 ns earlier violates
// the pause between the last enable of revision 7 and the first open of 8.
const early=timed(after,times(next-1n))
review(before,early)
assert.throws(()=>review(first,early),/cadence|timing|waveform|block|acquisition/i)
console.log('Chronology · recorded pair, impossible span and 1 ns cross-survey boundary passed.')
