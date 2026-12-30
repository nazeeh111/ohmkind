// Compare two independent sets of notes. Neither is inspection evidence.
// Match by point AND frequency, never by list order. Test the final set
// jointly because every row must describe the same component values.
const followKey=r=>r.part?'part,'+r.part:r.hz?'ac,'+r.node+','+r.hz:'dc,'+r.node
function followList(v){
 const {d,tests}=v.bank
 const out=tests.filter(t=>t.node===d.out)
 const list=v.rows.slice()
 if(!list.some(t=>!t.part&&!t.hz&&t.node===d.out))list.push({...out[0],test:tests.indexOf(out[0])})
 if(!list.some(t=>t.hz&&t.node===d.out)){
    const choices=out.filter(t=>t.hz).map(t=>({...t,test:tests.indexOf(t)}))
    const point=choices.find(t=>t.hz===100&&typeof fxScreen(v.bank,v.bank.boxes[0],t.test)==='object')||
       choices.find(t=>typeof fxScreen(v.bank,v.bank.boxes[0],t.test)==='object')
    if(point)list.push(point)
 }
 return list
}
function followObstacle(b,r){
 if(r.part)return ''
 const target=b.boxes[0]
 if(!fxGet(b,target,r.test))return 'unbounded'
 if(!target.screen)target.screen=[]
 const screen=target.screen[r.test]??(target.screen[r.test]=fxScreen(b,target,r.test))
 return typeof screen==='object'?'':screen
}
function followFit(b,r){
 if(followObstacle(b,r))return 'unsuitable'
 return fxAlive(b,b.boxes[0],r)?'within':'outside'
}
function followCompare(v,text){
 const {d,load}=v.bank
 const {bank,rows}=fxParse(d,text,load,v.bank,34)
 const byKey=new Map(rows.map(t=>[followKey(t),t]))
 const first=followList(v)
 const checks=first.map((r,i)=>{
    const key=followKey(r),t=byKey.get(key)
    byKey.delete(key)
    const reason=followObstacle(v.bank,r)||(t?followObstacle(bank,t):'')
    return {key,before:i<v.rows.length?r:null,after:t||null,reason,status:reason?'unsuitable':t?followFit(bank,t):'missing'}
 })
 for(const [key,t] of byKey)checks.push({key,before:null,after:t,reason:followObstacle(bank,t),status:followFit(bank,t)})
 const rejected=checks.filter(c=>c.status==='outside')
 const unstable=checks.some(c=>c.status==='unsuitable')
 const missing=checks.filter(c=>c.status==='missing')
 const consistent=!rejected.length&&fxJoint(bank,bank.boxes[0],rows)
 const firstFailed=!v.answer.groups.some(g=>!g.ref)
 const changing=rows.some(t=>t.hz&&t.node===d.out)
 const noTone=!changing&&!first.some(r=>r.hz&&r.node===d.out)
 const verdict=unstable||noTone?'loading':!consistent?'outside':missing.length||!changing?'partial':
    !firstFailed?'unclear':'compatible'
 return {verdict,checks,consistent,changing,firstFailed,noTone,hardwarePermit:false,repairEvidence:false}
}

