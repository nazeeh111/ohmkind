const fs=require('node:fs'),A=require('node:assert/strict'),path=require('node:path')
const a=require('./runtime.cjs'),out=process.argv[2]
if(out)fs.mkdirSync(out,{recursive:true})
const issues=[],targets=new Set(),scenes=[],narrow=[320,390,650,768,1024,1360],wide=[320,349,360,390,430,530,610,700,768,899,969,970,1024,1130,1180,1360,1640]
let total=0,widgets=0,smallTargets=0
function check(s,key,widths=narrow){
 let start=performance.now(),n=0
 for(let width of widths){
    const view=a.renderScreen(s,width,true),els=[...view.buttons,...view.fields]
    const report=(...what)=>issues.push([key,width,...what])
    if(/(NaN|undefined|Infinity)/.test(view.svg))report('nonfinite')
    for(let [i,z] of els.entries()){
       const name=z.id||'field-'+z.key
       if(!z.label||z.x<-.1||z.y<-.1||z.x+z.w>width+.1||z.y+z.h>view.h+.1||z.w<23.999||z.h<23.999)report('bounds',name,z.x,z.y,z.w,z.h)
       for(let b of els.slice(0,i)){
         let dx=Math.min(z.x+z.w,b.x+b.w)-Math.max(z.x,b.x)
         let dy=Math.min(z.y+z.h,b.y+b.h)-Math.max(z.y,b.y)
         if(dx>1&&dy>1)report('overlap',name,b.id||b.key,Math.round(dx),Math.round(dy))
       }
       if(z.w<23.999||z.h<23.999)smallTargets++
       targets.add(name.split(':')[0]);widgets++
    }
    const readable=a.renderA11y(s,view)
    if(!readable.includes('<h1')||/<script|javascript:/i.test(readable))report('text')
    if(out&&[390,1360].includes(width))fs.writeFileSync(path.join(out,key+'-'+width+'.svg'),view.svg)
    total++;n++
 }
 scenes.push({key,n,ms:+(performance.now()-start).toFixed(2)})
}
function apply(s,...ids){
 for(let id of ids){a.handle(s,id);A(!s.alert,id+' '+s.alert)}
 return s
}
for(let id of ['studio',...Object.keys(a.sectionsD)]){
 let s=a.initial()
 if(id==='draw')apply(s,'draw-example')
 else apply(s,'go:'+id)
 check(s,id,wide)
}
const scene=(key,...ids)=>check(apply(a.initial(),...ids),key)
for(let k of ['contact','wiring','capacitance','occupancy','performance','polarity','short','healthy'])scene('finding-'+k,'fault:'+k)
scene('repair','fault:capacitance','repair','replace:1')
scene('history2','fault:contact','repair','repair-do','inspect','go:history')
scene('camera-demo','go:camera','camera-demo')
scene('scene-tall','go:build','assemble','view:explode')
scene('scene-flat','go:build','assemble','view:top')
scene('scene-zoom','go:build','assemble','zoom:1.18','zoom:1.18')
scene('scene-probes','go:build','assemble','probes')
scene('case-study','go:challenge','clue:0','clue:1','clue:2','clue:3')
scene('occluded','go:sweep','sample-sweep:4')
scene('installed','fault:capacitance','measure')
scene('seen','fault:contact','go:evidence')
scene('smaller','go:goals','goal-type:divider')
scene('weather','go:program','program:motor')
scene('servo','go:program','program:servo')
scene('loading-stress','go:loading','extra-pf:1')
scene('loading-bad','go:loading','extra-pf:10','taps:3','source-ohms:1000000','load-mode:db')
scene('book-feedback','go:notebook','book:add','go:systems','sys-search','sys-apply','go:notebook','book-chart:system')
scene('book-remove','go:notebook','book:add','book:remove')
scene('book-disabled','kit:highpass','go:notebook','book:add','book-chart:system')
scene('book-step','go:notebook','book:add','go:studio','part:C1','go:notebook','book-chart:step')
scene('saved','kit:bridge','kit:passive','go:projects')
for(let i=0;i<6;i++)scene('lesson-'+i,'go:learn','lesson:'+i,'answer:1')
for(let i of [1,4,6,7,8,9]){
 const s=apply(a.initial(),'go:tour');s.eventStep=i;check(s,'tour-'+i)
}
for(const system of ['heat','sun','tank']){
 scene('systems-'+system,'go:systems','plant:'+system,'sys-search')
 scene('fault-'+system,'go:systems','plant:'+system,'disturbance:stuck')
}
for(const record of ['sdk','contact','repair','survey'])scene('record-'+record,'go:recordings','recording:'+record)
scene('station-failed','go:station','station-step:0')
scene('station-edit','go:station','station-step:1')
scene('station-fixed','go:station','station-step:2')
scene('mark-four','go:markings','mark-mode:four')
scene('mark-five','go:markings','mark-mode:five')
scene('mark-chip','go:markings','mark-mode:chip')
scene('first','first-start')
scene('firstA','first-start','first:slower')
scene('firstB','first-start','first:slower','first:restore')
scene('firstC','first-start','first:slower','first:restore','first:place','first:inspect','first:inject')
scene('firstD','first-start','first:slower','first:restore','first:place','first:inspect','first:inject','first:measure')
scene('serial','go:logic','decode')
scene('logic-lane','go:logic','lane:2','logic-zoom:4')
scene('unlabelled','match-demo')
scene('mini','go:build','surface:mini','assemble')
scene('mini-front','go:build','surface:mini','assemble','view:top')
scene('position-twin','go:camera','camera-demo','confirm-lead','camera-twin')
scene('tighter','go:spec','spec-mode:lowpass','spec-band:2','spec-run')
scene('goal-adopted','go:goals','use-proposal')
scene('control-on','go:systems','sys-search','sys-apply')
scene('controller-source','kit:multistage','go:probes')
scene('mini-hardware','go:build','surface:mini','go:hardware')
scene('trace-lesson','kit:multistage','go:lab')
for(let [k] of a.KITLIST){
 const s=apply(a.initial(),'kit:'+k)
 check(s,'studio-'+k);apply(s,'go:build','assemble');check(s,'built-'+k)
 apply(s,'inspect');check(s,'checked-'+k)
}
console.log(JSON.stringify({total,states:scenes.length,widgets,issues:issues.length,targets:[...targets].sort()}))
if(issues.length){console.error(JSON.stringify(issues.slice(0,70)));process.exitCode=1}
else fs.writeFileSync(path.join(__dirname,'../data/screen-check.json'),JSON.stringify({total,widgets,smallTargets,targets:[...targets].sort(),scenes},null,2)+'\n')
