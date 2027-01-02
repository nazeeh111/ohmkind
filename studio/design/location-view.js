function portNotes(v){
 const {report:r,captures:files,trial}=v.tone.locator
 requireBG(trial&&r.status!=='limited','Review the recording and loading first.')
 const p=trial.options[trial.choice]
 requireBG(p,'Select a connection first.')
 const lines=files.map(f=>toneLine(portOrdered(f,p.reverse),p.node,v.bank.load))
 const notes=[v.saved||'',...lines].filter(Boolean).join('\n')
 const {bank,rows}=fxParse(v.bank.d,notes,v.bank.load,v.bank)
 return {notes,bank,rows,point:p}
}
// Demo synthesis is deliberately separate from the channel search.
function portExample(b,hz,actual=b.d,node=b.d.out){
 const {volts,deg}=fxRead(b,{node,hz},actual)
 const [a,z]=portRatio(b.load,hz),angle=Math.atan2(z,a)
 const data=['time_s,ch1_v,ch2_v']
 for(let i=0;i<=256;i++){
    const t=i/32/hz,phi=2*Math.PI*hz*t+.372
    data.push([t,volts*Math.cos(phi+deg*Math.PI/180),b.src.value*Math.cos(phi-angle)/Math.hypot(a,z)].join(','))
 }
 return toneRead(data.join('\n'),String(hz))
}
function portOpen(u,twins=false){
 const root=contextLab(u),s=createE(),stage=initial()
 if(twins)openFileD(stage,'* Two branches\nV1 tap 0 1\nR1 tap blue 10k\nC1 blue 0 100n\nR2 tap gold 10k\nC2 gold 0 220n\n.end','branches.cir','gold')
 else openFileD(stage,benchFixtures.dispute.circuit,'filter.cir','ear')
 startBenchE(s,stage)
 let i=1
 while(root.states.has('stage-probes-'+i))i++
 openStation(u,newStation('stage-probes-'+i,s,twins?'Example · Two branches':'Example · Unknown probes'))
 const v=fxOpen(u),b=v.bank
 const files=twins?[300,1000].map(h=>portExample(b,h,withValues(b.d,{C1:220e-9}),'blue')):[portExample(b,10)]
 v.tone={seq:0,text:'',example:true,twins}
 portSet(v,v.tone,files)
 u.modal='diagnosis';u.fxJump=true;u.running=false;u.error=''
}
function portSet(v,t,captures){
 const report=portStudy(v.bank,captures)
 // Never present a lone nominal assignment without checking whether
 // another branch with one changed part could produce the same trace.
 const examples=['conditional','unexplained'].includes(report.status)?portRivals(v.bank,captures,report):null
 t.locator={captures,report,at:captures.length-1,pick:0,examples}
 t.answer=captures.at(-1);t.at=null;t.equal=false;t.error=''
}
function portAction(u,v,op,n){
 const t=v.tone,m=t.locator
 requireBG(!t.pending&&!t.repeat&&!t.desk&&t.answer&&!t.sample,'Start from a paired recording and a circuit.')
 if(op==='locate'&&!m&&!t.previous){
    portSet(v,t,[t.answer])
 }else if(op==='append'&&t.previous){
    try{
       const prev=t.previous
       portSet(v,prev,[...prev.locator.captures,t.answer])
       v.tone=prev
    }catch(e){t.error=e.message}
 }else{
    requireBG(m,'Compare the channel order first.')
    const {report:r,captures:all}=m
    if(m.trial){
       const a=m.trial
       t.error=''
       if(op==='revealBranch'&&t.twins)a.reveal=true
       else if(op==='cancelPoint')delete m.trial
       else if(op==='tryPoint'&&/^\d{1,2}$/.test(n)&&a.options[+n])a.choice=+n
       else if(op==='applyPoint'){
          try{
             const {notes,bank,rows,point}=portNotes(v)
             const copy={...v,notes,saved:notes,tone:null,generated:v.generated||t.example,probing:null}
             fxRun(copy,rows,v.skip,bank)
             copy.assumed={point,previous:v,comparison:r,positions:all.map((_,i)=>rows.length-all.length+i)}
             currentLab(u).fx=copy
          }catch(e){t.error=e.message}
       }else throw Error('Finish reviewing the channel assignment first.')
    }else if(op==='checkAll'&&r.status!=='limited'&&(r.possibilities.length||m.examples?.length)){
       const options=[...r.possibilities,...m.examples||[]]
       m.trial={options,choice:m.pick,examples:m.examples||[]}
       portAction(u,v,'applyPoint')
       delete m.trial
    }else if(op==='reviewPoint'&&r.status!=='limited'){
       const examples=m.examples??=portRivals(v.bank,all,r)
       m.trial={options:[...r.possibilities,...examples],examples,choice:m.pick}
       t.error=''
    }else if(op==='undoPoint'&&!t.twins&&all.length>1)portSet(v,t,all.slice(0,-1))
    else if(op==='probeDemo'&&t.example&&r.next){
       const b=v.bank,hz=r.next.hz
       portSet(v,t,[...all,t.twins?portExample(b,hz,withValues(b.d,{C1:220e-9}),'blue'):portExample(b,hz)])
    }
    else if(op==='another'&&!t.example&&all.length<6){
       v.tone={previous:t,text:'',hz:'',seq:0}
    }else if(op==='returnFit'&&!t.example){
       t.answer=all[0];t.at=null;t.equal=false;delete t.locator
    }else if(op==='sampleAt'&&/^\d$/.test(n)&&all[+n]){
       m.at=+n;t.answer=all[m.at];t.at=null;return
    }else if(op==='showPoint'&&/^\d{1,2}$/.test(n)&&r.possibilities[+n]){
       m.pick=+n;return
    }else if(op==='savePoints'){
       const report={...r,counterexamples:m.examples||null,example:!!t.example,revision:v.board.rev,netlist:v.bank.d.normalized}
       return {file:{filename:'benchguide-probes.json',mime:'application/json',body:JSON.stringify(report,null,2)+'\n'}}
    }else throw Error('Choose another recording or compare the current result.')
 }
 u.fxJump=true
}
const portCaption=p=>'CH'+p.reference+' input · CH'+(3-p.reference)+' at '+p.node
// Plot phase and gain together. A circular bound can cross the phase
// wrap or overlap another in gain alone. Both axes use the same scale.
function portPlot(r,pick){
 const a=r.next.bands
 const range=dim=>[Math.min(...a.map(b=>b.at[dim]-b.radius)),Math.max(...a.map(b=>b.at[dim]+b.radius))]
 const [l,h]=range(0),[b,t]=range(1)
 const scale=Math.min(274/(h-l),93/(t-b))
 const x=v=>150+(v-(l+h)/2)*scale,y=v=>59-(v-(b+t)/2)*scale
 const order=a.map((_,i)=>i).sort((i,j)=>(i===pick)-(j===pick))
 const shapes=order.map(i=>{
    const q=a[i],u=x(q.at[0]),v=y(q.at[1])
    return `<g transform="translate(${u} ${v})" stroke="${i===pick?'#8df3c3':'#efb873'}">
    <circle r="${scale*q.radius}" fill="currentColor" fill-opacity=".12" stroke-width="1.5" ${i===pick?'':'stroke-dasharray="4 2"'}/>
    <path d="M-3 0H3M0 -3V3"/></g>`
 }).join('')
 return `<svg viewBox="0 0 300 118" role="img" aria-label="Predicted channel ratios at ${esc(si(r.next.hz,'Hz',4))}. Selected range solid. Other ranges dashed.">
 <defs><pattern id="pf-net" width="15" height="15" patternUnits="userSpaceOnUse"><path d="M15 0H0V15" stroke="#25383f" fill="none"/></pattern></defs>
 <rect width="300" height="118" fill="url(#pf-net)"/>${shapes}</svg>
 <details><summary>Why this frequency?</summary>
 <p>Each circle contains a predicted ratio of channel 2 to channel 1, including phase. The solid circle follows your selection. Two separate circles cannot explain the same ratio under these assumptions.</p>
 <p>Predicted center and radius, in volts per volt. Horizontal is in phase. Vertical is a quarter cycle ahead.</p>
 ${pairs(a.map((q,i)=>[portCaption(r.possibilities[i]),q.at.map(z=>round(z,4)).join(', ')+' ± '+round(q.radius,4)]))}</details>`
}
function portMap(v,p){
 if(!p)return ''
 const loc=readingSites(v,{node:p.node})
 const holes=loc?.rows.map(q=>q.available[0])
 const diagram=pathDiagram(v.bank.d,p.ref||'',p.node,false,true,'search')
 const board=holes?.every(Boolean)?`<div class="rs-surface">${readingSurface(v.board,loc,p.node,holes)}</div>`:''
 const key=i=>{
    const input=i===p.reference,n=input?v.bank.src.nets[0]:p.node
    return `<span>CH${i} · ${esc(n)}${board?' · '+holes[input?1:0]:''}</span>`
 }
 return `<div class="pf-plan">
 <div class="pf-key">${key(1)}${key(2)}${board?' <span>Return · '+holes[2]+'</span>':''}</div>
 ${board||diagram}
 ${board?' <p class="pf-holes">Planned holes only. Green marks the signal, amber the input and return.</p>':''}
 ${board&&diagram?`<details><summary>View the schematic</summary>${diagram}</details>`:''}</div>`
}
function portReview(v,r,files,trial){
 const {options,examples,choice}=trial,p=options[choice]
 const title=examples.length?(r.possibilities.length?'A changed part can imitate a different connection.':'A changed part could explain this signal.'):'Check the channel assignment.'
 const match=examples.length?'Each changed value fits every recording with the other parts as marked. Select a row to explore it. A match does not prove a defect.':'No extra example found with one changed part. Other explanations can still fit.'
 const option=(q,i)=>`<button type="button" data-do="tone:tryPoint:${i}" class="pf-point" aria-pressed="${choice===i}">
  <span>${esc(portCaption(q))}<small>${q.ref?esc(q.ref+' · '+si(q.nominal,fxUnit({kind:q.ref[0]}),4)+' → '+si(q.value,fxUnit({kind:q.ref[0]}),5)):'Within tolerance'}</small></span>${icon(i===choice?'pin':'axis',16)}</button>`
 const results=p?files.map(t=>{
    const a=portOrdered(t,p.reverse),z=toneRatio(a,v.bank.load)
    return [si(t.hz,'Hz',4),si(z.inputPeak,'V',4)+' in · '+round(z.db,3)+' dB · '+round(z.phase,2)+'°']
 }):[]
 return `<div class="fx-advice pf-panel" tabindex="-1">
 <div class="fx-meta"><span>${v.tone.example?'Example':'Unverified'} · Check assumptions</span></div>
 ${lead(title,match)}
 <div class="pf-columns"><div>${p?`<h3>${esc(portCaption(p))}</h3>
 ${portMap(v,p)}
 <p>Estimated source peak and corrected response</p>${pairs(results)}`:''}</div>
 <div class="pf-choose">
 ${options.map(option).join('')}
 ${v.tone.twins?trial.reveal?`<p class="pf-answer"><b>We used blue.</b> C1 was 220 nF. That makes the two branches electrically identical. The capacitor value can identify a changed part. Only a separate record of the connection can identify the original probe.</p>`:btn('tone:revealBranch','Which branch did we use?','aperture','dg-out'):''}
 ${p?`<p>Try this connection at the design input of ${si(v.bank.src.value,'V',4)}. This adds ${files.length} unverified ${files.length===1?'note':'notes'}. All connections will be checked again, including the ones without an example.</p>`:''}
 ${v.tone.error?`<p role="alert" class="fx-check">${esc(v.tone.error)}</p>`:''}
 <div class="dg-actions">${p?btn('tone:applyPoint','Compare all connections','right','dg-primary'):''}
 ${btn('tone:cancelPoint','Back to locations','left','dg-out')}</div></div></div>
 <p class="pf-note">This check only varies one passive part from one tenth to ten times its marked value. It cannot prove a wiring fault, confirm calibration or authorize a physical test.</p></div>`
}
function portPanel(v){
 const t=v.tone,{report:r,captures:all,at,pick}=t.locator,p=t.answer
 if(t.locator.trial)return portReview(v,r,all,t.locator.trial)
 const single=r.status==='conditional',active=r.possibilities[pick],n=r.possibilities.length
 const rivals=t.locator.examples||[],risk=rivals.length>0
 const other=rivals[0]
 const question=risk?(single?'Two connections can look the same.':'A different part could explain this signal.'):r.status==='limited'?'Some points could not be checked.':single?'Channel '+active.reference+' fits the input.':
    n?'Where was the signal recorded?':'No point fits both channels.'
 const story=t.twins?'With the marked parts, the recording points to gold. A different capacitor or resistor on blue can produce the same signal. Try one change that tells them apart.':risk?(single?'With the marked parts, the recording points to '+active.node+'. ':'No match with the marked parts. ')+
    'Channel '+(3-other.reference)+' at '+other.node+(single?' also':'')+' fits if '+other.ref+' is '+si(other.value,fxUnit({kind:other.ref[0]}),4)+'. Check independent evidence before choosing.':r.status==='limited'?'Loading or the expected signal level prevents a full comparison. Check the receiver model.':
    single?'This model puts channel '+(3-active.reference)+' at '+active.node+'. Confirm the connections independently.':
    n?n+' possible connections remain. '+(r.next?'Another frequency can help tell them apart.':all.length>=6?'All six recording slots are in use.':'No available frequency separates them within these limits.'):
    'Check the circuit revision, input, probe settings and connections. No one-part example was found. Other explanations are still possible.'
 const option=(point,j)=>`<button type="button" data-do="tone:showPoint:${j}" aria-pressed="${j===pick}" class="pf-point">
    <span>${esc(portCaption(point))}</span>${icon(j===pick?'pin':'axis',16)}</button>`
 const seen=all.map((fit,i)=>`<button type="button" class="dg-b dg-out" data-do="tone:sampleAt:${i}" aria-pressed="${at===i}">${esc(si(fit.hz,'Hz',5))}</button>`).join('')
 const cue=r.next?si(r.next.hz,'Hz',4):''
 const next=r.next?`<div class="pf-next"><h3>Compare at ${esc(cue)}</h3><p>${r.next.count===1&&n===2?'The two predictions separate here.':r.next.count+' pairings have separate predictions.'} Keep both channel positions the same.</p>
 ${portPlot(r,pick)}
 ${t.example?btn('tone:probeDemo','Reveal '+cue,'play','dg-primary'):btn('tone:another','Add another CSV','plus','dg-primary')}</div>`:
    ''
 const rows=all.map(a=>[si(a.hz,'Hz',5),round(a.db,3)+' dB · '+round(a.phase,2)+'°'])
 return `<div class="tn-result fx-advice pf-panel" tabindex="-1">
 <div class="fx-meta"><span>${t.example?'Simulation':'Unverified CSV'} · Probe locations</span><b>${all.length} ${all.length===1?'recording':'recordings'}</b></div>
 ${lead(question,story)}
 ${t.error?`<p role="alert" class="fx-check">${esc(t.error)}</p>`:''}
 <div class="pf-columns"><div class="pf-traces">
 <div class="dg-actions pf-times" role="group" aria-label="Show a recording">${seen}</div>
 ${toneGraph(p,t.equal,t.at??Math.floor(p.plot.length/2),true)}
 <div class="tn-scale">${btn('tone:scale',t.equal?'Show true amplitudes':'Match heights for timing','graph','dg-out')}<span>${t.equal?'Equal height':'One scale'}</span></div>
 ${portMap(v,active)}
 </div><div class="pf-choose">
 ${n?`<h3>Within marked tolerances</h3>${r.possibilities.map(option).join('')}`:''}
 ${next}
 ${risk?`<div class="pf-risk">${icon('tree',16)} <b>${rivals.length} ${rivals.length===1?'alternative':'alternatives'} with a changed part</b></div>`:''}
 ${risk?btn('tone:checkAll',t.twins?'Test both branches':'Check all connections','right','dg-primary'):''}
 ${r.status==='limited'?'':btn('tone:reviewPoint',risk?'Compare explanations':single?'Review this assignment':'Could a part explain this?','aperture',single&&!risk?'dg-primary':'dg-out')}
 ${r.unknown.length?`<p class="fx-check">Unchecked · ${esc(r.unknown.map(o=>o.node+' ('+o.reason+')').join(', '))}</p>`:''}
 <div class="dg-actions">${!r.next&&!t.example&&all.length<6?btn('tone:another','Add another CSV','plus','dg-out'):''}
 ${all.length>1&&!t.twins?btn('tone:undoPoint','Undo last recording','undo','dg-out'):''}
 ${t.example?btn('tone:desk','Read my CSV','folder','dg-out'):btn('tone:returnFit',all.length>1?'Keep first recording only':'Back to first fit','left','dg-out')}
 ${btn('tone:savePoints','Save report','save','dg-out')}
 ${t.example&&single&&!t.twins?btn('tone:twins','Try a misleading signal','tree','dg-out'):''}</div>
 </div></div>
 <p class="pf-note">The first comparison assumes one channel is the buffered input (${esc(r.source)}) and every part is within tolerance. The next check allows one changed part.</p>
 <details><summary>Review the channel ratios</summary>
 <p>Channel 2 divided by channel 1, as recorded. Each file must contain simultaneous channels. Files at different frequencies are separate captures.</p>
 ${pairs(rows)}
 <p>The model accounts for the same receiver on each strip. A wrong part, different attenuation, unsynchronized channels or a missing load can imitate another point. These comparisons are separate from any saved repair evidence.</p>
 <p>Leave hardware disconnected and unpowered.</p></details></div>`
}
