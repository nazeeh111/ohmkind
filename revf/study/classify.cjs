'use strict'
const fs=require('node:fs'),path=require('node:path'),{app,observe,digest,read,hash}=require('./load.cjs')
const folder=path.resolve(process.argv[2])
const file=path.join(folder,'observations.json.gz')
if(fs.readdirSync(folder).length!==1||!fs.existsSync(file))throw Error('Use a fresh blind input folder')
const survey=read(file),calls={}
for(const [code,obj] of Object.entries(survey)){
 const begin=performance.now()
 try{
    const {d,raw}=observe(obj,code)
    const {r}=app.diagnosisD(d,raw)
    calls[code]={decision:r.finding,pin:r.pin,nodes:r.graph.nodes,checks:r.checks,reason:r.reason}
 }catch(e){
    calls[code]={decision:'withheld',reason:e.message}
 }
 calls[code].ms=+(performance.now()-begin).toFixed(4)
}
const raw=JSON.stringify(calls,null,2)+'\n'
const save=(name,b)=>fs.writeFileSync(path.join(folder,name),b,{flag:'wx'})
save('first.json',raw)
save('receipt.json',JSON.stringify({bundle:hash,input:digest(fs.readFileSync(file)),calls:digest(raw),count:Object.keys(calls).length},null,2)+'\n')
console.log('Recorded',Object.keys(calls).length,'first verdicts.')
