// Same passive decision table as the reference CLI, with UI language and explicit assumptions.
const explanations={
  'inspect seating':'Check whether the lead reached the socket.',
  'inspect terminal markings':'Read the stripe or polarity mark.',
  'trace endpoints visually':'Trace both ends of the connection.',
  'read part code':'Read the value printed on the part.',
  'review existing channels':'Compare the recorded input and output.',
  'review independent contact evidence':'Check the separate contact reading.'
}
function nextCheck(k){return KIT.advice[k]?explanations[KIT.advice[k].check]:null}
function useTesterValue(s){
 const fixture=s.testKey==='External'?s.external:KIT.impedances[s.testKey]
 const r=identify(fixture)
 requireBG(r.status==='identified','No unique part to try.')
 const options=s.w.d.parts.filter(p=>p.kind===r.kind)
 requireBG(options.length,'This circuit has no matching part.')
 const selected=options.find(p=>p.ref===pinName(s.w.selected))||options[0]
 requireBG(!s.live,'Disconnect the tag reader before opening a practice copy.')
 const w=exercise(s.w.d)
 w.device.values[selected.ref]=r.value
 w.events.push({revision:w.rev,text:'Practice copy using '+si(r.value,UNITS[r.kind])+' at '+selected.ref+' from the impedance sweep.'})
 testBuild(w)
 enter(s,w,s.kit)
}
function circuitNote(d){
 const c=d.parts.find(p=>p.kind==='C'),r=d.parts.find(p=>p.kind==='R')
 if(d.modelOnly)return 'The triangle is an ideal gain stage. A real amplifier needs a verified model and pin map.'
 if(d.parts.some(p=>p.kind==='L')&&c)return 'The coil stores magnetic energy. The capacitor stores electric energy. Together they can ring.'
 if(d.parts.filter(p=>p.kind==='C').length>1)return 'The second stage loads the first. Both resistors and both capacitors shape this response.'
 if(c&&r&&d.parts.length===3&&c.nets.includes('0')&&c.nets.includes(d.out)&&r.nets.includes(d.out)){
   return 'The resistor and capacitor smooth fast changes. One time constant is '+si(r.value*c.value,'s')+' before probe loading.'
 }
 return 'Choose a symbol to see its pins. Every terminal on the same labelled net shares an electrical connection.'
}
