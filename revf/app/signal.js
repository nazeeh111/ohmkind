// A source holds one level over each 10 ms interval. Both ADC readings are taken
// at the end of the interval. The virtual controller has no clock or I/O side effects.
const tickF=10, cellsF=16, perCellF=25
function filterF(l,corner=[0,0],rest=sourceF(l,false)){
 const R=l.r*(1+corner[0]*.01),C=l.c*1e-9*(1+corner[1]*.10)+defaultLoad.stray
 const {series:s,rin:q,cin:v}=defaultLoad
 const a=R*C*s*v,b=(R+s)*v+R*C*(1+s/q),k=1+(R+s)/q
 const slow=2*k/(b+Math.sqrt(b*b-4*a*k)),fast=k/(slow*a)
 const p=Math.exp(-slow*tickF/1000),h=Math.exp(-fast*tickF/1000)
 const u=fast/(fast-slow)/k,w=-slow/(fast-slow)/k
 // Start at the inactive voltage after settling, including for active-low inputs.
 let x=rest,y=rest
 return input=>{
    x=input+(x-input)*p;y=input+(y-input)*h
    return u*x+w*y
 }
}
function sourceF(l,triggered){
 const high=(l.side==='high')===!!triggered,t=inputsF[l.id]
 if(t.binary)return high?1:0
 const n=l.trip/t.max
 return high?Math.min(.99,n+.28):Math.max(.01,n-.28)
}
function boundsF(l){
 const high=l.side==='high',limit=l.trip/inputsF[l.id].max
 // Trigger is inclusive. Release after traversing 4% of the sensor range.
 return {high,start:Math.round(limit*4095),stop:Math.round((limit+(high?-.04:.04))*4095)}
}
function switchF(e,on,n){
 return e.high?(on?n>e.stop:n>=e.start):(on?n<e.stop:n<=e.start)
}
function controllerF(d,primed=false){
 const bounds=d.lanes.map(boundsF),gates=d.lanes.map(()=>false)
 let elapsed=primed?d.wait/tickF:0
 return adc=>{
    for(let i=0;i<gates.length;i++)gates[i]=switchF(bounds[i],gates[i],adc[i])
    const met=d.logic==='any'?gates.some(Boolean):gates.every(Boolean)
    elapsed=met?Math.min(2001,elapsed+1):0
    return {gates:gates.slice(),met,held:Math.max(0,elapsed-1)*tickF,on:met&&(elapsed-1)*tickF>=d.wait}
 }
}
function simulationF(d,n,input,corners=[],raw=false,steady=null){
 validDeviceF(d)
 requireBG(integerF(n,1,2400),'Use a shorter input record.')
 const filters=d.lanes.map((l,i)=>filterF(l,corners[i],steady?(raw?steady[i]:sourceF(l,steady[i])):undefined)),take=controllerF(d,!!steady),trace=[]
 for(let j=0;j<n;j++){
    const ms=j*tickF
    const drive=d.lanes.map((l,i)=>{
       const point=input(i,j,ms)
       if(!raw)return sourceF(l,point)
       requireBG(finite(point)&&point>=0&&point<=1,'Each virtual source must be between 0 and 1 V.')
       return point
    })
    const volts=drive.map((v,i)=>filters[i](v)),adc=volts.map(v=>clip(Math.round(v*4095),0,4095))
    trace.push({ms:ms+tickF,drive,volts,adc,...take(adc)})
 }
 return trace
}
function activeMaskF(d,mask){
 return d.logic==='all'?mask===(1<<d.lanes.length)-1:mask!==0
}
function combinationsF(d){
 const options=[[-1,-1],[-1,1],[1,-1],[1,1]]
 return [d.lanes.map(()=>[0,0]),...(d.lanes.length===1?options.map(a=>[a]):options.flatMap(a=>options.map(b=>[a,b])))]
}
function presetTraceF(d,mode,pattern,states,prior=null){
 const n=cellsF*perCellF
 if(mode==='custom')validPatternF(d,pattern)
 return simulationF(d,n,(i,j,ms)=>{
   if(mode==='custom')return pattern[i][Math.floor(j/perCellF)]==='1'
   if(mode==='pulse')return ms>=500&&ms<500+d.noise
   if(mode==='sweep')return i===0?ms>=500&&ms<2750:ms>=1400&&ms<3350
   return ms>=500?!!states[i]:!!prior?.[i]
 },[],false,mode==='hands'?prior:null)
}
function transitionListF(data){
 const points=[0]
 for(let i=1;i<data.length;i++){
    const a=data[i-1],b=data[i]
    if(b.on!==a.on||b.gates.some((q,j)=>q!==a.gates[j])||b.drive.some((q,j)=>q!==a.drive[j]))points.push(i)
 }
 if(points.at(-1)!==data.length-1)points.push(data.length-1)
 return points
}
function checkInputF(d,mask,burst,corner){
 const width=burst?d.noise:d.deadline+300
 const trace=simulationF(d,(width+d.release+200)/tickF,(i,j,t)=>t<width&&!!(mask&(1<<i)),corner)
 const on=trace.findIndex(t=>t.on),last=trace.findLastIndex(t=>t.on)
 const first=on<0?null:trace[on].ms
 const off=last<0||last===trace.length-1?null:trace[last+1].ms-width
 const want=!burst&&activeMaskF(d,mask)
 const problem=want?(first===null?'missing':first>d.deadline?'late':last<width/tickF-1?'dropped':off===null||off>d.release?'release':null)
     :first===null?null:burst?'pulse':'logic'
 return {mask,burst,want,first,off,problem}
}
function verifyLogicF(d,stop=false){
 validDeviceF(d)
 const points=combinationsF(d),cases=[]
 for(const [j,corner] of points.entries()){
    for(const burst of [false,true]){
       for(let mask=1;mask<1<<d.lanes.length;mask++){
          const row={corner:j,...checkInputF(d,mask,burst,corner)}
          cases.push(row)
          if(stop&&row.problem)return false
       }
    }
 }
 if(stop)return true
 const miss=cases.filter(q=>q.problem),good=cases.filter(q=>q.want&&q.first!==null)
 const delays=good.map(row=>row.first)
 const delay=delays.length?[Math.min(...delays),Math.max(...delays)]:null
 const drops=good.map(row=>row.off).filter(v=>v!==null)
 return {passed:!miss.length,corners:points,delay,drop:drops.length?Math.max(...drops):null,total:cases.length,
    problems:miss.length,first:miss[0]||null,cases}
}
function failReasonF(v){
 const r=v.first
 if(!r)return 'The device ignored the brief changes and met the timing and release goals in every sampled case.'
 const who=r.mask===3?'Both inputs':r.mask===1?'Input A':'Input B'
 const tail=r.corner?' at tolerance combination '+r.corner:' at the nominal values'
 const text={
   pulse:'A brief change triggered the output at '+timeF(r.first)+'. It should have stayed off.',
   late:'The output took '+timeF(r.first)+', too long for your deadline.',
   logic:'A single input triggered a device that needs both.',
   missing:'The output never responded to the sustained change.',
   dropped:'The output switched off before the input returned.',
   release:'The output stayed on too long after the change ended.'
 }
 return who+tail+'. '+text[r.problem]
}
function suggestF(d,report){
 if(report.passed||d.noise>=d.deadline)return null
 const times=[...new Set([d.wait,...holdStockF,d.noise,Math.max(0,d.noise-10),Math.min(2000,d.noise+10)])]
    .filter(n=>n<d.deadline).sort((a,b)=>Math.abs(a-d.wait)-Math.abs(b-d.wait)||a-b)
 // Prefer a rule change alone. Then consider harmonizing the two passive stages.
 for(let c of [null,2200,1000,470,100]){
    for(let wait of times){
       if(c===null&&wait===d.wait)continue
       const next=copyF(d)
       next.wait=wait
       if(c!==null)for(let l of next.lanes)l.c=c
       if(verifyLogicF(next,true))return next
    }
 }
 return null
}
function eventsF(trace){
 return transitionListF(trace).map(i=>({i,...trace[i]}))
}
function hostF(d){
 validDeviceF(d)
 const code=d.lanes.map((l,i)=>{
    const v=boundsF(l)
    return '  gate['+i+'] = gate['+i+'] ? adc['+i+'] '+(v.high?'>':'<')+' '+v.stop+' : adc['+i+'] '+(v.high?'>=':'<=')+' '+v.start+';'
 })
 return [
 '// Ohmkind. Portable decision logic only. No output pins, peripherals or power control.',
 '// Call once per 10 ms interval with one unsigned 12-bit ADC code per input.',
 '// true requests the virtual '+d.output+'. Reset with a new Controller.',
 '#pragma once','#include <array>','#include <cstdint>','struct Controller {',
 ' std::array<bool,'+d.lanes.length+'> gate{};',
 ' std::uint16_t count = 0;',
 ' bool sample(const std::array<std::uint16_t,'+d.lanes.length+'>& adc) {',
 '  for (auto v: adc) if (v > 4095) { gate = {}; count = 0; return false; }',
 ...code,'  bool ready = '+d.lanes.map((_,i)=>'gate['+i+']').join(d.logic==='any'?' || ':' && ')+';',
 '  if (!ready) count = 0; else if (count < 2001) ++count;',
 '  return count >= '+(d.wait/10+1)+';',' }','};',''
 ].join('\n')
}
function csvF(trace){
 const head=['time_ms',...trace[0].adc.flatMap((_,i)=>['source_V','load_V','ADC12','gate'].map(z=>addressF(i)+'_'+z)),'condition','held_ms','request']
 return [head.join(','),...trace.map(q=>[q.ms,...q.adc.flatMap((n,i)=>[q.drive[i].toFixed(8),q.volts[i].toFixed(10),n,+q.gates[i]]),+q.met,q.held,+q.on].join(','))].join('\n')+'\n'
}
