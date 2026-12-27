// Explain the exact sample on the scene. The events come from the computed trace.
function momentE(l){
 const r=runE(l),q=sampleE(l,r),m=storiesE[l.id],i=Math.round(l.at*m.n)
 const prefix=r.samples.slice(0,i+1),lastGate=prefix.findLastIndex((p,j)=>j>0&&p.gate!==prefix[j-1].gate)
 const lastInput=prefix.findLastIndex((p,j)=>j>0&&p.source!==prefix[j-1].source)
 const when=n=>timeE(l.id,r.samples[n].t)
 const gateTime=lastGate>0?when(lastGate):null,volts=q.vin.toFixed(3)+' V'
 if(!m.plant){
    const signal=l.id==='key'?q.source?'The metal contacts are touching.':'The contacts are apart.':
      q.source?l.trial===0?'A bird is shading the sensor.':'It is dark at the sensor.':'The sensor sees light.'
    const past=gateTime?'It switched '+(q.gate?'on':'off')+' at '+gateTime+'. ':'It has stayed off since the start. '
    const {r:res,c}=partsE(l.s.w.d)
    const charge='The output reads '+volts+'. '+(q.t===0?'The capacitor starts empty.':q.source?'Charge flows in through '+res.ref+'.':'Charge drains back through '+res.ref+'.')
    const crossing=q.gate?'It stays on until the voltage falls to 0.40 V.':'It needs 0.60 V to switch on.'
    const score=q.hits+(q.hits===1?' point':' points')
    const answer=l.id==='key'?'The score is '+score:q.gate?'Why the lamp is on':'Why the lamp is off'
    const close=l.id==='key'?(q.hits?'Each rise through the switch threshold added a point.':'The counter is waiting for its first rise.'):crossing
    const extra=l.id==='key'?crossing:'The gap between thresholds keeps tiny fluctuations from repeatedly switching the lamp.'
    const detail='With '+partValue(c)+' and '+partValue(res)+', the voltage takes about '+si(res.value*c.value,'s')+' to reach 63% of a steady step. '+extra
    return {title:answer,rows:[['Input',signal+(lastInput>0?' This change began at '+when(lastInput-1)+'.':'')],['Stored charge',charge],['Decision',past+close]],detail}
 }
 const p=parseProgram(l.s.rule),stop=m.plant==='heat'?'cool down':'drain',position=Math.round(100*q.position)
 const trigger=q.gate?p.below:p.above,device=m.event.toLowerCase(),value=q.state.toFixed(1)+' '+m.unit
 const story=q.gate?'The '+device+' is commanded on.':'The '+device+' is commanded off.'
 const text=q.average!=null?'The controller sees '+q.average.toFixed(3)+' V on average. It needs two readings '+(q.gate?'at or below ':'at or above ')+trigger+' V to switch again.':'The controller has not taken its first sample yet.'
 const lag=q.gate&&position<95?'The '+device+' is still speeding up.':!q.gate&&position>5?'The '+device+' coasts after the command goes off.':q.gate?'The system has time to '+stop+'.':'The '+device+' is resting.'
 return {title:m.event+(q.gate?' command is on':' command is off'),rows:[
   [m.measure,value+' right now. '+(q.load>1?'Demand is high.':'Demand is moderate.')],
   ['Controller',text],['Effect',story+' '+(gateTime?'The last change was at '+gateTime+'. ':'')+lag]],
   detail:'The command changes the system, which changes the next sensor reading. The estimated '+device+' speed is '+position+'% at this instant.'}
}
function momentPageE(g,s,f,y){
 const l=currentE(s),t=inkE,a=momentE(l),z=sampleE(l),m=storiesE[l.id]
 return columnsE(g,f,y,(x,b,w)=>{
   const h=clip(w/2.4,138,326)
   illustrationE(g,l,z,x,b,w,h)
   b+=h+9
   const cw=Math.min(110,w*.3)
   buttonE(g,x,b,cw,'e-moment:prev','Earlier','normal','leftE')
   g.mid(x+w/2,b+22,timeE(l.id,z.t),w<385?13:15,t.ink,600,true)
   buttonE(g,x+w-cw,b,cw,'e-moment:next','Later','normal','right')
   b+=56
   if(f.r)b=timelineE(g,s,l,x,b+11,w)
   return b
 },(x,b,w)=>{
   b=sectionE(g,x,b,w,a.title)
   for(let [j,[title,text]] of a.rows.entries()){
      g.circle(x+12,b+20,12,t.tint)
      g.mid(x+12,b+20,j+1,13,t.green,600,true)
      g.label(x+34,b+25,title,15,t.ink,600)
      b=g.para(x+34,b+49,w-35,text,14,20,t.soft)+13
   }
   b=messageE(g,x,b,w,m.plant?'Feedback':'A little more detail',a.detail)+10
   buttonE(g,x,b,w,'e-tab:circuit','Find it on the circuit','main','studio','',52)
   b+=58
   buttonE(g,x,b,w,'e-tab:try','Try a different setting','link','back')
   b+=50
   return f.r?b:timelineE(g,s,l,x,b+12,w,true)
 })
}
