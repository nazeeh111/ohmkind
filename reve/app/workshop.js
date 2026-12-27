function boardActionE(s,id,arg){
 const l=currentE(s),u=l.s,w=u.w
 requireBG(l.tab==='build'&&!s.e.menu,'Open Build to change the practice board.')
 const action=id.startsWith('e-board:')?id.slice(8):id
 if(action==='view:top'||action==='view:orbit')l.map=false
 if(action==='map'){l.map=!l.map;u.bank=null;return}
 if(action==='guide'||action==='mini'){
   if(action===(w.surface||'guide'))return
   if(!Object.keys(w.placed).length){
     w.plan=planLayout(w.d,{},w.variant)
     if(action==='mini')distributeD(w,true)
   }
   w.surface=action;w.undo=[]
   invalidate(w,'Board changed. Repeat the checks.')
   w.observed=[];delete w.failureD
   u.probes=false;u.explode=false;u.bank=null
   u.view={yaw:-17,tilt:49,zoom:1.03};return
 }
 if(action==='inspect'){
   requireBG(!w.conflict&&!pending(w).length,'Finish all six connections first.')
   if(!w.report||w.report.revision!==w.rev)inspectD(w)
   return
 }
 const k=action.split(':')[0]
 requireBG(['pin','place','correct','resume','assemble','layout','remove','undo','orbit','bank','hole','yaw','view','zoom','probes'].includes(k),'Choose a placement control.')
 if(u.probes&&['hole','orbit','place'].includes(k))return
 u.page='build'
 const rev=w.rev
 handle(u,action,arg)
 if(u.alert)throw Error(u.alert)
 if(w.rev!==rev){
   u.probes=false;u.bank=null
   l.pick=null
   if(w.conflict)w.selected=w.conflict.key
 }
}
function socketMapE(g,u,l,x,y,w){
 const z=u.w,sel=z.selected,tip=z.placed[sel]||z.plan.map[sel],t=inkE,small=w<565,n=small?6:12
 const first=small?(u.bank??(column(tip)>6?7:1)):1
 const y0=y+(small?61:22),dx=(w-28)/n,dy=45,xx=x+28
 if(small)rowE(g,x,y,w,[['bank:1','Holes 1–6'],['bank:7','Holes 7–12']],'bank:'+first)
 const map=Object.fromEntries(Object.entries(z.placed).map(([k,h])=>[h,k]))
 const lit=u.probes?u.probeSites:pinsOf(activePart(z)).map(k=>z.placed[k]||z.plan.map[k])
 const base=g.buttons.length
 for(let i=0;i<n;i++){
   const col=i+first,cx=xx+dx*(i+.5),focus=column(tip)===col
   g.mid(cx,y0+4,col,14,focus?t.green:t.ink,600,true)
   g.rect(cx-dx/2+3,y0+20,dx-6,dy*5-4,focus?t.tint:t.pale,8,focus?'#89b8a9':t.line)
   g.line(cx,y0+40,cx,y0+220,focus?'#75aa9b':t.edge,2)
   for(let r=0;r<5;r++){
     const h=rows[r]+col,placed=map[h],on=lit.includes(h),v=y0+18+(r+.5)*dy,here=tip===h&&!u.probes
     const c=z.conflict?.site===h?t.red:here?t.amber:on?u.probes?t.blue:t.green:'#36545b'
     if(!i)g.mid(x+12,v,rows[r],14,t.ink,550,true)
     if(here||on)g.circle(cx,v,16,t.white,c,2.3)
     g.circle(cx,v,10,placed?c:t.white,c,1.4)
     if(placed)g.icon('check',cx,v,13,t.white)
     else g.circle(cx,v,3.5,c)
     if(!u.probes){
        g.hit(cx-dx/2,v-dy/2,dx,dy,'hole:'+h,h+(placed?' holds '+placed:', empty. Place '+sel)+(here?', selected lead':''))
        g.buttons.at(-1).hole=h
     }
   }
 }
 const cells=g.buttons.slice(base),target=[l.pick,tip].map(h=>cells.find(b=>b.hole===h)).find(Boolean)||cells[0]
 for(const b of cells)b.roving=b===target
 g.mid(x+w/2,y0+265,u.probes?'Blue rings show virtual pickups':w<390?'A to E share a strip. Tap a hole.':'Each column is connected. Select a hole or use the arrow keys.',w<390?13:14,t.soft)
 return y0+284
}
function boardViewE(g,s,u,x,y,w,read=false){
 const t=inkE,l=currentE(s)
 s.view={...u.view};s.explode=u.explode
 if(!read){
   const small=w<370
   y=rowE(g,x,y,w,[['view:orbit','3D',small?'':'cube'],['view:top','Top'],['e-board:map',small?'Holes':'Hole map']],l.map?'e-board:map':u.view.tilt>=87?'view:top':'view:orbit')+10
   if(l.map)return socketMapE(g,u,l,x,y,w)
 }
 const h=clip(w*.68,228,read?407:472)
 g.rect(x,y,w,h,'#e7efec',12)
 u.page='build'
 modelView(g,u,x+2,y+2,w-4,h-4,'build')
 s.sceneRegion=u.sceneRegion
 if(read)g.buttons.at(-1).label='Rotate the practice board with the arrow keys'
 const b=y+h+7
 if(!read){
   buttonE(g,x,b,44,'yaw:-15','','normal','leftE','Rotate left')
   buttonE(g,x+48,b,44,'yaw:15','','normal','right','Rotate right')
   g.mid(x+w/2,b+22,w<390?'Rotate':w<480?'Drag to orbit':'Drag to orbit or tap a socket',13,t.soft)
   buttonE(g,x+w-92,b,44,'zoom:0.85','','normal','minus','Zoom out')
   buttonE(g,x+w-44,b,44,'zoom:1.18','','normal','plus','Zoom in')
   return b+51
 }
 return b
}
function buildBriefE(l){
 const z=l.s.w,k=z.selected,p=activePart(z),con=z.conflict,n=pending(z).length
 const hole=z.plan.map[k],tip=z.placed[k],ref=p.ref,i=pinsOf(p).indexOf(k)
 const title={R:'resistor',C:'capacitor',V:'input marker'}[p.kind]
 if(l.s.probes)return ['Virtual probe points','Use these three unused holes to follow the input, output and return. All pickups here are simulated.','probes','Hide probe points']
 if(con)return ['Different connection',con.key+' at '+con.site+' would change the circuit. Try '+z.plan.map[con.key]+' or a different hole on that strip.','correct','Move to '+z.plan.map[con.key]]
 if(!n&&z.report){
    const ok=z.report.finding==='healthy'
    return [ok?'Practice build passed':'Check the build',ok?'The simulated wiring, contact, parts and response match the plan. The design goals are tested separately in Try it.':explanationD(z)[1],ok?'probes':'inspect',ok?'Find probe points':'Check again']
 }
 if(!n)return ['Ready to inspect','All six leads are in. Check the simulated contacts, connections, part values and output response.','inspect','Check my build']
 if(tip)return [ref+' at '+tip,'This lead is in place. Remove it to try another position or move on to the next lead.','resume','Next lead']
 const prompt=p.kind==='V'?(i?'Mark the return (−).':'Mark the sensor input (+).')+' This is a placeholder. Keep the power disconnected.':
   p.polar?(i?'Put the striped negative lead in ':'Put the positive lead, opposite the stripe, in ')+hole+'.':
   'Put '+(i?'the other':'one')+' end in '+hole+'. Either way around works.'
 return ['Place the '+title,prompt,'place','Place '+ref+' in '+hole]
}
function inspectorE(g,s,l,x,y,w){
 const t=inkE,u=l.s,z=u.w,n=z.plan.keys.length-pending(z).length,all=z.plan.keys.length
 let a=sectionE(g,x,y,w,'Your build',n+' of '+all+' leads')
 g.rect(x,a,w,6,t.bar,3);if(n)g.rect(x,a,w*n/all,6,t.green,3)
 const [title,tip,id,label]=buildBriefE(l)
 a=g.para(x,a+39,w,title,19,24,z.conflict?t.red:t.ink,2,600)+7
 a=g.para(x,a,w,tip,14.5,21,t.ink)+1
 buttonE(g,x,a,w,'e-board:'+id,label,'main',id==='inspect'?'checkD':id==='probes'?'probe':'arrow','',52)
 a+=68
 if(u.probes){
   for(const [j,h] of u.probeSites.entries()){
     g.label(x,a+23,['Sensor input','Output signal','Return'][j],15,t.ink)
     g.label(x+w-10,a+23,h,16,t.blue,600,'end',true)
     a+=36
   }
 }else{
    for(const p of z.plan.pieces){
       const keys=pinsOf(p),ww=(w-10)/2
       g.line(x,a,x+w,a,t.line)
       partArt(g,p,x+23,a+25,.47)
       g.label(x+56,a+30,p.ref+'   '+partValue(p),14,t.ink,550)
       if(p.polar&&w>300)g.label(x+w,a+30,p.kind==='C'?'Striped −':'Input',13,t.soft,500,'end')
       a+=46
       keys.forEach((k,i)=>{
          const xx=x+i*(ww+10),placed=z.placed[k],hole=placed||z.plan.map[k],on=z.selected===k,fg=on?t.green:t.ink
          g.rect(xx,a+2,ww,40,on?t.tint:t.pale,8,on?t.green:t.line)
          if(placed)g.icon('check',xx+15,a+22,15,t.green)
          g.label(xx+(placed?28:11),a+27,ellipsis(pinRole(p,i),ww-(placed?72:59),13),13,fg,450)
          g.label(xx+ww-11,a+27,hole,14,fg,600,'end',true)
          g.hit(xx,a,ww,44,'pin:'+k,'Select '+k+', '+pinRole(p,i)+(placed?' placed at ':' planned at ')+hole)
          pressE(g,on)
       })
       a+=55
    }
    const controls=[]
    if(z.placed[z.selected])controls.push(['e-board:remove','Remove','minus'])
    if(z.undo.length)controls.push(['e-board:undo','Undo','undo'])
    if(n<all&&!z.conflict)controls.push(['e-board:assemble',n?'Finish':'Place all'])
    if(controls.length)a=rowE(g,x,a,w,controls,null,'normal')
 }
 return a
}
function workshopE(g,s,f,y){
 const t=inkE,l=currentE(s),u=l.s,w=u.w
 let a=boardViewE(g,s,u,f.x,y,f.split)
 const x=f.rx,r=f.rw
 let b=inspectorE(g,s,l,x,f.r?y:a+17,r)
 if(!f.r)a=b+24
 const v=f.x,z=f.split
 g.line(v,a+7,v+z,a+7,t.line)
 g.label(v,a+36,'Practice board',15,t.ink,600)
 a=rowE(g,v,a+47,z,[['e-board:guide','Guide board'],['e-board:mini','Mini board']],'e-board:'+(w.surface||'guide'))+26
 const warnings=fitD(w)
 const text=w.surface==='mini'?'Use A to E in the first 12 columns of the upper bank. Each column is connected.':'Holes A to E in each numbered column share a strip. Try another free hole and the guide adapts.'
 a=g.para(v,a,z,text+(warnings.length?' Check spacing. '+warnings.join(', ')+'.':''),14,20,warnings.length?t.amber:t.soft)
 if(!(w.conflict||!pending(w).length)){
    buttonE(g,v,a,Math.min(z,182),'e-board:layout','Try another layout','link','switch')
    a+=44
 }
 buttonE(g,v,a+5,Math.min(z,283),'e-bench:lab','Open a copy in Bench & AD2','normal','probe')
 a+=55
 dividerE(g,f,y,Math.max(a,b))
 return Math.max(a,b)
}
