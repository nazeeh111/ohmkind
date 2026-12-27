// A signal-driven controller with serial monitor, concrete device models and replay export.
function deviceArt(g,x,y,size,output,row){
 g.add('<g transform="translate('+x+' '+y+') scale('+size+')">')
 g.rect(-66,-54,132,108,'#1b4243',10,'#0e2f33')
 for(let u of [-56,56])for(let v of [-45,45]){
    g.circle(u,v,4.1,'#d5b474');g.circle(u,v,2.4,'#1b3839')
 }
 for(let k=0;k<5;k++){
   g.line(-63,-28+12*k,-32,-28+12*k,'#36726a',1.2)
   g.rect(-60,-31+12*k,9,6,'#bc9c66',1)
 }
 if(output==='led'){
    for(let i of [-1,1])g.rect(-2+i*8,-5,4,49,'#cfcdc1',1)
    if(row.high){
       g.add('<g opacity=".25">')
       for(let r of [49,41,34])g.circle(0,-3,r,'#78f2bc')
       g.add('</g>')
    }
    const color=row.high?'#54eba5':'#346956'
    g.circle(0,-3,28,'#1a2f2d','#a0ad96',2)
    g.circle(0,-3,25,color)
    g.circle(0,-3,20,row.high?'#a1ffce':'#477965')
    g.circle(-7,-11,6,row.high?'#e3ffee':'#79a591')
 }else if(output==='fan'){
    g.circle(0,0,49,'#0c202a','#809b9a',2)
    g.add('<g transform="rotate('+row.angle+')">')
    for(let i=0;i<5;i++)g.add('<path d="M0 3Q14 -9 8 -39Q36 -39 31 -20Q23 2 0 3" transform="rotate('+i*72+')" fill="#a4c1c0" stroke="#cce2de" stroke-width=".65"/>')
    g.circle(0,0,11,'#30454b','#c1d3cb',1.2);g.add('</g>')
 }else{
    g.rect(-45,-34,90,68,'#254f7c',6,'#7ba6b4',2)
    g.circle(8,0,24,'#497d9b')
    g.add('<g transform="translate(8 0) rotate('+(-row.angle)+')">')
    g.rect(-13,-7,60,14,'#f6f3df',7)
    for(let k=1;k<=4;k++)g.circle(7+8*k,0,1.7,'#435d64')
    g.circle(0,0,8,'#b8c4bd','#eef4f2',2)
    g.add('</g>')
 }
 g.add('</g>')
}
function cachedControl(s){
 const k=stableKey([s.w.d.normalized,s.w.d.out,s.rule,s.stim,s.hz])
 if(s.logic?.key!==k)s.logic={key:k,result:digitalRun(s.w.d,s.rule,s.stim,s.hz)}
 return s.logic.result
}
function programPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<900,sw=n?w:351,x=n?m:m+sw+15,wide=n?w:w-sw-15
 const top=sectionTitle(g,s,m,y,w,'Controller lab','Use the circuit output as a virtual 12-bit ADC input. Edit the control rule and watch the device react.',true)
 let r,err
 try{r=cachedControl(s)}catch(e){err=e.message}
 const a=m+18,iw=sw-36
 card(g,m,top,sw,543)
 g.label(a,top+33,'Control rule',17,D.ink,550)
 segments(g,a,top+53,iw,[['light','LED'],['motor','Fan'],['servo','Servo']],s.programId||'light','program')
 fieldD(g,a,top+104,iw,158,'rule','Virtual control program',s.draftRule??s.rule,'textarea')
 act(g,a,top+274,iw,42,'compile','Apply & run','primary','play')
 g.para(a,top+349,iw,'Average sets the smoothing window. Above and below set switch levels in volts. Hold is the number of consecutive samples needed to change state.',14,20,D.quiet)
 act(g,a,top+459,iw,35,'file:code','Export replay sketch',r?'normal':'off','code')
 act(g,a,top+499,iw,34,'file:serial','Serial CSV',r?'link':'off','save')
 act(g,m,top+554,sw,43,'go:systems','Open feedback lab','mint','branch','arrow')
 act(g,m,top+608,sw,43,'logic-program','Inspect digital signals','normal','clock','arrow')
 const b=n?top+663:top
 if(!r){
    card(g,x,b,wide,234)
    g.para(x+21,b+41,wide-42,err||'Choose a compatible model.',15,22)
    act(g,x+20,b+164,wide-40,42,'kit:sensor','Open light sensor','primary')
    return Math.max(top+651,b+234)
 }
 const id=Math.round(s.cursor*239),row=r.samples[id],isSmall=wide<460
 const cardH=isSmall?351:246
 card(g,x,b,wide,cardH)
 g.label(x+19,b+32,({led:'Indicator',fan:'Cooling fan',servo:'Servo arm'})[r.p.output],17,D.ink,600)
 pill(g,x+wide-122,b+16,'Simulated')
 const u=isSmall?x+wide/2:x+101,cy=isSmall?b+110:b+117
 deviceArt(g,u,cy,isSmall?.93:1.14,r.p.output,row)
 const sx=isSmall?x+19:x+196,sy=isSmall?b+192:b+73,dw=isSmall?wide-38:wide-216
 const state=r.p.output==='fan'?Math.round(row.velocity)+' rpm':r.p.output==='servo'?Math.round(row.angle)+'°':row.high?'Light on':'Light off'
 rowD(g,sx,sy,dw,'Output state',state,row.high?D.accent:D.ink)
 rowD(g,sx,sy+26,dw,'Analog input',si(row.vin,'V'))
 rowD(g,sx,sy+52,dw,'ADC code',row.adc+' / 4095')
 rowD(g,sx,sy+78,dw,'High samples',(100*r.duty).toFixed(1)+'%')
 const by=b+cardH-56
 act(g,x+16,by,100,39,'play',s.playing?'Pause':'Play','primary',s.playing?'pause':'play')
 act(g,x+123,by,75,39,'tick','Step','normal')
 act(g,x+205,by,wide-221,39,'restart','Reset','tile',wide>400?'reset':'')
 const c=b+cardH+15
 const series={kind:s.stim,time:true,x:r.samples.map(v=>v.t),y:r.samples.map(v=>v.average),input:r.samples.map(v=>v.high?1.8:0)}
 const h=scopeD(g,s,x,c,wide,series,{title:'Control trace',action:'stim',entries:[['pulse','Pulse'],['sine','Sine'],['step','Step']],labels:['Gate × 1.8 V','Average'],h:wide<640?332:282,read:r.flips+' transitions'})
 const at=c+h+13
 const tiny=wide<510
 card(g,x,at,wide,tiny?119:87)
 g.label(x+17,at+25,'Serial monitor',14,D.ink,600)
 const txt=si(row.t,'s')+'   ADC '+row.adc+'   '+(row.high?'HIGH':'LOW')+'   '+si(row.average,'V')
 g.label(x+17,at+48,ellipsis(txt,wide-34,13),13,D.accent,500,'start',true)
 g.para(x+17,at+69,wide-34,r.clipped?r.clipped+' samples clip outside 0–3.3 V. Review the input.':'Playback is slowed for inspection. Physical pins are never used.',12,17,r.clipped?D.red:D.quiet,3)
 const bottom=at+(tiny?119:87)+12
 const ch=wide<550?122:91
 card(g,x,bottom,wide,ch)
 g.label(x+16,bottom+26,'Signal rate',14,D.ink,600)
 const bw=wide<550?wide-32:Math.min(wide-155,377)
 segments(g,x+wide-16-bw,bottom+(wide<550?37:10),bw,[['10','10 Hz'],['100','100 Hz'],['330','330 Hz'],['1000','1 kHz']],String(s.hz),'hz')
 g.para(x+16,bottom+(wide<550?92:66),wide-32,r.flips?'One full run crosses a switching threshold '+r.flips+' times.':'The gate never changes. Try a slower rate or edit the thresholds.',13,17,r.flips?D.quiet:D.amber,2)
 return bottom+ch
}
