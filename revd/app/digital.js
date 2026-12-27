// A bounded, virtual microcontroller program. Only the program grammar below is interpreted.
const programs={
 light:'average 4\nabove 0.85\nbelow 0.65\nhold 2\noutput led',
 motor:'average 3\nabove 0.65\nbelow 0.35\nhold 1\noutput fan',
 servo:'average 1\nabove 0.7\nbelow 0.3\nhold 1\noutput servo'
}
function parseProgram(src){
 requireBG(typeof src==='string'&&src.length<3000,'Use the short control language shown in the example.')
 const q={}
 for(let line of src.split(/\n/)){
    const text=line.split('#')[0].trim();if(!text)continue
    const [key,v,...extra]=text.split(/\s+/)
    requireBG(['average','above','below','hold','output'].includes(key)&&!Object.hasOwn(q,key)&&v&&!extra.length,'Unknown or duplicate instruction. Use one setting per line.')
    q[key]=key==='output'?v:Number(v)
 }
 requireBG(['led','fan','servo'].includes(q.output),'Choose led, fan or servo as the output.')
 requireBG(Number.isInteger(q.average)&&q.average>=1&&q.average<=16&&Number.isInteger(q.hold)&&q.hold>=1&&q.hold<=30,'Average must be 1–16. Hold must be 1–30 samples.')
 requireBG(finite(q.above)&&finite(q.below)&&q.below>=0&&q.below<q.above&&q.above<=3.3,'Use two ordered thresholds within 0–3.3 V.')
 return q
}
function controlStep(p){
 let high=false,held=0
 const window=[]
 return vin=>{
    const code=Math.round(clip(vin,0,3.3)*4095/3.3)
    window.push(code);if(window.length>p.average)window.shift()
    const sensed=window.reduce((x,y)=>x+y,0)*3.3/(4095*window.length)
    const change=high?sensed<=p.below:sensed>=p.above
    held=change?held+1:0
    const toggled=held>=p.hold
    if(toggled){high=!high;held=0}
    return {code,sensed,high,toggled}
 }
}
function digitalRun(d,src,stim='pulse',hz=100){
 const p=parseProgram(src),sys=loadedModel(d)
 const input=t=>stim==='sine'?.5-.46*Math.cos(2*pi*t*hz):stim==='step'?t>.25/hz?1:0:t*hz%1<.52?1:0
 const dt=3/(hz*240),q=runSeries(sys,dt,240,5,input),samples=[]
 let velocity=0,angle=0,flips=0
 const update=controlStep(p)
 for(let i=0;i<q.out.length;i++){
    const vin=q.out[i],{code,sensed,high,toggled}=update(vin)
    if(toggled)flips++
    // Display inertia is a simple first-order approximation. The sampled controller is exact.
    velocity+=((high?320:0)-velocity)*(1-Math.exp(-dt/.012))
    angle=p.output==='servo'?angle+clip((high?110:10)-angle,-1800*dt,1800*dt):(angle+velocity*dt*6)%360
    samples.push({t:(i+1)*dt,adc:code,vin,average:sensed,high,velocity,angle,input:q.source[i]})
 }
 return {p,samples,dt,flips,clipped:samples.filter(x=>x.vin<-.0005||x.vin>3.3005).length,duty:samples.filter(x=>x.high).length/240}
}
function simulationSketch(d,pr,hz,stim='pulse'){
 const r=digitalRun(d,pr,stim,hz),p=r.p
 return ['// BenchGuide D replay. Virtual ADC samples. No pins or outputs are configured.',
 '#include <stdint.h>','const uint16_t trace[] = {'+r.samples.map(s=>s.adc).join(',')+'};',
 'const int width = '+p.average+';','void setup(){','  Serial.begin(115200);',
 '  unsigned sum=0,held=0; bool on=false;','  for(int i=0;i<240;i++){',
 '    sum+=trace[i]; if(i>=width) sum-=trace[i-width];',
 '    double v=sum*3.3/(4095.0*(i+1<width?i+1:width));',
 '    bool change=on ? v<='+p.below+' : v>='+p.above+';',
 '    held=change?held+1:0; if(held>='+p.hold+'){on=!on;held=0;}',
 '    Serial.println(on?1:0);','  }','}','void loop(){}'].join('\n')
}
