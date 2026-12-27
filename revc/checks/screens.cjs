const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {initial,handle,renderScreen,widthOf,exportData}=require('./runtime.cjs')
const dir=process.argv[2]
if(dir)fs.mkdirSync(dir,{recursive:true})
const panels=[],issues=[],ids=new Set()
let scenes=0
function check(s,key,w){
 scenes++
 const frame=renderScreen(s,w,true)
 assert(!/(NaN|undefined|Infinity)/.test(frame.svg),key+' invalid SVG')
 for(const b of frame.buttons){
  ids.add(b.id.split(':')[0])
  if(b.x<0||b.y<0||b.x+b.w>w+.1||b.y+b.h>frame.h+.1)issues.push([key,w,'outside',b])
 }
 for(const [i,a] of frame.buttons.entries())for(const b of frame.buttons.slice(0,i)){
   let dw=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)
   let dh=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)
   if(dw>2&&dh>2)issues.push([key,w,'overlap',a.id,b.id,Math.round(dw),Math.round(dh)])
 }
 if(dir&&[390,1360].includes(w)){
    fs.writeFileSync(path.join(dir,key+'-'+w+'.svg'),frame.svg)
    panels.push({key,w,h:frame.h,svg:frame.svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')})
 }
 return frame
}
function capture(key,s){
 for(const w of [320,360,390,440,540,620,768,900,987,988,1024,1120,1200,1360,1520])check(s,key,w)
}
const act=(s,...ids)=>{for(const id of ids){handle(s,id);assert.equal(s.alert,'',id+' '+s.alert)}return s}
let s=initial()
capture('01-assembly',s)
capture('02-next-lead',act(s,'place'))
capture('03-capacitor',act(s,'place'))
capture('04-source',act(s,'place','place'))
capture('05-complete',act(s,'place','place'))
capture('06-healthy',act(s,'inspect'))
capture('07-probes',act(s,'probes'))
capture('08-actual',act(s,'probes','schema:actual'))
capture('09-cases',act(s,'examples'))
capture('10-mismatch',act(s,'examples-pick:capacitance'))
capture('11-magnitude',act(s,'mode:db'))
capture('12-phase',act(s,'mode:phase'))
capture('13-repair',act(s,'repair','choose:1'))
capture('14-recheck',act(s,'fix'))
capture('15-verified',act(s,'inspect'))
capture('16-history',act(s,'nav:history'))
capture('17-tune',act(s,'nav:tune'))
capture('18-device',act(s,'device'))
capture('19-import',act(s,'import','sample'))
capture('20-tester',act(s,'nav:tester'))
capture('21-refusal',act(s,'test:3'))
capture('22-circuits',act(s,'projects'))
capture('23-active',act(s,'projects-pick:active','examples-pick:contact'))
capture('24-multistage',act(s,'projects-pick:multistage','examples-pick:polarity'))
capture('25-inductor',act(s,'projects-pick:inductor','examples-pick:performance'))
capture('26-jumpers',act(s,'projects-pick:fanout','examples-pick:healthy'))
capture('27-knowledge',act(s,'level'))
capture('28-technical',act(s,'level-pick:technical','projects-pick:passive'))
capture('29-conflict',act(s,'place','socket:E5'))
capture('30-short',act(s,'examples-pick:short'))
capture('31-open',act(s,'examples-pick:occupancy'))
capture('32-wiring',act(s,'examples-pick:wiring'))
capture('33-wire-repair',act(s,'repair'))
capture('34-compact',act(s,'reset','layout'))
s.draft='X1 a b model';handle(s,'import');handle(s,'load');capture('35-invalid',s)
act(s,'cancel','tour:start');capture('36-tour-start',s)
for(let j=0;j<6;j++)act(s,'tour:next')
capture('37-tour-fault',s)
act(s,'tour:next');capture('38-tour-removed',s)
act(s,'tour:next','tour:next');capture('39-tour-verified',s)
assert.equal(s.tourWork.trace.accepted,true)
act(s,'nav:tester','test:0');capture('40-resistor',s)
act(s,'test:2');capture('41-inductor',s)
act(s,'test:4');capture('42-masked',s)
act(s,'nav:bench','examples-pick:capacitance','repair','choose:10','fix','inspect');capture('43-failed-repair',s)
act(s,'reset','socket:B11');capture('44-adaptive',s)
act(s,'lesson');capture('45-lesson',s)
act(s,'cancel','device');capture('46-guide',s)
act(s,'cancel','examples-pick:short');capture('47-bridge',s)
act(s,'nav:tester','test:1');capture('48-try-value',s)
capture('49-in-place',act(s,'nav:bench','examples-pick:capacitance','board-test'))
capture('50-in-place-resistor',act(s,'next-passive'))
capture('51-in-place-no-contact',act(s,'nav:bench','examples-pick:contact','board-test'))
capture('52-in-place-active',act(s,'nav:bench','projects-pick:active','examples-pick:healthy','board-test'))
capture('53-two-stage',act(s,'nav:bench','projects-pick:multistage','examples-pick:healthy','part:C1','board-test'))
capture('54-uncertain',act(s,'next-passive'))
const api=require('./runtime.cjs'),watch=new api.Watch()
s=initial();s.live=true;s.asBuilt=true;s.w.readOnly=true
const tour=api.KIT.tour
for(const f of tour.frames[0])api.takeFrame(s,watch,f,f.ms)
capture('55-tag-only',s)
for(const f of tour.frames[6])api.takeFrame(s,watch,f,f.ms)
s.fileMonitor=true;s.w.labelCheck=true
api.applyContact(s,watch,{format:'BenchGuide-C-contact',boardSeq:watch.lastSeq,boardRevision:watch.revision,found:watch.stable.found,profile:'contact',cold:true,discharged:true,isolation:true,zeroChecked:true,contacts:tour.bad.contacts},watch.lastAt)
capture('56-station-fault',s)
s=initial();s.draft=fs.readFileSync('revc/examples/saved-station.json','utf8')
capture('57-archived-contact',act(s,'load'))
s=initial();s.draft=fs.readFileSync('revc/examples/mirror.asc','utf8')
capture('58-mirrored-import',act(s,'load'))
capture('59-nonpolar',act(s,'place','place'))
capture('60-ac-practice',act(s,'place','place','place','place','inspect'))
if(dir){
 for(const width of [1360,390]){
   let all=panels.filter(q=>q.w===width)
   const cols=width===1360?2:4,rows=width===1360?2:1
   for(let i=0;i<all.length;i+=cols*rows){
     let subset=all.slice(i,i+cols*rows)
     const scale=width===1360?.57:.71,H=Math.ceil((Math.max(...subset.map(p=>p.h))+44)*scale)
     const W=width*scale+8
     let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.ceil(W*cols)+'" height="'+Math.ceil(H*rows)+'"><rect width="100%" height="100%" fill="#294344"/>'
     subset.forEach(({key,svg:body},j)=>svg+='<g transform="translate('+(4+W*(j%cols))+' '+(H*Math.floor(j/cols)+23)+') scale('+scale+')"><text x="4" y="-9" font-family="Helvetica" font-size="18" fill="white">'+key+'</text>'+body+'</g>')
     fs.writeFileSync(path.join(dir,'sheet'+width+'-'+(1+i/(cols*rows))+'.svg'),svg+'</svg>')
   }
 }
 fs.writeFileSync(path.join(dir,'issues.json'),JSON.stringify(issues,null,1))
}
console.log('Scene count',scenes,'actions',ids.size,'layout findings',issues.length)
console.log(JSON.stringify(issues.slice(0,9)));assert.equal(issues.length,0)
