'use strict'
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'../..')
const at=name=>path.join(root,name)
const app=fs.readFileSync(at('Ohmkind.html'))
A.equal(crypto.createHash('sha256').update(app).digest('hex'),require('../data/guides.json').sha)
const a=require(at('revf/index.cjs')),s=a.createF(),f=s.e.product
A.equal(f.d.name,'Fern friend')
a.action(s,'f-hot:0')
const rows=a.traceForF(f),moments=a.firstTimingF(rows).map(q=>rows[q.at].ms)
A.deepEqual(moments,[510,520,670])
A.equal(rows[51].adc[0],1006)
A.equal(rows[66].on,true)
A.equal(rows[65].on,false)
A.equal(rows[66].held,150)
A(rows[93].pose>.99)
let status=[]
const l=a.createF()
for(const key of ['f-page:lab','f-page:records','f-series:contact','f-survey:edit','f-survey:fresh']){
 a.action(l,key)
 if(key!=='f-series:contact'&&key!=='f-survey:fresh') continue
 const w=a.recordSourceF(l).w,p=w.report.graph
 A.equal(p.leads['R1.1'],'B5')
 status.push({...p.status['R1.1'],accepted:a.benchFactsE(w).accepted})
}
A.deepEqual(status.map(q=>q.state),['poor','good'])
A(!status[0].accepted&&status[1].accepted)
const capture=name=>require(at('reve/examples/'+name+'.json')).raw.capture.samples
const pre=capture('before'),post=capture('after')
A.equal(pre.dc[0],post.dc[0])
A.equal(pre.step.length,60)
A.equal(post.step.length,60)
A.equal(pre.step[19].toFixed(3),'0.096')
A.equal(post.step[19].toFixed(3),'0.637')
A(app.includes('Choose a fresh inspection'))
for(let key of ['f-mark:1','f-try','f-alt:duration:10'])a.action(s,key)
const branch=a.experimentF(f)
const turns=a.trialStepsF(branch).map(([i])=>branch.other[i].ms)
A.deepEqual(turns,[540,640,790])
A.equal(branch.diff.apart,12)
const data={turns,app:require('../data/guides.json').sha,pre,post,status,moments,trace:rows.map(q=>({time:q.ms,v:q.volts[0],on:q.on,met:q.met})),unit:rows[51].adc[0]}
process.stdout.write(JSON.stringify(data))
