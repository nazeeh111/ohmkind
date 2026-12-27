// The first rule transition in a 400-sample record. Never count an output
// from a later pulse as the response to the first one.
function firstTimingF(rows){
 const first=rows[0],m0=first.met
 const change=(q,j)=>j>0&&q.drive.some((v,i)=>v!==rows[j-1].drive[i])
 const rule=rows.findIndex(q=>q.met!==m0)
 const drive=rule<0?rows.findIndex(change):rows.findLastIndex((q,j)=>j<=rule&&change(q,j))
 const input=drive<0?0:drive
 const source={at:input,name:input?'Input':'Start',hint:input?'First sample of the input change':'First sample'}
 if(rule<0)return [source,{at:rows.length-1,name:'Rule',value:m0?'Stays true':'Unmet',hint:'Inspect the last sample. The rule never changed'},
    {at:rows.length-1,name:'Request',value:rows.at(-1).on?'On':'Off',hint:'Output request on the last sample'}]
 const end=rows.findIndex((q,i)=>i>rule&&q.met===m0)
 const stop=end<0?rows.length:end
 const fire=rows.findIndex((q,i)=>i>=rule&&i<stop&&q.on!==rows[rule-1].on)
 const met={name:m0?'Rule clears':'Rule met',at:rule,hint:m0?'The rule becomes false':'The rule becomes true'}
 const out=fire>=0?{name:m0?'Turns off':'Request',at:fire,hint:m0?'Output request ends':'Output request begins'}:
    {name:end<0?'At end':'Rule clears',at:Math.min(stop,rows.length-1),value:!rows[stop-1].on?'No request':'Still on',hint:'No new request before this interval ends'}
 return [source,met,out]
}
function timingStripF(g,f,x,y,w){
 const rows=traceForF(f),summary=firstTimingF(rows),t=shellG,step=w/3
 g.rect(x,y,w,63,'#e5ebe6',9)
 for(const [i,event] of summary.entries()){
    const u=x+i*step,active=f.at===event.at,sz=w<380?12:13
    if(i)g.line(u,y+12,u,y+51,t.border,1.5)
    if(active)g.rect(u+3,y+3,step-6,57,'#fbfdf9',7,'#75a995')
    const value=event.value||timeF(rows[event.at].ms)
    const status=event.hint+'. '+timeF(rows[event.at].ms)+(event.value?', '+value:'')+'. Jump to this sample.'
    const color=active?t.inputA:t.text
    const name=i===2&&event.name==='Request'?outputsF[f.d.output].title+' on':event.name
    g.mid(u+step/2,y+19,event.value&&i===2?'Output':name,sz,t.muted,500)
    g.mid(u+step/2,y+43,value,w<400?13:15,color,580,!event.value)
    g.hit(u,y,step,63,'f-mark:'+i,status,8)
    pressE(g,active)
 }
 return y+63
}
function highLevelF(l,value){
 const k=l.trip/inputsF[l.id].max
 return l.side==='low'?value>k:value>=k
}
function timelineForF(s){
 const f=s.e.product
 return f.page==='welcome'?introF(s):f
}
function followMomentF(f,i){
 requireBG(integerF(i,0,2),'Pick an input, rule or output moment.')
 const [source,rule,out]=firstTimingF(traceForF(f))
 setAtF(f,[source,rule,out][i].at)
}
function sequenceReadingF(f){
 const trace=traceForF(f)
 return '<ol>'+firstTimingF(trace).map(q=>'<li>'+esc(q.hint)+'. '+timeF(trace[q.at].ms)+(q.value?' · '+esc(q.value):'')+'</li>').join('')+'</ol>'
}
