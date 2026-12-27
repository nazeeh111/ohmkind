const kitNames={passive:'Low-pass filter',active:'Buffered filter',multistage:'Two-stage filter',inductor:'RLC filter',fanout:'Parallel loads'}
const tasks={capacitance:'Slow response',contact:'Poor contact',wiring:'Wrong strip',polarity:'Reversed capacitor',occupancy:'Missing lead',short:'Supply bridge',performance:'Gain loss',healthy:'Known good'}
const pages=[['bench','Workbench','bench'],['tester','Part tester','tester'],['tune','Tune','tune'],['history','History','history']]
function tabset(g,x,y,items,selected,prefix,width=0){
 let dx=x
 for(let [id,label] of items){
   const w=width||Math.ceil(widthOf(label,13,true)+22)
   if(id===selected)g.rect(dx,y,w,32,C.shade,7)
   g.mid(dx+w/2,y+16,label,13,id===selected?C.ink:C.quiet,id===selected?550:400)
   g.hit(dx,y,w,32,prefix+':'+id,label);dx+=w+4
 }
}
function header(g,s){
 const w=g.w,slim=w<940,tiny=w<560
 const m=s.margin
 const y=slim?102:68
 g.rect(0,0,w,y,C.paper);g.line(0,y-.5,w,y-.5)
 logo(g,m,slim?12:17)
 g.label(m+44,slim?36:41,'BenchGuide',tiny?18:21,C.ink,600)
 let xx=slim?m:m+202
 const area=slim?(w-2*m)/4:0
 for(const [key,label,icon] of pages){
   const on=(['inspect','repair','examples','design'].includes(s.page)?'bench':s.page)===key
   const tw=area||widthOf(label,14,true)+54
   const yy=slim?80:34
   if(!tiny)g.icon(icon,xx+12,yy,18,on?C.green:C.quiet)
   const tx=tiny?xx+tw/2:xx+29
   const text=tiny&&key==='bench'?'Build':tiny&&key==='tester'?'Test parts':label
   g.label(tx,yy+5,text,tiny?13:14,on?C.green:C.quiet,on?600:450,tiny?'middle':'start')
   if(on)g.line(tiny?xx+8:xx+2,y-1,tiny?xx+tw-8:Math.min(xx+tw-3,tx+widthOf(text,14,true)),y-1,C.teal,2.5)
   g.hit(xx,yy-21,tw,42,'nav:'+key,label);xx+=tw
 }
 const edge=w-m,cy=slim?29:34
 if(w>1120){
   g.button(edge-292,cy-18,144,36,'level',s.tech?'Technical':'Beginner','link','book','chevron')
 }
 g.button(edge-(tiny?112:136),cy-18,tiny?112:136,36,'device',s.live?'Board link':tiny?'Connect':'Connect board',s.live?'soft':'basic','usb')
 return y
}
function projectRow(g,s,y){
 const w=g.w,m=s.margin,mini=w<750,ww=w-2*m
 const title=ellipsis(s.w.d.name,mini?ww-44:ww-(w>1160?596:440),mini?23:26,true)
 const ty=y+(mini?35:43),nameW=widthOf(title,mini?23:26,true)
 g.label(m,ty,title,mini?23:26,C.ink,600)
 if(!s.live)g.icon('chevron',m+nameW+17,ty-8,19,C.quiet)
 if(!s.live)g.hit(m,ty-28,nameW+39,40,'projects','Choose a circuit')
 const label=s.live?'Tag input':s.w.readOnly?'Recorded data':s.w.d.acPractice?'AC practice':'Practice'
 const yy=y+(mini?66:64)
 g.circle(m+4,yy-4,3.5,s.live?C.amber:C.teal)
 g.label(m+15,yy,label+'   /   '+s.w.d.parts.length+' parts   /   '+s.w.d.nets.length+' nets',13,C.quiet)
 const actions=mini?y+80:y+26
 let right=mini?m:w-m-388
 if(!mini&&w>1160&&!s.live)g.button(right-170,actions,160,38,'tour:start','Sensor replay','link','play')
 const aw=mini?(ww-16)/3:124
 g.button(right,actions,aw,38,'examples',mini?'Faults':'Try a fault',s.live?'off':'basic',w<415?'':'wrench')
 g.button(right+aw+8,actions,aw,38,'import','Import',s.live?'off':'basic',w<415?'':'upload')
 g.button(right+2*(aw+8),actions,aw,38,'export','Save','basic',w<415?'':'save')
 return y+(mini?134:88)
}
function partNote(p,tech){
 if(p.kind==='C'&&p.polar===false)return 'This symbol has no polarity mark. Either end works for a nonpolar capacitor. Confirm the physical part before assembly.'
 if(p.acOnly)return 'The file gives AC amplitude only. Practice uses that same amplitude for separate DC and step tests.'
 let who=({R:'A resistor limits current. Either lead can go first.',C:'A capacitor stores charge. On a polarized part, the stripe identifies the negative lead.',L:'An inductor resists a change in current. The two ends can swap.',V:'These are the two disconnected input leads. The return is the reference for voltage readings.',E:'An ideal voltage-controlled source represents an amplifier in simulation. It has no validated physical package.',W:'A jumper joins two strips. Its ends need to make contact on both sides.'})[p.kind]
 if(tech)return ({R:'R = V / I. Nominal tolerance ±1%. This model assumes linear, temperature-independent resistance.',C:'Z = 1 / (jωC). Nominal tolerance ±5%. The guide treats the first terminal as positive.',L:'Z = jωL. Nominal tolerance ±5%. Winding loss is omitted from this ideal model.',V:'Single-ended DC and AC source. The negative terminal defines node 0. All physical outputs are inhibited.',E:'Ideal VCVS. The model omits output limits, saturation and slew rate. Simulation only.',W:'The two ends merge strip partitions only with independent evidence of contact and continuity.'})[p.kind]
 return who
}
function guidePanel(g,s,x,y,w){
 const work=s.w,p=activePart(work),selected=work.selected,lead=pinNo(selected),keys=work.plan.keys
 const target=work.plan.map[selected],placed=work.placed[selected],done=Object.keys(work.placed).length
 const left=pending(work),complete=!left.length,con=work.conflict,lamp=con?.site||target
 const pad=w<335?16:24,xx=x+pad,iw=w-2*pad
 const np=p.nets.length,lines=wrap(partNote(p,s.tech),iw-4,14)
 const ph=452+Math.max(0,lines.length-3)*20+(np-2)*40+(con?48:0)+(s.live?36:0)
 g.panel(x,y,w,ph)
 g.label(xx,y+34,s.live?'Sensor guide':'Assembly guide',17,C.ink,600)
 g.label(x+w-pad,y+34,done+' / '+keys.length,13,C.quiet,500,'end',true)
 const ww=(iw-(keys.length-1)*4)/keys.length
 keys.forEach((k,i)=>g.rect(xx+i*(ww+4),y+51,ww,5,work.placed[k]?C.teal:k===selected?'#91bbb2':C.shade,2))
 let top=y+84
 const poor=work.currentContact?.leads?.length,provisional=s.live&&!work.labelCheck
 const head=poor?'Check '+work.placed[work.currentContact.leads[0]]:con?'A different strip':complete?(provisional?'Check tag labels':'Placement complete'):placed?'Inspect '+p.ref:'Place '+p.ref
 g.label(xx,top+5,ellipsis(head,iw-30,21,true),w<360?20:22,C.ink,600)
 if(complete&&!con&&!poor&&!provisional)g.icon('check',xx+iw-14,top,24,C.green)
 g.label(xx,top+32,p.kind==='E'?'Simulation model':NAMES[p.kind]+'  ·  '+partValue(p),15,C.quiet,450)
 const lineY=top+52
 pinsOf(p).forEach((k,i)=>{
    const yy=lineY+i*40,on=k===selected,h=work.placed[k]||work.plan.map[k],v=work.placed[k]
    g.rect(xx,yy,iw,36,on?C.pale:C.page,8)
    if((con&&con.key===k)||work.currentContact?.leads?.includes(k))g.icon('warning',xx+16,yy+18,16,C.bad)
    else if(v)g.icon(provisional?'info':'check',xx+16,yy+18,16,provisional?C.amber:C.green)
    else g.circle(xx+17,yy+18,on?4.5:3.5,on?C.teal:'#97a9a5')
    g.label(xx+32,yy+23,pinRole(p,i),14,on?C.green:C.ink,on?600:450)
    if(s.live||iw>246)g.label(xx+iw-60,yy+23,s.live?'Tag '+work.inventory.find(o=>o.ref===p.ref&&o.pin===i+1)?.id:ellipsis(printableNet(p.nets[i]),68,12),12,C.quiet,400,'end')
    g.label(xx+iw-12,yy+23,h,15,on?C.green:C.ink,600,'end',true)
    g.hit(xx,yy,iw,36,'pin:'+k,'Select '+k+' at '+h)
 })
 let py=lineY+np*40+22
 const context=s.live&&s.linkNote?s.linkNote:con?'This would change the circuit. Move this lead to '+work.plan.map[con.key]+' or inspect the connection.':complete?'Next, check the contacts and compare the output signal with the design.':placed?'This lead is at '+placed+'. Select another lead or remove this one to try a change.':s.live?'Insert the matching tag at '+lamp+'. The indicator stays on for this lead.':'Click '+lamp+' on the board. You can also choose another free hole. The guide will adapt.'
 py=g.para(xx,py,iw,context,14,20,C.ink,4)
 if(s.live)py=g.para(xx,py+3,iw,work.labelCheck?'Labels match. Outputs locked.':'Provisional ID. Confirm the label on each adapter.',13,17,C.amber,2)
 const q=y+ph-146
 g.line(xx,q-4,xx+iw,q-4,C.line)
 g.para(xx,q+18,iw,partNote(p,s.tech),14,19,C.quiet,4)
 const by=y+ph-64
 if(s.live)g.button(xx,by,iw,44,'device','View incoming readings','main','usb')
 else if(work.readOnly)g.button(xx,by,iw,44,'inspect','View evidence','main','scope')
 else if(con)g.button(xx,by,iw,44,'correct','Move to '+work.plan.map[con.key],'main','wrench')
 else if(complete)g.button(xx,by,iw,44,'inspect','Check my build','main','','arrow')
 else if(placed)g.button(xx,by,iw,44,'resume','Next unplaced lead','main','','arrow')
 else g.button(xx,by,iw,44,'place','Place lead in '+target,'main','','arrow')
 return ph
}
function partsPanel(g,s,x,y,w){
 const work=s.w,pieces=work.plan.pieces,pad=20,ph=70+pieces.length*48
 g.panel(x,y,w,ph);g.label(x+pad,y+32,'Parts and leads',16,C.ink,600)
 g.label(x+w-pad,y+32,'Socket order',12,C.quiet,450,'end')
 pieces.forEach((p,i)=>{
   const cy=y+66+i*48,active=p.ref===pinName(work.selected),col=active?C.green:C.ink
   if(active)g.rect(x+8,cy-21,w-16,42,C.pale,8)
   partArt(g,p,x+42,cy,.44)
   g.label(x+76,cy+5,ellipsis(p.ref,60,14,true),14,col,550)
   let hs=pinsOf(p).map(k=>work.placed[k]||work.plan.map[k]).join('  ')
   const need=widthOf(hs,12,true,true)+16
   if(w>182+need)g.label(x+132,cy+5,ellipsis(partValue(p),w-160-need,13),13,C.quiet)
   g.label(x+w-pad,cy+5,hs,12,col,500,'end',true)
   g.hit(x+8,cy-21,w-16,42,'part:'+p.ref,'Select '+p.ref+' '+partValue(p))
 })
 return ph
}
function boardPanel(g,s,x,y,w){
 const narrow=w<530,ph=narrow?390:Math.round(Math.min(488,Math.max(400,w*.53)))
 const sel=activePart(s.w),k=s.w.selected,h=s.w.placed[k]||s.w.plan.map[k],z=y+ph-32
 g.panel(x,y,w,ph)
 g.label(x+20,y+32,s.page==='bench'?'Breadboard':'Socket map',16,C.ink,600)
 if(s.page==='tour'){
    g.tag(x+w-142,y+16,'Sensor events')
 }else if(!narrow){
    g.button(x+w-258,y+12,118,32,'layout',s.w.variant?'Roomy':'Compact',s.w.readOnly||s.live?'off':'link','board')
    g.button(x+w-140,y+12,124,32,'probes',s.probes?'Hide probes':'Probe points',s.probes?'soft':'link','probe')
 }else{
    ;[1,4,7].forEach((j,i)=>g.button(x+w-180+55*i,y+12,55,32,'bank:'+j,j+'–'+(j+5),boardStart(s)===j?'soft':'link'))
 }
 drawBoard(g,s,x+4,y+48,w-8,ph-109)
 g.line(x+20,z-24,x+w-20,z-24)
 if(s.probes){
   g.label(x+20,z+4,ellipsis('CH1 input · '+s.probeSites[0]+'     CH2 output · '+s.probeSites[1]+'     Return · '+s.probeSites[2],w-42,13),13,C.blue,500)
 }else{
   g.circle(x+27,z,4,'#d75d33')
   g.label(x+41,z+5,ellipsis(k+'  →  '+h+(s.w.conflict?'  ·  Check strip':s.w.placed[k]?'  ·  Placed':'  ·  Target'),w-158,14),14,C.ink,500)
   if(!narrow&&w>=601)g.button(x+w/2-100,z-16,200,32,'lesson','How the board works','link','info')
   if(s.page==='bench'&&!s.w.readOnly&&!s.live)g.button(x+w-120,z-16,104,32,s.w.placed[k]?'remove':'undo',s.w.placed[k]?'Remove':'Undo',s.w.placed[k]||s.w.undo.length?'link':'off','undo')
   else g.label(x+w-20,z+4,s.live?(s.fileMonitor?'Station':'Tag only'):'No power',12,C.quiet,500,'end')
 }
 return ph
}
function diagramPanel(g,s,x,y,w){
 const ph=(w<420?284:272)+(s.asBuilt?0:42)
 g.panel(x,y,w,ph)
 g.label(x+20,y+34,'Schematic',16,C.ink,600)
 tabset(g,x+w-186,y+12,[['design','Design'],['actual','As built']],s.asBuilt?'actual':'design','schema',80)
 drawSchematic(g,s,x+20,y+50,w-40,ph-(s.asBuilt?100:142))
 const measured=!!s.w.report?.graph?.full
 const guide=measured?'N = measured net. ? = unverified contact.':'S = strip only. ? = unverified contact.'
 const caption=s.asBuilt?guide:w<480?'Select a part to see its leads':s.w.d.modelOnly?'Ideal controlled source. Simulation only.':'Select a symbol to locate its leads on the board.'
 if(s.asBuilt)g.label(x+20,y+ph-16,ellipsis(w<480&&s.w.plan.pieces.length>4?(measured?'N = net · ? = unknown':'S = strip · ? = unknown'):caption,w-(s.w.plan.pieces.length>4?150:40),12),12,C.quiet)
 else g.para(x+20,y+ph-47,w-(s.w.plan.pieces.length>4?150:40),w<440&&s.w.plan.pieces.length>4?'Select a part for its pin guide.':circuitNote(s.w.d),13,18,C.quiet,3)
 return ph
}
