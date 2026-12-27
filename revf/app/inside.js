// The diagram is a view onto the actual selected sample, including the hold state.
// Every stage links to the corresponding editor or explanation.
function livePathF(f){
 const d=f.d,r=pointNowF(f),i=f.lane,l=d.lanes[i],a=addressF(i),b=boundsF(l)
 const input=unitF(l,r.drive[i]),measured=r.volts[i].toFixed(3)+' V',pin=2*i+1
 const level=r.gates[i]?'Met':'Waiting',ready=r.met?(r.on?'Ready':timeF(r.held)):'Waiting'
 const progress=!r.met?0:d.wait?Math.min(1,r.held/d.wait):1
 const which=d.logic==='single'?'Single input':d.logic==='all'?'Both inputs':'Either input'
 return {r,i,l,progress,steps:[
    ['Sensor '+a,input,'J'+pin+' · '+r.drive[i].toFixed(3)+' V','f-hot:'+i,toggleLabelF(l,r.drive[i])],
    ['Filter',measured,'R'+(i+1)+' + C'+(i+1),'f-page:circuit','Inspect the input circuit'],
    ['Digital value',String(r.adc[i]),'J'+(pin+1)+' · of 4095','f-page:code','See the conversion and program'],
    ['Rule',level,'Trip '+(b.high?'≥ ':'≤ ')+b.start,'f-page:rule','Edit the rule for '+a],
    ['Timer',ready,which,'f-page:tune','Adjust the response time'],
    [outputsF[d.output].title,r.on?'On':'Off',d.wait?timeF(d.wait)+' set':'No wait','f-page:insight','Explain the response']
 ]}
}
function livePathReaderF(f,table,p){
 const {steps}=livePathF(f)
 return table('Follow the signal',['Stage','Reading','Detail'],steps.map(row=>row.slice(0,3)))+p('Each stage opens its control. The converter and output are simulated.')
}
function pathGlyphF(g,n,u,v,color,q){
 const thin='#92b5a9',white='#f2fbef'
 if(n===0){
    g.line(u-13,v+7,u-13,v-8,color,2.3)
    g.line(u-5,v+11,u-5,v-12,color,2.3)
    g.line(u+3,v+4,u+3,v-4,color,2.3)
    g.line(u+11,v+8,u+11,v-7,color,2.3)
 }else if(n===1){
    g.line(u-19,v,u+19,v,thin,2)
    g.rect(u-14,v-5.5,28,11,'#f4c882',4,'#231d13',1)
    const strip=['#693f27','#1f2626','#a65926','#bf9c3e']
    for(let i=0;i<4;i++)g.rect(u-10+6.3*i,v-5.5,3,11,strip[i])
 }else if(n===2){
    for(let s of [-1,1])for(let t of [-1,0,1]){
       g.line(u+t*6,v+s*10,u+t*6,v+s*16,thin,2)
       g.line(u+s*10,v+t*6,u+s*16,v+t*6,thin,2)
    }
    g.rect(u-11,v-11,22,22,'#102622',3,color,1.6)
    g.circle(u-6,v-6,1.7,color)
 }else if(n===3){
    g.path('M'+(u-13)+' '+(v-11)+'h9a11 11 0 0 1 0 22h-9z',color,1.8)
    for(let s of [-6,6])g.line(u-19,v+s,u-13,v+s,white,1.7)
    g.line(u+7,v,u+16,v,white,1.7)
 }else if(n===4){
    g.circle(u,v,12,'none',thin,2)
    g.line(u,v-16,u,v-12,color,2)
    g.line(u-4,v-16,u+4,v-16,color,2)
    const a=Math.PI*2*q.progress
    g.line(u,v,u+8*Math.sin(a),v-8*Math.cos(a),color,2.3)
    g.circle(u,v,2.5,color)
 }else{
    g.circle(u,v,12,'none',color,2)
    g.circle(u,v,6,q.r.on?color:'#31524a',white,1)
 }
}
function insideF(g,f,x,y,w,h){
 const t=shellG,q=livePathF(f),d=f.d,z=q.r,accent=q.i?t.lavender:t.mint
 const compact=w<610,pad=compact?10:18,gap=compact?14:Math.min(49,w*.047),header=compact?41:49
 const cw=(w-2*pad-2*gap)/3,ch=(h-header-2*pad-gap)/2
 const x0=x+pad,y0=y+header
 const cells=q.steps.map((step,i)=>{
    const a=x0+(i<3?i:5-i)*(cw+gap),b=y0+(i<3?0:ch+gap)
    return {a,b,u:a+cw/2,v:b+ch/2}
 })
 const colors=[accent,accent,accent,z.gates[q.i]?t.mint:'#abc3bd',z.met?t.sun:'#abc3bd',z.on?t.sun:'#abc3bd']
 g.rect(x,y,w,h,'#153a34',14)
 const pattern='grid-inside-'+(++g.seq)
 g.add('<defs><pattern id="'+pattern+'" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="0.9" fill="#38655b"/></pattern></defs>')
 g.rect(x+3,y+header-7,w-6,h-header+3,'url(#'+pattern+')',10)
 const lane='Input '+addressF(q.i)
 g.label(x+pad,y+30,compact?lane:lane+'   /   '+inputsF[q.l.id].title,compact?14:16,accent,600)
 if(!compact)g.mid(x+w*.57,y+26,'Select a stage to explore',13,'#c4dcd2',460)
 g.label(x+w-pad,y+30,timeF(z.ms),14,t.chalk,500,'end',true)
 for(let i=1;i<6;i++){
    const o=cells[i-1],p=cells[i],c=colors[i-1],s=i===3?0:i<3?1:-1
    const mx=(o.u+p.u)/2,my=(o.v+p.v)/2
    g.line(o.u,o.v,p.u,p.v,'#092e29',8)
    g.line(o.u,o.v,p.u,p.v,c,1.8)
    if(s)g.path('M'+(mx-3*s)+' '+(my-5)+'l'+(5*s)+' 5 '+(-5*s)+' 5',c,2.1)
    else g.path('M'+(mx-5)+' '+(my-3)+'l5 5 5-5',c,2.1)
 }
 for(let [i,{a,b,u,v}] of cells.entries()){
    const [name,reading,detail,id,hint]=q.steps[i],c=colors[i]
    g.rect(a,b+3,cw,ch,'#0c2925',9)
    g.rect(a,b,cw,ch,i===0?'#235147':'#18332f',9,i===0?accent:'#588077',1)
    const small=ch<130
    if(small){
       groupE(g,u,b+18,0,.72)
       pathGlyphF(g,i,0,0,c,q)
       endE(g)
    }else pathGlyphF(g,i,u,b+26,c,q)
    const title=small?b+40:b+ch*.41
    const text=widthOf(reading,compact?15:small?18:22,true,true)<cw-8?(compact?15:small?18:22):12
    g.mid(u,title,name==='Digital value'&&cw<113?'ADC':name,cw<112?12:14,'#d6e8df',550)
    g.mid(u,title+(small?22:29),reading,text,c,600,true)
    const foot=cw>=144?detail:i===0?'J'+(2*q.i+1):i===1?'R'+(q.i+1)+' + C'+(q.i+1):i===2?'of 4095':i===3?detail.replace('Trip ',''):i===4?(d.logic==='all'?'Both':d.logic==='any'?'Either':'Single'):timeF(d.wait)
    g.mid(u,b+ch-(small?14:17),foot,cw<125?12:13,'#e0f0e7',430)
    g.icon('nextF',a+cw-12,b+14,12,'#abcebd')
    g.hit(a,b,cw,ch,id,hint+'. '+name+' · '+reading+' · '+detail,9)
 }
}

