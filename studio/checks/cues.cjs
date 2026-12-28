'use strict'
// Execute the retained optics and Pico harnesses against the current shipped
// code. Replace their evidence writer with an in-memory equality assertion.
const A=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const root=path.resolve(__dirname,'../..'),suite=path.join(root,'revd/checks')
const read=name=>fs.readFileSync(path.join(suite,name),'utf8')
const html=fs.readFileSync(path.join(root,'docs/index.html'),'utf8')
const body=html.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
const a=new Function(body+'\nreturn {initial,handle,lampLink,guideSites,sockets,cameraCorners,measurePixels,cameraDelta,startOptical,cameraTick,cameraRecord,inspectOptical,restoreD,exportD}')()
a.action=(s,id)=>{const output=a.handle(s,id);if(s.alert)throw Error(s.alert);return output}
function run(name,record){
 const raw=read(name+'.cjs')
 const source=raw.replace(/exercise\(\)\.catch\([^\n]+\s*$/, 'return exercise()')
 const original=read('../data/'+record+'.json')
 let capture
 const io={writeFileSync(dest,text){
    A.equal(dest,path.resolve(suite,'../data/'+record+'.json'))
    A.equal(capture,undefined)
    // All trace fields and the pin table must match, including order.
    A(JSON.stringify(JSON.parse(text))===JSON.stringify(JSON.parse(original)),record+' changed')
    capture=JSON.parse(text)
 }}
 function localRequire(id){
    if(id==='node:fs')return io
    if(id==='./runtime.cjs'||id==='../index.cjs')return a
    A(id.startsWith('node:'));return require(id)
 }
 const evaluate=new Function('require','__dirname','console',source)
 return Promise.resolve(evaluate(localRequire,suite,{log(){}})).then(()=>{A(capture);return capture})
}
async function verify(){
 const optics=await run('optics','vision')
 const led=await run('firmware-loop','firmware-loop')
 A.equal(optics.changes,360)
 A.equal(led.sites.length,60);A(led.inhibited&&led.expired_after_1015_ticks)
 console.log(JSON.stringify({simulatedOpticalChanges:optics.changes,locations:led.sites.length,
   lightCommands:led.link_commands,expired:led.expired_after_1015_ticks,inhibited:led.inhibited,physical:false}))
}
verify().catch(e=>{console.error(String(e.stack||e).slice(0,720));process.exitCode=1})
