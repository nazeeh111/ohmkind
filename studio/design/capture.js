function spokenSample(z){
 const {i,ref,observed,prior,xLabel,format,bounds}=z
 const words=[xLabel(i),'model '+format(ref[i]),'this record '+format(observed[i])]
 if(prior)words.push('before edit '+format(prior[i]))
 words.push('model band '+format(bounds[i][0])+' to '+format(bounds[i][1]))
 return words.join(', ')
}
// Never infer switch times or sample windows from a reduced recording.
// Each dot is one logged completion shared by the two ADC lanes.
function captureMap(w){
 if(!w||w.waitingE||!Array.isArray(w.observed)||!w.observed.length)return null
 const raw=reportedE(w),cap=raw?.capture
 if(!cap||!Array.isArray(cap.pair)||!Array.isArray(cap.blockTimes)||cap.blockTimes.length!==10)return null
 if(!feasibleTimesE(w.observed.map(r=>r?.capture).filter(c=>c?.blockTimes)))return null
 if(diagnosticMetrics(w).status==='unavailable')return null
 const circuit=measuredCircuit(w)
 if(!circuit)return null
 const lanes=cap.pair.map((strip,i)=>{
    const members=[...circuit.pins.values()].filter(p=>p.node===strip).map(p=>({pin:p.lead,site:p.site}))
    return {channel:i+1,role:i?'Output':'Input',strip,members}
 })
 if(lanes.length!==2||lanes.some(l=>!l.members.length)||lanes[0].strip===lanes[1].strip)return null
 const stamps=cap.blockTimes.map(s=>BigInt(s)),first=stamps[0]
 const freq=[null,null,10,...tones]
 const blocks=stamps.map((time,i)=>({
    number:i+1,mode:i===0?'dc':i===1?'step':'tone',frequency:freq[i],
    title:i===0?'DC':i===1?'Step':si(freq[i],'Hz',3)+(i===2?' #1':i===3?' #2':''),
    endNs:String(time),elapsedNs:String(time-first),intervalNs:i?String(time-stamps[i-1]):null
 }))
 return {revision:w.rev,origin:raw.origin,lanes,blocks}
}
function captureText(ns){
 const value=BigInt(ns)
 const sub=String(value%1000000n).padStart(6,'0').replace(/0+$/,'')
 return String(value/1000000n)+(sub?'.'+sub:'')+' ms'
}
function blockGraphic(data,index,narrow){
 const W=narrow?326:674,H=128,g=new Canvas(W),lo=narrow?56:76,hi=W-18
 const scale=Number(data.blocks.at(-1).elapsedNs)
 g.rect(0,0,W,H,'#10181b',12)
 for(const [j,c] of [violet,green].entries()){
   g.label(narrow?8:17,48+39*j,'CH '+(j+1),13,c,660)
   g.line(lo,43+j*39,hi,43+j*39,'#425453',2)
 }
 const crowded=data.blocks.slice(1).some(b=>Number(b.intervalNs)/scale*(hi-lo)<20)
 const x=k=>lo+(hi-lo)*(crowded?k/(data.blocks.length-1):Number(data.blocks[k].elapsedNs)/scale)
 const selected=x(index)
 g.rect(selected-9,8,18,91,'#4e3725',7)
 for(const [i] of data.blocks.entries()){
    const active=i===index,mark=active?orange:dim
    g.mid(x(i),24,String(i+1),12,mark,active?740:500,true)
    g.line(x(i),36,x(i),89,active?orange:'#536977',active?2:1,'3 3')
    for(const [j,c] of [violet,green].entries())g.circle(x(i),43+39*j,active?6:4,c,'#10191d',1.4)
 }
 g.label(lo,115,'0 ms',12,dim,500,'start',true)
 g.label(hi,115,captureText(data.blocks.at(-1).elapsedNs),12,dim,500,'end',true)
 return {drawing:stage(g,W,H,'capture'),crowded}
}
function capturePanel(u){
 const q=currentLab(u),data=captureMap(q?.core.w)
 if(!data)return '<p>The old capture is unavailable. Open a current paired recording.</p>'
 const k=q.blockIndex,b=data.blocks[k]
 if(!b)return '<p>Choose a current acquisition block.</p>'
 const tone=b.mode==='tone',graphic=blockGraphic(data,k,u.narrow)
 const lanes=data.lanes.map(l=>`<div>
   <b>CH ${l.channel} · ${l.role} · strip ${l.strip}</b>
   <div class="dg-actions">${l.members.map(p=>btn('capture:pin:'+p.pin,p.pin+' · '+p.site,'','dg-out')).join('')}</div>
 </div>`).join('')
 const notes=b.mode==='dc'?'The steady reading is a separate acquisition. A steady voltage can miss a slow response.':
    b.mode==='step'?'Step time starts at the input edge inside block 2. The 1 ms point on the graph is relative to that edge.':
    b.frequency===10?'Blocks 3 and 4 are separate 10 Hz recordings. One combined result supplies both the gain and phase plots.':
    'The gain and phase at this frequency come from the same pair of inputs.'
 const dc=q.core.w.report
 const compare=b.mode==='dc'?pairs([['DC model',si(dc.model.nominal.dc[0],'V',4)],['DC record',si(dc.samples.dc[0],'V',4)]]):
   tone?btn('capture:plot:db','Show gain','graph','dg-out')+btn('capture:plot:phase','Show phase','graph','dg-out'):
   btn('capture:plot:step','Show step','graph','dg-out')
 return `<div class="cq-intro"><b>${data.origin==='simulated'?'Simulated pair':'Imported pair'} · r${data.revision}</b>
    <p>Read down for two channels sampled together. Read across for ten blocks captured one after another.</p></div>
   <div class="cq-lanes">${lanes}</div>
   <div class="cq-chart">${graphic.drawing}
     <small>${graphic.crowded?'Blocks shown in order with equal spacing because the delays vary widely. Select one for its timing.':'Block completion times relative to the first. The dots show when a block ended.'}</small>
   </div>
   <div class="cq-picks" role="group" aria-label="Acquisition blocks">${data.blocks.map((v,i)=>`<button type="button" data-do="capture:pick:${i}" aria-pressed="${i===k}"><span>${v.number}</span><b>${v.frequency===10?'10 Hz<i> #'+(v.number-2)+'</i>':esc(v.title)}</b></button>`).join('')}</div>
   <div class="cq-summary" role="status"><b>Block ${b.number} · ${esc(b.title)} · +${captureText(b.elapsedNs)}</b>
     <p>${esc(notes)}</p>
     ${b.intervalNs?'<small>Since the previous completion · '+captureText(b.intervalNs)+'</small>':''}
   </div>
   <div class="dg-actions">${compare}</div>
   <small>Select a pin to locate it in the current inspection. The recorded groups do not prove a physical probe position. Switch times and raw waveforms need the original acquisition log.</small>`
}
function captureAction(u,op,key){
 const q=currentLab(u)
 requireBG(u.lab?.active&&q?.tab==='Signals'&&(op==='open'||u.modal==='captureMap'),'Open a current signal comparison first.')
 const data=captureMap(q.core.w)
 requireBG(data,'A complete, current two-channel recording is required.')
 if(op==='open'){
    q.blockIndex=q.mode==='step'?1:q.index===0?2:q.index+3
    u.modal='captureMap';u.running=false;return
 }
 if(op==='pick'){
    const i=Number(key)
    requireBG(Number.isInteger(i)&&data.blocks[i],'Choose an acquisition block.')
    q.blockIndex=i;return
 }
 if(op==='pin'){
    requireBG(data.lanes.some(l=>l.members.some(m=>m.pin===key)),'Choose a member of one of these two groups.')
    labAction(u,'follow',key);u.modal='';return
 }
 const b=data.blocks[q.blockIndex]
 requireBG(op==='plot'&&(b.mode==='step'?key==='step':b.mode==='tone'&&['db','phase'].includes(key)),'Choose a response for the selected block.')
 labAction(u,'plot',key)
 q.index=key==='step'?19:tones.indexOf(b.frequency)
 u.modal='';u.top=true
}
