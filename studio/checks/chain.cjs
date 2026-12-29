'use strict'
// The first pass sees just opaque IDs and the input. No key, intervention
// plan, later measurements or precomputed outcomes enter this process.
const a=require('../api.cjs'),fs=require('node:fs')
const batches=JSON.parse(fs.readFileSync(0,'utf8'))
const result={}
for(const [id,rows] of Object.entries(batches)){
 let w=null
 result[id]=[]
 for(const item of rows){
    const start=performance.now()
    try{
       const d=a.parseBench(item.source,'Sensor input','out'),raw=item.raw
       if(item.samples)raw.capture={revision:raw.revision,id:id+'/'+raw.revision,binding:a.bindingD(d,raw),
            profile:'D-input-referred',calibrated:true,simultaneous:true,sequential:true,activePairs:1,samples:item.samples}
       if(!w){w=a.makeProject(d);w.readOnly=true}
       else if(w.d.normalized!==d.normalized)throw Error('Changed reference circuit')
       w.rev=raw.revision
       const r=a.reviewD(w,raw),spent=performance.now()-start
       const flags=Object.fromEntries(Object.entries(r.checks).map(([k,v])=>[k,v.pass]))
       result[id].push({revision:w.rev,decision:r.finding,pin:r.pin||null,
           checks:flags,repeat:w.trace?.repeat||[],accepted:w.trace?.accepted===true,ms:+spent.toFixed(3)})
    }catch(error){
       result[id].push({revision:item.raw.revision,decision:'withheld',details:error.message,pin:null,
          checks:{},repeat:[],accepted:false,ms:+(performance.now()-start).toFixed(3)})
    }
 }
}
process.stdout.write(JSON.stringify(result)+'\n')
