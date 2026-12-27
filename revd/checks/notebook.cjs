// User journey from a reproducible baseline to a controller change, failed
// repair and verified repeat. The portable report contains no executable code.
const api=require('../index.cjs'),cli=require('../cli.cjs'),A=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const folder=path.resolve(__dirname,'../examples')
const state=api.initial()
const doSteps=(s,...keys)=>{for(const k of keys)api.action(s,k);return s}
const round=s=>api.restoreD(JSON.parse(api.downloadData(s,'project').body))
const run=(s,name,note='')=>{
  api.assignField(s,'runName',name);api.assignField(s,'runNote',note)
  api.action(s,'book:add')
}
const buttons=(s,w)=>api.renderScreen(s,w,true).buttons
const notebook=s=>s.page==='notebook'||api.action(s,'go:notebook')
notebook(state)
run(state,'Original thresholds','Can turning the fan on sooner keep the air below 40 °C?')
const old=api.exportD(state)
doSteps(state,'go:systems','sys-search','sys-apply','go:notebook','book-chart:system')
const c=api.experimentComparisonD(state)
A(c.changes.includes('Controller rule changed'))
A(c.saved.loop.peak>40&&c.current.loop.peak<40&&c.current.loop.duty>c.saved.loop.duty)
A.equal(api.experimentTraceD(c,state,'system').y.length,720)
run(state,'Earlier cooling','The peak fell below the ceiling. The fan ran more often. Check the power budget separately.')
doSteps(state,'run:1','go:cases','fault:capacitance','repair','replace:0.1','repair-do','inspect')
A(!state.w.trace.accepted)
doSteps(state,'repair','replace:1','repair-do','inspect','go:notebook')
A(state.w.trace.accepted&&state.w.history.length===2)
A.equal(state.book.runs.length,2)
const finished=round(state)
A.deepEqual(finished.book,state.book)
A(finished.w.trace.accepted)
const file=api.downloadData(finished,'paper')
A.equal(file.mime,'text/html')
const html=file.body
for(let term of ['44.36','38.85','Earlier cooling','Recorded step versus expected','Repair comparison','Verified in record','Incomplete','Repeat checks','No fault'])A(html.includes(term),term)
A(!/<script|<iframe|<object|<form|<img|src=|onload=/i.test(html))
A(!/(?:NaN|undefined|Infinity)/.test(html))
A.equal((html.match(/<svg /g)||[]).length,6)
fs.writeFileSync(path.join(folder,'feedback-project.json'),api.downloadData(finished,'project').body+'\n')
A.equal(cli(['report',path.join(folder,'feedback-project.json')]),html)
fs.writeFileSync(path.join(folder,'feedback-report.html'),html)
notebook(finished)
A(api.renderA11y(finished,api.renderScreen(finished,390,true)).includes('Simulated comparison'))
doSteps(finished,'book:remove','book:undo')
A.equal(finished.book.runs[finished.book.selected].title,'Original thresholds')
doSteps(finished,'book:restore')
A(!finished.w.report&&!finished.w.trace&&!finished.w.observed)
A.equal(finished.rule,old.controls.rule)
A.equal(finished.book.runs.length,2)
A(finished.recent.some(p=>p.data.surveys.length===3))
A.equal(Object.keys(finished.w.placed).length,0)
doSteps(finished,'part:C1','go:studio')
api.assignField(finished,'value','1u')
doSteps(finished,'value','go:notebook','book-chart:step')
const v=api.experimentComparisonD(finished)
A(v.changes[0].includes('C1 changed'))
const dt=api.experimentTraceD(v,finished,'step')
A.equal(dt.x.length,dt.y.length)
A.equal(dt.input.length,dt.y.length)
A(dt.input[10]>dt.y[10]*2)
const unsafe='</style><script>alert(1)'+String.fromCharCode(60)+'/script><img src=x onload=bad()>'
run(finished,'<New> & [test]',unsafe)
const escaped=api.paperD(round(finished))
A(!escaped.includes('<script>')&&!escaped.includes('<img ')&&!escaped.includes('<New>'))
A(escaped.includes('&lt;New&gt; &amp; [test]')&&escaped.includes('&lt;script&gt;'))
A(api.labNote(finished).includes('Experiment notes'))
const test=api.exportD(finished)
for(const change of [v=>v.book.runs[0].rule='drive 1',v=>v.book.selected=45,v=>v.book.runs[0].source+='D1 x y unknown',v=>v.book.runs[0].note='X'.repeat(601),v=>v.book.runs[0].title=v.book.runs[1].title,v=>v.book.runs[0].plant='missing']){
  const x=structuredClone(test);change(x);A.throws(()=>api.restoreD(x))
}
const y=structuredClone(test)
y.book.runs[0].approved=true
A(!Object.hasOwn(api.restoreD(y).book.runs[0],'approved'))
for(let i=3;i<8;i++)run(finished,'Long experiment title number '+i,'Long trial note for layout checks. '.repeat(16))
A.throws(()=>run(finished,'One too many'))
A.equal(finished.book.runs.length,8)
let views=0
for(const width of [320,348,390,580,720,960,984,1152,1360,1640]){
 const z=buttons(finished,width)
 A(!z.some(q=>q.id==='book:add'))
 A(z.some(q=>q.id==='file:paper'))
 for(const [i,l] of z.entries()){
    A(l.x>=0&&l.x+l.w<=width+.1,l.id)
    for(const r of z.slice(0,i)){
      A(Math.min(l.x+l.w,r.x+r.w)-Math.max(l.x,r.x)<=1||Math.min(l.y+l.h,r.y+r.h)-Math.max(l.y,r.y)<=1,l.id+' overlaps '+r.id)
    }
 }
 views++
}
doSteps(finished,'kit:divider')
A.equal(finished.book.runs.length,0)
for(let [id] of api.KITLIST){
   const k=doSteps(api.initial(),'kit:'+id,'go:notebook')
   run(k,id)
   const html=api.paperD(round(k))
   A(html.includes('Proposed ')&&!html.includes('undefined')&&!html.includes('NaN')&&!html.includes('Infinity'),id)
}
const before=api.open(fs.readFileSync(path.join(folder,'before.json'),'utf8'),'before.json')
notebook(before);run(before,'First station record')
api.openFileD(before,fs.readFileSync(path.join(folder,'after.json'),'utf8'),'after.json')
A(before.w.trace.accepted&&before.book.runs.length===1)
A(api.paperD(before).includes('Verified in record'))
doSteps(before,'go:notebook','book:restore')
A(!before.w.readOnly&&!before.w.report&&before.w.rev===1)
console.log('Notebook saved, reopened and branched with fresh evidence required. '+views+' full notebook widths, 11 report models, marked-up text, both repairs and CLI export passed.')
