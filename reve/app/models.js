// The guided controls edit an actual Studio design or controller. The virtual load only
// observes the buffered output. All units internal to the solvers are SI, °C or cm.
const storiesE={
 lamp:{name:'Night light',icon:'nightE',goal:'Pick a capacitor so the lamp ignores shadows and lights up at night.',unit:'µF',factor:1e-6,values:[10,22,47,100],start:10,
   control:'Capacitor size',ends:['Faster','Slower'],what:'A bigger capacitor stores more charge. The lamp waits longer before switching on.',
   tests:['Quick shadow','Nightfall'],targets:['Stay off for a 0.25 s shadow','Light up within 0.60 s of dark'],event:'Lamp',measure:'Voltage',custom:'Dark',other:'Light',why:'A sensor produces 1 V in the dark. A resistor slows the charge into a capacitor. The lamp listens to that rising voltage.',
   app:'Stop a brief shadow from switching on the lamp.',unitTime:'s',dt:.002,n:800,preview:[.25,.68],example:'10u'},
 key:{name:'Score button',icon:'buttonE',goal:'Count each press once, even if the switch bounces.',unit:'nF',factor:1e-9,values:[10,47,150,680],start:10,
   control:'Capacitor size',ends:['Less smoothing','More smoothing'],what:'Metal contacts can bounce. More charge storage smooths out the extra taps, but too much hides a real press.',
   tests:['One press','Two presses'],targets:['One point for one press','Two points for two presses'],event:'Score',measure:'Voltage',custom:'Closed',other:'Open',why:'Two springy contacts hit each other and bounce. Every new high signal scores a point. A capacitor can smooth the bumps.',
   app:'Stop one press from scoring four points.',unitTime:'ms',dt:.000025,n:960,preview:[.324,.805],example:'10n'},
 heat:{name:'Cooling fan',icon:'fanE',goal:'Keep the computer cool without running the fan all day.',unit:'°C',factor:1,values:[32,36,38,42],start:42,
   control:'Start the fan at',ends:['Sooner','Later'],what:'An early start keeps the chip cooler but uses more fan time. The fan stops 5.6 °C below the start point.',
   tests:['Everyday use','Heavy load'],targets:['Keep the peak at or below 40 °C','Run the fan at most 70% of the time'],event:'Fan',measure:'Temperature',why:'A temperature sensor tells the controller when to run the fan. Airflow cools the computer, which changes the next reading.',
   app:'Cool a computer through a surge of work.',plant:'heat',unitTime:'s',dt:.25,n:720,preview:[.391,.37],example:'100n'},
 tank:{name:'Water tank',icon:'tankE',goal:'Keep enough water in the tank without overflowing.',unit:'cm',factor:1,values:[40,48,52,60],start:60,
   control:'Start draining at',ends:['Lower level','Higher level'],what:'The pump drains faster than the inlet fills. It stops 11.2 cm below the start level. Start too soon and water runs low.',
   tests:['Steady flow','Heavy flow'],targets:['Keep the peak at or below 56 cm','Stay at 38 cm or higher after 60 s'],event:'Pump',measure:'Water level',why:'The level sensor tells the pump when to drain water. As the level falls, the controller sees less water and stops the pump.',
   app:'Balance a pump against changing inflow.',plant:'tank',unitTime:'s',dt:.2,n:720,preview:[.389,.56],example:'100n'}
}
const idsE=Object.keys(storiesE)
function partsE(d){
 const get=k=>d.parts.find(p=>p.kind===k)
 return {v:get('V'),r:get('R'),c:get('C')}
}
function validLabCircuitE(d){
 const {v,r,c}=partsE(d)
 return !!(v&&r&&c&&d.parts.length===3&&d.canSim&&!d.modelOnly&&!d.acPractice&&v.value===1&&v.nets[1]==='0'&&
   d.out!=='0'&&d.out!==v.nets[0]&&[d.out,v.nets[0]].every(n=>r.nets.includes(n))&&
   c.nets.includes(d.out)&&c.nets.includes('0')&&(!c.polar||c.nets[1]==='0')&&
   r.value>=1000&&r.value<=100000&&c.value>=.999999e-9&&c.value<=.001000001)
}
// Preserve roughly the same RC time scales for imported resistors. Offer E12
// parts, then solve every candidate with the actual resistance and the full load.
function settingsE(l){
 const m=storiesE[l.id],r=partsE(l.s.w.d).r.value
 if(m.plant||r===1e4)return m.values
 const standard=standardsD(-9,-3).filter(q=>q<=.001)
 return m.values.map(v=>{
   const goal=v*m.factor*1e4/r
   const best=standard.reduce((a,b)=>Math.abs(Math.log(b/goal))<Math.abs(Math.log(a/goal))?b:a)
   return +(best/m.factor).toPrecision(9)
 })
}
function valueE(l){
 const m=storiesE[l.id]
 return m.plant?l.setting:+(partsE(l.s.w.d).c.value/m.factor).toPrecision(9)
}
function unitE(v,u){return +Number(v).toPrecision(5)+' '+u}
function settingE(l,v=valueE(l)){
 const m=storiesE[l.id]
 return m.plant?unitE(v,m.unit):si(v*m.factor,'F',4)
}
function ruleE(id,value){
 const heat=id==='heat',hi=heat?(value-10)/40:value/80
 return 'average 3\nabove '+hi.toFixed(5)+'\nbelow '+(hi-.14).toFixed(5)+'\nhold 2\noutput fan'
}
function labE(id,design=null){
 const m=storiesE[id]
 requireBG(idsE.includes(id),'Pick an experiment.')
 const d=design||parseBench('V1 in 0 1\nR1 in out 10k\nC1 out 0 '+m.example+'\n.end',m.name,'out')
 requireBG(validLabCircuitE(d),'This lab uses a 1 V series resistor from the input to the output and a capacitor from the output to ground. Try the sample or use Studio for other circuits.')
 const s=initial()
 enter(s,makeProject(d))
 s.rule=m.plant?ruleE(id,m.start):'average 1\nabove 0.6\nbelow 0.4\nhold 1\noutput led'
 s.plant=m.plant||'heat';s.programId='custom'
 const l={id,s,custom:!!design,setting:m.start,trial:0,at:m.preview[0],replay:false,tab:'try',why:false,undo:[],
    bits:id==='key'?'0101100001011000':'0011100011111110',stress:1,issue:null,note:'',saved:[],
    seen:false,focus:'C',map:false,check:null}
 return l
}
function timeE(id,sec){
 if(id==='key')return +(sec*1000).toFixed(3)+' ms'
 return +sec.toFixed(id==='lamp'?3:2)+' s'
}
function lengthE(l){return storiesE[l.id].dt*storiesE[l.id].n}
function pulseE(id,test,i,bits){
 // Intervals i begin at i*dt. The output for that interval is sampled at (i+1)*dt.
 const m=storiesE[id]
 if(test===2)return Number(bits[Math.floor(i*16/m.n)])
 if(id==='lamp')return Number(i>=100&&(test===1||i<225))
 return Number((test?[80,520]:[80]).some(a=>{
   const j=i-a
   return j>=0&&j<20||j>=40&&j<60||j>=80&&j<280||j>=296&&j<312
 }))
}
function pulseRunE(l,d,test,divisions=1024){
 const id=l.id,m=storiesE[id],dt=m.dt,step=transitionD(loadedModel(d),dt,divisions)
 const samples=[{t:0,source:0,vin:0,state:0,gate:0,hits:0}],rises=[],falls=[]
 let gate=0,peak=0
 for(let i=0;i<m.n;i++){
   const t=(i+1)*dt,source=pulseE(id,test,i,l.bits),vin=step(source)
   if(!gate&&vin>=.6){gate=1;rises.push(t)}
   else if(gate&&vin<=.4){gate=0;falls.push(t)}
   samples.push({t,source,vin,state:vin,gate,hits:rises.length})
   peak=Math.max(peak,vin)
 }
 const delay=rises.length?rises[0]-.2:null
 const pass=test===2?null:id==='lamp'?(test===0?rises.length===0:rises.length===1&&delay>=0&&delay<=.6000000001&&!!gate):
   rises.length===test+1&&falls.length===rises.length&&rises.every((t,k)=>t>=[.002,.013][k]&&t<=[.002,.013][k]+.0035000001&&falls[k]>(k?.020:.009))
 return {samples,peak,rises,falls,pass,delay,id,test}
}
function plantRunE(l,d,test){
 const m=storiesE[l.id],stress=test===2?l.stress:test===1?1.25:1
 const r=systemD(d,l.s.rule,m.plant,'none',stress)
 const start={t:0,source:0,vin:0,state:r.m.start,gate:0,position:0,spin:0,load:stress*.7}
 const samples=[start,...r.samples.map(t=>({...t,source:t.sensor_v}))]
 const low=Math.min(...samples.filter(t=>t.t>=60).map(t=>t.state))
 const budget=l.id==='heat'?r.duty<=.70:low>=38
 return {id:l.id,test,samples,peak:r.peak,duty:r.duty,low,budget,safe:r.pass,pass:test===2?null:r.pass&&budget,flips:r.flips,uncertain:r.uncertain}
}
function computeE(l,d,test){
 return storiesE[l.id].plant?plantRunE(l,d,test):pulseRunE(l,d,test)
}
function variantE(l,v){
 const m=storiesE[l.id],d=l.s.w.d
 return {...l,setting:v,s:{...l.s,rule:m.plant?ruleE(l.id,v):l.s.rule,w:{...l.s.w,d:m.plant?d:withValues(d,{[partsE(d).c.ref]:v*m.factor})}}}
}
function sweepKeyE(l){return JSON.stringify([l.id,l.s.w.d.parts,l.s.w.d.out,l.s.rule])}
function runE(l,test=l.trial){
 const key=sweepKeyE(l)+[test,test===2?l.bits:'',test===2?l.stress:''].join('.')
 if(l._run?.key!==key)l._run={key,row:computeE(l,l.s.w.d,test)}
 return l._run.row
}
function sampleE(l,run=runE(l)){return run.samples[Math.round(l.at*(run.samples.length-1))]}
function scanE(l){
 const k=sweepKeyE(l)
 if(l._scan?.key===k)return l._scan
 const d=l.s.w.d,{r,c}=partsE(d),trials=[]
 for(const [rm,cm] of [[0,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
   const v=withValues(d,{[r.ref]:r.value*(1+rm*r.tol),[c.ref]:c.value*(1+cm*c.tol)})
   for(const test of [0,1]){
     const {samples,...stats}=computeE(l,v,test)
     trials.push({...stats,rm,cm,r:partsE(v).r.value,c:partsE(v).c.value})
   }
 }
 const group=(ok)=>trials.every(ok)
 const objectives=storiesE[l.id].plant?[group(q=>q.safe),group(q=>q.budget)]:
   [0,1].map(i=>group(q=>q.test!==i||q.pass))
 const pass=group(q=>q.pass)
 return l._scan={key:k,trials,objectives,pass,hits:trials.filter(q=>q.pass).length}
}
function compareE(l){
 const key=sweepKeyE(l)
 if(l._options?.key!==key)l._options={key,rows:settingsE(l).map(v=>{
    const trial=variantE(l,v)
    return {value:v,...scanE(trial)}
 })}
 return l._options.rows
}
function statsE(l,row){
 if(l.id==='lamp')return row.test===1?row.delay==null?'Never lit':Math.round(row.delay*1000)+' ms to light':row.rises.length?'Flashed':'Stayed off'
 if(l.id==='key')return row.rises.length+(row.rises.length===1?' point':' points')
 if(l.id==='heat')return row.peak.toFixed(1)+' °C peak, '+(row.duty*100).toFixed(1)+'% fan'
 return row.peak.toFixed(1)+' cm peak, '+row.low.toFixed(1)+' cm low'
}
function reasonsE(l,scan=scanE(l)){
 const [a,b]=scan.objectives,t=scan.trials
 if(l.id==='lamp'){
    if(!a)return ['The lamp flashes','A shadow lasts long enough to turn the lamp on. Try a bigger capacitor so the voltage rises more slowly.']
    if(!b)return ['The lamp waits too long','The shadow is gone before the lamp reacts. Now try a smaller capacitor so it lights up sooner at night.']
    return ['The lamp is ready','Short shadows stay invisible. Even the slowest test lit the lamp in '+Math.ceil(1000*Math.max(...t.filter(q=>q.test===1).map(q=>q.delay)))+' ms.']
 }
 if(l.id==='key'){
    if(a&&b)return ['Every press counts','The voltage rises once per press and falls before the next one. The bouncing metal no longer adds points.']
    if(t.some(q=>q.rises.length>q.test+1))return ['Extra points','Each bounce can add to the score. A bigger capacitor can smooth out those brief changes.']
    return ['A late or missed press','The voltage takes too long to change. Try a smaller capacitor. Each press has 3.5 ms to count.']
 }
 if(l.id==='heat'){
    if(!a)return ['The chip gets too hot','The fan takes time to spin up. Try starting it at a lower temperature.']
    if(!b)return ['The fan runs too long','You have room to let the chip warm a little more. Try a higher start temperature.']
    return ['Cool with time to rest','The fan has time to spin up, and it gets breaks even under a heavy load.']
 }
 if(!a)return ['The water rises too high','Water keeps coming in while the pump starts. Try starting at a lower level.']
 if(!b)return ['Too much water drains','The pump takes a moment to stop. Give the tank more time to fill first.']
 return ['Enough water, no overflow','The pump leaves a reserve of water even as the incoming flow changes.']
}
