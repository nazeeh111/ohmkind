'use strict'
const a=require('../index.cjs'),fs=require('node:fs'),A=require('node:assert/strict'),path=require('node:path')
const out=process.argv[2],keep=process.argv.includes('--record')
if(!out||fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Use an empty output directory.')
fs.mkdirSync(out,{recursive:true})
const saves=path.join(__dirname,'../examples')
const write=(folder,key,text)=>fs.writeFileSync(path.join(folder,key),typeof text==='string'||text instanceof Uint8Array?text:JSON.stringify(text,null,2)+'\n')
const result=[]
for(const [id] of a.presetsF){
 const s=a.createF(id),f=s.e.product
 a.action(s,'f-test')
 A(f.checked.pass,id)
 const pack=a.downloadF(f,'zip').body
 write(out,id+'.zip',pack)
 const d=f.d,trace=a.presetTraceF(d,'custom',f.pattern,[])
 const data={id,goals:f.checked.logic,total:f.checked.logic.total,summary:a.outcomeF(f.checked),patterns:[]}
 let seed=17318
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
 const levels=Array.from({length:110},(_,i)=>d.lanes.map((l,j)=>[0,1,.3,.5,.7,random(),l.trip/a.inputsF[l.id].max][(i+j)%7]))
 for(const corner of a.combinationsF(d)){
    const q=a.simulationF(d,levels.length,(i,j)=>levels[j][i],corner,true)
    data.patterns.push({corner,q})
 }
 write(out,id+'.json',data)
 result.push({id,...data.summary})
 if(keep){
    write(saves,id+'.json',a.projectF(f))
    if(id==='fern'||id==='path'){
       write(saves,id+'-review.zip',pack)
       write(saves,id+'-record.html',a.paperF(f))
    }
    if(id==='fern'){
       write(saves,'fern-sensors.csv',a.starterCsvF(d))
       write(saves,'fern-trace.csv',a.csvF(trace))
       write(saves,'fern-controller.hpp',a.hostF(d))
       write(saves,'fern-brief.json',a.briefPacketF(f))
       const proposal=a.makeProposalF(a.packetF(d,1),{...d,wait:190},'Try 190 ms to follow the example timing file more closely. Verify with new inputs.')
       write(saves,'fern-change.json',proposal)
       write(saves,'fern-change-review.json',a.inspectProposalF(a.packetF(d,1),proposal))
    }
 }
}
const designs=[]
const base=a.presetF()
designs.push(['optimized',a.autoCardF(base)])
designs.push(['moved',a.shiftedF(base,'R2',1,1)])
const wide=a.presetF('desk')
wide.size='wide';wide.lanes[0].polar=false
designs.push(['wide',wide])
for(let [name,d] of designs){
   const s=a.open(a.projectF(a.makeWorkF(d)))
   a.action(s,'f-test')
   A(s.e.product.checked.pass)
   write(out,name+'.zip',a.downloadF(s.e.product,'zip').body)
}
if(keep)write(path.join(__dirname,'../data'),'projects.json',result)
console.log('Built',result.length,'starter archives plus',designs.length,'layout variations from the offline application.')

