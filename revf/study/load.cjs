'use strict'
// The bundle is static project code, read as in the earlier CLI. User data
// are parsed records. Nothing here contacts a device or the network.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib')
const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const doc=p=>JSON.parse(fs.readFileSync(p))
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)))
const bundle=path.join(__dirname,'../../Ohmkind.html')
const bytes=fs.readFileSync(bundle),body=bytes.toString('utf8').split('<script>')[1].split('</script>')[0]
if(!/\nmountD\(\)\s*$/.test(body))throw Error('Installation changed')
const app=new Function(body.replace(/\nmountD\(\)\s*$/,'')+'\nreturn {parseBench,bindingD,diagnosisD,makeProject,reviewD}')()
function observe(q,id){
 const d=app.parseBench(q.source,'Sensor input','out'),raw=structuredClone(q.raw)
 if(q.samples){
    const revision=q.sample_revision??raw.revision
    raw.capture={revision,id:id+'/'+revision,binding:app.bindingD(d,raw),
       profile:'D-input-referred',calibrated:true,simultaneous:true,sequential:true,activePairs:1,samples:q.samples}
 }
 return {d,raw}
}
module.exports={app,observe,digest,read,doc,hash:digest(bytes)}
