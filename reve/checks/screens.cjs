'use strict'
// Exercise the real responsive scene generator in the release HTML. Browser rasterization
// and assistive technology are separate acceptance steps.
const a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const out=process.argv[2],issues=[],scenes=[],targets=new Set(),labels=[],small=[]
const limit=require('./limits.json')
const sizes=[320,340,360,374,390,432,480,560,650,679,680,768,847,848,929,960,1024,1100,1135,1136,1280,1440,1640]
let widgets=0,checks=0
if(out)fs.mkdirSync(out,{recursive:true})
function check(name,s,widths=sizes){
 const stats={name,widths:widths.length}
 for(const width of widths){
    const v=a.renderScreen(s,width,true),items=[...v.buttons,...v.fields],text=a.renderA11y(s,v)
    const fault=(type,...values)=>issues.push([name,width,type,...values])
    if(/\b(NaN|undefined|Infinity)\b/.test(v.svg))fault('value')
    if(!text.includes('<h1')||/<script|javascript:/i.test(text))fault('readings')
    for(let [i,b] of items.entries()){
       const id=b.id||b.key
       if(!b.label||b.x<-.1||b.y<-.1||b.x+b.w>v.w+.1||b.y+b.h>v.h+.1||b.w<23.99||b.h<23.99)fault('bounds',id)
       if(!b.key&&!b.id)fault('identity')
       for(const p of items.slice(0,i)){
         const dx=Math.min(b.x+b.w,p.x+p.w)-Math.max(b.x,p.x)
         const dy=Math.min(b.y+b.h,p.y+p.h)-Math.max(b.y,p.y)
         if(dx>1&&dy>1)fault('overlap',id,p.id||p.key,Math.round(dx),Math.round(dy))
       }
       if(b.w<limit.guideTargetsMinPx-.01||b.h<limit.guideTargetsMinPx-.01)small.push([name,width,id,b.w,b.h])
       targets.add(id.split(':')[0]);widgets++
    }
    if(a.guidedE(s)){
       for(const p of v.texts){
         const tw=a.widthOf(p.t,p.z,p.weight>=550,p.mono),x=p.x-(p.anchor==='middle'?tw/2:p.anchor==='end'?tw:0)
         if(p.t.includes('…'))labels.push([name,width,p.t])
         // Labels inside part illustrations and on the projected PCB have local coordinates.
         if(p.y>10&&(p.y>v.h+3||x< -4||x+tw>width+4))fault('label',p.t,Math.round(x),p.y)
       }
    }
    if(out&&[390,1440].includes(width))fs.writeFileSync(path.join(out,name+'-'+width+'.svg'),v.svg)
    if(width===1440||width===390)stats[width]={height:v.h,buttons:v.buttons.length}
    checks++
 }
 scenes.push(stats)
}
const doIt=(s,...commands)=>{for(const k of commands)a.action(s,k);return s}
const scene=(name,...ids)=>check(name,doIt(a.createE(),...ids))
for(let id of a.idsE){
   const s=doIt(a.createE(),'e-lab:'+id)
   check(id+'-start',s)
   check(id+'-review',doIt(s,'e-test'))
   check(id+'-pass',doIt(s,'e-set:2','e-trial:1','e-test'))
   for(const sub of ['input','compare','logic','moment']){
      check(id+'-'+sub,doIt(s,'e-menu:'+sub))
      a.action(s,'e-close')
   }
   check(id+'-limits',doIt(s,'e-menu:targets','e-apply-limits'))
   check(id+'-circuit',doIt(s,'e-tab:circuit','e-focus:gate','e-why'))
}
for(const page of ['studio','read','menu','make','notes','open','save','reset','help'])scene('menu-'+page,'e-menu:'+page)
for(const k of ['R','C','V'])scene('circuit-'+k,'e-tab:circuit','e-focus:'+k)
const b=doIt(a.createE(),'e-tab:build')
check('workshop',b)
for(const [name,...op] of [
   ['mini','e-board:mini','e-board:place'],['socket','e-board:map'],['assembled','e-board:assemble'],
   ['top','view:top','e-board:inspect'],['probes','e-board:probes'],['unplugged','e-board:probes','e-board:remove'],
   ['turned','yaw:-15','zoom:1.18']
])check('board-'+name,doIt(b,...op),[320,390,768,1024,1136,1440])
scene('faults','e-tab:repair')
for(const k of ['capacitance','contact','occupancy','short','performance','polarity','wiring']){
   const s=doIt(a.createE(),'e-tab:repair','e-fault:'+k)
   const test=(name)=>check('repair-'+k+'-'+name,s,[320,390,768,1024,1136,1440])
   test('initial');doIt(s,'e-reveal:guide');test('found')
   if(k==='capacitance'){
      doIt(s,'e-fix:0.1','e-recheck');test('retry')
   }
   doIt(s,k==='capacitance'?'e-fix:1':'e-fix:apply');test('edited')
   doIt(s,'e-recheck');test('finished')
   A.equal(a.currentE(s).issue.stage,'done')
}
const s=a.createE()
a.assignField(s,'memo','I thought a larger capacitor would make it turn on more quickly. It waited longer instead.')
check('notebook',doIt(s,'e-menu:notes','e-capture'))
check('workbook',a.load(JSON.stringify(a.exportE(s))))
check('source',a.load(fs.readFileSync(path.join(__dirname,'../../examples/passive.asc')),'passive.asc'))
check('transfer',doIt(s,'e-close','e-menu:studio','e-studio:copy','e-adopt'))
a.action(s,'e-close');a.action(s,'e-menu:open')
a.assignField(s,'source','D1 in out 1N4148')
a.handle(s,'e-open');A(s.alert)
check('open-error',s)
const j=doIt(a.createE(),'e-menu:bench')
const bench=(name,...steps)=>check('bench-'+name,doIt(j,...steps))
bench('plan')
bench('spares','e-menu:try-part','e-rank')
bench('unseen','e-close','e-btab:evidence')
bench('waiting','e-btab:scope')
bench('files','e-btab:files')
bench('ad2','e-bench:ad2')
bench('holes','e-bmap:holes')
bench('fail','e-btab:scope')
bench('inference','e-bench:hypothesis')
bench('gone','e-bench:edit')
bench('success','e-bench:fresh')
bench('after','e-btab:scope')
bench('gain','e-bmode:db','e-bench:details')
bench('phase','e-bmode:phase')
bench('loaded-files','e-btab:files')
bench('contact','e-bench:contact')
bench('fix','e-bench:edit','e-bench:fresh')
bench('brief','e-menu:make','e-plan')
bench('bands','e-band:2','e-plan')
bench('accepted','e-accept')
const result={checks,widgets,states:scenes.length,issues:issues.length,targets:[...targets].sort(),under44:[...new Set(small.map(t=>t[2].split(':')[0]))],shortLabels:[...new Set(labels.map(t=>t[2]))],scenes}
if(out)fs.writeFileSync(path.join(out,'findings.json'),JSON.stringify({issues,small,labels},null,2)+'\n')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/screens.json'),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({...result,scenes:undefined,targets:undefined,issues:issues.length,first:issues.slice(0,8)}))
if(issues.length||small.length)process.exitCode=1
