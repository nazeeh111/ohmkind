'use strict'
// Freeze the rule at one demand. Evaluate its transfer without a second search.
// The factory teaching model has no measured physical parameters.
const a=require('../index.cjs'),fs=require('node:fs'),p=require('node:path'),A=require('node:assert/strict')
const source=fs.readFileSync(p.join(__dirname,'../examples/feedback-project.json'),'utf8')
const s=a.open(source,'feedback-project.json')
const {current,saved}=a.experimentComparisonD(s)
A.equal(saved.d.normalized,current.d.normalized)
const design=current.d,rows=[]
const modes=['none','stuck','drift','open']
const variants=['nominal','low-low','low-high','high-low','high-high','wrong-capacitor']
const demand=[.75,1,1.25]
for(const load of demand)for(const corner of variants)for(const fault of modes){
 const change={}
 for(const [i,k] of ['R1','C1'].entries()){
    const part=design.parts.find(v=>v.ref===k),direction=corner.split('-')[i]
    change[k]=part.value*(corner==='wrong-capacitor'?(k==='C1'?10:1):corner==='nominal'?1:
       1+(direction==='low'?-1:1)*part.tol)
 }
 const d=a.withValues(design,change)
 const run=rule=>{
    const result=a.systemD(d,rule,'heat',fault,load)
    const x=result.samples
    A(x.length===720&&x.every(v=>Number.isFinite(v.state)&&Number.isFinite(v.vin)))
    A.equal(result.peak,Math.max(...x.map(v=>v.state)))
    A.equal(result.above,x.filter(v=>v.state>v.limit).length*.25)
    A.equal(result.duty,x.filter(v=>v.gate).length/720)
    A.equal(result.pass,result.peak<=40&&!result.uncertain)
    return {peak_c:result.peak,above_s:result.above,duty:result.duty,changes:result.flips,clipped:result.uncertain,meets_ceiling:result.pass}
 }
 rows.push({load,corner,fault,ohms:change.R1,farads:change.C1,original:run(saved.rule),proposal:run(current.rule)})
}
const groups={}
for(let fault of modes){
 const group=groups[fault]={}
 for(const load of demand){
    const selected=rows.filter(r=>r.fault===fault&&r.load===load&&r.corner!=='wrong-capacitor')
    const stats=key=>({under_limit:selected.filter(r=>r[key].meets_ceiling).length,
        peak_max_c:Math.max(...selected.map(r=>r[key].peak_c)),duty_max:Math.max(...selected.map(r=>r[key].duty))})
    group[load]={n:selected.length,original:stats('original'),proposal:stats('proposal')}
 }
}
const z=rows.find(q=>q.load===1&&q.fault==='none'&&q.corner==='nominal')
A.equal(z.proposal.peak_c,current.loop.peak);A.equal(z.original.duty,saved.loop.duty)
A(rows.filter(q=>q.fault==='stuck').every(z=>z.original.peak_c===z.proposal.peak_c))
A(rows.filter(q=>q.fault==='open').every(z=>z.original.duty===0&&z.proposal.duty===0))
// A working process does not prove the time constant. Recreate the two
// designs in a new, entirely unmeasured project and compare the same windows.
const trial=a.initial()
trial.rule=current.rule
const step=(...ids)=>ids.forEach(key=>a.action(trial,key))
function saveRun(name,note){
 a.assignField(trial,'runName',name);a.assignField(trial,'runNote',note)
 step('book:add')
}
step('go:notebook')
saveRun('Specified · 100 nF','Does a working fan prove the filter time constant? Compare Step and System.')
step('go:studio','part:C1')
a.assignField(trial,'value','1u');step('value','go:notebook')
saveRun('Substitute · 1 µF','The slow controller samples every 250 ms. Use the step curve to see the change it misses.')
step('run:1','book-chart:step')
const compare=a.experimentComparisonD(trial)
const f=a.experimentTraceD(compare,trial,'system')
const stepSeries=a.experimentTraceD(compare,trial,'step')
const delta=Math.max(...f.y.map((y,i)=>Math.abs(y-f.input[i])))
const comparePeak=Math.max(...stepSeries.y.map((y,i)=>Math.abs(y-stepSeries.input[i])))
const dcDelta=Math.abs(compare.saved.gain.dc-compare.current.gain.dc)
const input=a.stepD(a.loadedModel(compare.saved.d),50e-6,60).out
const output=a.stepD(a.loadedModel(compare.current.d),50e-6,60).out
A(dcDelta<1e-9&&delta<1e-9&&comparePeak>.69)
A(input[19]>.6&&output[19]<.1)
A.equal(compare.saved.loop.duty,compare.current.loop.duty)
A.equal(compare.saved.loop.flips,compare.current.loop.flips)
A(!trial.w.report&&Object.keys(trial.w.placed).length===0)
const demo=a.downloadData(trial,'project').body,copy=a.open(demo,'slow-loop.json')
A(!copy.w.report&&!copy.w.readOnly&&copy.book.runs.length===2)
A.equal(copy.book.runs[copy.book.selected].title,'Specified · 100 nF')
const paper=a.paperD(copy)
A(paper.includes('No current inspection')&&paper.includes('The two curves overlap'))
fs.writeFileSync(p.join(__dirname,'../examples/slow-loop.json'),demo+'\n')
fs.writeFileSync(p.join(__dirname,'../examples/slow-loop.html'),paper)
const counterexample={peak_c:compare.current.loop.peak,duty:compare.current.loop.duty,gate_changes:compare.current.loop.flips,
    max_system_delta_c:delta,nominal_dc_v:compare.saved.gain.dc,substitute_dc_v:compare.current.gain.dc,
    sample_s:50e-6,nominal_step_v:input,substitute_step_v:output,one_ms_v:[input[19],output[19]]}
console.log('Equal system traces. Step samples at 1 ms',counterexample.one_ms_v)
fs.writeFileSync(p.join(__dirname,'../data/transfer.json'),JSON.stringify({
 method:'Two fixed rules from feedback-project.json. Demand and circuit corners varied without retuning. Separate failure stresses.',
 counterexample,original:saved.rule,proposal:current.rule,design:design.normalized,summary_excluding_wrong_value:groups,rows},null,2)+'\n')
console.log(rows.length*2,'fan simulations verified against sample statistics. Healthy actuator and sensor, grouped by demand.',groups.none)
