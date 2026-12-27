// This conversion runs only after binding and raw ADC validation in receiver.py.
const fs=require('node:fs')
const {parseDesign,assess,basis}=require('./checks/runtime.cjs')
const input=JSON.parse(fs.readFileSync(0,'utf-8'))
const {source,out,title,raw,revision,profile,samples,kind,capture_id}=input
const decoded={found:{},occupied:{},uncertain:[]},inventory=[],readings={}
for(const [ref,tag] of Object.entries(raw.tags)){
   readings[ref]=tag.value
   tag.ends.forEach((h,i)=>{
     const id=inventory.length+1
     inventory.push({id,ref,pin:i+1,kind:tag.class})
     if(raw.optical[h]?.length>=3&&raw.optical[h].every(v=>v>.8)){decoded.found[id]=h;decoded.occupied[h]=true}
   })
}
const evidence={revision,decoded,inventory,contacts:raw.kelvin,pairs:raw.pairs,readings,load:raw.load,dt:50e-6,profile}
const d=parseDesign(source,title,out)
evidence.capture={origin:kind,id:capture_id,basis:basis(d,evidence),samples,simultaneous:true,sequential:true}
const report=assess(d,evidence)
if(report.finding!==input.expected)throw Error('Two analyzers disagree: '+report.finding+' vs '+input.expected)
process.stdout.write(JSON.stringify({format:'BenchGuide-C-evidence',source,title,out,evidence}))
