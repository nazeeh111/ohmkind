// Selectable nets and parts share one set of reference designators.
function diagram(u,w=940,h=452){
 const f=product(u),d=f.d,b=boardForF(f),g=new Canvas(w),q=pointNowF(f)
 const active=cuInfo(u).path?.nets||[u.focusNet]
 const zoom=u.schematicZoom||1
 const s=Math.min((w-48)/830,(h-20)/(d.lanes.length>1?402:244))*zoom
 const y0=d.lanes.length===1?0:97
 g.add(`<g transform="translate(${w/2+u.shift[0]} ${h/2+u.shift[1]}) scale(${s}) translate(-415 0)">`)
 for(const [i,l] of d.lanes.entries()){
    const y=i*194-y0-22,letter=refLetter(i)
    const pinIn='J'+(1+2*i),pinOut='J'+(2+2*i),res='R'+(1+i),cap='C'+(1+i)
    const A=letter+'_IN',B=letter+'_OUT',ink='#dae1e6',blue=color(i)
    const line=(x1,y1,x2,y2,c=ink,t=2)=>g.line(x1,y+y1,x2,y+y2,c,t)
    const mark=(x,dy,t,c=ink,z=13)=>g.mid(x,y+dy,t,z,c,580,true)
    mark(96,-52,inputName(d,i),blue,14)
    mark(732,-52,'Controller '+letter,blue,14)
    const wire=(key,cb)=>{
       const c=active.includes(key)?orange:key==='GND'?'#77909c':blue
       group(g,'net:'+key);cb(c,(x0,y0,x1,y1)=>{
         line(x0,y0,x1,y1,'transparent',22);line(x0,y0,x1,y1,c,active.includes(key)?3.6:2.2)
       });endE(g)
    }
    wire(A,(c,draw)=>{draw(101,0,277,0);mark(197,-17,A,c);mark(197,17,q.drive[i].toFixed(3)+' V',dim,12)})
    wire(B,(c,draw)=>{
       draw(355,0,727,0);draw(497,0,497,37);g.circle(497,y,4,c)
       mark(604,-17,B,c);mark(604,17,q.volts[i].toFixed(3)+' V',dim,12)
    })
    wire('GND',(c,draw)=>{
       draw(101,34,101,86);draw(101,86,727,86);draw(727,86,727,34);draw(497,51,497,98)
       g.circle(497,y+86,4,c)
       for(let j=0;j<3;j++)line(481+j*5,98+j*5,513-j*5,98+j*5,c)
       mark(548,101,'GND',c)
    })
    const symbol=(ref,x,dy,w,h,fn)=>{
       group(g,'part:'+ref)
       g.rect(x,y+dy,w,h,f.ref===ref?'#253444':'#1a2029',7,f.ref===ref?orange:'#414f5b',1.2)
       fn();endE(g)
    }
    for(const [r,x,direction] of [[pinIn,101,-1],[pinOut,727,1]]){
       symbol(r,x-17,-16,34,67,()=>{
          for(const j of [0,1]){
             g.circle(x,y+34*j,5,'#0b161d',j?'#90a6b1':blue,2)
             mark(x+direction*30,34*j,j+1,dim)
          }
          mark(x+direction*62,15,r)
       })
    }
    symbol(res,270,-40,92,80,()=>{
       mark(316,-24,res)
       g.path('M270 '+y+'h10l6 -9 12 18 12 -18 12 18 12 -18 12 18 6 -9h10',ink,2.2)
       mark(316,25,fmtRF(l.r),blue,12)
    })
    symbol(cap,467,23,60,43,()=>{
       line(497,23,497,38);line(480,38,514,38);line(480,49,514,49);line(497,49,497,66)
       if(l.polar)mark(480,30,'+',orange,13)
    })
    mark(419,36,cap)
    mark(419,54,fmtCF(l.c),blue,12)
    if(i===0&&d.lanes.length===2)g.line(0,1,830,1,'#37424f',1,'5 6')
 }
 endE(g)
 u.canvas={w,h,k:s,flat:false,points:[]}
 return stage(g,w,h,'diagram')
}
function patchLayout(u){
 const f=product(u),{points,bad,missing,complete}=inspect(f,u.build.wires),d=f.d
 const single=d.lanes.length===1,w=810,h=single?270:434,g=new Canvas(w)
 const positions=new Map()
 const cardTop=single?30:28,cardBottom=h-cardTop
 g.rect(244,cardTop,322,cardBottom-cardTop,'#113a37',17,'#377f70',1.5)
 g.mid(405,cardTop+24,'Filter board',15,light,620)
 for(const [i,l] of d.lanes.entries()){
   const base=single?135:127+i*178,c=color(i),sym=refLetter(i)
   const node=(x,y,w,h,label,detail)=>{
      g.rect(x,y,w,h,'#202934',12,'#475565',1.3)
      g.mid(x+w/2,y+20,label,14,light,620)
      g.mid(x+w/2,y+h-16,detail,12,c,570,true)
   }
   node(8,base-84,162,168,inputName(d,i),'Source '+sym)
   node(640,base-84,162,168,'Controller '+sym,'Virtual ADC')
   const row=points.filter(p=>p.i===i)
   for(const p of row){
      const x=p.out?542:268,y=base+(p.ground?24:-24)
      positions.set(p.name,[x,y]);positions.set(p.remote,[p.out?658:152,y])
      const align=p.out?-1:1
      g.mid(x+align*45,y,p.name,14,'#e1ebeb',560,true)
      g.mid((p.out?658:152)-align*52,y,p.ground?'GND':p.out?'ADC '+sym:'SIG '+sym,13,dim,540,true)
   }
   g.path(`M344 ${base-24}h24l7 -7 10 14 10 -14 10 14 10 -14 6 7h45`,c,2.2)
   g.line(344,base+24,466,base+24,'#88a4b5',2)
   g.line(441,base-24,441,base-5,c,2)
   g.line(429,base-5,453,base-5,c,2)
   g.line(429,base+4,453,base+4,c,2)
   g.line(441,base+4,441,base+24,'#88a4b5',2)
   g.mid(392,base-47,fmtRF(l.r),12,light,520,true)
   g.mid(400,base,fmtCF(l.c),12,light,520,true)
   if(i===0&&!single)g.line(253,216,557,216,'#51877a',1,'6 6')
 }
 for(const [a,b] of u.build.wires){
   const [x0,y0]=positions.get(a),[x1,y1]=positions.get(b),line=points.find(p=>p.name===a)
   const wrong=bad.some(item=>item.wire[0]===a)
   const c=wrong?'#ff8e7f':line.ground?'#95a9b5':color(line.i)
   const dx=Math.sign(x1-x0),curve=`M${x0} ${y0}C${x0+dx*59} ${y0-36} ${x1-dx*59} ${y1-36} ${x1} ${y1}`
   group(g,'end:'+a)
   g.path(curve,'#111821',10);g.path(curve,c,6)
   if(wrong)g.path(curve,'#892423',2.1,'none','4 5')
   endE(g)
 }
 for(const [name,[x,y]] of positions){
    const p=points.find(p=>p.remote===name||p.name===name)
    const selected=u.start===name,joined=u.build.wires.some(w=>w.includes(name))
    group(g,'end:'+name)
    const tint=bad.some(item=>item.wire.includes(name))?'#ff8a79':p.ground?'#adbac6':color(p.i)
    g.circle(x,y,selected?19:12,selected?orange:'#151922',selected?light:tint,2)
    g.circle(x,y,6,joined?tint:'#0a1016','#ccd4d985',1)
    g.circle(x,y,22,'transparent')
    endE(g)
 }
 u.canvas={w,h,flat:false,points:[],ports:positions}
 return stage(g,w,h,'wires')
}
// A 10 ms step plot is drawn from the controller trace. A target is only
// meaningful when the recorded drive is selected.
function spokenScope(f){
 const q=pointNowF(f),d=f.d
 const text=[q.ms+' milliseconds']
 d.lanes.forEach((l,i)=>text.push(inputsF[l.id].title+' '+q.volts[i].toFixed(3)+' volts, '+(q.gates[i]?'active':'inactive')))
 text.push(outputName(d)+' command '+(q.on?'high':'low'))
 if(f.mode==='recorded'&&f.csv?.want)text.push('goal '+(f.csv.rows[f.at].want?'high':'low'))
 return text.join(', ')
}
function waveform(u,large=false){
 const f=product(u),trace=traceForF(f),recorded=f.mode==='recorded'&&f.csv?.want
 const raw=u.scope==='logic',t=recorded?target(f):null
 const rows=f.d.lanes.map((l,i)=>({title:inputsF[l.id].short,c:color(i),get:q=>raw?+q.gates[i]:q.volts[i]}))
 rows.push({title:outputName(f.d),c:orange,get:q=>+q.on})
 if(t)rows.push({title:'Goal',c:'#a1b8cf',get:(q,i)=>f.csv.rows[i].want})
 const w=800,step=large?69:28,h=rows.length*step,g=new Canvas(w)
 for(let i=0;i<=8;i++){
    const x=i*w/8
    g.line(x,0,x,h,'#35404b',1,'3 4')
 }
 // The first controller sample is at 10 ms. The state before it is
 // unknown. Each change begins on its recorded tick, including endpoints.
 const xAt=n=>trace[n].ms*w/4000
 g.rect(0,0,xAt(0),h,'#909aa839')
 for(let j of t?.errors||[])g.rect(Math.min(w-1,xAt(j)),0,j===trace.length-1?1:2,h,'#fa8d542a')
 const legend=[]
 for(const [i,r] of rows.entries()){
    const base=(i+1)*step-5
    const at=(q,n)=>base-(step-10)*clip(r.get(q,n),0,1)
    let path=''
    for(let j=0;j<trace.length;j++){
       const y=round(at(trace[j],j),3)
       path+=j===0?'M'+xAt(0)+' '+y:'H'+xAt(j)+'V'+y
    }
    g.line(0,base,800,base,'#93a2b322',1)
    g.path(path,r.c,large?2.4:1.9)
    const v=r.get(trace[f.at],f.at),str=(!raw&&i<f.d.lanes.length)?v.toFixed(3)+' V':v?'High':'Low'
    const label=`<span style="--tint:${r.c}"><i></i>${esc(r.title)}<b>${str}</b></span>`
    const net=refLetter(i)+'_OUT'
    legend.push(i<f.d.lanes.length?`<button type="button" data-do="trace:${i}" aria-pressed="${u.focusNet===net}" title="Inspect ${net}" aria-label="${quote(r.title+' '+str+'. Trace '+net)}">${label}</button>`:label)
 }
 const x=xAt(f.at)
 g.line(x,0,x,h,'#eceff4',1.35)
 g.path(`M${x-4} 0h8l-4 5Z`,'none',0,light)
 const art=stage(g,w,h,'time').replace('xMidYMid meet','none')
 const ticks='<div class="rg-ticks" aria-hidden="true">'+Array.from({length:9},(_,i)=>'<span style="left:'+i*12.5+'%">'+i/2+' s</span>').join('')+'</div>'
 return `<div class="dg-plot ${large?'large':''}"><div class="dg-channels">${legend.join('')}</div><div class="dg-time">${art}${ticks}<input aria-label="Signal sample" type="range" data-range="sample" min="0" max="399" value="${f.at}" aria-valuetext="${quote(spokenScope(f))}"></div></div>`
}
