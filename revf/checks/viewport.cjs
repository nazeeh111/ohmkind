'use strict'
// Which important controls are fully visible before scrolling?
const A=require('node:assert/strict')
const a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path')
const dims=[[1024,640],[1100,650],[1200,660],[1280,640],[1280,720],[1280,800],[1366,650],[1366,768],[1440,720],[1440,810],[1440,900],[1536,768],[1600,900]]
const root=path.resolve(__dirname,'..','..')
const sha=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'Ohmkind.html'))).digest('hex')
const data={sha,cases:[]}
for(let [width,height] of dims){
 const s=a.createF()
 s.screenHeight=height
 a.action(s,'f-hot:0');a.action(s,'f-mark:1')
 const v=a.renderScreen(s,width,true)
 let area={}
 for(let id of ['cursor','f-mark:0','f-mark:1','f-mark:2','f-look','f-hot:0','f-switch:1:0','f-world:pulse','f-wait:1']){
    let b=v.buttons.find(t=>t.id===id)
    if(!b)throw Error('Missing '+id)
    area[id]=Math.round(b.y+b.h)
 }
 const edge=Math.max(...Object.values(area))
 data.cases.push({width,height,document:v.h,area,edge,cut:Math.max(0,edge-height)})
}
data.above=data.cases.filter(q=>!q.cut).length
console.log(data.above,'of',data.cases.length,'cover signal, controls and timing without scroll.')
console.log(data.cases.map(q=>q.width+'x'+q.height+' +'+q.cut).join(' '))
A.equal(data.above,dims.length)
const prior=require('../data/viewport-before.json')
A.deepEqual(prior.cases.map(t=>[t.width,t.height]),dims)
A.equal(prior.above,0)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(root,'revf/data/viewport-after.json'),JSON.stringify(data,null,2)+'\n')
