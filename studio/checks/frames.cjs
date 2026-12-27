'use strict'
// Exact screen functions from the shipped HTML. Does not create a screenshot
// archive. Pass --save name width height to inspect an individual SVG on stdout.
const a=require('../api.cjs'),assert=require('node:assert/strict')
const sessions={
 pcb:[],device:['bg:tab:device'],circuit:['bg:tab:circuit'],build:['bg:tab:build'],code:['bg:tab:code'],review:['bg:tab:test'],
 timing:['bg:fit','bg:stress'],targetPin:['bg:part:C2','bg:tab:build','bg:plan:holes'],proposal:['bg:fit'],retest:['bg:fit','bg:keep'],copper:['bg:mode:copper'],back:['bg:mode:back'],case:['bg:mode:case'],frequency:['bg:panel:effect'],move:['bg:panel:layout'],
 explain:['bg:learn'],exploded:['bg:mode:exploded'],capacitor:['bg:part:C2'],header:['bg:part:J3'],changed:['f-ohms:1'],
 logic:['bg:trace:logic','bg:window'],open:['f-page:open'],rule:['f-page:rule'],practice:['f-page:practice'],help:['f-page:help'],
 new:['f-page:new'],save:['f-page:files'],repair:['f-page:debug'],bench:['f-page:lab'],records:['f-page:records'],
}
function start(name,id='fern'){
 assert(Object.hasOwn(sessions,name))
 const s=a.start(id)
 for(const action of sessions[name])a.action(s,action)
 return s
}
const sizes=[[320,640],[360,780],[390,844],[435,940],[480,750],[580,840],[737,800],[817,650],[818,660],[900,640],[1024,768],[1060,670],[1152,740],[1280,720],[1366,768],[1440,900],[1920,1080]]
function check(){
 let count=0,buttons=0,fields=0,min=100
 const failures=new Map()
 function flag(note){failures.set(note,(failures.get(note)||0)+1)}
 const stats={}
 for(const [name,actions] of Object.entries(sessions)){
    const s=start(name)
    for(const [w,h] of sizes){
       const v=a.render(s,w,h)
       count++;buttons+=v.buttons.length;fields+=v.fields.length
       const loc=name+' '+w
       assert(!/NaN|[+-]?Infinity|="undefined"/.test(v.svg.replace(/;base64,[^"']+/g,'')),loc)
       const boxes=[...v.buttons,...v.fields]
       const current=s.e.product.page==='bench'
       if(name==='pcb'&&w>=1060&&h>=720)assert(v.h<=h,'Scope must fit at '+w+' by '+h+' ('+v.h+')')
       for(const [i,b] of boxes.entries()){
          const key=b.id||b.key
          if(!b.label||b.x<-.1||b.y<-.1||b.x+b.w>v.w+.5||b.y+b.h>v.h+.55||b.w<=0||b.h<=0)flag(name+' out of view '+key+' @'+w)
          if(!current)continue
          min=Math.min(min,b.h,b.w)
          if(b.w<24||b.h<24)flag(name+' too small '+key+' @'+w)
          for(const c of boxes.slice(i+1)){
             const dx=Math.min(b.x+b.w,c.x+c.w)-Math.max(b.x,c.x),dy=Math.min(b.y+b.h,c.y+c.h)-Math.max(b.y,c.y)
             if(dx>1.01&&dy>1.01)flag(name+' overlap '+key+' '+(c.id||c.key)+' @'+w)
          }
       }
       if(current)for(const text of v.texts){
          const tw=a.widthOf(text.t,text.z,text.weight>500),left=text.x-(text.anchor==='end'?tw:text.anchor==='middle'?tw/2:0)
          if(left< -3||left+tw>w+3||text.y<0||text.y>v.h+1)flag(name+' label '+text.t.slice(0,18)+' @'+w)
       }
       if(!stats[name])stats[name]=[v.h]
       if(w===1440)stats[name].push(v.h)
    }
 }
 if(failures.size){
    console.error('Layout failures',failures.size,Array.from(failures.keys()).slice(0,25))
    process.exitCode=1
 }else console.log(JSON.stringify({count,buttons,fields,minTouch:min,widths:sizes.map(v=>v[0])}))
}
if(require.main===module){
 if(process.argv[2]==='--save')process.stdout.write(a.render(start(process.argv[3],process.argv[6]),+process.argv[4],+process.argv[5]).svg)
 else check()
}
module.exports={start,sessions}
