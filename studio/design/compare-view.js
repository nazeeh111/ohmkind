// Recognize only an unambiguous chain with zero or one return branch
// per node. A more general netlist gets the pin view, never invented wire.
function unwrapChain(d){
 if(!d.observed&&!canExplore(d))return null
 const v=d.parts.find(p=>p.kind==='V')
 const left=new Set(d.parts.filter(p=>p!==v)),chain=[{node:v.nets[0],shunt:v}]
 while(left.size&&chain.length<=5){
    const row=chain.at(-1),connected=[...left].filter(p=>p.nets.includes(row.node))
    if(!connected.length)return null
    for(const p of connected){
       const m=p.nets
       if(p.kind==='E'){
          if(m[1]!=='0'||m[2]!==row.node||m[3]!=='0'||row.next)return null
          row.next=p
       }else if(m.includes('0')){
          if(row.shunt)return null
          row.shunt=p
       }else{
          if(row.next)return null
          row.next=p
       }
       left.delete(p)
    }
    if(!row.next)break
    const m=row.next.nets,node=m[0]===row.node?m[1]:m[0]
    if(chain.some(k=>k.node===node))return null
    chain.push({node})
 }
 return left.size||chain.length<2||chain.length>5?null:chain
}
function pathDiagram(d,focus,active,compare=false,narrow=false,preview=false){
 const chain=unwrapChain(d)
 if(!chain)return ''
 const proof=preview==='search',compact=(proof||narrow)&&chain.length<=3
 const w=compact?(proof?432:368):Math.max(520,chain.length*178+48),h=212,g=new Canvas(w),elements=[]
 const x=i=>(compact?50:67)+(w-(compact?145:164))*i/(chain.length-1)
 const ink='#36544d',selected='#096749'
 const row=65,lower=136
 // Separate the net, series and return labels. The three rows of
 // keyboard and pointer targets must stay disjoint even in a short chain.
 const shortText=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
 function symbol(p,a,b,vertical,reverse=false){
    const pass='RCL'.includes(p.kind),chosen=p.ref===focus,c=chosen?selected:ink
    if(chosen)g.rect(a-(vertical?24:50),b-(vertical?33:19),vertical?48:100,vertical?66:38,'#c1e6d3',10,'#4e9880',1)
    g.add(`<g transform="translate(${a} ${b}) rotate(${(vertical?90:0)+(reverse?180:0)})" stroke-linejoin="round" stroke-linecap="round">`)
    if(p.kind==='V'){
       g.circle(0,0,19,'#fcfcf8',ink,2)
       g.path('M-12 0h8 M-8-4v8 M8-4v8',ink,2)
    }
    if(p.kind==='R')g.path('M-26 0h5l4-8 7 16 7-16 7 16 7-16 7 16 4-8h4',c,2.45)
    if(p.kind==='C'){
       g.path('M-25 0H-5 M-5-14V14 M5-14V14 M5 0H25',c,2.45)
       if(p.polar)g.path('M-19-9h8 M-15-13v8',c,1.7)
    }
    if(p.kind==='L')g.path('M-25 0h5a5 8 0 0 1 10 0 5 8 0 0 1 10 0 5 8 0 0 1 10 0 5 8 0 0 1 10 0h5',c,2.25)
    if(p.kind==='E'){
       g.path('M-23-20V20L23 0Z',c,2,'#e1e9e3')
       g.mid(-8,4,'×',15,c,650,true)
    }
    endE(g)
    if(vertical){
       g.label(a+28,b-3,shortText(p.ref,7),14,c,670,'start',true)
       g.label(a+28,b+15,shortText(partValue(p),9),12,ink,480,'start',true)
    }else{
       const text=p.ref+' '+(p.kind==='E'?'×'+Number(p.value.toPrecision(3)):partValue(p))
       g.mid(a,b+32,shortText(text,compact?12:16),13,c,650,true)
    }
    const cmd=d.observed?'lab:follow:'+p.ref+'.1':compare?'compare:part:'+p.ref:'lab:select:'+p.ref+'.1'
    const name=(compare?'Try a different value for ':'Select ')+p.ref+', '+partValue(p)
    if(!preview&&(!compare||pass))elements.push(`<button aria-label="${quote(name)}" aria-pressed="${chosen}" type="button" data-do="${quote(cmd)}" style="left:${100*(a-(vertical?25:52))/w}%;top:${100*(b-(vertical?31:24))/h}%;width:${100*104/w}%;height:${100*(vertical?63:62)/h}%"></button>`)
 }
 for(const [i,r] of chain.entries()){
    const a=x(i),b=x(i+1),m=(a+b)/2
    const c=active===r.node?selected:ink
    if(r.next){
       const gap=r.next.kind==='E'?23:25
       g.line(a,row,m-gap,row,c,2)
       g.line(m+gap,row,b,row,ink,2)
       symbol(r.next,m,row,false,r.next.nets[1]===r.node&&r.next.kind!=='E')
    }
    if(r.shunt){
       const p=r.shunt,t=p.kind==='V'?19:25
       g.line(a,row,a,lower-t,c,2)
       g.line(a,lower+t,a,181,ink,2)
       g.path(`M${a-14} 181h28m-23 6h18m-13 6h8`,ink,2.1)
       symbol(p,a,lower,true,p.nets[0]==='0')
    }
    g.rect(a-47,10,94,28,active===r.node?selected:'#d7e4de',8)
    g.mid(a,29,r.node.length>11?r.node.slice(0,9)+'…':r.node,13,active===r.node?'#ffffff':ink,620,true)
    g.line(a,38,a,row,c,1.6)
    g.circle(a,row,4,c)
    const cmd=d.observed?'lab:follow:'+d.groups.get(r.node)[0].lead:compare?'compare:net:'+d.nets.indexOf(r.node):'lab:net:'+r.node
    if(!preview&&(!compare||i>0))elements.push(`<button type="button" data-do="${quote(cmd)}" aria-pressed="${active===r.node}" aria-label="${quote('Trace '+r.node)}" style="left:${100*(a-47)/w}%;top:2%;width:${100*94/w}%;height:16.8%"></button>`)
 }
 return `<div class="cp-map" data-scroll-x="${compare?'compare':'plan'}-diagram"><div style="min-width:${compact?0:Math.round(w*.76)}px;aspect-ratio:${w}/${h};max-width:${w}px">${stage(g,w,h,compare?'variant':'plan')}${elements.join('')}</div></div>`
}
function experimentUnits(v){return v.mode==='step'?'V':v.mode==='gain'?'dB':'°'}
function experimentTime(v,n=v.index){
 return v.mode==='step'?Number(((n+1)*.05).toFixed(2))+' ms':si(tones[n],'Hz',3)
}
function experimentReadout(v,spoken=false){
 const {before,after}=v.m,values=[before[v.mode][v.index],after[v.mode][v.index]]
 const delta=values.includes(null)?null:v.mode==='phase'?radDiff(values[1],values[0]):values[1]-values[0]
 const format=n=>n==null?'Too small':v.mode==='step'?si(n,'V',4):round(n,3)+' '+experimentUnits(v)
 const rows=[['Original',format(values[0])],['Proposed',format(values[1])],['Change',delta==null?'Unknown':(delta>0?'+':'')+format(delta)]]
 if(spoken)return experimentTime(v)+'. '+rows.map(row=>row.join(' ')).join('. ')
 return rows.map(([k,val])=>`<div><small>${k}</small><b>${esc(val)}</b></div>`).join('')
}
function experimentChart(v,small){
 const h=small?190:216,w=small?362:650,g=new Canvas(w)
 const {mode,index:i}=v,rows=[v.m.before[mode],v.m.after[mode]]
 const axis=mode==='step',goal=axis?v.fit?.target:null
 const values=rows.flat().filter(finite)
 const chosen=v.separation?.selected
 // Circular ranges can cross the chart boundary. The comparison displays
 // those unwrapped ranges separately on their shared axis.
 const mark=chosen&&mode===chosen.mode&&mode!=='phase'
 if(mark)values.push(...chosen.original,...chosen.proposed)
 if(finite(goal))values.push(goal)
 if(axis||!values.length)values.push(0)
 const low=Math.min(...values),high=Math.max(...values),span=Math.max(high-low,Math.abs(high)*.1,.001)
 const lo=low-span*.1,hi=high+span*.13
 const left=small?58:69,right=w-(small?18:25),base=h-31
 const x=t=>left+(right-left)*(axis?t/59:Math.log10(tones[t]/10)/3)
 const y=a=>base-(a-lo)/(hi-lo)*(base-14)
 for(let j=0;j<=4;j++){
    const a=low+(high===low?span*(j-2)*.05:(high-low)*j/4)
    g.line(left,y(a),right,y(a),'#435249',.85,'4 4')
    g.label(left-8,y(a)+4,Number(a.toPrecision(3)),11,dim,470,'end',true)
 }
 for(let j of axis?small?[0,19,39,59]:[0,9,19,29,39,49,59]:small?[0,2,4,6]:[0,1,2,3,4,5,6]){
    g.line(x(j),11,x(j),base,'#3a4845',1,'4 4')
    g.mid(clip(x(j),40,w-32),h-10,experimentTime(v,j),11.5,dim,460,true)
 }
 if(mark){
    for(const [band,c] of [[chosen.original,light],[chosen.proposed,green]]){
       const cx=x(chosen.index),top=y(band[1]),bottom=y(band[0])
       g.rect(cx-9,top,18,bottom-top,3,c+'40',c,1.1)
    }
 }
 if(finite(goal))g.line(left,y(goal),right,y(goal),orange,1.25,'3 3')
 for(const [j,row] of rows.entries()){
    let path='',pen=false
    for(const [n,a] of row.entries()){
       if(!finite(a)){pen=false;continue}
       if(mode==='phase'&&n&&Math.abs(a-row[n-1])>180)pen=false
       path+=(pen?'L':'M')+round(x(n))+' '+round(y(a));pen=true
    }
    if(path)g.path(path,j?green:light,j?2.8:1.85,'none',j?'':'6 5')
    if(!axis)for(let t=0;t<row.length;t++)if(finite(row[t]))g.circle(x(t),y(row[t]),3.4,j?green:light,'#12201c',1)
 }
 g.line(x(i),8,x(i),base,orange,1.4)
 for(const [j,row] of rows.entries())if(finite(row[i]))g.circle(x(i),y(row[i]),5,j?green:light,'#10211c',2)
 g.mid(20,11,experimentUnits(v),11.5,dim,500,true)
 return stage(g,w,h,'experiment')
}
function experimentExplanation(v){
 const {before:a,after:b,part:p,value}=v.m,up=value>p.value
 const delta=b.step[19]-a.step[19]
 const absolute=Math.abs(delta)
 let text=absolute<.00005?'The two predictions are almost the same at 1 ms.':`At 1 ms, the signal is ${si(absolute,'V',3)} ${delta<0?'lower':'higher'}.`
 const d=v.source.d,chain=unwrapChain(d)
 if(chain?.length===2&&chain[0].next.kind==='R'&&chain[1].shunt?.kind==='C'&&value!==p.value){
    const reason=p.kind==='R'?(up?'More resistance limits the charging current.':'Less resistance lets the capacitor charge faster.'):
      up?'A larger capacitor needs more charge to reach the same voltage.':'A smaller capacitor needs less charge to reach the same voltage.'
    text=reason+' '+text
 }
 if(absolute>.01&&Math.abs(a.dc-b.dc)<.001)text+=' The steady voltage changes by less than 1 mV.'
 return text
}
function experimentPanel(u){
 const v=u.comparison,{source,m,fit}=v,{d,plan}=source,p=m.part,part={...p,value:m.value}
 const samples=m.before[v.mode],positions=pinsOf(p).map(k=>plan.map[k])
 const settings=trialSettings(p),i=settings.indexOf(numericTrial(p,p.value))
 const indices=[i-4,i-1,i,i+1,i+4].filter(n=>settings[n]!=null)
 const netList=d.nets.map((node,j)=>node==='0'||node===d.parts.find(t=>t.kind==='V').nets[0]?'':btn('compare:net:'+j,node,'',on(node===m.node))).join('')
 const vary=d.parts.filter(t=>t.tol>0)
 const back=v.from==='drawing'?'Drawing':'Bench'
 const rules=fit?`<div class="cp-answer" role="status">${line('Closest tested · '+partValue(part),'tune')}<p>${si(fit.shortlist[0].range[0],'V',4)} to ${si(fit.shortlist[0].range[1],'V',4)} across ${fit.corners} tolerance combinations and the nominal values. Target ${si(fit.target,'V',4)}. The largest sampled error is ${si(fit.shortlist[0].error,'V',3)}.</p>
 <details><summary>How it was picked</summary><p>${fit.choices} nominal values near the original. The four closest and the original were retested with each part at both tolerance limits. We minimized the largest voltage error in these samples. Intermediate settings may differ.</p>
 ${pairs(fit.shortlist.map(t=>[partValue({...p,value:t.value}),'max. error '+si(t.error,'V',3)]))}</details></div>`:''
 return `<div class="cp-intro">${btn('compare:back',back,'left','dg-out')}<b>${esc(source.label)}</b><span class="dg-grow"></span><span>Simulation only</span></div>
 <div class="cp-layout">
  <div class="cp-main">
   <div class="cp-bar">${line(m.node===d.out?'Output · '+m.node:'Node · '+m.node,'graph')}<div class="dg-seg">${[['step','Step'],['gain','Gain'],['phase','Phase']].map(([k,n])=>btn('compare:mode:'+k,n,'',on(v.mode===k))).join('')}</div></div>
   <div class="cp-chart">
    ${experimentChart(v,u.narrow)}
    <label class="lb-scrub"><span>${esc(experimentTime(v))}</span><input aria-label="Comparison sample" aria-valuetext="${quote(experimentReadout(v,true))}" data-range="compare" type="range" min="0" max="${samples.length-1}" value="${v.index}"></label>
   </div>
   <div class="cp-read">${experimentReadout(v)}</div>
   ${separatedPanel(u,v)}
   ${unwrapChain(d)?`<div class="cp-origin"><small>Original circuit · choose a part to compare</small>${pathDiagram(d,p.ref,m.node,true,u.narrow)}</div>`:''}
   <div class="cp-nets">${d.nets.length>3?'Compare at '+netList:''}</div>
  </div>
  <div class="cp-shelf">
    ${line('Try a different value','tune')}
    <div class="cp-choices">${passives(d).map(t=>btn('compare:part:'+t.ref,t.ref,t.kind==='R'?'res':t.kind==='C'?'cap':'axis',on(p.ref===t.ref)+' dg-out')).join('')}</div>
    <div class="cp-diff"><b>${esc(p.ref)}</b> ${esc(partValue(p))} ${icon('right',15)} <strong>${esc(partValue(part))}</strong></div>
    <div class="cp-field">${inp('comparison','Proposed '+p.ref+' value',v.text,'maxlength="24" spellcheck="false"')}${btn('compare:value','Try value','','dg-out')}</div>
    <div class="cp-choices cp-options">${indices.map(n=>btn('compare:preset:'+n,partValue({...p,value:settings[n]}),'',on(settings[n]===part.value))).join('')}</div>
    ${vary.length<=5?`<label for="cp-target">Or choose a voltage at 1 ms</label><div class="cp-field">${inp('compareGoal','Target in volts',v.goal,'id="cp-target" maxlength="14" inputmode="decimal"')}${btn('compare:fit','Find a value','aperture','dg-out')}</div><small>In volts · searches nearby standard values</small>${rules}`:'<small>Automatic search supports up to five varying parts.</small>'}
    <div class="cp-commit">${btn('compare:copy','Build a separate copy','grid','dg-primary',m.value===numericTrial(p,p.value))}
      <small>${esc(p.ref)} · ${esc(positions.join(' → '))} in this plan. The copy starts with empty sockets and no readings.</small>
      ${v.from==='drawing'?btn('compare:adopt','Use in drawing','edit','dg-out',m.value===numericTrial(p,p.value)):''}
      ${btn('compare:export','Save comparison','save','dg-light')}
    </div>
  </div>
 </div>
 <details><summary>Model, component limits and units</summary>
 <p>${source.recorded?'Using the receiver load from the current survey.':'Using the standard buffered receiver.'} These are predictions at the receiver, with a load at every strip. The curves use the intended circuit and nominal part values. A copy uses the standard load until it receives its own record.</p>
 <p>The step starts at zero and uses a ${si(d.parts.find(t=>t.kind==='V').value,'V')} source. The first sample is at 50 µs. Gain compares the output with the source. Seven separate frequencies are connected with guide lines. The phase display omits very small responses.</p>
 ${pairs([['Series resistance',si(source.load.series,'Ω')],['Input resistance',si(source.load.rin,'Ω')],['Input capacitance',si(source.load.cin,'F')],['Stray capacitance',si(source.load.stray,'F')],...vary.map(t=>[t.ref+' tolerance','±'+round(t.tol*100,2)+'%'])])}
 <p>The proposed change is a model. Check component availability, ratings, pin spacing and real performance separately.</p></details>`
}
