// On a phone the desktop patch panel would shrink a socket to under
// 20 pixels. Use native terminal buttons and the very same cord endpoints.
function smallPatch(u){
 const f=product(u),wires=u.build.wires,info=inspect(f,wires),pts=info.points
 const port=(p,remote)=>{
    const key=remote?p.remote:p.name,tint=p.ground?'#c1c9d5':color(p.i)
    const other=wires.find(w=>w.includes(key))?.find(n=>n!==key)
    const label=key+(other?' connected to '+other:' open')
    const title=remote?(p.out?'ADC '+refLetter(p.i):inputsF[f.d.lanes[p.i].id].short):p.name
    return `<button type="button" aria-label="${quote(label)}" aria-pressed="${u.start===key}" data-do="end:${key}" style="--port:${tint}" class="${other?'patched':''}">
       <span>${esc(title)}<small>${remote?p.remote:p.net}</small></span><i></i></button>`
 }
 const rows=(side)=>pts.map(p=>port(p,side)).join('')
 const g=new Canvas(100),h=50*pts.length
 for(const [a,b] of wires){
    const i=pts.findIndex(p=>p.remote===b),j=pts.findIndex(p=>p.name===a)
    const y0=i*50+25,y1=j*50+25,wrong=info.bad.some(q=>q.wire[0]===a)
    const c=wrong?'#ff866e':pts[i].ground?'#9ca9ba':color(pts[i].i)
    const path=`M0 ${y0}C55 ${y0-12} 45 ${y1-12} 100 ${y1}`
    g.path(path,'#0e1219',9);g.path(path,c,5)
    if(wrong)g.path(path,'#6a2927',2,'none','4 5')
 }
 return `<div class="dg-hand-patch">
  <div class="dg-patch-grid"><div><h4>Device</h4>${rows(true)}</div>
   <div><h4>Leads</h4><div style="height:${h}px">${stage(g,100,h,'smallwire').replace('xMidYMid meet','none')}</div></div>
   <div><h4>Board</h4>${rows(false)}</div>
  </div></div>`
}
function smallDiagram(u,w,h){
 const active=cuInfo(u).path?.nets||[u.focusNet]
 const f=product(u),q=pointNowF(f),g=new Canvas(w),count=f.d.lanes.length
 const scale=Math.min((w-10)/348,(h-10)/(count*183))*(u.schematicZoom||1)
 g.add(`<g transform="translate(${w/2+u.shift[0]} ${h/2+u.shift[1]}) scale(${scale}) translate(-174 ${-count*91.5})">`)
 for(const [i,l] of f.d.lanes.entries()){
    const c=color(i),y=i*183,t=refLetter(i),a=t+'_IN',b=t+'_OUT'
    g.add(`<g transform="translate(0 ${y})">`)
    const wire=(name,path)=>{
       group(g,'net:'+name)
       g.path(path,'transparent',21)
       g.path(path,active.includes(name)?orange:name==='GND'?'#8495a5':c,active.includes(name)?3.3:2.2)
       endE(g)
    }
    g.mid(174,13,t+' · '+inputName(f.d,i),14,c,650)
    wire(a,'M26 68H97')
    wire(b,'M179 68H322M225 68V91')
    wire('GND','M26 100V143H322V100M225 117V149M211 149H239M215 154H235M220 159H230')
    g.circle(225,68,4,c);g.circle(225,143,4,dim)
    for(const [x,ref] of [[26,'J'+(2*i+1)],[322,'J'+(2*i+2)]]){
       group(g,'part:'+ref)
       g.rect(x-16,51,32,67,'#202933',8,f.ref===ref?orange:'#566474')
       g.mid(x,37,ref,14,light,560,true)
       for(const k of [0,1])g.circle(x,68+32*k,5.7,'#101920',k?dim:c,2)
       endE(g)
    }
    const res='R'+(1+i),cap='C'+(1+i)
    group(g,'part:'+res)
    g.rect(97,36,82,66,'#202933',8,f.ref===res?orange:'#566474')
    g.path('M97 68h11l6-8 12 16 12-16 12 16 12-16 6 8h11',light,2)
    g.mid(138,48,res,12,light,540,true)
    g.mid(138,88,fmtRF(l.r),12,c,540,true)
    endE(g)
    group(g,'part:'+cap)
    g.rect(201,87,48,41,'#202933',7,f.ref===cap?orange:'#566474')
    g.path('M225 87V103M209 103H241M209 112H241M225 112V128',light,2)
    if(l.polar)g.mid(210,95,'+',12,orange,620)
    g.mid(275,93,cap,12,light,560,true)
    g.mid(276,113,fmtCF(l.c),11.5,c,560,true)
    endE(g)
    g.mid(68,50,a,11,c,570,true)
    g.mid(267,50,b+' · '+q.volts[i].toFixed(2)+' V',11,c,570,true)
    g.mid(171,155,'GND',11,dim,540,true)
    if(count>1&&!i)g.line(5,178,343,178,'#40505c',1,'4 5')
    endE(g)
 }
 endE(g)
 u.canvas={w,h,k:scale,flat:false,points:[]}
 return stage(g,w,h,'portrait')
}
