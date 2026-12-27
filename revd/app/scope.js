function scopeD(g,s,x,y,w,series,options={}){
 const compact=w<640,h=options.h||(compact?342:302),pad=compact?15:22
 card(g,x,y,w,h,D.dark,D.dark)
 const title=options.title||'Live response'
 g.label(x+pad,y+34,title,17,'#f0fafb',550)
 const entries=options.entries||SEG
 const tabs=Math.min(w-2*pad,entries.length*68)
 if(!options.noTabs)segments(g,compact?x+pad:x+w-pad-tabs,compact?y+51:y+12,tabs,entries,series?.kind||s.mode,options.action||'mode',true,34)
 if(!series){
    g.icon('scope',x+w/2,y+h*.46,39,'#afd5d2')
    g.para(x+pad,y+h*.67,w-pad*2,options.error||'Choose an input, a separate output and a return to simulate signals.',14,21,'#dbedef',4)
    return h
 }
 const {x:t,y:v,input,time,kind}=series
 const ly=y+(compact&&!options.noTabs?108:65)
 const labels=options.labels||[time?'Input':'Reference',time?'Output':kind==='db'?'Gain':'Phase']
 let leg=x+pad
 ;[D.gold,D.aqua].forEach((col,j)=>{
    g.line(leg,ly-4,leg+16,ly-4,col,2.4,!j&&(options.dashFirst||!time)?'5 4':'')
    g.label(leg+22,ly,labels[j],12.5,'#e3eeee')
    leg+=widthOf(labels[j],12.5)+41
 })
 const read=options.read||''
 if(widthOf(read,12)<x+w-leg-pad)g.label(x+w-pad,ly,read,12,'#c3d8de',500,'end',true)
 let lo=Math.min(...v,...input,...(options.low||[]),...(options.extra||[])),hi=Math.max(...v,...input,...(options.high||[]),...(options.extra||[]))
 let delta=hi-lo
 if(delta<.000001){hi+=.5;lo-=.5;delta=1}
 lo-=delta*.09;hi+=delta*.09
 const ww=w-pad-65,xx=x+52,yy=ly+20,hh=y+h-65-yy
 const unit=options.unit|| (kind==='db'?'dB':kind==='phase'?'°':'V')
 const X=i=>xx+i/(v.length-1)*ww,Y=a=>yy+(hi-a)*hh/(hi-lo)
 const label=a=>Math.abs(a)>=1000?Number(a.toPrecision(2)).toString():Number(a.toFixed(delta<.05?4:delta<5?2:1)).toString()
 for(let i=0;i<=8;i++){
   const u=xx+ww*i/8
   g.line(u,yy,u,yy+hh,'#35515c',.85)
 }
 for(let i=0;i<=4;i++){
   const a=lo+(4-i)*(hi-lo)/4,b=Y(a)
   g.line(xx,b,xx+ww,b,D.grid,.85)
   g.label(xx-9,b+4,ellipsis(label(a),39,10.7),10.7,'#bdd3da',400,'end',true)
   for(let j=1;j<8;j++)g.line(xx+j*ww/8,b-2,xx+j*ww/8,b+2,'#64848e',.85)
 }
 const ticks=compact?2:4
 for(let i=0;i<=ticks;i++){
   const ix=Math.round((v.length-1)*i/ticks),text=time?si(t[ix],'s',2):si(t[ix],'Hz',2)
   g.label(X(ix),yy+hh+17,text,11.2,'#c1d6dc',450,i===0?'start':i===ticks?'end':'middle',true)
 }
 const line=arr=>arr.map((z,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(z).toFixed(2)).join('')
 if(options.high&&options.low){
   g.add('<g opacity=".18">')
   g.path(line(options.high)+options.low.map((q,j)=>'L'+X(j)+' '+Y(q)).reverse().join(' ')+'Z','none',0,'#84e3cd')
   g.add('</g>')
 }
 if(finite(options.limit)&&options.limit>lo&&options.limit<hi){
    const yLimit=Y(options.limit)
    g.line(xx,yLimit,xx+ww,yLimit,'#debdff',1.6,'3 5')
 }
 g.path(line(input),D.gold,1.8,'none',time&&!options.dashFirst?'':'5 4')
 if(options.extra&&options.extra.length===t.length)g.path(line(options.extra),'#c6adff',1.8,'none','5 4')
 g.path(line(v),D.aqua,2.4)
 const index=clip(Math.round(s.cursor*(v.length-1)),0,v.length-1)
 const cx=X(index)
 const fingerprint=[s.page,series.kind,t.length,t.at(-1),s.w.rev,s.w.d.normalized,s.recordIndex,s.w.d.out,s.netProbe,s.plant,s.disturbance,s.stress].join('|')
 const pin=s.mark?.scope===fingerprint?s.mark.index:null
 s.cursorMarker={scope:fingerprint,index}
 let measure=''
 if(pin!=null){
    const x0=X(pin)
    g.line(x0,yy,x0,yy+hh,'#ceb0ff',1.5,'5 3')
    g.circle(x0,Y(v[pin]),4.5,'#c8adfd',D.dark,1.8)
    let diff=v[index]-v[pin]
    if(kind==='phase')diff=radDiff(v[index],v[pin])
    measure='Δ '+si(t[index]-t[pin],time?'s':'Hz')+'   /   '+(unit==='V'?si(diff,'V',4):fmtNum(diff)+' '+unit)
 }
 g.line(cx,yy,cx,yy+hh,'#c9e0e8',1.1,'4 4')
 g.circle(cx,Y(v[index]),4.6,D.aqua,D.dark,1.8)
 g.circle(cx,Y(input[index]),3.2,D.gold,D.dark,1.2)
 const stamp=time?si(t[index],'s'):si(t[index],'Hz'),value=time?(unit==='V'?si(v[index],'V',4):fmtNum(v[index])+' '+unit):(options.precision==null?label(v[index]):v[index].toFixed(options.precision))+' '+unit
 const stat=measure||stamp+'   /   '+value,markSize=w<460?80:103
 g.label(x+pad,y+h-17,ellipsis(stat,w-pad*2-markSize-8,12.8,true),12.8,D.aqua,550,'start',true)
 if(w>620)g.label(x+w-pad-markSize-17,y+h-17,options.extra?options.extraLabel||'Dashed = saved design':measure?'Relative to the purple marker':'Drag to read a sample',12,'#aac8d1',450,'end')
 act(g,x+w-pad-markSize,y+h-39,markSize,31,'mark',pin==null?'Mark A':'Clear A','dark',w<460?'':'pin','',pin==null?'Measure from this cursor position':'Clear the reference cursor')
 s.count=v.length
 s.cursorText='Cursor '+(index+1)+' of '+v.length+' at '+si(t[index],time?'s':'Hz')+'. '+labels[0]+' '+Number(input[index].toPrecision(4))+' '+unit+'. '+labels[1]+' '+Number(v[index].toPrecision(4))+' '+unit+'.'
 if(measure)s.cursorText+=' '+measure
 s.scopeRegion={x:xx,y:yy,w:ww,h:hh}
 g.hit(xx,yy,ww,hh,'cursor','Inspect a sample. Use left and right arrows.')
 return h
}
function traceD(s){
 const r=s.w.report
 if(!r?.checks?.dc)return null
 const kind=s.checkMode||'step',time=kind==='step',m=r.model
 // Raw records store dBV. Plot transfer gain relative to the reference amplitude.
 const offset=kind==='db'?20*Math.log10(s.w.d.parts.find(p=>p.kind==='V').value):0
 const predicted=m.nominal[kind].map(q=>q-offset)
 return {time,kind,x:time?predicted.map((_,i)=>(i+1)*m.dt):tones,
     y:r.samples[kind].map((v,i)=>kind==='phase'?predicted[i]+radDiff(v,predicted[i]):v-offset),
     input:predicted,low:m.bounds[kind].map(q=>q[0]-offset),high:m.bounds[kind].map(q=>q[1]-offset)}
}
