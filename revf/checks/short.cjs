'use strict'
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),a=require('../index.cjs')
const project=require('./projection.cjs'),base=path.resolve(__dirname,'..')
const record=process.argv.includes('--record')
const out=process.argv[2];if(!out||out.startsWith('--'))throw Error('Provide an output folder')
fs.mkdirSync(out,{recursive:false})
let log={layouts:0,targets:0,labels:0,projection:0,aboveFold:0,issues:[],browser:false,hardware:false,frames:[]}
let last=0
const errors=new Set()
function check(id,v,w,h,screen=false){
 const flags=new Set()
 const issue=(tag,...args)=>{
    let key=JSON.stringify([tag,...args.slice(0,2)])
    if(flags.has(key))return
    flags.add(key)
    if(!errors.has(key)&&log.issues.length<90)log.issues.push([id,w,h,tag,...args])
    errors.add(key)
 }
 const list=[...v.buttons,...v.fields]
 for(let [i,b] of list.entries()){
    const key=b.id||b.key
    if(!key||!b.label||![b.x,b.y,b.w,b.h].every(Number.isFinite)||b.x<-.01||b.y<-.01||b.w<43.99||b.h<43.99||b.x+b.w>v.w+.01||b.y+b.h>v.h+.01)issue('bounds',key,b)
    for(let j=0;j<i;j++){
       const o=list[j],dx=Math.min(o.x+o.w,b.x+b.w)-Math.max(b.x,o.x),dy=Math.min(o.y+o.h,b.y+b.h)-Math.max(b.y,o.y)
       if(dx>.51&&dy>.51)issue('touch',key,o.id||o.key,dx,dy)
    }
 }
 const q=project(v,a.widthOf,issue)
 const boxes=[],labels=v.texts
 for(let v of labels){
    if(v.t.includes('…'))issue('shortened',v.t)
    if(v.z<12||v.t.length<2)continue
    const wide=a.widthOf(v.t,v.z,v.weight>=550,v.mono)
    const x=v.x-(v.anchor==='middle'?wide/2:v.anchor==='end'?wide:0)
    for(let b of boxes)if(Math.abs(b.y-v.y)<=Math.min(v.z,b.z)*.44&&Math.min(x+wide,b.right)-Math.max(x,b.x)>4)issue('text',b.t,v.t,v.y)
    boxes.push({x,right:x+wide,y:v.y,t:v.t,z:v.z})
 }
 if(screen){
    const area=list.filter(b=>['f-look','cursor','f-mark:0','f-mark:1','f-mark:2','f-world:pulse','f-try'].includes(b.id))
    if(area.length!==7)issue('missing control',area.map(b=>b.id))
    let edge=Math.max(...area.map(b=>b.y+b.h))
    last=Math.max(last,edge-h)
    if(edge<=h)log.aboveFold++
    else issue('below fold',Math.ceil(edge-h))
 }
 log.layouts++;log.labels+=q.count;log.projection+=q.projected;log.targets+=list.length
}
function test(id,s,dims,fit=false){
 const f=s.e.product
 for(const [w,h] of dims){
    s.screenHeight=h
    const v=a.renderScreen(s,w,true)
    check(id,v,w,h,fit)
    if(!a.renderA11y(s,v).includes('id="heading"'))throw Error('No text mode')
 }
}
const dims=[[980,640],[982,744],[1008,670],[1024,640],[1035,744],[1036,690],[1100,650],[1179,667],[1180,720],[1199,820],[1200,660],[1229,690],[1230,700],[1279,820],[1280,640],[1280,720],[1280,800],[1339,704],[1340,659],[1366,650],[1366,768],[1366,840],[1440,720],[1440,810],[1440,900],[1480,768],[1536,768],[1600,900],[1640,860],[1640,1079]]
let run=(s,...ids)=>{for(let id of ids)a.action(s,id);return s}
for(let [name] of a.presetsF){
 let s=a.createF(name)
 test('home '+name,s,dims,true)
 test('run '+name,run(s,'f-hot:0','f-mark:1'),dims,true)
 test('inside '+name,run(s,'f-look'),dims,true)
 test('burst '+name,run(s,'f-world:pulse','f-look'),dims,true)
 test('sequence '+name,run(s,'f-world:sweep','f-zoom'),dims,true)
}
for(let [name] of a.presetsF){
 const u=a.createF(name)
 test('setting '+name,run(u,'f-try'),dims)
 test('alternate '+name,run(u,'f-alt:duration:10','f-alt:scale'),dims)
}
for(const [w,h] of [[980,590],[1000,640],[1366,660],[1440,768],[1640,650],[1640,900]]){
 const u=a.createF(),f=u.e.product;f.d.name='Night lights for a long garden path'
 test('long name',u,[[w,h]])
 u.note='A new design is active. Repeat the earlier checks.'
 test('notice',u,[[w,h]])
 u.note=''
 run(u,'f-look')
 test('route',u,[[w,h]])
}
for(let [name,w,h,id,...keys] of [
 ['home',1366,768,'fern'],['signal',1280,640,'fern','f-hot:0','f-mark:1'],['rise',1440,810,'fern','f-hot:0'],
 ['inside',1024,640,'fern','f-hot:0','f-mark:1','f-look'],['path',1600,900,'path','f-hot:0'],
 ['chime',980,640,'door'],['fan',1440,900,'desk','f-world:pulse','f-mark:1'],['sensor',1366,650,'hush','f-hot:0']
]){
 const s=run(a.createF(id),...keys)
 s.screenHeight=h
 const v=a.renderScreen(s,w,true)
 fs.writeFileSync(path.join(out,name+'.svg'),v.svg)
 log.frames.push({name,w,h,document:v.h})
}
console.log(JSON.stringify({layouts:log.layouts,issues:log.issues.slice(0,20),counts:errors.size,farEdge:last,above:log.aboveFold,labels:log.labels,controls:log.targets}))
fs.writeFileSync(path.join(out,'layouts.json'),JSON.stringify(log,null,2)+'\n')
A(!errors.size)
if(record)fs.writeFileSync(path.join(base,'data/short-screens.json'),JSON.stringify(log,null,2)+'\n')
