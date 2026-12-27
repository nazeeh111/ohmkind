// Personal acceptance criteria are evaluated on the reference traces and never
// replace the starter grade. A custom pattern cannot make a reference test pass.
const tasksE={
 lamp:{labels:['Ignore shadows up to (ms)','Light up within (ms)'],range:[[10,1200],[10,1200]],start:[250,600],
  intro:'A shadow and nightfall start the same way. The earliest turn-on must be later than your longest shadow. The slowest must still meet your deadline.'},
 key:{labels:['Most time to score (ms)','Minimum reset gap (ms)'],range:[[.1,7],[0,3]],start:[3.5,1],
  intro:'Each real press must count once. How fast should it score? How long should the counter be ready before the second press at 13 ms?'},
 heat:{labels:['Hottest allowed (°C)','Most fan time (%)'],range:[[25,55],[1,100]],start:[40,70],
  intro:'A cooler computer may need a louder fan. Compare the peak temperature and the fraction of time the fan is commanded on.'},
 tank:{labels:['Maximum water level (cm)','Reserve after 60 s (cm)'],range:[[25,78],[0,65]],start:[56,38],
  intro:'Choose how high the water may rise and how much to keep in reserve once the tank has had a minute to fill.'}
}
function validTaskE(id,values){
 const q=tasksE[id]
 requireBG(Array.isArray(values)&&values.length===2&&values.every((v,j)=>finite(v)&&v>=q.range[j][0]&&v<=q.range[j][1]),
     'Use '+q.range.map(v=>v.join(' to ')).join(' and ')+', in that order.')
 return values
}
function assessTaskE(id,rows,limits){
 const [a,b]=validTaskE(id,limits),each=fn=>rows.map(fn)
 let pass=false,caption
 if(id==='lamp'){
   const t=rows.filter(v=>v.test===1).map(v=>v.delay===null?Infinity:Math.round(v.delay*1000))
   const early=Math.min(...t),late=Math.max(...t)
   pass=early>a&&late<=b
   caption=early===Infinity?'No turn-on in the trace':early+' to '+(late===Infinity?'over 1400':late)+' ms to light'
 }else if(id==='key'){
    const ok=rows.every(v=>v.rises.length===1+v.test&&v.falls.length===v.rises.length&&
      v.rises.every((t,k)=>t>=[.002,.013][k]&&t<=(k?.020:.009)&&v.falls[k]>(k?.020:.009)))
    if(!ok)caption='Extra, late or missing point'
    else{
       const late=Math.round(1e6*Math.max(...rows.flatMap(z=>z.rises.map((v,j)=>v-[.002,.013][j]))))/1e3
       const gap=Math.round(1e6*Math.min(...rows.filter(v=>v.test===1).map(v=>.013-v.falls[0])))/1e3
       caption=late+' ms latest · '+gap+' ms gap'
       pass=late<=a&&gap>=b
    }
 }else{
   const peak=Math.max(...each(v=>v.peak))
   if(id==='heat'){
      const time=Math.max(...each(v=>v.duty*100))
      pass=peak<=a&&time<=b
      caption=peak.toFixed(2)+' °C peak · '+time.toFixed(2)+'% on'
   }else{
      const low=Math.min(...each(v=>v.low))
      pass=peak<=a&&low>=b
      caption=peak.toFixed(2)+' cm peak · '+low.toFixed(2)+' cm low'
   }
   if(rows.some(q=>q.uncertain)){pass=false;caption='Sensor range exceeded'}
 }
 return {pass,caption}
}
function tasksForE(l,limits=l.limits||tasksE[l.id].start){
 return compareE(l).map(row=>({...assessTaskE(l.id,row.trials,limits),value:row.value}))
}
function startTargetsE(s){
 const l=currentE(s),task=tasksE[l.id]
 s.e.requirements=(l.limits||task.start).map(String)
 s.e.reviewed=!!l.limits
}
function taskActionE(s,key,i){
 const l=currentE(s),e=s.e,spec=tasksE[l.id]
 requireBG(e.menu==='targets','Open My limits first.')
 if(key==='e-defaults'){
    e.requirements=spec.start.map(String);e.reviewed=false
 }else if(key==='e-apply-limits'){
    const nums=e.requirements.map(v=>v.trim()?Number(v):NaN)
    l.limits=validTaskE(l.id,nums);e.reviewed=true
 }else{
    requireBG(e.reviewed&&Number.isInteger(+i)&&settingsE(l)[i]!=null,'Compare the current limits first.')
    setE(l,settingsE(l)[i]);changeTabE(s,'try')
 }
}
function targetsPageE(g,s,f,y){
 const e=s.e,l=currentE(s),z=tasksE[l.id],t=inkE
 return columnsE(g,f,y,(x,a,w)=>{
    a=g.para(x,a+11,w,z.intro,15,22,t.ink)+14
    for(const [i,label] of z.labels.entries()){
       a=g.para(x,a+16,w,label,15,20,t.ink,2,550)
       g.field(x,a,w,47,'limit'+i,label,e.requirements[i],'number')
       a=g.para(x,a+68,w,'Range '+z.range[i].join(' to '),13,19,t.soft)+9
    }
    buttonE(g,x,a,Math.min(w,245),'e-apply-limits','Compare my limits','main','compareE','',53)
    a+=61
    buttonE(g,x,a,Math.min(w,206),'e-defaults','Restore examples','link','reset')
    a+=71
    return g.para(x,a,w,'Your comparison is separate from the two starter tests. The values above are saved in the workbook after you compare them.',14,20,t.soft)
 },(x,a,w)=>{
    if(!e.reviewed){
       const h=clip(w/2.4,132,245)
       illustrationE(g,l,sampleE(l),x,a,w,h)
       return messageE(g,x,a+h+18,w,'Try a new constraint','Change one number at a time. You will see the effect on all four choices, with the resistor and capacitor at their stated tolerances.')
    }
    const results=tasksForE(l),n=results.filter(v=>v.pass).length
    a=messageE(g,x,a,w,n?n+(n===1?' choice fits':' choices fit'):'No match in this set',
      n?'Select a row to try that choice in the scene. All sampled part combinations must meet both limits.':
      l.id==='lamp'&&l.limits[0]>=l.limits[1]?'The requested shadow lasts at least as long as the deadline. A simple time delay cannot tell them apart.':
      'Look at the limiting value in each row. Change a constraint or try a different design.',n?'ok':'warn')+12
    for(const [i,q] of results.entries()){
       g.line(x,a,x+w,a,t.line)
       g.icon(q.pass?'checkD':'warning',x+12,a+23,18,q.pass?t.green:t.amber)
       g.label(x+32,a+28,settingE(l,q.value),15,t.ink,600)
       g.label(x+w-10,a+28,q.pass?'Fits':'Misses',14,q.pass?t.green:t.amber,550,'end')
       const end=g.para(x+32,a+53,w-41,q.caption,14,20,t.soft)+6
       g.hit(x,a,w,end-a,'e-try-limit:'+i,'Try '+settingE(l,q.value)+'. '+(q.pass?'Fits. ':'Misses. ')+q.caption)
       a=end
    }
    return a
 })
}
