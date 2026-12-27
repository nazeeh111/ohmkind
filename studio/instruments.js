// All traces share the controller's sample boundary. Never interpolate digital
// decisions or label the example stimulus as a hardware acquisition.
function spanBG(f){
 const n=stateBG(f).window
 if(!n)return [0,399]
 const a=stateBG(f)
 if(!Number.isInteger(a.anchor)||Math.abs(a.anchor-f.at)>Math.floor(n/2))a.anchor=f.at
 const start=clip(a.anchor-Math.floor(n/2),0,400-n)
 return [start,start+n-1]
}
function instrumentBG(g,s,x,y,w,h){
 const f=s.e.product,a=stateBG(f),t=inkBG,trial=shiftedPlotBG(f),points=trial?.points||traceForF(f),q=points[f.at]
 const slim=w<680,tiny=w<532,hasTarget=!!trial||f.mode==='recorded'&&f.csv?.want
 const left=x+(tiny?61:slim?99:140),right=x+w-(slim?16:26),top=y+(tiny?88:h<202?54:65),bottom=y+h-(h<202?26:32)
 const [start,end]=spanBG(f)
 const logic=a.scope==='logic',series=[]
 const row=(key,c,read,digital=false)=>series.push({key,c,read,digital})
 for(const [i,l] of f.d.lanes.entries()){
    const c=i?t.indigo:t.teal
    if(logic)row(addressF(i)+(tiny?'':' gate'),c,(q,j)=>+q.gates[i],true)
    else row(tiny?addressF(i):inputsF[l.id].short,c,(q,j)=>q.volts[i])
 }
 row(tiny?'Out':'Output',t.orange,q=>+q.on,true)
 if(hasTarget&&logic){
   row(tiny?'Goal':'Target',t.blue,(_,j)=>trial?trial.target.rows[j].want:f.csv.rows[j].want,true)
   const item=targetBG(f)
   if(item?.trial&&!trial)row(tiny?'Fit':'Proposal',t.accent,(_,j)=>+item.trial.trace[j].on,true)
 }
 const errorSet=trial?trial.errors:hasTarget?recordResultF(f).errors:[]
 const cx=i=>left+(right-left)*(i-start)/(end-start)
 const cursor=cx(f.at),cy=y+24
 lineBG(g,x,y,w)
 g.icon('traceBG',x+24,cy,18,t.accent)
 g.label(x+41,cy+5,tiny?'Scope':'Signal scope',15,t.ink,600)
 const segmentWidth=tiny?140:163
 segmentsBG(g,tiny?x+10:x+(slim?148:166),tiny?y+45:y+8,segmentWidth,[['bg:trace:analog','Voltage'],['bg:trace:logic','Logic']],'bg:trace:'+a.scope,33)
 if(!slim&&w>775){
    const caption=trial?'Separate input':hasTarget?f.csv.label:f.mode==='recorded'?'CSV input':f.mode==='hands'?'Manual input':f.mode==='sweep'?'Test sequence':'Test pattern'
    g.label(x+352,cy+4,ellipsis(caption,w-624,13),13,t.quiet)
 }
 let bt=x+w-12
 const make=(id,icon,label,size=35,text='',kind='quiet')=>{
    bt-=size;btnBG(g,bt,y+6,size,36,id,text,icon,kind,label);bt-=3
 }
 if(!slim)make('bg:grab:vcd','exportBG','Export this simulation as a VCD logic trace')
 if(!tiny)make('bg:window','focusBG',a.window?'Show all four seconds':'Zoom to the selected half second',35,'',a.window?'active':'quiet')
 make('f-next:forward','nextG','Next signal event')
 const single=s.reader||s.e.reduce
 make('f-play',single?'nextF':f.replay?'pauseF':'playF',single?'Step to the next event':f.replay?'Pause simulation':'Play simulation',38,'','dark')
 make('f-next:back','previousG','Previous signal event')
 if(tiny)btnBG(g,x+w-52,y+43,38,36,'bg:window','','focusBG',a.window?'active':'quiet','Switch between a half second and four seconds')
 const tx=tiny?x+w-58:bt-7
 if(tiny||bt>x+407)g.label(tx,tiny?y+66:cy+4.5,q.ms+' ms',13,t.ink,600,'end',true)
 const count=series.length,rowH=(bottom-top)/count
 const divs=tiny?4:slim?5:w>900?10:8
 for(let i=0;i<=divs;i++){
    const index=i===0?start:i===divs?end:!a.window?Math.round(400*i/divs)-1:Math.round(start+(end-start)*i/divs),u=cx(index)
    g.line(u,top,u,bottom,t.line,1)
    const s=(index+1)*10
    const label=a.window?s+'':((s/1000).toFixed(s%100===0?1:2)+'s')
    g.label(u,bottom+18,label,11.5,t.quiet,450,i===0?'start':i===divs?'end':'middle',true)
 }
 if(a.window)g.label(x+14,bottom+18,'ms',12,t.quiet)
 if(hasTarget){
    const dx=(right-left)/(end-start)
    for(const j of errorSet){
       if(j<start||j>end)continue
       const min=Math.max(left,cx(j)-dx/2)
       g.rect(min,top,Math.max(1,Math.min(right,cx(j)+dx/2)-min),bottom-top,'#fff2e5')
    }
 }
 for(const [n,v] of series.entries()){
    const upper=top+n*rowH,lower=upper+rowH,offset=Math.min(9,rowH*.22),scale=rowH-offset*2
    const value=i=>v.read(points[i],i),yy=i=>lower-offset-scale*value(i)
    const labelX=x+(tiny?13:20),level=value(f.at)
    if(n)g.line(left,upper,right,upper,t.line,1)
    if(!tiny)g.circle(labelX,upper+rowH/2,3.5,v.c)
    const read=v.digital?level?'High':'Low':level.toFixed(3)+' V'
    const two=slim&&rowH>=34
    const nameY=upper+rowH/2+(two?-2:4)
    g.label(labelX+(tiny?0:12),nameY,v.key,tiny?11.5:12.7,v.c,600)
    if(two)g.label(labelX+(tiny?0:12),nameY+14,tiny?read.replace(' V',''):read,11.5,t.quiet,450,'start',true)
    else if(!slim)g.label(left-12,nameY,read,12,t.quiet,500,'end',true)
    if(!v.digital){
       const l=f.d.lanes[n],trigger=l.trip/inputsF[l.id].max
       const threshold=lower-offset-scale*trigger
       g.line(left,threshold,right,threshold,'#becbd4',.84,'3 4')
    }
    let path='M'+left+' '+yy(start).toFixed(2),last=yy(start)
    for(let index=start+1;index<=end;index++){
       const u=cx(index).toFixed(2),z=yy(index)
       if(v.digital){if(z!==last)path+='H'+u+'V'+z.toFixed(2)}
       else if(Math.abs(last-z)>.001||Math.abs(z-yy(Math.min(index+1,end)))>.001)path+='L'+u+' '+z.toFixed(2)
       last=z
    }
    path+='H'+right
    g.path(path,v.c,1.85)
 }
 g.line(cursor,top-5,cursor,bottom+1,t.ink,1.15,'3 3')
 g.path('M'+(cursor-4)+' '+(top-7)+'h8l-4 5Z',t.ink,.6,t.ink)
 series.forEach(({read,c},n)=>{
    const pad=Math.min(9,rowH*.22)
    const y=top+(n+1)*rowH-pad-(rowH-2*pad)*read(q,f.at)
    g.circle(cursor,y,3.4,c,'#ffffff',1.6)
 })
 const legend=(trial?'Separate timing trial. ':'')+series.map(v=>v.key+' '+(v.digital?(v.read(q,f.at)?'high':'low'):v.read(q,f.at).toFixed(3)+' volts')).join(', ')
 s.scopeRegion={x:left,y:top,w:right-left,h:bottom-top,from:start,to:end}
 s.cursorText=q.ms+' ms. '+legend
 s.count=400;s.cursor=f.at/399
 g.hit(left,top-6,right-left,bottom-top+12,'cursor','Simulation time. '+s.cursorText+'. Drag or use the arrow keys.',4)
}
