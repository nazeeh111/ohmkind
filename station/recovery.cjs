'use strict'
// Use two ordinary complete files from the shipping read-only station example.
// A stopped feed cannot assert that they describe a live board.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const root=path.resolve(process.argv[2]),a=require(path.join(root,'revf/index.cjs'))
const example=name=>fs.readFileSync(path.join(root,'revd/examples',name+'.json'))
const state=[],refusals=[]
const save=(s,op)=>a.action(s,'e-bsave:'+op)
const press=(s,...ids)=>ids.forEach(k=>a.action(s,k))
function see(s,expect){
 const info=a.benchFactsE(s.w)
 const row={revision:s.w.rev,finding:info.finding||'pending',current:info.current,accepted:info.accepted,signals:info.signals}
 A.equal(row.finding,expect)
 if(expect!=='healthy')A(!info.accepted&&!info.signals&&!info.netlist)
 state.push(row)
}
function open(raw,name){
 const s=a.createF()
 press(s,'f-page:open')
 a.fileReadE(s,raw,name)
 press(s,'f-open','f-inspect-file')
 A.equal(a.recordSourceF(s),s)
 return s
}
function refused(what,fn){
 try{fn()}catch(e){refusals.push({attempt:what,message:e.message});return}
 throw Error(what)
}
const session=open(example('before'),'before.json')
see(session,'contact')
const w=session.w,obs=w.observed[0]
press(session,'f-survey:edit')
see(session,'pending')
const pending=save(session,'pending')
const fresh=open(Buffer.from(pending.body),pending.filename)
see(fresh,'pending')
refused('stale observation',()=>a.fileReadE(fresh,example('before'),'before.json'))
refused('demo evidence',()=>press(fresh,'f-survey:fresh'))
refused('as-built export',()=>save(fresh,'observed'))
see(fresh,'pending')
a.fileReadE(fresh,example('after'),'after.json')
see(fresh,'healthy')
const info=a.benchFactsE(fresh.w)
A(info.signals&&info.current&&info.accepted&&info.matched&&info.netlist&&info.origin==='simulated')
A.equal(fresh.w.observed.length,2)
A.deepEqual(fresh.w.observed[0],obs)
const project=save(fresh,'project')
const restored=open(Buffer.from(project.body),project.filename)
see(restored,'healthy')
A(a.benchFactsE(restored.w).accepted)
A.deepEqual(restored.w.observed,fresh.w.observed)
A(save(restored,'sheet').body.includes('Before edit · revision 1 to 2'))
console.log(JSON.stringify({scope:'File replay of the two complete simulated inputs used by the station. No live timing result.',files:['revd/examples/before.json','revd/examples/after.json'],state,refusals,repeated:restored.w.trace.repeat},null,2))
