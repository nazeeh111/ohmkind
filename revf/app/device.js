// A small, explicit device language. Signals are scaled to 0–1 V by a virtual transducer.
// Engineering units below describe the source, not a claimed sensor calibration.
const inputsF={
 soil: {title:'Soil moisture',short:'Soil',unit:'%',low:'Dry',high:'Damp',max:100,trip:30,side:'low',description:'A moisture probe stands in for a voltage that rises with water content.'},
 light:{title:'Light level',short:'Light',unit:'%',low:'Dark',high:'Bright',max:100,trip:35,side:'low',description:'A light sensor produces a higher voltage when the room gets brighter.'},
 door:{title:'Door switch',short:'Door',unit:'%',low:'Shut',high:'Open',max:100,trip:50,side:'high',binary:true,description:'The switch is 0 V when closed and 1 V when open.'},
 motion:{title:'Motion',short:'Motion',unit:'%',low:'Still',high:'Moving',max:100,trip:50,side:'high',binary:true,description:'A virtual presence detector sets its output high while someone moves.'},
 heat:{title:'Temperature',short:'Heat',unit:'°C',low:'Cool',high:'Warm',max:50,trip:30,side:'high',description:'The virtual sensor maps 0 to 50 °C onto 0 to 1 V.'},
 level:{title:'Water level',short:'Water',unit:'%',low:'Low',high:'Full',max:100,trip:70,side:'high',description:'An ideal level sensor gives 1 V when the tank is full.'},
 sound:{title:'Sound level',short:'Sound',unit:'%',low:'Quiet',high:'Loud',max:100,trip:60,side:'high',description:'This is a normalized envelope, independent of any microphone or decibel calibration.'},
 push:{title:'Push button',short:'Button',unit:'%',low:'Up',high:'Down',max:100,trip:50,side:'high',binary:true,description:'A virtual button supplies 1 V while held and 0 V when released.'}
}
const outputsF={
 lamp:{title:'Lamp',on:'Lamp on',off:'Lamp off',why:'Light the lens while the rule is true.'},
 flag:{title:'Flag',on:'Flag raised',off:'Flag down',why:'Lift the pointer when the device has something to say.'},
 fan:{title:'Fan',on:'Fan on',off:'Fan off',why:'Animate the rotor on a request. No motor or thermal feedback is modeled here.'},
 bell:{title:'Chime',on:'Chime active',off:'Quiet',why:'Show the bell moving on a request. The simulation is silent.'}
}
const presetsF=[
 ['fern','Fern friend','Tell me when my plant is dry, but only in daylight.','soil','light','all','flag','low','high'],
 ['path','Path light','Turn on the lamp when someone moves in the dark.','motion','light','all','lamp','high','low'],
 ['door','Door chime','Show a chime if the door stays open for 500 ms.','door',null,'single','bell','high'],
 ['desk','Desk breeze','Run a fan when it gets warm or I press a button.','heat','push','any','fan','high','high'],
 ['pool','Tank watch','Raise a flag when the water level gets high.','level',null,'single','flag','high'],
 ['hush','Quiet corner','Light the lamp if the room is too loud.','sound',null,'single','lamp','high'],
 ['box','Cool box','Show a chime if the box gets warm or the door opens.','heat','door','any','bell','high','high'],
 ['dusk','Reading light','Turn on the lamp in the dark.','light',null,'single','lamp','low']
]
const rStockF=[1000,4700,10000,22000,47000,100000],cStockF=[10,100,220,470,1000,2200,4700,10000,22000,47000]
const holdStockF=[0,30,60,100,150,200,300,500,750,1000,1500,2000]
function laneF(id,side){
 const t=inputsF[id]
 requireBG(!!t,'Pick a sensor from the list.')
 return {id,side:side||t.side,trip:t.trip,r:10000,c:2200,polar:true}
}
function presetF(id='fern'){
 const p=presetsF.find(q=>q[0]===id)
 requireBG(p,'Choose an available example.')
 const lanes=[laneF(p[3],p[7])]
 if(p[4])lanes.push(laneF(p[4],p[8]))
 return {name:p[1],lanes,logic:p[5],output:p[6],wait:id==='door'?500:150,noise:100,deadline:id==='door'?900:450,release:500,
   size:'small',moves:{},locked:[]}
}
function checkKeysF(obj,keys,where='project'){
 requireBG(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)),
   'Check the fields in this '+where+'. Use the current Ohmkind format.')
}
function integerF(n,a,b){return Number.isInteger(n)&&n>=a&&n<=b}
function cleanTextF(v,max,what){
 requireBG(typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v),'Use 1–'+max+' printable characters for '+what+'.')
 return v
}
function plainF(o){
 if(Array.isArray(o))return o.map(plainF)
 if(o&&typeof o==='object')return Object.fromEntries(Object.keys(o).sort().map(k=>[k,plainF(o[k])]))
 return o
}
function stampF(d){return JSON.stringify(plainF(d))}
function copyF(d){return JSON.parse(JSON.stringify(d))}
function validLaneF(l){
 checkKeysF(l,['id','side','trip','r','c','polar'],'sensor')
 requireBG(typeof l.id==='string'&&Object.hasOwn(inputsF,l.id)&&['high','low'].includes(l.side),'Choose a supported sensor and direction.')
 const s=inputsF[l.id]
 requireBG(s.binary?l.trip===50:integerF(l.trip,s.max*.1,s.max*.9),'Keep the threshold from 10% to 90% of the sensor range.')
 requireBG(finite(l.r)&&l.r>=1000&&l.r<=100000&&finite(l.c)&&l.c>=1&&l.c<=1e6&&typeof l.polar==='boolean',
  'The input filter needs 1 to 100 kΩ and 1 nF to 1 mF.')
 return l
}
function refsF(d){return d.lanes.flatMap((_,i)=>['J'+(2*i+1),'R'+(i+1),'C'+(i+1),'J'+(2*i+2)])}
function validDeviceF(d){
 checkKeysF(d,['name','lanes','logic','output','wait','noise','deadline','release','size','moves','locked'])
 cleanTextF(d.name,36,'your project name')
 requireBG(Array.isArray(d.lanes)&&[1,2].includes(d.lanes.length),'Choose one or two inputs.')
 d.lanes.forEach(validLaneF)
 requireBG(d.lanes.length===1?d.logic==='single':['all','any'].includes(d.logic),'Choose how the two inputs work together.')
 requireBG(typeof d.output==='string'&&Object.hasOwn(outputsF,d.output)&&['small','wide'].includes(d.size),'Choose a supported output and board size.')
 for(const [key,a,b] of [['wait',0,2000],['noise',10,1000],['deadline',50,3000],['release',50,1500]]){
   requireBG(integerF(d[key],a,b)&&d[key]%10===0,'Use a '+key+' of '+a+'–'+b+' ms in 10 ms steps.')
 }
 const refs=refsF(d)
 requireBG(Array.isArray(d.locked)&&new Set(d.locked).size===d.locked.length&&d.locked.every(r=>refs.includes(r)),'Check locked parts.')
 requireBG(d.moves&&typeof d.moves==='object'&&!Array.isArray(d.moves)&&Object.entries(d.moves).every(([k,v])=>
    refs.includes(k)&&Array.isArray(v)&&v.length===2&&v.every(n=>integerF(n,-64,64))),'Check part moves.')
 return d
}
function deckF(l){
 validLaneF(l)
 // C is stored in nF. Use exponent format to preserve imported values.
 return '* Ohmkind passive input stage. Simulation only.\nV1 in 0 1\nR1 in out '+String(l.r)+'\nC1 out 0 '+String(l.c)+'n'+(l.polar?'':' ; nonpolar')+'\n.end\n'
}
function importLaneF(d,at,model){
 requireBG(validLabCircuitE(model),'This input needs one grounded 1 V source, a series resistor and a shunt capacitor. Full circuits open in BenchGuide.')
 const {r,c}=partsE(model),x=copyF(d)
 requireBG(x.lanes[at],'Choose the input you want to replace.')
 Object.assign(x.lanes[at],{r:r.value,c:Number((c.value*1e9).toPrecision(12)),polar:!!c.polar})
 return validDeviceF(x)
}
function fmtRF(r){return Number((r/1000).toPrecision(5))+' kΩ'}
function fmtCF(c){return c<1000?Number(c.toPrecision(5))+' nF':Number((c/1000).toPrecision(5))+' µF'}
function describeLaneF(l,brief=false){
 const t=inputsF[l.id],who=brief?t.short:t.title
 return who+' '+(t.binary?(l.side==='high'?t.high:t.low).toLowerCase():(l.side==='high'?'≥ ':'≤ ')+l.trip+t.unit)
}
function sentenceF(d){
 return d.lanes.map(l=>describeLaneF(l)).join(d.logic==='all'?' and ':' or ')+(d.wait?' for '+d.wait+' ms':'')+' → '+outputsF[d.output].on.toLowerCase()+'.'
}
function unitF(l,v){
 const t=inputsF[l.id]
 return t.binary?(v>=.5?t.high:t.low):Math.round(v*t.max*10)/10+t.unit
}
function timeF(ms){return ms<1000?Math.round(ms)+' ms':Number((ms/1000).toFixed(2))+' s'}
function addressF(i){return i?'B':'A'}
function defaultPatternF(d){
 const patterns=['0011100011111100','0000111111110000']
 return patterns.slice(0,d.lanes.length)
}
function validPatternF(d,v){
 requireBG(Array.isArray(v)&&v.length===d.lanes.length&&v.every(q=>typeof q==='string'&&/^[01]{16}$/.test(q)),'Use 16 low or high intervals for each input.')
 return v
}
function localDemoF(d){
 return d.lanes.map((l,i)=>+(i===1&&d.logic==='all'))
}
function promiseF(d){
 const describe=l=>{
    const s=inputsF[l.id],up=l.side==='high'
    if(l.id==='motion')return up?'something moves':'nothing moves'
    if(s.binary)return (l.id==='push'?'the button is ':'the door is ')+(up?s.high:s.low).toLowerCase()
    if(l.id==='soil'&&l.trip===30)return up?'the soil is damp':'the soil is dry'
    if(l.id==='light'&&l.trip===35)return up?'it’s bright':'it’s dark'
    const key={heat:'the temperature',light:'light',soil:'soil moisture',level:'the tank',sound:'the sound level'}[l.id]
    return key+' is '+l.trip+s.unit+(up?' or higher':' or lower')
 }
 const verb={lamp:'Light up',fan:'Start the fan',flag:'Raise the flag',bell:'Show the chime'}[d.output]
 return verb+' when '+d.lanes.map(describe).join(d.logic==='all'?' and ':' or ')+'.'
}
