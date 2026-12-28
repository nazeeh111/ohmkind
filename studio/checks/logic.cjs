'use strict'
// Real exports plus edge cases where a uniform plot misses a short event.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),x=a.DockBG,checks=[]
const fresh=()=>x.fresh(a.start())
const act=(u,...commands)=>commands.reduce((_,id)=>x.action(u,'events:'+id),null)
const render=u=>{
 const t=x.render(u)
 A(!/\b(?:NaN|undefined|Infinity)\b/.test(t))
 A.doesNotMatch(t,/<(?:script|iframe)\b/i)
 return t
}
const file=fs.readFileSync(path.join(__dirname,'../../revd/examples/greeting.vcd'),'utf8')
const pair=(body,unit='1 ns')=>[
 '$version BenchGuide trace check $end','$timescale '+unit+' $end','$scope module bench $end',
 '$var wire 1 ! D0 $end','$var wire 1 " D1 $end','$upscope $end','$enddefinitions $end',body].join('\n')
const load=(u,body)=>{x.importData(u,body,'timing.vcd');A.equal(u.modal,'eventView')}
const test=(name,fn)=>{fn(fresh());checks.push(name)}
test('Read the 29-channel studio export and preserve sub-sample differences',u=>{
 const src=a.vcdBG(x.product(u),true)
 load(u,src)
 const v=u.eventView
 A.equal(v.z.lanes.length,29)
 A.equal(v.z.lanes[v.signal].name,'req')
 A.equal(v.z.lanes[v.ref].name,'want')
 A.equal(v.t,970)
 A.deepEqual(v.summary.different[0],{start:970,end:1010,kind:'different'})
 A.equal(v.summary.difference,90)
 A(v.summary.incomplete)
 A.match(render(u),/3 distinct mismatches/)
 act(u,'mark','later','zoom:1')
 A(v.t>970);A.equal(v.anchor,970);A.equal(v.zoom,2)
 act(u,'prior');A.equal(v.t,970)
 A.equal(act(u,'source').file.body,src)
 const data=JSON.parse(act(u,'report').file.body)
 A.equal(data.physical,false);A.equal(data.differentTicks,90)
 A.equal(data.secondsPerTick,.001)
})
test('Explicit goal creates a saved revision check using current source inputs',u=>{
 const original=x.product(u),prior=original.csv.text
 act(u,'project')
 const want=u.eventView.ref
 x.change(u,'logicLane',String(want))
 act(u,'pin')
 A.equal(u.tests.length,1)
 A.equal(x.testResults(u)[0].nominal.mismatches,9)
 A.equal(original.csv.text,prior)
 A.equal(x.testResults(u)[0].passed,0)
 A.equal(JSON.parse(x.portable(u).body).tests.length,1)
})
test('A 1 ns pulse inside a four second recording is visible and cannot be rounded into a 10 ms goal',u=>{
 load(u,pair('#0 0! 0" #810000001 1! #810000002 0! #4000000000'))
 x.change(u,'logicRef','1')
 const v=u.eventView
 A.equal(v.summary.difference,1);A.equal(v.summary.edges.length,2)
 A.equal(v.t,810000001)
 A.match(render(u),/The two levels differ here/)
 A.doesNotMatch(render(u),/rises .* before D1/)
 A.throws(()=>act(u,'pin'),/between controller samples/)
 act(u,'mark','next')
 A.equal(v.t-v.anchor,1)
 A.equal(u.tests.length,0)
 render(u)
})
test('Unknown states, lost same-tick changes and terminal disagreement remain visible',u=>{
 load(u,pair('#0 0! 0" #50 x! #200 z! #1000 0! #4000 1!','1ms'))
 x.change(u,'logicRef','1')
 const z=x.traceReport(u.eventView)
 A(z.incomplete);A.equal(z.knownTicks,3050)
 A.match(render(u),/The two levels differ here/)
 act(u,'point:100')
 A.match(render(u),/One or both levels are unknown here/)
 A.equal(z.differentTicks,0);A.equal(z.differences[0].start,4000)
 A.throws(()=>act(u,'pin'),/Unknown states/)
 load(u,pair('#0 0! 0" #100 1! 0! #4000','1 ms'))
 A(x.traceReport(u.eventView).sameTickChanges)
 A.throws(()=>act(u,'pin'),/same tick/)
})
test('A difference can be inspected on its own project clock only',u=>{
 act(u,'project')
 let html=render(u)
 A.match(html,/Controller output rises 40 ms before Goal/)
 A.match(html,/See 970 ms in simulation/)
 act(u,'point:5')
 A.match(render(u),/first simulation sample/);A.throws(()=>act(u,'seek'))
 act(u,'point:970','later')
 A.match(render(u),/Controller output falls 10 ms before Goal/)
 A.match(render(u),/See 2220 ms in simulation/)
 act(u,'seek')
 A.equal(u.modal,'');A.equal(u.scope,'logic');A.equal(u.page,'Simulate')
 A.equal(a.pointNowF(x.product(u)).ms,2220)
 act(u,'project')
 const exportText=u.eventView.z.text
 x.product(u).rev++
 A.throws(()=>act(u,'seek'))
 load(u,exportText)
 A.doesNotMatch(render(u),/events:seek/)
 A.throws(()=>act(u,'seek'))
})
test('The supplied serial file decodes in the same viewer',u=>{
 load(u,file)
 x.change(u,'logicBaud','9600')
 A.match(render(u),/<pre>BenchGuide/)
 act(u,'full','point:0')
 A.equal(u.eventView.t,0)
 A.throws(()=>act(u,'pin'),/four seconds/)
 A.throws(()=>act(u,'ref:0'))
})
test('Reject disorder, oversized declarations, invalid data and analog intake',u=>{
 const data=pair('#0 0! 0" #10 1! #100')
 for(const bad of [data.replace('#100','#8'),data.replace('1!','2!'),data.replace('1 !','33 !'),data.replace('1 "','1 !'),data+' #9007199254740994',data.replace('D0','D0\u0000')])A.throws(()=>load(u,bad))
 load(u,data.replace('D0','<script>x</script>'))
 A.match(render(u),/&lt;script&gt;/)
 x.action(u,'close');x.launchStation(u,'passive')
 x.action(u,'lab:attach')
 A.throws(()=>x.importData(u,data,'timing.vcd'),/survey/)
 A(!x.assessedLab(x.currentLab(u)).facts.current)
})
test('Dense windows keep every transition and render a bounded overview',u=>{
 const times=['#0 0! 0"']
 for(let i=1;i<=3900;i++)times.push('#'+i+' '+i%2+'!')
 times.push('#4000')
 load(u,pair(times.join('\n'),'1 ms'))
 x.change(u,'logicRef','1')
 A.equal(u.eventView.summary.difference,1950)
 A.equal(u.eventView.summary.different.length,1950)
 u.narrow=true
 A.match(render(u),/Activity/)
 for(let i=0;i<8;i++)act(u,'zoom:1')
 A.doesNotMatch(render(u),/>Activity</)
 A.throws(()=>act(u,'pin'))
})
console.log(JSON.stringify({checks,expandedLanes:29,minimumEventNs:1,physical:false}))
