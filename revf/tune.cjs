'use strict'
// Keep the requested labels, controller rule, thresholds and capacitor values
// fixed. A recorded signal is always treated as a simulation stimulus.
const a=require('./index.cjs')
const values=[10,11,12,13,15,16,18,20,22].map(v=>v*1000)
const outline=d=>({ohms:d.lanes.map(l=>l.r),wait:d.wait})
function change(d,rs,wait=d.wait){
 const next=a.copyF(d)
 next.wait=wait
 next.lanes.forEach((l,i)=>{l.r=rs[i]})
 return a.validDeviceF(next)
}
function laneRun(l,r,i,corner){
 const filter=a.filterF(l,corner),b=a.boundsF(l)
 const gates=[]
 let state=false,margin=Infinity
 for(const point of r.rows){
    const v=filter(point.input[i]),adc=Math.max(0,Math.min(4095,Math.round(v*4095)))
    const edge=state?b.stop+(b.high ? .5 : -.5):b.start+(b.high?-.5:.5)
    margin=Math.min(margin,Math.abs(adc-edge))
    state=a.switchF(b,state,adc)
    gates.push(state)
 }
 return {gates,margin}
}
function options(d,r){
 const choices=d.lanes.map(l=>[...new Set([l.r,...values])].sort((a,b)=>a-b))
 const pairs=choices.length===1?choices[0].map(r=>[r]):choices[0].flatMap(x=>choices[1].map(y=>[x,y]))
 const corners=a.combinationsF(d),cache=new Map()
 const rows=pairs.map(rs=>{
    const stages=d.lanes.map((l,i)=>({...l,r:rs[i]}))
    let low=0,high=2000,margin=Infinity,impossible=false
    for(const corner of corners){
       const signals=stages.map((l,i)=>{
          const k=[i,l.r,...corner[i]].join(':')
          if(!cache.has(k))cache.set(k,laneRun(l,r,i,corner[i]))
          return cache.get(k)
       })
       margin=Math.min(margin,...signals.map(l=>l.margin))
       // A requested high imposes an upper bound on the wait. A requested low
       // imposes a strict lower bound when the input combination is active.
       let held=-10
       for(let j=0;j<400;j++){
          const A=signals[0].gates[j],B=signals[1]?.gates[j]
          const met=d.logic==='single'?A:d.logic==='all'?A&&B:A||B
          held=met?held+10:-10
          if(r.rows[j].want){
             if(!met)impossible=true
             high=Math.min(high,held)
          }else if(met)low=Math.max(low,held+10)
       }
    }
    const count=impossible||high<low?0:(high-low)/10+1
    return {ohms:rs,waits:count?[low,high]:null,count,marginADC:margin}
 })
 return rows
}
function ranks(d,rows){
 const changes=[]
 for(const row of rows){
    if(!row.count)continue
    const rs=row.ohms
    const replaced=rs.filter((r,i)=>r!==d.lanes[i].r).length
    const cost=rs.reduce((t,r,i)=>t+Math.abs(r-d.lanes[i].r),0)
    for(let wait=row.waits[0];wait<=row.waits[1];wait+=10){
       const score=[-row.marginADC,replaced,cost,Math.abs(wait-d.wait),...rs,wait]
       changes.push({ohms:rs,wait,marginADC:row.marginADC,score})
    }
 }
 return changes.sort((x,y)=>{
    for(let i=0;i<x.score.length;i++)if(x.score[i]!==y.score[i])return x.score[i]-y.score[i]
    return 0
 })
}
function inspect(d,r){
 const detail=a.combinationsF(d).map(corner=>{
    const trace=a.simulationF(d,400,(i,j)=>r.rows[j].input[i],corner,true)
    const diff=trace.filter((q,j)=>+q.on!==r.rows[j].want).map(q=>q.ms)
    return {corner,disagreements:diff.length,firstMs:diff[0]??null}
 })
 const logic=a.verifyLogicF(d)
 return {...outline(d),nominal:detail[0].disagreements,exact:detail.filter(q=>!q.disagreements).length,
         worst:Math.max(...detail.map(q=>q.disagreements)),tests:logic.total,passed:logic.passed,details:detail}
}
function tune(base,text){
 const d=base.device,r=a.parseDriveF(text,d)
 if(!r.want)throw Error('Include a want column so the studio knows when the output should be on.')
 const before=inspect(d,r),timer=a.fitWaitF(d,r)
 const rows=options(d,r),choices=ranks(d,rows)
 const result={scope:'Simulation only. Proposals require an exact match on the supplied file at the tested corners. No guarantee between corners or on new inputs.',
    before,waitOnly:timer?inspect(timer.device,r):null,designs:rows.length*201,matching:choices.length,rows,
    evaluated:0,selected:null,proposal:null,status:'withheld'}
 if(!before.worst&&before.passed)return {...result,status:'already matches'}
 for(const q of choices){
    const next=change(d,q.ohms,q.wait)
    result.evaluated++
    if(!a.verifyLogicF(next,true))continue
    const checked=inspect(next,r)
    if(checked.worst||!checked.passed)throw Error('Independent wait search and controller replay disagree.')
    result.selected={...checked,marginADC:q.marginADC}
    result.status='review'
    result.proposal=a.makeProposalF(base,next,'Matches all 400 samples in the supplied CSV at '+checked.exact+' modeled component settings. All '+checked.tests+' behavior tests passed in simulation. Try separate inputs before keeping this change.')
    return result
 }
 return result
}
function shelf(base,text,result){
 if(!result.proposal)throw Error('No proposed change. '+result.status+'.')
 const d=base.device,r=a.parseDriveF(text,d)
 const selected=a.proposedF(base,result.proposal)
 const timer=result.waitOnly?change(d,result.waitOnly.ohms,result.waitOnly.wait):null
 const at=a.replayF(timer||d,r).errors[0]??a.replayF(d,r).errors[0]??0
 const pages=[['Matched timing',selected],['Timer only',timer],['Original',d]].filter(([,q])=>q)
 const projects=pages.map(([name,design])=>{
    const work=a.makeWorkF({...design,name})
    work.csv={...r,text,label:'Shared test sequence'}
    work.mode='recorded'
    work.at=at
    work.note='Simulation only. '+d.name+' with a '+design.wait+' ms wait. Series resistance in ohms is '+design.lanes.map(l=>l.r).join(' and ')+'.'
    return JSON.parse(a.shelfFileF(work).body).projects[0]
 })
 const book={format:'Ohmkind-shelf-1',projects}
 a.reviewFolderF(book)
 return book
}
module.exports={tune,shelf,inspect,change}
