'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const report={fixture:'Local simulation. Run from the same sample inputs and tolerance settings as the checked revision.',examples:[],samples:0,starterCases:0,failures:0,exportRows:0}
for(let [id] of a.presetsF.concat([['zero'],['slow'],['small']])){
 const special=['zero','slow','small'].includes(id)
 const s=a.createF(special?'fern':id),f=s.e.product
 if(special){
    const d=a.copyF(f.d)
    if(id==='zero')d.wait=0
    if(id==='slow'){d.lanes[1].r=100000;d.lanes[1].c=47000}
    if(id==='small'){d.lanes[0].r=1000;d.lanes[0].c=1;d.wait=110}
    a.modelChangeF(f,d,'Test '+id)
 }
 a.action(s,'f-test')
 const results=f.checked.logic
 const first=results.first
 a.action(s,'f-cases:first')
 if(first)A.deepEqual(a.selectedCaseF(f).row,first)
 else A(!a.selectedCaseF(f).row.problem)
 const seen=new Set()
 let sampleCount=0
 for(let j=0;j<results.total;j++){
    const key=f.example
    A(!seen.has(key));seen.add(key)
    const {rows,row,corner,fired,met,width}=a.selectedCaseF(f)
    A.equal(results.cases[key],row)
    A.equal(fired,row.first)
    A.equal((row.burst?f.d.noise:f.d.deadline+300),width)
    const asserted=rows.find(r=>r.on)
    if(asserted){
       A.equal(asserted.ms,row.first)
       A.equal(asserted.held,f.d.wait)
       A.equal(met+f.d.wait,row.first)
       const off=rows.find(r=>r.ms>asserted.ms&&!r.on)
       A.equal(off?off.ms-width:null,row.off)
    }else A.equal(row.off,null)
    for(let i=0;i<rows.length;i++){
       A.equal(rows[i].ms,(i+1)*10)
       for(let [channel,l] of f.d.lanes.entries())A.equal(rows[i].drive[channel],a.sourceF(l,rows[i].ms<=width&&!!(row.mask&(1<<channel))))
    }
    if(row.problem)report.failures++
    else A.equal(!!asserted,row.want)
    for(const event of ['met','end','on','off']){
       const at={met,end:width,on:fired,off:row.off==null?null:row.off+width}[event]
       if(at!=null){
          a.action(s,'f-event:'+event)
          A.equal(rows[f.sample].ms,at)
       }
    }
    const download=a.action(s,'f-case-save')
    const points=download.body.trim().split('\n').slice(1)
    A.equal(points.length,rows.length)
    A(points.every((line,i)=>{const record=line.split(',');return +record[0]===rows[i].ms&&+record.at(-1)===+rows[i].on&&+record.at(-2)===rows[i].held}))
    report.exportRows+=points.length
    sampleCount+=rows.length
    a.action(s,'f-near:next')
 }
 A.equal(seen.size,results.total)
 report.samples+=sampleCount
 if(!special)report.starterCases+=seen.size
 report.examples.push({id,cases:seen.size,failed:results.problems,samples:sampleCount})
 for(let n of [320,390,768,1440]){
    const v=a.renderScreen(s,n,true),chart=v.buttons.find(k=>k.id==='cursor')
    A(chart)
    const move=(p)=>a.action(s,'cursor',a.pointCommand(s,'cursor',chart.x+p*chart.w,chart.y+15))
    move(0);A.equal(f.sample,0)
    move(1);A.equal(f.sample,a.selectedCaseF(f).rows.length-1)
    A(a.keyMove(s,'cursor','Home'));A.equal(f.sample,0)
    A(a.keyMove(s,'cursor','ArrowRight'));A.equal(f.sample,1)
    A.match(a.renderA11y(s,v),/Simulated sample/)
 }
 a.action(s,'f-case:burst')
 A(a.selectedCaseF(f).row.burst)
 a.action(s,'f-case:steady')
 A(!a.selectedCaseF(f).row.burst)
 a.action(s,'f-case:corner:prev')
 a.action(s,'f-case:corner:next')
 a.action(s,'f-case:mask:1')
 A.equal(a.selectedCaseF(f).row.mask,1)
 a.action(s,'f-page:rule');a.action(s,'f-wait:1')
 A(!a.checkedF(f))
 a.handle(s,'f-case-save')
 A.match(s.alert,/Run the tests/)
}
A.equal(report.starterCases,448)
A(report.failures>0&&report.samples===report.exportRows)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/replayed-cases.json'),JSON.stringify(report,null,2)+'\n')
console.log('Replayed',report.starterCases,'starter cases plus three independent edits with',report.failures,'failing cases and',report.exportRows,'CSV rows in total.')

