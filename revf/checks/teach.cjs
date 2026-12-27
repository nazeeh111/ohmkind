'use strict'
// Enumerate all possible answer sheets, including partial and conflicting ones.
// Reference families are expressed as output bit strings, independently of rule synthesis.
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const evidence={simulation:true,answers:[],models:[],traces:[],edits:0}
for(const name of ['door','fern']){
 const d=a.presetF(name),total=2**d.lanes.length
 const valid=total===2?['10','01']:['1000','0100','0010','0001','1110','1101','1011','0111']
 for(let n=0;n<3**total;n++){
    const answers=Array.from({length:total},(_,j)=>[null,0,1][Math.floor(n/3**j)%3])
    const lesson=a.exampleChoicesF(d,answers)
    const errors=v=>[...v].filter((b,i)=>answers[i]!==null&&answers[i]!==+b).length
    const good=valid.filter(v=>errors(v)===0)
    A.deepEqual(lesson.compatible.map(q=>q.out.join('')).sort(),good.slice().sort())
    A.equal(lesson.minimum,Math.min(...valid.map(errors)))
    const undecided=answers.flatMap((v,i)=>v===null?[i]:[])
    if(undecided.length){
       const split=j=>good.filter(v=>+v[j]).length*good.filter(v=>!+v[j]).length
       A.equal(split(lesson.suggest),Math.max(...undecided.map(split)))
       A.equal(answers[lesson.suggest],null)
    }else A.equal(lesson.suggest,undefined)
    evidence.answers.push({name,answers,completions:good,minimum:lesson.minimum,query:lesson.suggest})
 }
 for(const rule of valid){
   const s=a.createF(name),f=s.e.product,run=(...ids)=>ids.forEach(k=>a.action(s,k))
   run('f-test','f-page:rule','f-page:teach')
   const before=JSON.stringify(a.projectF(f))
   for(let i=0;i<rule.length;i++){
      const index=a.lessonF(f).state.focus
      run('f-show:answer:'+rule[index])
   }
   const q=a.lessonF(f)
   A.equal(q.option.out.join(''),rule)
   A.equal(q.unanswered,0)
   A.equal(JSON.stringify(a.projectF(f)),before)
   A(a.checkedF(f))
   if(q.changed){
      run('f-show:use')
      A.equal(f.page,'trial')
      A.equal(JSON.stringify(a.projectF(f)),before)
      A.equal(f.change.source,'examples')
      A.equal(f.change.b.pass,true)
      run('f-use')
      A.equal(f.rev,2);A(!a.checkedF(f))
      A.throws(()=>a.filesF(f),/current simulation/)
      run('f-test');A(f.checked.pass)
      evidence.edits++
   }
   const x=f.d
   for(let j=0;j<total;j++){
      const drive=a.exampleLevelsF(d,j)
      const result=a.simulationF(x,240,i=>drive[i],[],true)
      const output=result.at(-1).on
      A.equal(Number(output),+rule[j]);A.equal(a.exampleRuleF(x,j),output)
      A.equal(a.lessonSampleF(x,drive).on,output)
   }
   evidence.models.push({name,rule,compared:q.changed,logic:x.logic,directions:x.lanes.map(l=>l.side)})
 }
}
const s=a.createF(),f=s.e.product
a.action(s,'f-page:teach')
A.throws(()=>a.action(s,'f-show:use'),/consistent/)
a.action(s,'dismiss')
for(let [j,v] of [0,1,1,0].entries()){
 a.action(s,'f-show:pick:'+j)
 a.action(s,'f-show:answer:'+v)
}
A(!a.lessonF(f).compatible.length)
A(!a.renderScreen(s,390).buttons.some(b=>b.id==='f-show:use'))
A.throws(()=>a.action(s,'f-show:use'),/consistent/)
a.action(s,'dismiss')
a.action(s,'f-show:clear')
A.equal(a.lessonF(f).unanswered,4)
for(const [name] of a.presetsF){
 const t=a.createF(name),p=t.e.product
 a.action(t,'f-hot:0');a.action(t,'f-look')
 for(let i=0;i<p.d.lanes.length;i++){
   a.action(t,'f-channel:'+i)
   const list=a.traceForF(p)
   for(let j=0;j<list.length;j++){
     a.action(t,'cursor',j/399)
     const row=list[j],q=a.livePathF(p)
     A.equal(q.r,row);A.equal(q.i,i)
     A.equal(q.steps[1][1],row.volts[i].toFixed(3)+' V')
     A.equal(q.steps[2][1],String(row.adc[i]))
     A.equal(q.steps[3][1],row.gates[i]?'Met':'Waiting')
     A.equal(q.steps[5][1],row.on?'On':'Off')
   }
   const view=a.renderScreen(t,390,true)
   A(a.renderA11y(t,view).includes('Follow the signal'))
   for(const q of a.livePathF(p).steps)A(view.buttons.some(k=>k.id===q[3]))
   evidence.traces.push({name,lane:i,count:list.length})
 }
}
A.equal(evidence.answers.length,90);A.equal(evidence.models.length,10)
A.equal(evidence.edits,8);A.equal(evidence.traces.length,12)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/examples.json'),JSON.stringify(evidence,null,2)+'\n')
console.log('Physical examples simulated. 90 answer sets, all 10 expressible rules, eight revised projects and 4,800 linked signal readings.')

