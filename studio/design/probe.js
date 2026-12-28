// Compare three complex voltages on the same linear network. A changed
// readout is not the same thing as a disturbance at the node being sensed.
function probeRows(d,load=defaultLoad,extra=0){
 requireBG([0,1,5,20].includes(extra),'Choose a tap capacitance from the list.')
 requireBG(d.canSim&&!d.acPractice&&validLoad(load),'A single source, an output and a valid input model are required.')
 const bare=mna(d.parts),index=bare.names.indexOf(d.out)
 const attached=loadedModel(d,{...load,stray:load.stray+extra*1e-12})
 const node=attached.m.names.indexOf(d.out),readout=attached.targets[d.out]
 requireBG(index>=0&&node>=0&&Number.isInteger(readout),'Choose a resolved output.')
 const suppressed=mna(d.parts.map(p=>p.kind==='V'?{...p,value:0}:p))
 suppressed.drive[index]=1
 const ph=z=>180*Math.atan2(z[1],z[0])/Math.PI
 const within=q=>Math.abs(q.phase)<=5&&Math.abs(q.db)<=.5
 return tones.map(hz=>{
    const base=ac(bare,hz)[index],now=ac(attached.m,hz)
    const z=mod(ac(suppressed,hz)[index])
    const mag=mod(base),measured=mod(now[readout]),affected=mod(now[node])
    const row={hz,z,mag,measured,affected}
    if(![z,mag,measured,affected].every(finite)||Math.min(mag,measured,affected)<1e-6*Math.abs(attached.amplitude))
       return {...row,reason:'unresolved',node:null,tap:null}
    const effect=v=>({db:20*Math.log10(mod(v)/mag),phase:radDiff(ph(v),ph(base))})
    const a=effect(now[node]),b=effect(now[readout])
    return {...row,node:a,tap:b,reason:!within(a)?'disturbed':!within(b)?'receiver':'inside'}
 })
}
function probeSetup(u){
 const f=product(u)
 let d,load=defaultLoad,label='',revision
 if(u.lab?.active){
    const {q,w,facts,raw,waiting}=assessedLab(currentLab(u))
    requireBG(!waiting,'The previous observation expired. Inspect the new revision first.')
    d=w.d;revision=w.rev;label=q.title
    if(facts.current)load=raw.load
 }else{
    d=parseBench(deckF(f.d.lanes[f.lane]),'Input '+refLetter(f.lane),'out')
    label=f.d.name+' · input '+refLetter(f.lane);revision=f.rev
 }
 const stamp=stampF([label,revision,d.normalized,d.out,load])
 return {stamp,d,load,label,revision}
}
function openProbe(u,mode){
 const source=probeSetup(u)
 const enabled=source.d.canSim&&!source.d.acPractice
 u.probe={source,index:6,example:0,mode:enabled&&mode!=='receiver'?'project':'receiver',enabled,extra:0}
 u.modal='loading';u.running=false
}
function probeValues(u){
 const v=u.probe
 requireBG(v&&v.source.stamp===probeSetup(u).stamp,'The circuit changed. Reopen the loading study.')
 const {d,load}=v.source
 if(v.mode==='project')return probeRows(d,load,v.extra)
 return tones.map(hz=>leadStudyF(v.example,hz))
}
function probeOp(u,op,num){
 if(op==='open'){openProbe(u,num);return}
 const v=u.probe
 requireBG(v&&u.modal==='loading','Open the loading study first.')
 if(op==='sample'&&integerF(+num,0,6)){v.index=+num;return}
 if(op==='example'&&integerF(+num,0,2)){v.example=+num;v.index=6;return}
 if(op==='extra'&&[0,1,5,20].includes(+num)){v.extra=+num;return}
 if(op==='mode'&&(num==='receiver'||num==='project'&&v.enabled)){v.mode=num;return}
 if(op==='export'){
    const rows=probeValues(u)
    const payload=v.mode==='project'?{revision:v.source.revision,output:v.source.d.out,
       nominal:v.source.d.normalized,load:v.source.load,extra_pf_per_strip:v.extra}:
       {reference:'100 kΩ resistive source',case:receiverCasesF[v.example][0],load:KIT.scan.envelope_point}
    return {file:{filename:'benchguide-loading.json',mime:'application/json',body:JSON.stringify({
       scope:'Simulated loading only',physical:false,permit:false,phaseUnit:'degrees',voltageUnit:'V',impedanceUnit:'ohms',
       magnitudeUnit:'dB relative to the unprobed circuit',...payload,rows
    },null,2)+'\n'}}
 }
 throw Error('Choose a loading comparison.')
}
function probeBars(series){
 const high=Math.max(5.6,...series.filter(([,v])=>v).map(([,v])=>Math.abs(v.phase)*1.1))
 return `<div class="pr-bars">${series.map(([name,v])=>`<div>
    <span>${esc(name)}</span><div class="pr-value" style="--at:${5/high*100}%;--fill:${v?Math.abs(v.phase)/high*100:0}%;--color:${v&&Math.abs(v.phase)>5?orange:green}"><i></i></div>
    <em>${v?round(v.phase,4)+'°':'—'}</em><em>${v?round(v.db,5)+' dB':'—'}</em>
 </div>`).join('')}</div>`
}
function probePanel(u){
 const v=u.probe,{source,index}=v,rows=probeValues(u),r=rows[index],project=v.mode==='project'
 const choices=project?[0,1,5,20].map(p=>btn('probe:extra:'+p,p?'+'+p+' pF':'As modeled','',on(p===v.extra))):
    receiverCasesF.map(([title],k)=>btn('probe:example:'+k,title,'',on(k===v.example)))
 const series=project?[['At the output',r.node],['Receiver input',r.tap]]:
    [['At the circuit',r.node],['Original receiver',r.old],['Draft receiver',r.lead]]
 const notes={inside:'Both modeled changes are inside the comparison limits.',disturbed:'The probe changes the output beyond the comparison limits. Correcting a display cannot undo that change.',receiver:'The receiver input differs too much even though the node stays in range.',unresolved:'A response is too close to zero for a meaningful relative comparison.'}
 const words=project?['Effect at '+si(r.hz,'Hz'),notes[r.reason]]:receiverWordsF(r)
 const style=project?r.reason==='inside':['both','improved'].includes(r.reason)
 const data=project?[['Before probing',si(r.mag,'V',4)],['Output with taps',si(r.affected,'V',4)],['Receiver input',si(r.measured,'V',4)],['Output impedance',si(r.z,'Ω',4)]]:
   [['Extra tap load',r.extra+' pF'],['Channel skew',r.skew+' ns'],['Largest phase magnitude across feedback settings',round(r.worst.phase,4)+'°']]
 return `<div class="dg-seg pr-switch">${btn('probe:mode:project','My circuit','board',on(project),!v.enabled)}${btn('probe:mode:receiver','100 kΩ reference','graph',on(!project))}</div>
   <p>${project?esc(source.label)+' · r'+source.revision+'. Compare the planned output with and without the buffered inputs. Add stray capacitance at each strip.':'A separate resistive source at the edge of the model. A feedback network can change the displayed phase while the probe still loads the circuit.'}</p>
   <div class="dg-actions pr-toggle">${choices.join('')}</div>
   <div class="pr-tones">${tones.map((v,i)=>btn('probe:sample:'+i,si(v,'Hz'),'',on(index===i))).join('')}</div>
   <div class="pr-finding ${style?'':'pr-fail'}">${line(words[0],style?'graph':'warn')}<p>${esc(words[1])}</p></div>
   ${probeBars(series)}
   <small>Bars show phase magnitude. The mark is 5°. Gain is relative to the unprobed output. The comparison limits are ±5° and ±0.5 dB.</small>
   ${pairs(data)}
   <details><summary>What this calculation includes</summary>
    <p>${project?'All non-ground strips include the modeled tap, series resistance and receiver input. The values come from the design. Each tone uses the same source and the record’s load when available. Channel skew, gain calibration and switching are excluded.':'The reference uses one tap, the sampled receiver parameters, channel skew and eight combinations of feedback resistor and capacitor limits. Excess tap loading is rejected even if the reading happens to look right.'}</p>
    <p>This is a linear model. No physical calibration, switch timing or contact is qualified by the comparison. The study leaves every observation unchanged.</p>
   </details>
   ${btn('probe:export','Save seven frequencies','save','dg-out')}`
}
