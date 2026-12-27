'use strict'
// Exercise the live simulator, not a list of expected screenshots.
const a=require('../index.cjs'),fs=require('node:fs'),A=require('node:assert/strict'),path=require('node:path')
const data={cases:[],denied:[],chronology:{},hardware:false,browser:false,restored:0,invariant:0}
const examples={}
function step(s,...ids){for(const id of ids)a.action(s,id);return s}
function denied(name,s,cb){
 let failure
 try{cb()}catch(e){failure=e.message}
 A(failure,name);s.alert=''
 data.denied.push({name,failure})
}
function run(name,device,prepare,ops,find=false){
 const s=a.createF(device),f=s.e.product
 f.note='LOCAL NOTE 73814'
 prepare(s,f)
 a.testWorkF(f)
 const before=a.traceForF(f),original=a.pointNowF(f),csv=f.csv?.text
 const project=JSON.stringify(a.projectF(f))
 step(s,'f-try',...ops)
 const q=a.experimentF(f)
 A.equal(q.sourceAt,f.at)
 A.equal(q.rows,before)
 A.equal(original,a.pointNowF(f))
 if(find)step(s,'f-alt:find')
 const {lane,cut,count,rows,other}=q
 A.deepEqual(other.slice(0,cut+1),rows.slice(0,cut+1))
 A.equal(other.length,400)
 for(let j=0;j<400;j++){
    A.equal(rows[j].ms,other[j].ms)
    for(let i=0;i<f.d.lanes.length;i++)if(i!==lane||j<=cut||j>cut+count){
       A.equal(rows[j].drive[i],other[j].drive[i]);data.invariant++
       if(i!==lane)A.equal(rows[j].volts[i],other[j].volts[i])
    }
 }
 const waves=arr=>arr.map(r=>[r.ms,r.drive,r.volts,r.adc,r.gates,r.met,r.held,r.on])
 const words=a.trialNoteF(q)
 data.cases.push({name,device:f.d,steady:q.origin?.before||null,cut,lane,high:q.high,count,search:q.search,words,diff:q.diff,original:waves(rows),changed:waves(other)})
 const file=a.action(s,'f-alt:save')
 A(!file.body.includes(f.note)&&!/\"(?:report|measurements|surveys|evidence|checked|deviceToken|desired|observations|raw)\":/.test(file.body))
 A(!file.body.includes(',want'))
 const doc=JSON.parse(file.body)
 A.equal(doc.projects.length,2)
 for(let [index,active] of a.reviewFolderF(doc).projects.entries()){
    A.deepEqual(a.traceForF(active),index===0?other:rows)
    A(!a.checkedF(active)); A(!active.boards?.some(Boolean))
    data.restored++
 }
 if(['shadow','threshold','one-short','tiny'].includes(name))examples[name]=file.body
 A(a.checkedF(f));A.equal(JSON.stringify(a.projectF(f)),project)
 A.equal(f.csv?.text,csv)
 A.equal(f.at,q.sourceAt)
 if(q.diff.input!==-1){
    step(s,'f-alt:keep')
    A.equal(s.e.product.scratch.length,1)
    A.deepEqual(a.traceForF(s.e.product),other)
    A(!a.checkedF(s.e.product));A.equal(s.e.product.at,q.at)
    step(s,'f-page:shelf','f-swap:0')
    A.deepEqual(a.traceForF(s.e.product),rows)
    A.equal(s.e.product.note,f.note);A.equal(s.e.product.at,f.at)
    A(!a.checkedF(s.e.product))
 }else denied('no stimulus change '+name,s,()=>step(s,'f-alt:keep'))
 return q
}
const full=s=>step(s,'f-hot:0','f-mark:1')
const start=()=>{}
const shade=run('shadow','fern',full,['f-alt:duration:10'])
const positions=arr=>arr.flatMap((r,i)=>i&&(r.on!==arr[i-1].on||r.met!==arr[i-1].met)?[r.ms]:[])
const transitions={original:positions(shade.rows),changed:positions(shade.other)}
A.deepEqual(transitions,{original:[520,670],changed:[520,540,640,790]})
A.equal(shade.diff.apart,12)
A.equal(shade.high,0);A.equal(shade.lane,1);A.equal(shade.cut,51)
const shortest=run('threshold','fern',start,[],true)
const below=run('one-short','fern',start,['f-alt:find','f-alt:duration:prev'])
A.equal(shortest.count,16);A.equal(shortest.diff.apart,1);A.equal(below.diff.apart,0);A.equal(below.count,15)
const tiny=run('tiny','fern',full,[],true)
A.equal(tiny.count,2)
data.chronology={transitions,shadow:100,shortest:shortest.count*10,below:below.count*10,tiny:tiny.count*10}
for(let [id] of a.presetsF){
 run(id+' basic',id,start,['f-alt:duration:10'],true)
 run(id+' steady',id,s=>{step(s,'f-hot:0');a.action(s,'cursor',.051)},['f-alt:duration:50'])
 run(id+' final',id,s=>{step(s,'f-hot:0');a.action(s,'cursor',1)},[],true)
 run(id+' pulse',id,s=>step(s,'f-world:pulse'),['f-alt:duration:end'])
 run(id+' sweep',id,s=>step(s,'f-world:sweep'),[],true)
 run(id+' draw',id,s=>step(s,'f-page:timeline','f-bit:0:0','f-world:custom'),['f-alt:duration:10'])
 run(id+' csv',id,s=>step(s,'f-page:replay','f-sample','f-record'),['f-alt:duration:10'])
}
run('repeated','desk',s=>{
 step(s,'f-hot:0');a.advanceE(s,0);a.advanceE(s,190);step(s,'f-hot:1');a.advanceE(s,380);a.advanceE(s,600);step(s,'f-hot:0')
},['f-alt:lane:1','f-alt:duration:10'])
run('steady high gate','fern',s=>{
 step(s,'f-hot:0');a.action(s,'cursor',.78);step(s,'f-switch:1:0');a.action(s,'cursor',.10)
},['f-alt:duration:10'])
run('custom limits','box',(s,f)=>{
 f.d.lanes[0].r=100000;f.d.lanes[0].c=1e6;f.d.wait=2000
},['f-alt:duration:end'],true)
run('close edge','door',s=>{a.action(s,'cursor',.996)},['f-alt:duration:end'],true)
run('same','fern',start,['f-alt:level:1'])
run('precision','fern',s=>{
 step(s,'f-page:open')
 a.assignField(s,'textF','time_ms,A_V,B_V,want\n10,.00000000000000002,.9,0\n100,.25,.000002,0\n650,.33333333333333333,.5,1\n1290,.24999999999999,.62523456789012,1')
 step(s,'f-open','f-record')
},['f-alt:level:0'])
const test=a.createF()
step(test,'f-try')
const exp=a.experimentF(test.e.product)
for(const id of ['f-alt:lane:7','f-alt:level:8','f-alt:unknown','f-alt:duration:-1','f-alt:focus:bad'])denied(id,test,()=>a.action(test,id))
denied('invalid cursor',test,()=>a.action(test,'cursor',NaN))
a.action(test,'cursor',1)
denied('no time left',test,()=>step(test,'f-alt:start'))
A.equal(exp.cut,155)
step(test,'f-alt:focus:cut','f-alt:find','f-alt:lane:1')
A.equal(exp.search,null)
step(test,'f-alt:find','f-alt:level:1')
A.equal(exp.search,null)
step(test,'f-alt:reset')
test.e.product.scratch=Array(8).fill(null)
denied('shelf full',test,()=>step(test,'f-alt:keep'))
A.equal(test.e.product.scratch.length,8)
step(test,'f-back')
A.equal(test.e.product.page,'home');A.equal(test.e.product.at,155)
denied('detached experiment',test,()=>step(test,'f-alt:save'))
const back=a.createF()
step(back,'f-try')
const old=a.experimentF(back.e.product)
step(back,'f-page:rule','f-wait:1','f-page:experiment')
A.notEqual(a.experimentF(back.e.product),old)
const invalid=JSON.parse(examples.shadow)
const mutation=(name,alter)=>{
 const pair=structuredClone(invalid)
 alter(pair.projects[0])
 denied(name,back,()=>a.reviewFolderF(pair))
}
mutation('time zero',r=>{r.manual.early=true;r.manual.edges[0].at=0})
mutation('invalid early marker',r=>r.manual.early=1)
mutation('wrong start type',r=>r.manual.early=true)
mutation('bad edge',r=>r.manual.edges.at(-1).at=403)
mutation('claimed result',r=>r.pass=true)
mutation('out of bounds',r=>r.manual.edges[0].drive[1]=1.7)
A.equal(data.restored,2*data.cases.length)
const dir=path.resolve(process.argv[2])
fs.mkdirSync(dir,{recursive:false})
fs.writeFileSync(path.join(dir,'trial.json'),JSON.stringify(data))
for(let [id,b] of Object.entries(examples))fs.writeFileSync(path.join(dir,id+'.json'),b)
console.log('Replayed',data.cases.length,'experiments and',data.restored,'complete paired runs. Refused',data.denied.length,'invalid actions or files.')
