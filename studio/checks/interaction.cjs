'use strict'
// Exercise attach() and the delegated listeners in the shipped script.
// This stub records live announcements, it cannot assess visual layout.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const html=fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8')
const body=html.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
let presses=0,announcements=0
function session(hash,width){
 const listen={},on={},say={},files=[]
 const win={location:{hash},innerWidth:width,innerHeight:800,scrollTo(){},addEventListener:(k,v)=>on[k]=v}
 const doc={hidden:false,documentElement:{classList:{toggle(){}}},getElementById(id){return id==='announce'?say:{}}}
 const app={dataset:{},addEventListener:(k,v)=>listen[k]=v,querySelector(){return null},querySelectorAll(){return []}}
 const props={paint(){A.fail('Unexpected fallback to a different app')},exportLocal(f){files.push(f)}}
 const mounted=new Function('window','document','el','props','setTimeout','clearTimeout',body+
  '\nconst state=createF();openBG(state,"");return DockBG.attach(state,el,{querySelector:()=>({})},{},props)')(win,doc,app,props,()=>1,()=>{})
 A(mounted.redraw())
 function press(...ids){
    for(const id of ids){
       const controls=app.innerHTML.match(/<button\b[^>]*>/g)||[]
       A(controls.some(q=>q.includes('data-do="'+id+'"')&&!q.includes(' disabled')),'Missing button '+id)
       const b={dataset:{do:id}}
       listen.click({target:{closest:key=>key==='button[data-do]'?b:null,classList:{contains:()=>false}}})
       const bad=app.innerHTML.match(/dg-toast dg-warn.{0,360}|is not a function|\bNaN\b|undefined/)
       A(!bad,id+' produced '+bad?.[0].slice(-120))
       presses++
    }
 }
 function heard(pattern){
    A.match(say.textContent,pattern)
    announcements++
 }
 function type(field,value){listen.input({target:{dataset:{field},value}})}
 function orbitKey(key){
    let stopped=false
    mounted.key({key,target:{dataset:{orbit:''},hasAttribute:k=>k==='data-orbit'},preventDefault(){stopped=true}})
    A(stopped)
 }
 return {app,win,doc,on,press,heard,files,type,mounted,orbitKey}
}
for(const width of [390,1280]){
 const {press,heard,app,type}=session('#assembly',width)
 press('lab:tab:Assemble')
 heard(/6 pins left/)
 press('arrange:open','arrange:choose:1','arrange:space:3','arrange:focus:R1')
 A.match(app.innerHTML,/Minimum resistor spacing/)
 press('arrange:package:mrs25')
 A.match(app.innerHTML,/outside the listed diameter/)
 type('fitLead','0.49')
 press('arrange:focus:R1')
 A.match(app.innerHTML,/Both dimensions are within/)
 press('arrange:apply','lab:undo')
 press('lab:strip');heard(/Strip 5/);press('lab:strip')
 press('lab:place','lab:place','lab:strip','lab:stripPick:E7')
 heard(/C1.2 at E9. 3 pins left/)
 A.match(app.innerHTML,/class="sr-cell/)
 press('lab:strip')
 press('lights','close','lab:fill','lab:toggle','lab:probes')
 heard(/0 pins left/)
 press('lab:inspect')
 heard(/Simulated survey/)
 press('lab:tab:Tester','lab:select:C1.1','lab:measure')
 A.match(app.innerHTML,/100 nF/)
 press('lab:tab:Assemble','lab:select:C1.1','lab:remove')
 heard(/1 pin left/)
 press('lab:tab:Signals')
 A.doesNotMatch(app.innerHTML,/data-range="bench"/)
}
for(const width of [390,1280]){
 const {press,app,win,on,doc,type,heard}=session('',width)
 A.match(app.innerHTML,/hs-power lit[^>]*><i><\/i>Flag up/)
 press('table:overhead')
 A.match(app.innerHTML,/3D view/)
 press('table:overhead','table:wet')
 A.match(app.innerHTML,/Flag down/)
 press('table:wet','table:shade')
 A.match(app.innerHTML,/Flag down/)
 press('story:build','table:sideHole')
 A.match(app.innerHTML,/Next E9/)
 press('story:fault')
 A.match(app.innerHTML,/Poor contact/)
 press('table:pinReview')
 A.match(app.innerHTML,/Good contact/)
 press('story:device','table:studio')
 A.match(app.innerHTML,/sensor choices/)
 const route=h=>{win.location.hash='#'+h;on.hashchange()}
 route('assembly')
 press('lab:tab:Assemble','lab:place')
 route('draw');A.match(doc.title,/Draw a circuit/);heard(/Draw a circuit/)
 route('assembly');A.match(app.innerHTML,/1 \/ 6 leads/)
 route('start')
 type('idea','Build a motor driver for mains power')
 press('table:propose')
 A.match(app.innerHTML,/hs-try/)
 press('table:fan','table:propose')
 A.match(app.innerHTML,/fan/i)
 A.doesNotMatch(app.innerHTML,/hs-screen/)
 route('not-a-command');A.doesNotMatch(app.innerHTML,/hs-screen/)
}
for(const width of [390,1280]){
 const {press,app,doc,type,files}=session('#compare',width)
 A.match(doc.title,/Compare component values/)
 type('compareGoal','0.35');press('compare:fit')
 A.match(app.innerHTML,/Closest tested · 22 kΩ/)
 press('compare:separate')
 A.match(app.innerHTML,/Step at 1.45 ms/)
 press('compare:unpick')
 press('compare:mode:gain','compare:mode:phase','compare:mode:step','compare:export')
 A.equal(JSON.parse(files.at(-1).body).search.choices,25)
 press('compare:copy')
 A.match(app.innerHTML,/0 \/ 6 leads/)
 press('lab:fill','lab:inspect')
 A.match(app.innerHTML,/Reconstructed SPICE/)
 press('lab:viz:measured','lab:follow:C1.1')
 A.match(app.innerHTML,/class="dg-plan lb-map"/)
}
for(const width of [390,1280]){
 const why=session('#explain',width)
 A.match(why.app.innerHTML,/40 ms early/)
 why.press('follow:study','follow:prev','follow:back','follow:step','follow:next','follow:remaining','follow:report')
 A.equal(JSON.parse(why.files.at(-1).body).timeMs,2220)
 why.heard(/2220 milliseconds/)
 why.press('follow:part:0')
 A.match(why.app.innerHTML,/Schematic/)
 if(width===390){
    const phone=session('#design',width)
    A.match(phone.app.innerHTML,/sr-modes/)
    phone.press('views','view:wires')
    A.match(phone.app.innerHTML,/Wire/)
    phone.press('view:system','follow:miss','follow:prev')
    phone.heard(/820 milliseconds/)
 }
 const probe=session('#digital',width)
 probe.press('events:later','events:seek')
 A.doesNotMatch(probe.app.innerHTML,/lg-dialog/)
 A.match(probe.app.innerHTML,/Simulate/)
 probe.press('follow:open','follow:sample')
 A.match(probe.app.innerHTML,/Why at 2220 ms/)
 const {press,app,files}=session('#digital',width)
 A.match(app.innerHTML,/3 distinct mismatches/)
 press('events:mark','events:next','events:zoom:1','events:report')
 A.equal(JSON.parse(files.at(-1).body).differentTicks,90)
 press('events:serial')
 A.match(app.innerHTML,/<pre>BenchGuide/)
 press('events:project','events:pin')
 A.match(app.innerHTML,/Logic goal 1/)
}
for(const width of [320,390,1280]){
 const pocket=session('#mini',width)
 A.match(pocket.app.innerHTML,/170-point mini breadboard/)
 pocket.press('orbit:closeup')
 pocket.orbitKey('ArrowDown');pocket.heard(/R1.1 at C1/)
 A.match(pocket.app.innerHTML,/data-do="orbit:place:C1"/)
 pocket.press('orbit:place:C1','lab:undo','orbit:home')
 pocket.press('lab:toggle','arrange:open','arrange:choose:2','arrange:package:mrs25','arrange:room')
 pocket.heard(/Shortest resistor span/)
 pocket.press('close','lab:place','arrange:open','close','lab:surface')
 A.match(pocket.app.innerHTML,/Hole lights/)
 pocket.press('lab:surface')
 A.doesNotMatch(pocket.app.innerHTML,/Hole lights/)
 const pulse=session('#pulse',width)
 A.match(pulse.doc.title,/How long is long enough/)
 pulse.press('pulse:short')
 pulse.heard(/150 ms.*off/)
 A.match(pulse.app.innerHTML,/8 of 16/)
 pulse.press('pulse:test','pulse:delay')
 A.match(pulse.app.innerHTML,/160 ms/)
 const other=session('#pulse',width)
 other.press('pulse:edge','pulse:export')
 A.match(other.files[0].body,/time_ms/)
 other.press('pulse:lane:1','pulse:build')
 A.match(other.doc.title,/input B/)
 A.match(other.app.innerHTML,/C1[.]1/)
 const split=session('#parallel',width)
 A.match(split.doc.title,/One trace, two circuits/)
 split.press('split:share:0')
 A.match(split.app.innerHTML,/One capacitor fits/)
 split.press('split:share:100','split:omit','split:export')
 A.equal(JSON.parse(split.files.at(-1).body).omit,true)
 split.press('split:omit','split:pin','lab:tab:Signals','split:open','close','lab:edited')
 A.doesNotMatch(split.app.innerHTML,/data-do="split:open"/)
 const bench=session('#ad2',width)
 bench.press('capture:open','capture:pick:2','capture:plot:phase')
 bench.heard(/Phase[.] 10 Hz.*this record/)
 bench.press('capture:open','capture:pin:C1.1')
 bench.heard(/C1[.]1 at C7[.] Group N7/)
 bench.press('lab:strip')
 A.match(bench.app.innerHTML,/Strip 7/)
 bench.press('lab:tab:Signals','lab:edited')
 A.doesNotMatch(bench.app.innerHTML,/data-do="capture:open"/)
 bench.press('lab:newscan','capture:open','capture:pick:0')
 A.match(bench.app.innerHTML,/DC model/)
}
for(const width of [320,390,1280]){
 const mystery=session('#diagnose',width)
 mystery.press('fx:next')
 mystery.heard(/Check C1 separately/)
 mystery.press('fx:next','fx:try:0')
 mystery.heard(/signal is back/)
 mystery.press('fx:challenge:0','fx:swap','fx:export','fx:back')
 A(JSON.parse(mystery.files.at(-1).body).alternative.after)
 mystery.press('fx:export')
 A(JSON.parse(mystery.files.at(-1).body).repair.pass)
 mystery.press('fx:again','fx:skip','fx:restore','close')
 const notes=session('#assembly',width)
 notes.press('fx:open','fx:list')
 notes.type('fxNotes','ac,out,100,-6,-58')
 notes.press('fx:read','fx:edit','fx:list')
 notes.type('fxNotes','ac,out,100,-6,-58\npart,R1,10k')
 notes.press('fx:read')
 notes.heard(/C1 is the only match/)
 notes.press('fx:locate:0')
 A.match(notes.app.innerHTML,/C1[.]1/)
}
console.log(JSON.stringify({presses,announcements,widths:[320,390,1280],physical:false}))