// The grid and the paste editor are two views of the same notes. Keep
// supplemental rows, their units and their entered precision across views.
function followRows(v,text){
 const wanted=followList(v)
 const parsed=text.trim()?fxParse(v.bank.d,text,v.bank.load,v.bank,34).rows:[]
 const lines=text.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split(',').map(x=>x.trim()))
 const map=new Map(parsed.map((r,i)=>[followKey(r),lines[i]]))
 const expected=new Set(wanted.map(followKey))
 return [...wanted,...parsed.filter(r=>!expected.has(followKey(r)))].map((r,i)=>{
    const id=followKey(r),cells=map.get(id)
    const prefix=cells?cells.slice(0,r.hz?3:2):id.split(',')
    return {r,prefix,level:cells?.[prefix.length]||'',phase:r.hz&&cells?cells[4]:'',
       target:i>=wanted.length?'Additional check':i>=v.rows.length?'Functional check':fxValue(v,v.rows[i])}
 })
}
const followName=r=>r.part?r.part+' value':r.node+(r.hz?' at '+r.hz+' Hz':' · DC')
function followText(t){
 if(!t.sheet||!t.dirty)return t.text
 const out=[]
 for(const {r,prefix,level,phase} of t.sheet){
    const parts=(r.hz?[level,phase]:[level]).map(s=>s.trim().replace(/−/g,'-'))
    if(!parts.some(Boolean))continue
    requireBG(parts.every(s=>s&&!/[\r\n,]/.test(s)),followName(r)+'. '+(r.hz?'Enter both values or leave both blank. ':'')+'Use a point for decimals.')
    out.push([...prefix,...parts].join(','))
 }
 const text=out.join('\n')
 requireBG(text.length<=4096,'The entries exceed the limit of 4,096 characters. Shorten them before continuing.')
 return text
}
function followField(v,field,value){
 const match=/^fr-(\d+)-(level|phase)$/.exec(field)
 const t=v?.follow,f=match&&t?.sheet?.[+match[1]]
 if(!f||v.tone||t.result||(match[2]==='phase'&&!f.r.hz))return
 f[match[2]]=value;f.fromPair=false
 t.dirty=true
}
function followEdit(v,op,z){
 const t=v.follow
 t.error='';t.returnRow=null
 try{
    if(op==='pair'){
       const f=/^\d+$/.test(z)&&t.sheet?.[+z]
       requireBG(f?.r.hz&&!f.level.trim()&&!f.phase.trim(),'Clear both fields for this frequency before loading another pair.')
       v.tone={repeat:f,seq:0,hz:'',text:''}
    }else if(op==='grid'){
       t.sheet=followRows(v,t.text);t.dirty=false
    }else{
       const text=followText(t)
       if(op==='check'){
          requireBG(text.trim(),'Enter at least one new reading. Leave any unavailable checks blank.')
          t.result=followCompare(v,text)
       }else t.sheet=null
       t.text=text;t.dirty=false
    }
 }catch(e){t.error=e.message}
}
function followGrid(v,t){
 const field=(i,key,name,label,value)=>`<label>${esc(label)}${inp('fr-'+i+'-'+key,name+' · '+label,value,'spellcheck="false" autocomplete="off" maxlength="64"')}</label>`
 return `<div class="fr-sheet" role="group" aria-label="Readings after the change">${t.sheet.map(({r,prefix,level,phase,target,fromPair},i)=>{
    const name=followName(r)
    const unit=r.part?'Value ('+fxUnit(fxPart(v,r.part))+')':r.hz?prefix[0]==='volts'?'Amplitude (V)':'Gain (dB)':'Voltage (V)'
    return `<div class="fr-row">
    <div><b>${esc(name)}</b><span>${esc((i<v.rows.length?'Was ':'')+target)}</span>${fromPair?'<span class="fr-source">From buffered pair</span>':''}</div>
    <div>${field(i,'level',name,unit,level)}${r.hz?field(i,'phase',name,'Phase (°)',phase):''}
    ${r.hz?btn('fx:pair:'+i,'Read CSV','graph','dg-out',false,'Read a simultaneous buffered pair for '+name):''}</div></div>`
 }).join('')}</div>`
}
function followTable(v,z){
 const state={within:'In range',outside:'Outside',missing:'Missing',unsuitable:'Check setup'}
 const help={impedance:'The source impedance may exceed 100 kΩ.',level:'The signal could fall below 1 mV.',
    loading:'The receiver could change this reading too much.',unbounded:'The model cannot bound this response.'}
 return `<div class="fx-follow">${z.checks.map(q=>{
    const r=q.after||q.before||followList(v).find(t=>followKey(t)===q.key)
    let nominal=''
    if(q.after&&q.status!=='unsuitable'){
       try{
          const reading=fxRead(v.bank,q.after,v.bank.d)
          if(reading.part||finite(reading.volts)&&finite(reading.deg))nominal=fxValue(v,reading)
       }catch{} // An unavailable illustration must not change the result.
    }
    return `<div><div><b>${esc(followName(r))}</b><span class="${q.status==='within'?'fr-ok':'fx-check'}">${esc(state[q.status])}</span></div>
    <div><span>${q.before?'Was '+esc(fxValue(v,q.before)):'Additional check'}</span><span>${q.after?'Now '+esc(fxValue(v,q.after)):'No new reading'}</span></div>
    ${q.reason?`<small class="fx-check">${esc(help[q.reason])}</small>`:''}
    ${nominal?`<small>Nominal prediction · ${esc(nominal)}</small>`:''}</div>`
 }).join('')}</div>`
}

