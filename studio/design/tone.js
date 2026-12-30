// An offline pair of sampled voltages. No file picker, native acquisition
// or stationary claim lives here. The independent channel assumptions
// needed to use a ratio with the strip model are a separate review step.
function toneDecode(text){
 requireBG(typeof text==='string'&&text.length<=1800000,'Use one CSV file up to 1.8 MB.')
 const lines=text.replace(/^\ufeff/,'').trim().split(/\r\n?|\n/)
 let delimiter
 const t=[],a=[],b=[]
 for(const [i,s] of lines.entries()){
    if(!s.trim()||s.trim().startsWith('#'))continue
    if(!delimiter){
       delimiter=s.includes('\t')?'\t':','
       const names=s.toLowerCase().split(delimiter).map(x=>x.trim().replace(/^"(.*)"$/,'$1').replace(/\s+/g,''))
       const key=names.join(',')
       requireBG(['time(s),channel1(v),channel2(v)','time(s),ch1(v),ch2(v)','time_s,ch1_v,ch2_v'].includes(key),
          'Use three columns headed Time (s), Channel 1 (V), Channel 2 (V). Export raw samples in seconds and volts.')
       continue
    }
    const cells=s.split(delimiter).map(c=>c.trim().replace(/^"(.*)"$/,'$1'))
    requireBG(cells.length===3&&cells.every(c=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(c)&&finite(+c)),
       'Expected three numbers on line '+(i+1)+'. Use a dot for decimals.')
    const [z,x,y]=cells.map(Number)
    requireBG(Math.abs(z)<1e8&&Math.max(Math.abs(x),Math.abs(y))<=100,'Check time and voltage units on line '+(i+1)+'.')
    requireBG(!t.length||z>t.at(-1),'Time goes backwards or repeats on line '+(i+1)+'. Keep a single acquisition.')
    t.push(z);a.push(x);b.push(y)
    requireBG(t.length<=16384,'Choose up to 16,384 consecutive samples.')
 }
 const count=t.length
 requireBG(count>=48,'Include at least 48 paired samples.')
 const dt=(t.at(-1)-t[0])/(count-1)
 for(let j=1;j<count;j++)requireBG(Math.abs(t[j]-t[j-1]-dt)<=dt*.02,'A timing gap or sample-rate change splits the recording. Export one continuous segment.')
 return {a,b,t:t.map(v=>v-t[0]),count,dt}
}
// Fit offset + c cos(wt) + s sin(wt) to samples at their recorded times.
// Center the regressors explicitly. Neither endpoint must be a zero crossing.
function toneFit(t,y,hz,from=0,to=t.length,quick=false){
 let c=0,s=0,cc=0,ss=0,cs=0,v=0,vc=0,vs=0
 const w=2*Math.PI*hz,n=to-from
 for(let i=from;i<to;i++){
    const h=w*t[i],x=Math.cos(h),z=Math.sin(h)
    c+=x;s+=z;cc+=x*x;ss+=z*z;cs+=x*z;v+=y[i];vc+=x*y[i];vs+=z*y[i]
 }
 cc-=c*c/n;ss-=s*s/n;cs-=c*s/n;vc-=v*c/n;vs-=v*s/n
 const det=cc*ss-cs*cs
 requireBG(det>1e-4*n*n,'The sample phases do not span a complete tone.')
 const re=(vc*ss-vs*cs)/det,im=(vc*cs-vs*cc)/det,dc=(v-c*re+s*im)/n
 if(quick)return re*vc-im*vs
 const peak=Math.hypot(re,im)
 let sum=0,max=0
 for(let i=from;i<to;i++){
    const arg=w*t[i],err=Math.abs(y[i]-dc-re*Math.cos(arg)+im*Math.sin(arg))
    sum+=err*err;max=Math.max(max,err)
 }
 return {peak,dc,angle:Math.atan2(im,re)*180/Math.PI,rms:Math.sqrt(sum/n),max}
}
function toneFrequency(t,a){
 const hi=Math.max(...a),lo=Math.min(...a),mid=(hi+lo)/2,points=[]
 let armed=false
 requireBG(hi-lo>.01,'Channel 1 is too weak. It must contain the reference tone.')
 for(let i=1;i<t.length;i++){
    if(a[i-1]<mid-.15*(hi-lo))armed=true
    if(armed&&a[i-1]<=mid&&a[i]>mid){
       const f=(mid-a[i-1])/(a[i]-a[i-1])
       points.push(t[i-1]+f*(t[i]-t[i-1]))
       armed=false
    }
 }
 requireBG(points.length>=3,'Choose a longer recording with at least three complete cycles.')
 const n=points.length,span=points.at(-1)-points[0]
 const start=(n-1)/span
 requireBG(start>=.95&&start<=10500&&start*t.at(-1)/(t.length-1)<=.13,'Use a tone from 1 Hz to 10 kHz with at least eight samples per cycle.')
 let l=Math.max(1,start-.23/t.at(-1)),h=Math.min(10000,start+.23/t.at(-1))
 requireBG(l<=h,'Use a tone from 1 Hz to 10 kHz.')
 for(let k=0;k<26;k++){
    const x=l+(h-l)/3,y=h-(h-l)/3
    if(toneFit(t,a,x,0,t.length,true)<toneFit(t,a,y,0,t.length,true))l=x
    else h=y
 }
 return (h+l)/2
}
function toneQuality(t,y,hz,label){
 const fit=toneFit(t,y,hz),i=t.length>>1
 requireBG(fit.peak>=.001,label+' falls below 1 mV. The phase would be unreliable.')
 const high=Math.max(...y),low=Math.min(...y)
 let rail=0
 for(const n of y)if(n===high||n===low)rail++
 requireBG(rail<=Math.max(4,t.length*.045)||Math.round(1/(hz*(t[1]-t[0])))<=48,
    label+' repeats at an extreme. Check for clipping or coarse resolution.')
 requireBG(fit.rms<=.015*fit.peak&&fit.max<=.06*fit.peak,
    label+' is not a clean steady sine. Check for clipping, transients or another tone.')
 const a=toneFit(t,y,hz,0,i),b=toneFit(t,y,hz,i)
 const drift=Math.abs(radDiff(a.angle,b.angle))
 requireBG(drift<1.2&&Math.abs(a.peak-b.peak)<.025*fit.peak&&Math.abs(a.dc-b.dc)<.02*fit.peak,
    label+' changes between halves. Check frequency and settling.')
 return {...fit,drift}
}
function toneRead(text,hint=''){
 const {t,a,b,count,dt}=toneDecode(text)
 const auto=String(hint).trim()===''
 requireBG(auto||/^\d+(\.\d+)?$/.test(String(hint))&&+hint>=1&&+hint<=10000,'Enter a frequency from 1 to 10,000 Hz or leave it blank.')
 const estimate=auto?toneFrequency(t,a):+hint
 // Avoid a near-duplicate of a standard tone if the phase change across
 // the record would be less than 0.05 degree. Recheck the rounded fit.
 const hz=auto?(tones.find(h=>Math.abs(h-estimate)*360*t.at(-1)<.05)||+estimate.toPrecision(10)):estimate
 const cycles=hz*t.at(-1)
 requireBG(cycles>=2.995&&hz*dt<=.1250001,'Include three full cycles at eight or more samples per cycle.')
 const input=toneQuality(t,a,hz,'Channel 1'),output=toneQuality(t,b,hz,'Channel 2')
 const db=20*Math.log10(output.peak/input.peak),phase=radDiff(output.angle,input.angle)
 const last=Math.min(count-1,Math.ceil(2.5/(hz*dt))),n=Math.min(280,last)
 const plot=Array.from({length:n+1},(_,i)=>{
    const k=Math.round(i*last/n)
    return [t[k]/t[last],(a[k]-input.dc)/input.peak,(b[k]-output.dc)/output.peak]
 })
 return {hz,auto,count,cycles,dt,input,output,db,phase,plot}
}
function toneRatio(p,load=defaultLoad){
 // CH1 is also behind the strip receiver. Convert the observed tap ratio
 // to output relative to the ideal, fixed input of the linear model.
 const re=1+load.series/load.rin,im=2*Math.PI*p.hz*load.series*load.cin
 return {db:p.db-20*Math.log10(Math.hypot(re,im)),phase:radDiff(p.phase,Math.atan2(im,re)*180/Math.PI)}
}
function toneLine(p,node,load=defaultLoad){
 const {db,phase}=toneRatio(p,load)
 return ['ac',node,p.hz,+db.toFixed(8),+phase.toFixed(8)].join(',')
}
function toneSample(){
 const rows=['Time (s),Channel 1 (V),Channel 2 (V)']
 for(let i=0;i<257;i++){
    const t=(i-38)/4000,r=2*Math.PI*100*t+.45
    rows.push([t,(.02+.8*Math.cos(r)).toFixed(7),(-.008+.4*Math.cos(r-58*Math.PI/180)).toFixed(7)].join(','))
 }
 return rows.join('\n')
}
function toneGraph(p,equal=false){
 const full=Math.max(p.input.peak,p.output.peak)
 const height=i=>equal?1:(i===1?p.input.peak:p.output.peak)/full
 const points=i=>p.plot.map(v=>[(12+v[0]*496).toFixed(1),(85-v[i]*64*height(i)).toFixed(1)].join(',')).join(' ')
 return `<div class="tn-trace"><svg viewBox="0 0 520 170" role="img" aria-label="Centered signals, ${equal?'scaled to equal heights for timing':'both on one voltage scale'}">
 <defs><pattern id="tn-grid" width="24.8" height="16" x="12" y="5" patternUnits="userSpaceOnUse"><path d="M24.8 0H0V16" fill="none" stroke="#2c4147" stroke-width="1"/></pattern></defs>
 <rect width="520" height="170" fill="url(#tn-grid)"/><path d="M12 85H508" stroke="#90aaa4" stroke-width="1"/>
 <polyline points="${points(1)}" fill="none" stroke="#86ecc0" stroke-width="2.5" stroke-linejoin="round"/>
 <polyline points="${points(2)}" fill="none" stroke="#ffc277" stroke-width="2.5" stroke-dasharray="7 4" stroke-linejoin="round"/>
 </svg><div><span>1 · Input &nbsp; ${si(p.input.peak,'V',4)}</span><span>2 · Output &nbsp; ${si(p.output.peak,'V',4)}</span></div></div>`
}
function toneClear(t){
 t.sample=false;t.answer=null;t.error='';t.pending=false;t.equal=false;t.seq++
}
function toneEvaluate(t){
 t.answer=null;t.error=''
 try{t.answer=toneRead(t.text,t.hz)}
 catch(e){t.error=e.message}
}
function toneShow(v){
 const t=v.tone,p=t.answer
 const back=btn('tone:back',t.desk?'Back to start':'Back to readings','left','dg-out')
 const flag=t.sample?'Generated example':'Unverified recording'
 if(!p)return `<div class="fx-enter">
 ${lead('Read two waveforms','Use a saved recording of a steady sine. Channel 1 is the input, channel 2 the output. Both must come from the same time block.')}
 <label for="tn-file">Open a CSV or tab-separated file</label><input id="tn-file" data-tone-file type="file" accept=".csv,.txt,.tsv,text/csv" aria-label="Choose recording">
 <label for="tn-raw">Or paste paired samples</label><textarea id="tn-raw" data-field="tnRaw" rows="4" maxlength="1800000" spellcheck="false" placeholder="Time (s),Channel 1 (V),Channel 2 (V)">${esc(t.text)}</textarea>
 <label>Frequency in Hz · optional${inp('tnHz','Tone frequency',t.hz,'maxlength="14" inputmode="decimal" placeholder="Detect from channel 1"')}</label>
 ${t.pending?'<p role="status">Reading the file…</p>':''}${t.error?`<p class="fx-check" role="alert">${esc(t.error)}</p>`:''}
 <div class="dg-actions">${btn('tone:fit','Read signal','graph','dg-primary',t.pending)}${btn('tone:demo','Try an example','play','dg-out',t.pending||!!t.text.trim())}${back}</div>
 <p>48 to 16,384 samples · 1 Hz to 10 kHz. Include at least three full cycles and eight samples per cycle. Files stay in this tab.</p></div>`
 const lag=Math.abs(p.phase)<.01?'The signals are in phase.':'Channel 2 '+(p.phase<0?'lags':'leads')+' by '+round(Math.abs(p.phase),2)+'° ('+si(Math.abs(p.phase)/(360*p.hz),'s',3)+' in a cycle).'
 const note=t.equal?'Equal heights for timing.':'Both traces use one scale.'
 const corrected=toneRatio(p,v.bank.load),target=v.form.node
 return `<div class="tn-result fx-advice" tabindex="-1">
 <div class="fx-meta"><span>${flag}</span><b>${p.count} pairs · ${si(p.hz,'Hz',5)}</b></div>
 ${lead('Output is '+Number((p.output.peak/p.input.peak).toPrecision(4))+'× the input.',lag+' '+note)}
 ${toneGraph(p,t.equal)}
 <div class="tn-scale">${btn('tone:scale',t.equal?'Show true amplitudes':'Match heights for timing','graph','dg-out')}<span>DC offsets removed</span></div>
 <div class="tn-summary">${pairs([['Gain',round(p.db,3)+' dB'],['Phase',round(p.phase,2)+'°'],['Sample interval',si(p.dt,'s',4)],['Cycles fitted',round(p.cycles,2)]])}</div>
 <div class="dg-actions">${btn('tone:edit','Change samples','edit','dg-out')}${btn('tone:save','Save fit','save','dg-out')}${back}</div>
 <details><summary>Check the fit</summary>${pairs([['Frequency',p.auto?'Estimated from input':'Provided'],...['input','output'].flatMap((k,i)=>[['Channel '+(i+1)+' offset',si(p[k].dc,'V')],['Residual RMS',si(p[k].rms,'V')],['Phase drift',round(p[k].drift,3)+'°']])])}
 <p>Each column is fitted to a sine and a constant offset at one frequency. A good fit cannot verify calibration, synchronization, loading or clipping.</p></details>
 <div class="tn-use"><h3>Use as a model comparison</h3><p>${t.sample?'This example opens as a separate exercise.':t.desk?'Bring this reading into a matching circuit. You will review the point and receiver model before using it.':'Only for simultaneous channels with both signals behind the modeled strip receivers. A direct scope connection has different loading. This adds an unverified note.'}</p>
 ${t.sample||t.desk?'':`<label>Output point ${sel('fx:node','Output point',target,v.bank.nodes.map(n=>[n,n]))}</label>
 <p>Buffered input correction · ${round(corrected.db,4)} dB · ${round(corrected.phase,4)}°</p>`}
 ${t.error?`<p class="fx-check" role="alert">${esc(t.error)}</p>`:''}
 ${t.desk&&!t.sample?btn('tone:match','Choose a circuit','folder','dg-primary'):btn(t.sample?'tone:exercise':'tone:use',t.sample?'Try this on a sample filter':'Use as a buffered pair','right','dg-primary')}
 </div></div>`
}
function toneAction(u,op){
 if(op==='desk'){
    const root=contextLab(u),key='stage-reader'
    if(!root.states.has(key)){
       const s=createE(),stage=initial()
       openFileD(stage,benchFixtures.passive,'filter.asc','out')
       startBenchE(s,stage);openStation(u,newStation(key,s,'Example · RC filter'))
    }else openStation(u,root.states.get(key))
    const first=fxSession(u)||fxOpen(u)
    u.modal='diagnosis'
    if(first.record||first.example)return
    if(!first.edit)fxFields(first)
    if(!first.tone)toneAction(u,'open')
    first.tone.desk=true
    return
 }
 const v=fxSession(u)
 requireBG(u.modal==='diagnosis'&&v?.edit&&!v.example&&!v.record,'Open an editable plan first.')
 const t=v.tone
 if(op==='open'){
    v.tone={text:'',hz:'',seq:0};v.error=''
 }else{
    requireBG(t,'Open the waveform reader first.')
    if(op==='back'){v.tone=null;if(t.desk){u.modal='start';contextLab(u).active=false;return}}
    else if(op==='demo'){
       requireBG(!t.pending&&!t.text.trim(),'Clear the field before opening an example.')
       t.sample=true;t.text=toneSample();t.hz='';toneEvaluate(t)
    }else if(op==='fit'){
       requireBG(!t.pending,'Finish reading the file first.')
       toneEvaluate(t)
    }else if(op==='scale'&&t.answer){t.equal=!t.equal;return}
    else if(op==='match'&&t.answer&&!t.sample&&t.desk){
       u.transfer={v,answer:t.answer,seq:t.seq}
       u.inputHome=false;startLabImport(u);return
    }
    else if(op==='edit'){t.equal=false;t.answer=null;t.error='';if(t.sample){t.text='';t.sample=false}}
    else if(op==='save'&&t.answer){
       const {plot,...read}=t.answer
       const result={format:'BenchGuide-tone-1',modelOnly:true,example:!!t.sample,hardwarePermit:false,repairEvidence:false,
          units:'seconds, peak volts, Hz, dB, degrees',basis:'Unverified time column. No calibration, clipping or common-clock guarantee.',...read}
       return {file:{body:JSON.stringify(result,null,2)+'\n',mime:'application/json',filename:'benchguide-tone.json'}}
    }else if(op==='exercise'&&t.answer&&t.sample){
       const s=createE(),stage=initial()
       openFileD(stage,benchFixtures.passive,'filter.asc','out');startBenchE(s,stage)
       const root=contextLab(u)
       let i=1
       while(root.states.has('stage-tone-'+i))i++
       openStation(u,newStation('stage-tone-'+i,s,'Example · Two channels'))
       const z=fxOpen(u)
       const input=toneLine(t.answer,'out')
       const rows=fxParse(z.bank.d,input,z.bank.load,z.bank).rows
       z.notes=z.saved=input;z.generated=true;fxRun(z,rows)
       u.modal='diagnosis'
    }else if(op==='use'&&t.answer&&!t.sample&&!t.desk){
       try{
          const input=[v.saved||'',toneLine(t.answer,v.form.node,v.bank.load)].filter(Boolean).join('\n')
          const {rows,bank}=fxParse(v.bank.d,input,v.bank.load,v.bank)
          fxRun(v,rows,v.skip,bank)
          v.saved=v.notes=input;v.tone=null
       }catch(e){t.error=e.message}
    }else throw Error('Review a current pair first.')
 }
 u.fxJump=true
}
