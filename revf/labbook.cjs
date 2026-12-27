'use strict'
// A portable prediction exercise. All feedback works via native form controls.
// Build the figures and answer numbers from the bundled simulator and checked examples.
const a=require('./index.cjs'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const file=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const slug=process.argv[2]||path.join(__dirname,'../Ohmkind-Lab.html')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const app=a.createF(),f=app.e.product
a.action(app,'f-hot:0')
const rows=a.traceForF(f)
const [input,met,fire]=a.firstTimingF(rows).map(p=>rows[p.at].ms)
A.deepEqual([input,met,fire],[510,520,670])
const frame=new a.Canvas(800)
a.sceneF(frame,f.d,rows[150],0,0,800,380)
const photo=frame.svg(380,true).replace('<svg ','<svg role="img" aria-label="A soil sensor beside a raised orange flag. The illustrated soil reads two percent." ')
const record=name=>JSON.parse(file('../reve/examples/'+name+'.json')).raw.capture.samples
const before=record('before'),after=record('after')
A.equal(before.dc[0],after.dc[0])
A(before.step[19]<.1&&after.step[19]>.6)
const loose=a.createF()
for(let id of ['f-page:lab','f-page:records','f-series:contact'])a.action(loose,id)
const pre=a.recordSourceF(loose).w
A.equal(pre.report.graph.leads['R1.1'],'B5')
A.equal(pre.report.graph.status['R1.1'].state,'poor')
const old=pre.report.graph.status['R1.1'].r
for(let id of ['f-survey:edit','f-survey:fresh'])a.action(loose,id)
const fixed=a.recordSourceF(loose).w
A.equal(fixed.report.graph.status['R1.1'].state,'good')
A(a.benchFactsE(fixed).accepted)
const clean=fixed.report.graph.status['R1.1'].r
const probe=a.probeStudyF(100000,0,10000,1,1)
A(!probe.withinRaw&&probe.withinBudget)
const choices=a.exampleChoicesF(f.d,[0,1,1,0])
A.equal(choices.compatible.length,0)
const teal='#0d594e',copper='#a64923',pale='#d2dfd6'
const svg=(label,body)=>'<svg viewBox="0 0 584 272" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(label)+'"><rect width="584" height="272" rx="20" fill="#edf2ea"/>'+body+'</svg>'
const line=(x,y,u,v,ink=pale,weight=1,dash='')=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" fill="none" stroke="'+ink+'" stroke-width="'+weight+'" stroke-dasharray="'+dash+'" stroke-linecap="round"/>'
const label=(x,y,t,size=17,ink=teal,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-family="Helvetica Neue,Arial,sans-serif" font-weight="600" fill="'+ink+'" font-size="'+size+'">'+esc(t)+'</text>'
const dot=(x,y,r,fill,edge='none',b=0)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+edge+'" stroke-width="'+b+'"/>'
const round=(x,y,w,h,col,r=6)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+col+'"/>'
function responses(){
 let s=''
 for(let j=0;j<5;j++){
    const y=221-j*44
    s+=line(65,y,553,y)
    if(!(j%2))s+=label(51,y+5,(j/4).toString(),16,teal,'end')
 }
 for(let i of [0,19,39,59]){
    const x=65+488*i/59
    s+=line(x,45,x,221,i===19?'#92a497':pale,i===19?2:1,i===19?'6 5':'')
    s+=label(x,248,i===0?'50 µs':(i+1)/20+' ms',16)
 }
 for(let [nums,c,dash] of [[before.step,copper,'6 6'],[after.step,teal,'']]){
    const pts=nums.map((n,i)=>(65+488*i/59).toFixed(1)+','+(221-n*176).toFixed(1))
    s+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+c+'" stroke-width="3.6" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'
    s+=dot(65+488*19/59,221-nums[19]*176,6,'#fffdf7',c,3)
 }
 s+=label(68,29,'Voltage',16,teal,'start')+line(319,23,345,23,copper,3,'6 5')+label(356,29,'Before',16,copper,'start')
 s+=line(447,23,473,23,teal,3)+label(484,29,'After',16,teal,'start')
 return svg('Two simulated steps. The repaired trace rises faster. Both circuits settle near one volt.',s)
}
function contacts(){
 let s=''
 for(let row=0;row<=1;row++){
    let y=61+row*111,c=row?teal:copper
    s+=round(31,y-35,255,100,'#fffef8',12)+label(34,y+2,'',12)
    for(let i=0;i<5;i++){
       const u=62+47*i
       s+=label(u,y-5,'ABCDE'[i]+'5',15,i===1?c:'#586861')
       s+=dot(u,y+24,13,'#e0e7dd')+dot(u,y+24,7,'#344740')
    }
    s+=dot(109,y+24,15,'none',c,3)+line(109,y+24,109,y+46,'#a98345',5)+line(109,y+46,217,y+46,'#a98345',5)
    s+=label(318,y+4,row?'After reseating':'Before the edit',17,c,'start')
    s+=label(317,y+41,row?Math.round(clean*1000)+' mΩ':old.toFixed(1)+' Ω',32,c,'start')
 }
 return svg('A lead occupies B5 in both records. Only the contact reading changes.',s)
}
function margin(){
 let scene=''
 const x=n=>184+n*54
 for(let [j,text,val] of [[0,'Receiver',Math.abs(probe.raw.phase)],[1,'Loaded node',Math.abs(probe.tap.phase)],[2,'With allowance',probe.bound.phase]]){
    const y=67+66*j,c=val>5?copper:teal
    scene+=label(163,y+6,text,17,teal,'end')+round(184,y-7,293,14,'#d3dfd7')+round(184,y-7,val*54,14,c)
    scene+=label(557,y+5,val.toFixed(3)+'°',16,c,'end')
 }
 scene+=line(x(5),37,x(5),223,copper,2,'4 5')+label(x(5),26,'5° limit',16,copper)
 scene+=label(184,249,'0°',15,teal,'start')+label(351,249,'Phase error',16)
 return svg('The raw signal misses the five-degree goal. A proposed comparison may put it inside.',scene)
}
function rules(){
 let s=''
 for(let [i,name] of ['Dry','Damp'].entries()){
    s+=label(139,120+86*i,name,21,teal,'end')
    for(let [j,light] of ['Dark','Bright'].entries()){
       const x=172+185*j,y=74+i*86,on=i!==j
       if(!i)s+=label(x+86,50,light,19)
       s+=round(x,y,171,70,on?teal:'#d9e3d9',12)+label(x+85,y+44,on?'Flag up':'Down',23,on?'white':teal)
    }
 }
 return svg('Desired behavior. Up on dry bright days and damp dark nights, down in the other two cases.',s)
}
const shadowState=a.createF()
for(const id of ['f-hot:0','f-mark:1','f-try','f-alt:duration:10'])a.action(shadowState,id)
const shadow=a.experimentF(shadowState.e.product)
const [resetAt,startsAt,onAt]=a.trialStepsF(shadow).map(e=>shadow.rows[e[0]].ms)
A.deepEqual([resetAt,startsAt,onAt],[540,640,790])
const trial=a.leadStudyF(1,10000)
A.equal(trial.reason,'masked')
const nodeLoss=Math.abs(trial.node.phase).toFixed(3),readingLoss=Math.abs(trial.lead.phase).toFixed(3)
function shade(){
 const X=ms=>50+(ms-460)*1.43,Y=v=>180-v*180
 let parts=round(X(met),37,143,161,'#dae5f6',3)
 for(let d of [0,.35,.63])parts+=line(51,Y(d),532,Y(d),d===.35?copper:pale,1.6,'5 6')
 const pts=shadow.other.filter(t=>t.ms>=460&&t.ms<=800).map(t=>X(t.ms).toFixed(1)+','+Y(t.volts[1]).toFixed(2)).join(' ')
 parts+='<polyline points="'+pts+'" fill="none" stroke="'+teal+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
 for(let t of [resetAt,startsAt]){
    const j=t/10-1,u=X(t),v=Y(shadow.other[j].volts[1])
    parts+=line(u,v,u,210,teal,1.7,'4 5')+dot(u,v,6,'#fffdf7',teal,3)+label(u,236,t+' ms',18)
 }
 parts+=label(X(met+50),27,'100 ms of shade',16)+label(531,48,'Light signal',17,teal,'end')
 parts+=label(533,109,'Light threshold',15,copper,'end')+label(535,236,'800 ms',16,teal,'end')
 return svg('The rule drops out at 540 ms and becomes true again at 640 ms. The wait must start again.',parts)
}
function masked(){
 let xs=''
 for(let [j,t,deg] of [[0,'At the circuit',+nodeLoss],[1,'New receiver',+readingLoss]]){
    const y=95+j*81,x=val=>162+val*52,shade=deg>5?copper:teal
    xs+=label(139,y+7,t,18,teal,'end')+round(162,y-9,312,18,'#d6e1d5')+round(162,y-9,deg*52,18,shade)
    xs+=dot(x(deg),y,9,'#fffefa',shade,3)+label(562,y+6,deg.toFixed(3)+'°',18,shade,'end')
 }
 xs+=line(422,51,422,219,copper,2,'4 5')+label(422,35,'5° limit',17,copper)+label(162,242,'0°',16,teal,'start')+label(474,242,'6°',16,teal,'end')
 return svg('The circuit itself shifts by '+nodeLoss+' degrees. At the receiver it looks like '+readingLoss+' degrees.',xs)
}
const pages=[
 {id:'timer',head:'The flag has to wait.',tab:'Timing',pic:photo,setup:'The first dry soil sample arrives at '+input+' ms. The filter crosses the threshold at '+met+' ms. The light is already bright enough. The rule requires 150 ms of steady conditions.',
 ask:'When does the controller ask for the flag?',options:['510 ms','660 ms','670 ms'],best:2,
 notes:['The input has changed, but the filtered value still needs time to cross.','Counting from the dry sample starts the clock 10 ms too soon.','The wait starts at the threshold. The flag itself takes extra time to rise.'],
 result:met+' + 150 = '+fire+' ms. Signal timing and mechanical motion are different observations.',do:'Choose Let soil dry, then Rule met. Open See inside and follow the timer.'},
 {id:'shadow',head:'A shadow lasts 100 ms.',tab:'Shadow',pic:shade(),setup:'The soil is dry. Just after 520 ms, a shadow reaches the light sensor. The rule stops being true at '+resetAt+' ms and becomes true again at '+startsAt+' ms. A full 150 ms of daylight is required.',
 ask:'When does the flag request begin now?',options:['670 ms','770 ms','790 ms'],best:2,
 notes:['That was the time without a shadow. The timer resets when the rule becomes false.','Adding the shadow length misses the time the filter takes to recover. Start at the green dot on the right.','The filter recovers at '+startsAt+' ms. The timer starts over from zero.'],
 result:startsAt+' + 150 = '+onAt+' ms. A 100 ms shadow delayed this request by '+(onAt-fire)+' ms.',do:'In Fern friend, choose Let soil dry, Rule met, then What if? Choose 100 ms with Light set to Dark. Step through the three events.'},
 {id:'response',head:'One volt hides a fault.',tab:'Response',pic:responses(),setup:'Two versions of a filter settle at the same voltage. One takes much longer to charge. Each point on the two traces comes from the supplied simulated AD2 records.',
 ask:'Which reading separates them?',options:['The final DC voltage','A step after 1 ms'],best:1,
 notes:['The final values agree. A capacitor can change the time to charge without changing the final voltage.','The dot on each curve marks the same instant. The gap is already large.'],
 result:'Before '+before.step[19].toFixed(3)+' V. After '+after.step[19].toFixed(3)+' V. A single curve cannot uniquely identify the bad component.',do:'Open BenchGuide, Compare bench records, AD2 demo. Compare the estimated curve with the samples.'},
 {id:'contact',head:'The lead never moved.',tab:'Contact',pic:contacts(),setup:'Both inspections show the resistor in hole B5. The simulator separately records the contact resistance. Its reported uncertainty is about 0.26 Ω in each record.',
 ask:'What did the first picture establish?',options:['The lead was visible','The lead was conducting well'],best:0,
 notes:['Yes. The separate contact test was needed to establish the electrical connection.','A visibly full hole can have a poor contact. The first resistance estimate was much higher.'],
 result:'The inspection changes from poor to good. The repair also needs fresh wiring, part and signal checks.',do:'Open the Contact demo. Replay the board edit, look for the expired readings and replay the fresh inspection.'},
 {id:'probe',head:'A probe changes the answer.',tab:'Loading',pic:margin(),setup:'In a model with a 100 kΩ source and a 10 kHz test, adding 1 pF is enough to cross the raw phase limit. The reference comparison has its own assumed 0.25° allowance.',
 ask:'Does the reference remove the physical load?',options:['Yes, the node is unchanged','No, it only corrects the reading'],best:1,
 notes:['The probe still draws charge from the node. A correction can remove shared instrument effects only.','The node is still disturbed. The raw error is also still outside the original calibration limit.'],
 result:'The modeled bound is '+probe.bound.phase.toFixed(3)+'°. This is a design study. No real probe has been qualified.',do:'Try Circuit, See how a probe affects it. Switch between 0 and 1 pF. Compare one strip with two.'},
 {id:'mask',head:'A better reading can mislead.',tab:'Receiver',pic:masked(),setup:'The new receiver adjusts its timing. In a stress example with 3.5 pF of extra capacitance and −40 ns of timing skew, the reading moves back below the 5° limit.',
 ask:'Should you accept this comparison?',options:['Yes, the display is inside 5°','No, the circuit moved by more than 5°'],best:1,
 notes:['The receiver is one part of the check. Look at the signal where the probe touches the circuit.','The shift at that point exceeds the limit. A measurement can look better while the original signal is still disturbed.'],
 result:'At the circuit, '+nodeLoss+'°. At the receiver, '+readingLoss+'°. This simulated case must be withheld.',do:'In Tools, find Compare receivers. Choose Hidden error, then Inspect board. Select a strip to see its input path.'},
 {id:'rule',head:'Some rules cannot fit.',tab:'Logic',pic:rules(),setup:'A friend wants a flag on dry bright days and damp dark nights. In the other two cases it should stay down. You may flip the direction of either input and choose AND or OR.',
 ask:'Can one of those rules match the whole table?',options:['Yes, choose AND','Yes, choose OR','No single rule fits'],best:2,
 notes:['With two independent conditions, AND activates one of four combinations.','OR activates three of four combinations, even after reversing either input.','The desired table has two opposite on states. That needs a different kind of logic.'],
 result:choices.compatible.length+' of 8 rules fit. An honest conflict leaves your design untouched.',do:'Open Rule, Teach by example. Enter the four choices, then change one choice and inspect the proposed rule.'}
]
function studioLink(id,label,style){
 A(Object.hasOwn(a.liveGuidesF,id))
 return '<a class="'+style+'" href="Ohmkind.html#try-'+id+'" target="_blank" rel="noopener noreferrer">'+label+' <span aria-hidden="true">↗</span></a>'
}
const item=(p,k)=>{
 const other=p.id==='contact'?studioLink('placement','Try another hole','guide'):p.id==='response'?studioLink('repair','Try a wrong repair','guide'):''
 const instrument=p.id==='response'?'<a class="guide" href="Ohmkind-Trace.html" target="_blank" rel="noopener noreferrer">Inspect the readings <span aria-hidden="true">↗</span></a>':''
 const tryIt='<div class="shortcuts">'+studioLink(p.id,'Try it in the studio','action')+other+instrument+'</div>'
 const idx=String(k+1).padStart(2,'0')
 const options=p.options.map((name,j)=>{
    const value=p.id+'-'+j,good=j===p.best
    return '<div class="option"><input type="radio" id="'+value+'" name="'+p.id+'" aria-describedby="'+value+'-why"><label for="'+value+'">'+esc(name)+'</label><div class="feedback" role="status" id="'+value+'-why"><strong>'+(good?'Exactly.':'Look again.')+'</strong> '+esc(p.notes[j])+'</div></div>'
 }).join('')
 return '<article id="'+p.id+'"><div class="problem"><div class="index">'+idx+' / 07</div><h2>'+esc(p.head)+'</h2><p>'+esc(p.setup)+'</p>'+p.pic+'</div><div class="try"><fieldset><legend>'+esc(p.ask)+'</legend>'+options+'</fieldset><details><summary>Reveal the result</summary><p>'+esc(p.result)+'</p></details><h3>Give it a try</h3>'+tryIt+'<p>'+esc(p.do)+'</p><a class="next" href="#'+(pages[k+1]?.id||'start')+'">'+(pages[k+1]?'Next experiment':'Back to the start')+' <span aria-hidden="true">→</span></a></div></article>'
}
const tmpl=file('labbook.html')
const doc=tmpl.replace('%%NAV%%',pages.map((p,k)=>'<a href="#'+p.id+'">'+(k+1)+' · '+p.tab+'</a>').join('')).replace('%%CONTENT%%',pages.map(item).join(''))
A(!doc.includes('%%')&&!/<script|<iframe|javascript:|src="https?:/i.test(doc))
A.equal([...doc.matchAll(/type="radio"/g)].length,17)
A.equal([...doc.matchAll(/<strong>Exactly[.]<\/strong>/g)].length,7)
if(fs.existsSync(slug))A.equal(fs.readFileSync(slug,'utf8')===doc,true,'Rebuild into a fresh file when changing a released book.')
else fs.writeFileSync(slug,doc,{flag:'wx'})
console.log('Lab book matched seven exercises and seventeen native choices.',Buffer.byteLength(doc),'bytes.')