// Keep practice in its own station. Synthesize the two receiver channels,
// then compare through the same fit and note parser used for saved data.
function followPractice(u){
 const root=contextLab(u),s=createE(),stage=initial()
 openFileD(stage,benchFixtures.passive,'filter.asc','out')
 startBenchE(s,stage)
 let n=1
 while(root.states.has('stage-recheck-'+n))n++
 openStation(u,newStation('stage-recheck-'+n,s,'Example · Capacitor repair'))
 const v=fxOpen(u),b=v.bank,load=b.load
 const hz=100,omega=2*Math.PI*hz
 const re=1+load.series/load.rin,im=omega*load.series*load.cin
 const input=b.src.value/Math.hypot(re,im),angle=-Math.atan2(im,re)
 const set=cap=>{
    const model=withValues(b.d,{C1:cap})
    const y=fxRead(b,{node:b.d.out,hz},model)
    const data=['time_s,ch1_v,ch2_v']
    for(let i=0;i<257;i++){
       const t=i/4000,x=omega*t
       data.push([t,.014+input*Math.cos(x+angle),-.011+y.volts*Math.cos(x+y.deg*Math.PI/180)].join(','))
    }
    const ac=toneLine(toneRead(data.join('\n')),b.d.out,load)
    const dc='dc,out,'+fxRead(b,{node:b.d.out,hz:0},model).volts
    return [ac,dc,'part,R1,10k']
 }
 const before=set(1e-6),smaller=set(220e-9),planned=set(100e-9)
 v.generated=true;v.saved=v.notes=before.join('\n')
 fxRun(v,fxParse(b.d,v.notes,load,b).rows)
 v.workshop={rows:v.rows,cases:{dc:smaller.slice(1),wrong:smaller,right:planned}}
 followTrial(v,'dc')
 u.modal='diagnosis';u.fxJump=true
}
function followTrial(v,key){
 const bank=v.workshop
 requireBG(v.generated&&bank?.rows===v.rows&&!v.edit&&['dc','wrong','right'].includes(key),'Reopen the capacitor exercise.')
 const text=bank.cases[key].join('\n')
 v.follow={trial:key,text,result:followCompare(v,text)}
}
// Reconstruct two cycles from each matched magnitude and phase. This is
// an illustration on a common voltage scale, never a sample record.
const followCurves=z=>z.checks.filter(q=>q.before?.hz&&!q.reason)
function followPlot(v,t){
 const rows=followCurves(t.result)
 if(!rows.length)return ''
 const i=Number.isInteger(t.curve)&&rows[t.curve]?t.curve:0
 const {before,after}=rows[i]
 let center
 try{center=fxRead(v.bank,before,v.bank.d)}catch{return ''}
 const series=[[center,'Nominal','#d1dee2','2 5'],[before,t.paired?'Note':'Before','#ffc277','8 5'],[after,t.paired?'Model':'After','#80e9c3','none']]
 const top=Math.max(...series.map(([r])=>r?.volts||0))
 if(!finite(top)||!(top>0))return ''
 const plotted=series.filter(([r])=>r)
 const lines=plotted.map(([r,,color,dash])=>{
    const [a,b]=fxCoordinate(r)
    const points=Array.from({length:181},(_,j)=>{
       const x=j*Math.PI/45
       return (12+3.2*j).toFixed(1)+','+(82-68*(a*Math.cos(x)-b*Math.sin(x))/top).toFixed(2)
    })
    return `<polyline points="${points.join(' ')}" stroke="${color}" stroke-width="2.5" stroke-dasharray="${dash}" vector-effect="non-scaling-stroke" fill="none"/>`
 }).join('')
 const levels=plotted.map(([r,label])=>`<span><i></i>${label} <b>${si(r.volts,'V',4)}</b></span>`).join('')
 const label=followName(before)
 return `<div class="fr-plot">
 <div class="fr-title"><b>${esc(label)}</b><span>Two modeled cycles · ${si(2/before.hz,'s',3)}</span></div>
 <svg viewBox="0 0 600 164" role="img" aria-label="Reconstructed from gain and phase notes at ${quote(label)}. Peak voltages are listed below.">
 <defs><pattern id="fr-grid" x="12" y="2" width="36" height="20" patternUnits="userSpaceOnUse"><path d="M36 0H0V20" fill="none" stroke="#33494d" stroke-width="1"/></pattern></defs>
 <rect width="600" height="164" fill="url(#fr-grid)"/><path d="M12 82H588" stroke="#758b8d"/>${lines}</svg>
 <div class="fr-levels">${levels}</div>
 ${rows.length>1?`<div class="fr-paging">${btn(t.paired?'fx:pairPoint:'+(i-1):'fx:curve:prev','Previous','left','dg-out',!i)}<span>${i+1} of ${rows.length}</span>${btn(t.paired?'fx:pairPoint:'+(i+1):'fx:curve:next','Next','right','dg-out',i===rows.length-1)}</div>`:''}
 </div>`
}
function followLesson(v,t){
 const {verdict}=t.result,initial=verdict==='partial',ok=verdict==='compatible'
 const title=initial?'One volt. Is it fixed?':ok?'The signal is back.':'Closer, but still too slow.'
 const copy=initial?'A 1 µF capacitor made this signal too small. R1 measures 10 kΩ and the steady output still reads 1 V. Compare two replacements at 100 Hz.':
   ok?'With 100 nF, the signal matches the design in size and timing. Both the steady and changing checks are back in range.':
   'At 220 nF, the steady output is still 1 V. The capacitor takes longer to charge, so each swing is smaller and arrives late.'
 const option=(key,label)=>`<button type="button" class="dg-b" data-do="fx:trial:${key}" aria-pressed="${t.trial===key}"><span>${label}</span></button>`
 return `<div class="fx-enter fx-advice fr-panel fr-lesson" tabindex="-1">
 <div class="fx-meta"><span>Simulated repair · C1</span><b>Target 100 nF</b></div>
 ${lead(title,copy)}
 <div class="fr-options" role="group" aria-label="Compare replacements">
 ${option('dc','Steady only')}${option('wrong','Try 220 nF')}${option('right','Try 100 nF')}</div>
 ${followPlot(v,t)}
 <div class="fr-foot"><b class="${ok?'fr-ok':'fx-check'}">${initial?'Signal check missing':ok?'All three checks in range':'Signal outside tolerance'}</b>
 ${btn('fx:prior','Why C1?','help','dg-out')}${ok?btn('fx:balance','Try two wrong parts','right','dg-primary'):''}${btn('fx:export','Save example','save','dg-out')}</div>
 <details><summary>What was checked?</summary>${followTable(v,t.result)}
 <p>The chart reconstructs two cycles from simulated gain and phase readings. Each model uses the same input and receiver. Real wiring and contact are unverified. Keep hardware disconnected.</p></details>
 </div>`
}

