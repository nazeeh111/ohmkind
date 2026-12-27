// Part matching for the passive analog input. Solve |H| = |H(0)|/sqrt(2)
// for both poles. The discrete controller is checked separately on every preview.
function responseF(r,c,load=defaultLoad){
 const R=r,C=c*1e-9+load.stray
 const a=R*C*load.series*load.cin
 const b=load.cin*(R+load.series)+R*C*(1+load.series/load.rin)
 const k=1+(R+load.series)/load.rin
 const B=b*b-2*a*k
 const hz=Math.sqrt(2*k*k/(B+Math.hypot(B,2*a*k)))/(2*Math.PI)
 return {hz,dc:1/k,db(freq){
    const w=2*Math.PI*freq
    return -20*Math.log10(Math.hypot(k-a*w*w,b*w)/k)
 }}
}
function passbandF(r,c){
 const corners=[responseF(r,c)]
 for(let dr of [.99,1.01])for(let dc of [.9,1.1])corners.push(responseF(r*dr,c*dc))
 const freq=corners.map(m=>m.hz)
 return {r,c,hz:freq[0],lo:Math.min(...freq),hi:Math.max(...freq)}
}
function parseTrayF(raw,field,range){
 const list=raw.trim().split(/[\s,]+/)
 requireBG(list.length<=16&&list.every(s=>/^(?:\d{1,8}(?:\.\d{1,6})?|\.\d{1,6})$/.test(s)),
    'Give 1 to 16 '+field+' values separated by commas. Use the units shown beside the field.')
 const numbers=list.map(Number)
 requireBG(numbers.every(v=>v>=range[0]&&v<=range[1]),'Keep '+field+' from '+range[0]+' to '+range[1]+' in the units shown.')
 return [...new Set(numbers)]
}
function combinationsStockF(o,current){
 requireBG(/^(?:\d{1,5}(?:\.\d{1,6})?|\.\d{1,6})$/.test(o.target.trim())&&+o.target>=.1&&+o.target<=10000,'Choose a cutoff between 0.1 and 10,000 Hz.')
 const goal=+o.target,rs=parseTrayF(o.rs,'resistance',[1,100]),cs=parseTrayF(o.cs,'capacitance',[1,1e6])
 const items=[]
 for(let k of rs)for(let c of cs){
    const r=Number((k*1e3).toPrecision(12))
    const part=passbandF(r,c)
    const score=Math.max(Math.abs(part.lo/goal-1),Math.abs(part.hi/goal-1))
    items.push({...part,score,change:Number(r!==current.r)+Number(c!==current.c)})
 }
 items.sort((a,b)=>a.score-b.score||a.change-b.change||a.r-b.r||a.c-b.c)
 return {goal,items}
}
function shelfInputsF(f){
 return {target:'10',rs:[...rStockF,3300,33000].sort((a,b)=>a-b).map(n=>n/1000).join(', '),cs:cStockF.join(', '),channel:f.lane,revision:f.rev}
}
function partDrawerF(f){
 const o=f.stock
 if(!o||o.channel!==f.lane||o.revision!==f.rev){
    const fresh=shelfInputsF(f)
    f.stock=fresh;searchPartsF(f)
 }
 return f.stock
}
function searchPartsF(f){
 const o=f.stock
 o.results=null
 const result=combinationsStockF(o,f.d.lanes[f.lane])
 o.results=result;o.pick=0
}
function stockAdjustF(f,key,raw){
 const o=partDrawerF(f)
 const target=({cutoffF:'target',shelfRF:'rs',shelfCF:'cs'})[key]
 o[target]=String(raw).slice(0,180);o.results=null;o.pick=null
}
function stockActionF(f,id){
 requireBG(f.page==='stock','Open the parts drawer first.')
 const [k,v]=id.split(':'),o=partDrawerF(f),l=f.d.lanes[f.lane]
 if(k==='f-standard'){f.stock=shelfInputsF(f);return searchPartsF(f)}
 if(k==='f-target'){
    requireBG(['1','10','100','1000'].includes(v),'Pick an example frequency.')
    o.target=v;return searchPartsF(f)
 }
 if(k==='f-rank')return searchPartsF(f)
 requireBG(o.results&&o.revision===f.rev&&o.channel===f.lane,'Compare the current values first.')
 if(k==='f-pair'){
    requireBG(integerF(+v,0,o.results.items.length-1),'Select a listed part pair.')
    o.pick=+v
    return
 }
 const part=o.results.items[o.pick],d=copyF(f.d)
 requireBG(part&&k==='f-preview-pair'&&(part.r!==l.r||part.c!==l.c),'This pair is already installed.')
 Object.assign(d.lanes[f.lane],{r:part.r,c:part.c})
 compareF(f,d,'Try '+fmtRF(part.r)+' with '+fmtCF(part.c)+' on input '+addressF(f.lane)+'. Target '+o.results.goal+' Hz. The loaded cutoff spans '+hzF(part.lo)+' to '+hzF(part.hi)+' in the sampled part combinations. Confirm package and polarity.','stock')
}
function hzF(x){return Number(x.toPrecision(4))+' Hz'}
function cutoffPlotF(g,x,y,w,old,part,goal){
 const t=shellG
 const scan=[responseF(old.r,old.c),responseF(part.r,part.c)]
 const start=Math.floor(Math.log10(Math.min(goal,...scan.map(m=>m.hz))))-1,end=Math.ceil(Math.log10(Math.max(goal,...scan.map(m=>m.hz))))+1
 const left=x+43,top=y+60,dx=w-61,height=119
 const X=q=>left+dx*(Math.log10(q)-start)/(end-start),Y=db=>top-clip(db,-32,0)/32*height
 g.rect(x,y,w,223,t.stage,12)
 g.line(x+15,y+23,x+36,y+23,t.lavender,2.4,'5 3')
 g.label(x+43,y+28,'Current',13,t.chalk,550)
 g.line(x+116,y+23,x+137,y+23,t.mint,2.6)
 g.label(x+144,y+28,'Selected',13,t.chalk,550)
 g.label(x+w-14,y+28,'dB',13,t.chalk,450,'end')
 for(let db of [0,-10,-20,-30]){
    g.line(left,Y(db),left+dx,Y(db),'#3c5754')
    g.label(left-8,Y(db)+4,db,12,'#d7e9df',450,'end',true)
 }
 for(let p=start;p<=end;p++)g.line(X(10**p),top,X(10**p),top+height,'#31504c')
 g.line(X(goal),top-4,X(goal),top+height+4,t.sun,1.6,'4 3')
 g.line(left,Y(-3.0103),left+dx,Y(-3.0103),'#89a899',1.2,'3 4')
 const fmt=x=>x>=1e6?Number((x/1e6).toPrecision(3))+'M':x>=1000?Number((x/1000).toPrecision(3))+'k':Number(x.toPrecision(3))
 g.label(left,top+height+24,fmt(10**start)+' Hz',12,t.chalk,450,'start',true)
 g.label(x+w-17,top+height+24,fmt(10**end)+' Hz',12,t.chalk,450,'end',true)
 const targetX=X(goal),win=widthOf(hzF(goal),13,true)/2+8
 const space=targetX-left>win+widthOf(fmt(10**start)+' Hz',12,false,true)&&left+dx-targetX>win+widthOf(fmt(10**end)+' Hz',12,false,true)
 if(space)g.mid(targetX,top+height+20,hzF(goal),13,t.sun,550)
 else g.mid(clip(targetX,left+win,left+dx-win),top-11,hzF(goal),12,t.sun,550)
 for(let [j,m] of scan.entries()){
    const pts=[]
    for(let index=0;index<=160;index++){
       const hz=10**(start+index*(end-start)/160),db=m.db(hz)
       if(db< -32&&pts.length){
          const p=pts.at(-1),edge=Y(-32),needed=edge-p[1],remaining=(-32-db)*height/32
          pts.push([p[0]+(X(hz)-p[0])*needed/(needed+remaining),edge])
          break
       }
       pts.push([X(hz),Y(db)])
    }
    const color=j?t.mint:t.lavender
    g.path(path3(pts,false),color,j?2.65:2.2,'none',j?'':'5 4')
    g.circle(X(m.hz),Y(-3.0103),j?4:5.8,t.stage,color,2.1)
 }
 return y+223
}
function stockPageF(g,s,z,y){
 const f=s.e.product,o=partDrawerF(f),l=f.d.lanes[f.lane],r=o.results,t=toneF
 const inputs=(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Desired cutoff','Hz')
    g.field(x,y,w,46,'cutoffF','Target cutoff in hertz',o.target)
    y=tabsBarF(g,x,y+53,w,['1','10','100','1000'].map(q=>['f-target:'+q,q]),null,'normal')+14
    for(let [key,title,val] of [['shelfRF','Resistors in kΩ',o.rs],['shelfCF','Capacitors in nF',o.cs]]){
       y=teeF(g,x,y,w,title,15,550,t.ink)+6
       g.field(x,y,w,76,key,title+', up to 16 comma-separated numbers',val,'textarea')
       y+=89
    }
    y=actionButtonF(g,x,y,w,'f-rank','Compare my parts','main','testsF')
    y=actionButtonF(g,x,y+3,w,'f-standard','Restore example drawer','link','undoF')
    return teeF(g,x,y+10,w,'Enter up to 16 of each. A 2.2 µF capacitor is 2200 nF. Confirm package, voltage rating and polarity separately.',14,430,t.muted)
 }
 const results=(x,y,w)=>{
    if(!r)return noteF(g,x,y,w,'Part list changed','Compare again to update the ranking and preview.')
    const pick=r.items[o.pick],current=responseF(l.r,l.c)
    y=titleBarF(g,x,y,w,'Analog response','Input '+addressF(f.lane))
    y=cutoffPlotF(g,x,y,w,l,pick,r.goal)+10
    y=statLineF(g,x,y,w,'Current cutoff',hzF(current.hz))
    y=statLineF(g,x,y,w,'Selected pair',fmtRF(pick.r)+' + '+fmtCF(pick.c))
    y=statLineF(g,x,y,w,'Selected cutoff',hzF(pick.hz),t.teal)
    y=statLineF(g,x,y,w,'With tolerance',hzF(pick.lo)+' – '+hzF(pick.hi))
    y=statLineF(g,x,y,w,'Largest sampled miss',Number((100*pick.score).toPrecision(3))+'%')
    if(Math.abs(pick.hz-current.hz)<.003*current.hz)y=teeF(g,x,y+5,w,'The two curves nearly coincide. These parts give a similar response at this load.',14,440,t.muted)+10
    if(pick.change)y=actionButtonF(g,x,y+6,w,'f-preview-pair','Test this pair in the device','main','arrowF')+10
    else y=noteF(g,x,y+6,w,'Already installed','The selected values match this input.')+10
    y=titleBarF(g,x,y,w,o.pick<4?'Closest pairs':'Other pairs',r.items.length+' compared')
    const slot=Math.floor(o.pick/4)*4
    for(let [i,part] of r.items.slice(slot,slot+4).entries()){
       y=listChoiceF(g,x,y,w,'f-pair:'+(slot+i),fmtRF(part.r)+'  +  '+fmtCF(part.c),hzF(part.hz)+' · up to '+Number((part.score*100).toPrecision(3))+'% from target','nextF',slot+i===o.pick)
    }
    if(r.items.length>4){
       const more=[]
       if(slot)more.push(['f-pair:'+(slot-4),'Earlier','leftF'])
       if(slot+4<r.items.length)more.push(['f-pair:'+(slot+4),'More pairs','arrowF'])
       y=tabsBarF(g,x,y+5,w,more)+6
    }
    return y
 }
 y=laneRowF(g,z.x,y,z.iw,f)
 y=teeF(g,z.x,y,z.iw,'A filter softens fast changes. Find the combination in your drawer that comes closest to the frequency you want.',15,440,t.muted)+16
 if(z.split)y=splitF(g,z,y,results,inputs)
 else{
    y=inputs(z.x,y,z.iw)
    y=results(z.x,y+16,z.iw)
 }
 y=ruleLineF(g,z.x,y,z.iw)
 return teeF(g,z.x,y,z.iw,'Dots mark a 3 dB drop from DC. The yellow line is your target. Ranking uses the largest relative error at nominal values and four ±1% R, ±10% C combinations with the fixed receiver model. This is an analog calculation. The controller samples at 100 Hz, so signals at or above 50 Hz can alias.',14,420,t.muted,8)
}
