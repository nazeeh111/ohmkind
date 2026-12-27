// Closed-loop teaching models. The project is the analog front end. Only a virtual relay reads the gate.
const plantsD={
 heat:{label:'Cooling fan',device:'Fan',state:'Air temperature',unit:'°C',lo:10,hi:50,start:22,goal:40,dt:.25,
   why:'The sensor sends a quarter of the input range at 20 °C and full range at 50 °C. The chamber gains heat from a load. Airflow carries some away.',
   fault:'A stopped fan lets heat accumulate, even when the control signal says ON.'},
 tank:{label:'Water tank',device:'Pump',state:'Water level',unit:'cm',lo:0,hi:80,start:21,goal:56,dt:.2,
   why:'A level sensor spans 0 to 80 cm. Water enters from above and drains faster as the level rises. The pump adds an extra outflow.',
   fault:'A stuck pump ignores a correct command. Check both the output signal and the water level.'},
 sun:{label:'Sunshade',device:'Shade',state:'Light level',unit:'%',lo:0,hi:100,start:22,goal:82,dt:.1,
   why:'Full light spans the input range. A moving blind reduces the light that returns to the sensor. Narrow thresholds can cause repeated reversals.',
   fault:'A jammed shade leaves the sensor exposed even while the controller requests shade.'}
}
function systemD(d,src,plant='heat',fault='none',stress=1,options={}){
 const m=plantsD[plant]
 requireBG(m&&['none','stuck','drift','open'].includes(fault)&&[.75,1,1.25].includes(stress),'Choose a supported experiment.')
 const p=parseProgram(src),sys=loadedModel(d),dt=m.dt
 const push=transitionD(sys,dt,1024),sample=controlStep(p),samples=[]
 const full=dcOf(sys)
 requireBG(full>.02&&full<=3.3,'Use a sensor circuit that passes a positive DC signal within the ADC range. Try the low-pass filter.')
 let state=m.start,gate=false,position=0,spin=0,flips=0,calls=0,total=0,previous=false,uncertain=0
 const peakWindow=720
 for(let i=0;i<peakWindow;i++){
    const t=i*dt,load=stress*(i<160?.70:i<460?1.22:.92)
    // Advance the plant under the previous command. The new observation cannot act in the past.
    const command=gate&&fault!=='stuck'?1:0
    const next=command+(position-command)*Math.exp(-dt/(plant==='sun'?1.3:.6)),avg=(position+next)*.5
    position=next;spin=(spin+avg*dt*313)%360
    if(plant==='heat'){
      const leak=.122+.42*avg
      const target=22+4.2*load/leak
      state=target+(state-target)*Math.exp(-leak*dt/6.2)
    }else if(plant==='tank'){
      const flow=1.65*load-.099*Math.sqrt(state)-2.55*avg
      state=clip(state+dt*flow,0,100)
    }else{
      const target=Math.min(100,89*load)*(1-.52*avg)
      state=target+(state-target)*Math.exp(-dt/.9)
    }
    const fraction=(state-m.lo)/(m.hi-m.lo)
    const sensor=fault==='open'?0:clip(fraction-(fault==='drift'?.15:0)+.002*Math.sin(1.39*i),0,1)
    const vin=push(sensor),result=sample(vin)
    previous=gate;gate=result.high
    if(gate!==previous)flips++
    if(gate)calls++
    if(state>m.goal)total++
    if(fraction>1||vin>3.3||vin<-.001)uncertain++
    samples.push({t:t+dt,state,load,sensor_v:sensor*sys.amplitude,vin,adc:result.code,average:result.sensed,
       gate:Number(gate),position,spin,limit:m.goal})
 }
 const peak=Math.max(...samples.map(z=>z.state)),duty=calls/samples.length
 return {m,samples,peak,above:total*dt,flips,duty,uncertain,full,pass:peak<=m.goal&&!uncertain,rule:p}
}
function resultD(s){
 const key=stableKey([s.w.d.normalized,s.w.d.out,s.rule,s.plant,s.disturbance,s.stress])
 if(s.system?.key!==key)s.system={key,result:systemD(s.w.d,s.rule,s.plant,s.disturbance,s.stress)}
 return s.system.result
}
function findControlD(s){
 requireBG(s.disturbance==='none','Clear the simulated fault first. A new rule cannot repair a disconnected sensor or stuck mechanism.')
 const before=resultD(s),full=before.full
 const m=before.m,f=(m.goal-m.lo)/(m.hi-m.lo),trials=[]
 const cost=r=>r.uncertain*5+Math.max(r.peak-m.goal,0)*10+r.above+r.flips*.012+r.duty*4
 trials.push({cost:cost(before),rule:s.rule,r:before})
 for(let a of [.04,.09,.15,.22,.30])for(let width of [.08,.18,.26]){
    const high=+(full*(f-a)).toFixed(4),low=+Math.max(.005,high-full*width).toFixed(4)
    if(low>=high||high>3.3)continue
    const rule=['average 3','above '+high,'below '+low,'hold 2','output '+before.rule.output].join('\n')
    const r=systemD(s.w.d,rule,s.plant,'none',s.stress)
    trials.push({cost:cost(r),rule,r})
 }
 const sorted=trials.sort((a,b)=>a.cost-b.cost),best=sorted[0]
 return {best:best.r,rule:best.rule,better:best.rule!==s.rule,previous:s.rule,baseline:before,tests:sorted.length,key:s.system.key}
}
function plantAction(s,key,value){
 const p=s.plant
 s.playing=false
 if(key==='plant')s.plant=value
 if(key==='disturbance')s.disturbance=value
 if(key==='stress')s.stress=Number(value)
 if(key==='sys-trace'){s.systemTrace=value;return}
 if(key==='sys-search'){
    s.compare=findControlD(s)
    return
 }
 if(key==='sys-apply'){
    resultD(s)
    requireBG(s.compare?.better&&s.compare.key===s.system.key,'Refresh the comparison before changing the control rule.')
    s.previousRule=s.rule;s.rule=s.compare.rule;s.programId='custom';s.draftRule=null
    s.note='Applied the simulated control rule. Open Controller to edit the thresholds.'
 }
 if(key==='sys-undo'&&s.previousRule){
    s.rule=s.previousRule;s.previousRule=null;s.programId=Object.keys(programs).find(k=>programs[k]===s.rule)||'custom';s.draftRule=null
 }
 if(key==='sys-reset'){s.disturbance='none';s.stress=1;s.cursor=0}
 if(p!==s.plant)s.cursor=.38
 s.compare=null
}
function closedArt(g,plant,row,x,y,w,h){
 // Apparatus, sensor, signal processor, actuator and colored return path.
 const sc=Math.min(w/570,h/248),ox=x+(w-570*sc)/2,oy=y+(h-248*sc)/2
 const teal='#08695e',edge='#395759',rail='#789392',blue='#3e769a',wood='#c16c37',hot=row.state>row.limit
 g.add('<g transform="translate('+ox+' '+oy+') scale('+sc+')">')
 function bolt(x,y){g.circle(x,y,3.7,'#d7e2dc',edge,1.2);g.line(x-1,y+1,x+1,y-1,edge,1)}
 function wire(path,c){g.path(path,'#fff',7);g.path(path,c,3)}
 g.rect(8,221,550,7,'#c8d7d2',4)
 g.rect(26,208,17,14,edge,2);g.rect(174,208,17,14,edge,2)
 g.rect(20,40,178,170,'#f6faf8',10,edge,3)
 g.rect(29,50,160,148,'#dfeae6',6,rail)
 if(plant==='heat'){
   g.rect(33,54,152,140,hot?'#fbe4cf':'#e1f1e8',5)
   for(let j=0;j<5;j++){
      const xx=55+j*27
      g.path('M'+xx+' 145q15 -14 0 -30t0 -33',hot?'#df9864':'#88bab3',2.3,'none','7 6')
   }
   g.rect(42,156,132,30,'#733a28',6)
   for(let j=0;j<12;j++)g.rect(49+j*10,161,5,19,row.load>1?'#ff9653':'#e57643',2)
   g.mid(108,68,'HEAT',13,wood,600,true)
 }else if(plant==='tank'){
   const top=192-row.state*1.35
   g.path('M32 193V'+top+'q19 -7 38 0t38 0t38 0t40 0V193Z','none',0,'#7cc6d5')
   g.path('M42 50V21H89V45',edge,12);g.path('M42 50V21H89V45','#b9d5e0',6)
   g.line(89,46,89,top,'#4c9bb4',3+row.load*2)
   for(let k=0;k<10;k++)g.line(35,192-k*13.5,k%2?43:49,192-k*13.5,edge,1.5)
   g.line(33,192-1.35*row.limit,186,192-1.35*row.limit,'#b0553d',2,'4 4')
 }else{
   g.rect(33,54,152,140,'#f9efd1',5)
   g.circle(101,110,29,'#efae44')
   for(let i=0;i<12;i++){g.add('<g transform="rotate('+i*30+' 101 110)">');g.line(101,73,101,66,'#d89939',4);g.add('</g>')}
   for(let i=0;i<9;i++)g.rect(31,52+row.position*15.4*i,155,10,'#5c8080',3,'#3b6262')
 }
 for(let a of [28,190])for(let b of [46,203])bolt(a,b)
 wire('M176 127h58v-43h45',wood)
 g.rect(164,107,21,40,'#f8fbfb',5,edge,2)
 g.circle(174,118,5,hot?'#c24d2b':teal);g.rect(171,128,7,12,wood,2)
 g.rect(264,62,108,124,'#194d49',9,edge,2)
 for(let i=0;i<8;i++){
   g.rect(269,79+11*i,7,5,'#d2ab65',1);g.rect(360,79+11*i,7,5,'#d2ab65',1)
   g.path('M277 '+(81+11*i)+'h8l9 '+(i<4?7:-7)+'h11','#407b6e',1.6)
 }
 g.rect(292,90,49,45,'#192d34',3,'#64887a')
 g.mid(316,114,'ADC',13,'#d5e2dc',600,true)
 g.rect(295,148,44,16,'#0c302e',4);g.circle(305,156,4,row.gate?'#85e7b5':'#57776d')
 g.mid(324,156,row.gate?'1':'0',12,'#e1faf0',600,true)
 for(let a of [272,364])for(let b of [70,177])bolt(a,b)
 wire('M364 126h52V96h43',row.gate?teal:rail)
 const u=486,v=110
 g.rect(u-54,v-55,108,110,'#254753',10,edge,2)
 g.circle(u,v,44,'#132f36','#6d9690',2)
 g.add('<g transform="rotate('+row.spin+' '+u+' '+v+')">')
 const count=plant==='sun'?2:6
 for(let i=0;i<count;i++)g.add('<path d="M486 110q19 -9 4 -37q37 2 22 26q-10 12 -26 11Z" transform="rotate('+i*360/count+' 486 110)" fill="'+(row.position>.08?'#8bd9c5':'#839797')+'"/>')
 g.circle(u,v,10,'#689287','#f1faf8',1.6);g.add('</g>')
 for(let a of [440,532])for(let b of [63,157])bolt(a,b)
 g.path('M486 54V22H208V65H201',row.position>.05?teal:rail,2.8,'none','7 5')
 g.path('M207 60l-7 5 7 5',teal,2)
 g.mid(331,11,'FEEDBACK',12,teal,550,true)
 g.mid(224,151,'Sensor',13,wood,550);g.mid(317,207,'Controller',13,edge,550)
 g.mid(486,186,plantsD[plant].device,14,edge,550)
 g.mid(486,204,Math.round(100*row.position)+'%',13,teal,550,true)
 g.add('</g>')
}
function systemsPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<948,sw=n?w:355,wide=n?w:w-sw-16,x=n?m:m+wide+16,mini=wide<590
 const top=sectionTitle(g,s,m,y,w,'Feedback lab','Run '+s.w.d.name+' between a virtual sensor and a controller. The output changes the next reading. No physical pins are driven.',true)
 const a=x+17,iw=sw-34
 let run,problem=''
 try{run=resultD(s)}catch(e){problem=e.message}
 if(!run){
   card(g,m,top,w,220)
   g.para(m+20,top+41,w-40,problem,15,22,D.ink,5)
   act(g,m+20,top+152,Math.min(252,w-40),46,'sys-example','Try the reference circuit','primary','play')
   return top+220
 }
 const z=run.samples,meta=run.m
 const idx=Math.round(s.cursor*(z.length-1)),at=z[idx],metric=v=>v.toFixed(1)+' '+meta.unit
 const ph=clip(wide*.387,155,252),ih=ph+(mini?215:156)
 card(g,m,top,wide,ih,'#edf4f0')
 const px=m+15,pw=wide-30
 segments(g,px,top+13,Math.min(pw,450),Object.entries(plantsD).map(([k,l])=>[k,wide<390?l.device:l.label]),s.plant,'plant',false,39)
 if(!mini)pill(g,m+wide-112,top+20,'Simulation')
 closedArt(g,s.plant,at,px,top+64,pw,ph)
 const kx=top+ph+81
 if(mini){
    g.label(px,kx,metric(at.state)+'   /   '+metric(meta.goal),16,at.state>meta.goal?D.red:D.accent,600)
    g.label(px+pw,kx,si(at.vin,'V'),14,D.ink,550,'end',true)
    g.label(px,kx+20,'Value   /   ceiling',13,D.quiet)
    g.label(px+pw,kx+20,'ADC input',13,D.quiet,400,'end')
 }
 const bx=mini?kx+40:kx+5
 act(g,px,bx,99,41,'play',s.playing?'Pause':'Play','primary',s.playing?'pause':'play')
 act(g,px+106,bx,70,41,'tick','Step','normal')
 act(g,px+183,bx,Math.min(pw-183,87),41,'restart','Reset','tile')
 if(!mini){
    g.label(px+pw,bx+15,metric(at.state)+'   /   '+metric(meta.goal),17,at.state>meta.goal?D.red:D.accent,600,'end')
    g.label(px+pw,bx+36,meta.state+'   /   ceiling',13,D.quiet,400,'end')
 }else g.label(px,bx+68,si(at.t,'s')+'   /   Gate '+(at.gate?'on':'off')+'   /   '+meta.device+' '+Math.round(at.position*100)+'%',12,D.quiet,500,'start',true)
 const cur=s.systemTrace==='signal',alt=s.compare?.key===s.system.key?s.compare:null
 const curve={x:z.map(v=>v.t),kind:s.systemTrace,time:true,
     y:z.map(v=>cur?v.average:v.state),input:z.map(v=>cur?v.sensor_v:v.limit)}
 const extra=alt?.better?alt.best.samples.map(v=>cur?v.average:v.state):null
 const chartY=top+ih+15
 const bh=scopeD(g,s,m,chartY,wide,curve,{title:cur?'Sensor to ADC':meta.state,unit:cur?'V':meta.unit,
    action:'sys-trace',entries:[['physical','System'],['signal','Signal']],labels:cur?['Sensor','Filtered']:['Ceiling','State'],
    extra,extraLabel:'Dashed = proposed',h:mini?310:279})
 const bottom=chartY+bh+16
 let b=n?bottom:top
 const why=s.disturbance==='stuck'?meta.fault:s.disturbance==='drift'?'The sensor reads 15% of its range too low. The controller responds later than it should.':s.disturbance==='open'?'Disconnected sensor modeled as 0 V. A real floating input may behave unpredictably.':meta.why
 const h=421+Math.max(3,wrap(why,iw-5,14).length)*20
 card(g,x,b,sw,h)
 g.label(a,b+32,'Conditions',17,D.ink,600)
 g.label(a,b+66,'Demand',13,D.quiet,450)
 segments(g,a,b+77,iw,[['0.75','Light'],['1','Normal'],['1.25','Heavy']],String(s.stress),'stress')
 g.label(a,b+139,'Simulated fault',13,D.quiet,450)
 segments(g,a,b+150,iw,[['none','None'],['stuck','Stuck'],['drift','Bias'],['open','Open']],s.disturbance,'disturbance')
 g.para(a,b+211,iw,why,14,20,D.quiet)
 const ry=b+h-198
 divider(g,a,ry,iw)
 rowD(g,a,ry+27,iw,'Peak',metric(run.peak),run.pass?D.accent:D.red)
 rowD(g,a,ry+56,iw,'Above ceiling',si(run.above,'s'))
 rowD(g,a,ry+85,iw,'Gate duty / changes',(run.duty*100).toFixed(1)+'%  /  '+run.flips)
 rowD(g,a,ry+114,iw,'On / off thresholds',run.rule.above+' / '+run.rule.below+' V')
 act(g,a,b+h-60,iw,42,s.disturbance==='none'?'sys-search':'disturbance:none',s.disturbance==='none'?'Compare control rules':'Clear fault & recheck','primary',s.disturbance==='none'?'tune':'refresh')
 let cy=b+h+13
 if(alt){
   const title=alt.better?'Proposed thresholds':'Current rule wins'
   const copy=alt.better?metric(run.peak)+' → '+metric(alt.best.peak)+' peak. Gate duty changes from '+Math.round(run.duty*100)+'% to '+Math.round(alt.best.duty*100)+'%. On at '+alt.best.rule.above+' V, off at '+alt.best.rule.below+' V.':'None of the '+alt.tests+' rules improved this run.'
   const hs=140+wrap(copy,iw-4,14).length*20
   card(g,x,cy,sw,hs,D.mint,'#b4d9d1')
   g.label(a,cy+31,title,16,D.accent,600)
   g.para(a,cy+61,iw,copy,14,20,D.ink)
   act(g,a,cy+hs-55,iw,39,'sys-apply','Use this rule',alt.better?'primary':'off')
   cy+=hs+13
 }
 const cw=(sw-9)/2
 act(g,x,cy,cw,41,'go:program','Controller','normal','code')
 act(g,x+cw+9,cy,cw,41,'file:system','Run CSV','normal','save')
 cy+=53
 if(s.previousRule){act(g,x,cy,sw,38,'sys-undo','Restore previous rule','link','undo');cy+=49}
 const f=n?cy:bottom
 const txt=run.uncertain?run.uncertain+' samples left the sensor or ADC range. The controller may be blind to further changes.':alt?.better?'The dashed trace uses the suggested rule. Scoring penalizes excess level, time above the ceiling, clipping, switching and duty.':'Follow the signal at '+si(at.t,'s')+'. The sensor sends '+si(at.sensor_v,'V')+'. The circuit produces '+si(at.vin,'V')+'. The controller sees '+si(at.average,'V')+' and requests '+(at.gate?'on':'off')+'.'
 const ht=73+wrap(txt,wide-42,14).length*20
 card(g,m,f,wide,ht)
 g.label(m+18,f+30,run.uncertain?'Signal out of range':alt?.better?'Read the comparison':'At the cursor',16,run.uncertain?D.amber:D.ink,600)
 g.para(m+18,f+56,wide-36,txt,14,20,D.quiet)
 return Math.max(f+ht,cy)
}