function followNotes(v){
 const t=v.follow,z=t.result
 if(t.trial)return followLesson(v,t)
 const messages={
    loading:['Check the receiver model.',z?.noTone?'None of the standard output tones passes the signal and loading checks. This comparison cannot confirm recovery.':'This setup could change or hide the signal. Review the flagged readings. This comparison is inconclusive.'],
    outside:['The signal still needs work.','The new readings cannot all be explained by this design within tolerance. Check the highlighted rows and the connections.'],
    partial:['Some checks are missing.','Repeat every earlier observation. Include the steady output and an output tone. DC alone cannot check a filter.'],
    unclear:['Both sets allow a normal circuit.','The earlier notes did not establish a failure. This cannot confirm a repair.'],
    compatible:['Back inside the modeled limits.','The earlier notes ruled out ordinary variation. The new readings allow it. This comparison cannot establish the cause or verify a physical repair.']
 }
 const summary=z?messages[z.verdict]:['Repeat the same checks.',t.sheet?'Enter the new values from the same circuit and receiver. Leave any unavailable checks blank.':'Paste a second set of readings. The order does not matter.']
 const fields=t.sheet?followGrid(v,t):`<label for="fxAfter">Readings after the change</label>
 <textarea id="fxAfter" data-field="fxAfter" rows="5" maxlength="4096" spellcheck="false" placeholder="ac,point,Hz,dB,degrees&#10;dc,point,volts&#10;part,ID,value">${esc(t.text)}</textarea>
 <p>Copy the row labels below and append the new readings after a comma. Use gain in dB and phase in degrees for an AC row.</p>`
 const hints=t.sheet&&t.sheet.some(f=>f.r.part)?'<p>Use an independent part reading with its prefix, such as 2.2kΩ, 47nF or 5mH.</p>':''
 return `<div class="fx-enter fx-advice fr-panel" tabindex="-1">${lead(...summary)}
 ${t.error?`<p class="fx-check" role="alert">${esc(t.error)}</p>`:''}
 ${z?'':fields+hints}
 <div class="dg-actions">${z?btn('fx:revise','Edit follow-up','edit','dg-primary')+btn('fx:export','Save comparison','save','dg-out'):
    btn('fx:check','Compare readings','right','dg-primary')+(t.sheet?btn('fx:bulk','Paste a list','edit','dg-out'):btn('fx:grid','Use guided fields','edit','dg-out'))}
 ${btn('fx:prior','First readings','left','dg-out')}</div>
 ${z?followPlot(v,t)+followTable(v,z):t.sheet?'':pairs(followList(v).map((r,i)=>[followKey(r),i<v.rows.length?fxValue(v,r):'Functional check']))}
 ${z?.verdict==='outside'&&z.checks.every(q=>q.status!=='outside')?'<p class="fx-check">Each line can fit on its own. No single set of allowed part values can explain the combination in this model.</p>':''}
 ${z?'<p>Nominal predictions use the marked parts and modeled receivers. Checks allow tolerances. AC compares gain and phase. It cannot verify the drive level.</p>':''}
 <p>Unverified notes only. This cannot check wiring, contact or an actual repair. Leave hardware disconnected.</p></div>`
}
