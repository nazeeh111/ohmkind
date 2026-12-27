// A small VCD reader. Digital captures never enter the analog qualification path.
const logicUnits={s:1,ms:1e-3,us:1e-6,ns:1e-9,ps:1e-12,fs:1e-15}
function parseVCD(text,title='Digital capture'){
 requireBG(typeof text==='string'&&text.length<=8000000,'Choose a VCD file smaller than 8 MB.')
 const tokens=text.trim().split(/\s+/),symbols=new Map(),lanes=[],scope=[]
 let pos=0,ts=null,ready=false,t=0,edges=0,group=false,events=0
 function change(id,bits){
   const rows=symbols.get(id)
   requireBG(rows&&bits.length<=rows.length&&/^[01xz]+$/i.test(bits),'Unknown VCD wire or invalid logic value.')
   const bits0=bits.toLowerCase().padStart(rows.length,/[xz]/i.test(bits[0])?bits[0]:'0')
   for(const [j,row] of rows.entries()){
     let v=bits0[j].toLowerCase()
     const last=row.points.at(-1)
     if(last?.v===v)continue
     if(last?.t===t){last.v=v;edges++}
     else row.points.push({t,v})
     requireBG(++events<=150000,'Limit the capture to 150,000 changes.')
   }
 }
 while(pos<tokens.length){
    const token=tokens[pos++]
    if(token==='$end'&&group){group=false;continue}
    if(['$dumpvars','$dumpall','$dumpon','$dumpoff'].includes(token)){
       requireBG(ready&&!group,'Unexpected dump block.')
       group=true;continue
    }
    if(token.startsWith('$')){
       const params=[]
       while(pos<tokens.length&&tokens[pos]!=='$end')params.push(tokens[pos++])
       requireBG(tokens[pos++]==='$end','Incomplete VCD header.')
       if(['$date','$version','$comment'].includes(token))continue
       requireBG(!ready,'Invalid command after the VCD header.')
       if(token==='$timescale'){
          const m=/^(1|10|100)([fpnum]?s)$/i.exec(params.join(''))
          requireBG(!ts&&m,'Use one VCD time scale.')
          ts=+m[1]*logicUnits[m[2].toLowerCase()]
       }else if(token==='$scope'){
          requireBG(params.length===2&&scope.length<16,'Invalid scope.');scope.push(params[1].slice(0,48))
       }else if(token==='$upscope'){requireBG(scope.length,'Mismatched scope.');scope.pop()}
       else if(token==='$var'){
          const [kind,width,id,name,index]=params,n=Number(width)
          requireBG(['wire','reg','logic','bit','tri','integer'].includes(kind)&&id&&name&&Number.isInteger(n)&&n>=1&&n<=16&&
             !symbols.has(id)&&n+lanes.length<=16,'Use up to 16 digital lanes with unique VCD identifiers.')
          let first=n-1,dir=-1
          if(index&&n>1){
            const m=/^\[(\d+):(\d+)\]$/.exec(index)
            requireBG(m&&Math.abs(+m[1]-m[2])===n-1,'Unsupported vector range.')
            first=+m[1];dir=+m[2]>first?1:-1
          }
          const group=Array.from({length:n},(_,j)=>({name:name.slice(0,54)+(n>1?'['+(first+j*dir)+']':''),scope:scope.join('.'),points:[]}))
          symbols.set(id,group);lanes.push(...group)
       }else if(token==='$enddefinitions'){requireBG(!scope.length,'Close the hierarchy before value changes.');ready=true}
       else throw Error('Unsupported VCD declaration '+token.slice(0,48))
       continue
    }
    requireBG(ready&&ts,'Expected VCD declarations and a time scale.')
    if(token.startsWith('#')){
       const next=Number(token.slice(1))
       requireBG(/^#\d+$/.test(token)&&Number.isSafeInteger(next)&&next>=t,'VCD timestamps must be ordered and exact.')
       t=next
    }else if(/^b/i.test(token))change(tokens[pos++],token.slice(1))
    else change(token.slice(1),token.slice(0,1))
 }
 requireBG(ready&&!group&&lanes.length&&ts&&t>0&&events,'The capture contains no usable digital interval.')
 for(const lane of lanes)if(lane.points[0]?.t!==0)lane.points.unshift({t:0,v:'x'})
 return {title:String(title).slice(0,80),ts,lanes,end:t,coincident:edges,text}
}
function laneIndex(points,t){
 let lo=0,hi=points.length-1
 while(lo<hi){const m=(lo+hi+1)>>1;if(points[m].t>t)hi=m-1;else lo=m}
 return lo
}
function laneStats(z,index){
 const ln=z.lanes[index]
 requireBG(ln,'Unknown lane.')
 let high=0,active=0,rises=[],changes=0
 const q=ln.points
 for(let i=0;i<q.length;i++){
   const v=q[i].v,dt=(q[i+1]?.t??z.end)-q[i].t
   if(v==='1')high+=dt
   if(['0','1'].includes(v))active+=dt
   if(i>0&&['0','1'].includes(q[i-1].v)&&['0','1'].includes(v)&&v!==q[i-1].v){
     changes++;if(v==='1')rises.push(q[i].t)
   }
 }
 const freq=rises.length>1&&active===z.end?(rises.length-1)/((rises.at(-1)-rises[0])*z.ts):null
 return {name:ln.name,scope:ln.scope,changes,rising:rises.length,observed:active/z.end,duty:active?high/active:null,edgeHz:freq}
}
function decodeUART(z,index,baud){
 requireBG([4800,9600,19200,38400,57600,115200].includes(baud),'Unsupported UART rate.')
 const points=z.lanes[index].points,bit=1/(baud*z.ts)
 requireBG(bit>=4,'Time resolution is too coarse for this baud rate.')
 const frames=[]
 let next=0
 for(let i=1;i<points.length&&frames.length<512;i++){
    const {v,t}=points[i]
    if(t<next||v!=='0'||points[i-1].v!=='1')continue
    const read=k=>{const q=t+(k+.5)*bit;return q>z.end?'x':points[laneIndex(points,q)].v}
    const bits=Array.from({length:8},(_,i)=>read(i+1))
    const error=read(0)!=='0'?'start':read(9)!=='1'?'stop':bits.some(v=>v==='x'||v==='z')?'unknown':null
    const value=error?null:bits.reduce((sum,v,j)=>sum+Number(v)*2**j,0)
    frames.push({time:t*z.ts,error,value,hex:error?'??':value.toString(16).padStart(2,'0').toUpperCase(),ascii:error?'?':value<32||value>126?'·':String.fromCharCode(value)})
    next=t+9.5*bit
 }
 return frames
}
function makeVCD(names,changes,end){
 const ids=names.map((_,i)=>'S'+i)
 let lines=['$version BenchGuide D simulation $end','$timescale 1 ns $end','$scope module virtual $end',
     ...names.map((k,i)=>'$var wire 1 '+ids[i]+' '+k+' $end'),'$upscope $end','$enddefinitions $end']
 let last=-1,prev=[]
 for(let [t,values] of changes){
    t=Math.round(t)
    for(let [i,v] of values.entries()){
       if(v===prev[i])continue
       if(t!==last){lines.push('#'+t);last=t}
       lines.push(String(v)+ids[i]);prev[i]=v
    }
 }
 if(end>last)lines.push('#'+Math.round(end))
 return lines.join('\n')+'\n'
}
function sampleVCD(){
 const msg='BenchGuide',data=[]
 for(let i=0;i<msg.length*12+6;i++){
    const j=i-3,k=j%12,ch=msg.charCodeAt(Math.floor(j/12))
    const v=j<0||j>=msg.length*12||k>8?1:k===0?0:(ch>>(k-1))&1
    for(let h=0;h<2;h++)data.push([(i+h/2)*1e9/9600,[v,h,Number(i>24&&i<71),i<6?'x':Number(i%6===0)]])
 }
 return makeVCD(['TX','Clock','Enable','Pulse'],data,(msg.length*12+6)*1e9/9600)
}
function controllerVCD(s){
 const run=cachedControl(s)
 const rows=run.samples.map((p,i)=>[i*run.dt*1e9,[+p.high,+(p.average>=run.p.above),+(p.average<=run.p.below),+(p.vin<0||p.vin>3.3)]])
 return makeVCD(['Gate','Above','Below','Clipped'],rows,run.samples.length*run.dt*1e9)
}
function setLogic(s,z){
 s.vcd=z;s.lane=0;s.timepoint=.25;s.logicZoom=1;s.baud=9600;s.decode=false
 visit(s,'logic')
}
function logicCommand(s,k,v,x){
 if(k==='logic-demo')setLogic(s,parseVCD(sampleVCD(),'Serial example'))
 else if(k==='logic-program')setLogic(s,parseVCD(controllerVCD(s),'Controller replay'))
 else if(k==='lane')s.lane=+v
 else if(k==='bit-cursor')s.timepoint=clip(x,0,1)
 else if(k==='logic-zoom')s.logicZoom=+v
 else if(k==='baud')s.baud=+v
 else if(k==='decode')s.decode=!s.decode
 else if(k==='edge'){
    const z=s.vcd,q=z.lanes[s.lane].points,t=s.timepoint*z.end
    const i=laneIndex(q,t+.00001),j=v==='next'?Math.min(i+1,q.length-1):Math.max(0,i-(Math.abs(q[i].t-t)<.001?1:0))
    s.timepoint=q[j].t/z.end
 }
}
function logicPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<940,side=n?w:340,left=n?w:w-side-16,x=n?m:m+left+16
 const z=s.vcd,rows=z.lanes,at=z.end*s.timepoint,span=z.end/s.logicZoom,lo=clip(at-span*.5,0,z.end-span),hi=lo+span
 const t=sectionTitle(g,s,m,y,w,'Logic analyzer','Open a VCD recording, inspect your virtual controller or decode the 9600 baud serial example. Unknown and high-impedance intervals remain visible.',true)
 const h=138+rows.length*53
 card(g,m,t,left,h,D.dark,D.dark)
 g.label(m+16,t+33,ellipsis(z.title,left-142,16,true),16,'#ffffff',600)
 g.label(m+left-16,t+33,si(z.end*z.ts,'s'),14,D.aqua,500,'end',true)
 const narrow=left<460,px=m+(narrow?82:122),pw=left-px+m-19,X=t=>px+pw*clip((t-lo)/span,0,1)
 for(let j=0;j<=6;j++)g.line(px+j*pw/6,t+55,px+j*pw/6,t+h-70,D.grid,.8)
 for(let [i,lane] of rows.entries()){
   const yy=t+81+i*53,hot=i===s.lane,c=hot?D.aqua:'#9ec4db'
   const pts=lane.points,idx=laneIndex(pts,at)
   if(hot)g.rect(m+7,yy-23,px-m-13,46,'#294956',7)
   g.label(m+14,yy-2,ellipsis(lane.name,px-m-27,13),13,c,550)
   g.label(m+14,yy+15,pts[idx].v.toUpperCase(),12,D.gold,500,'start',true)
   g.hit(m+7,yy-24,px-m-11,48,'lane:'+i,lane.name+' at cursor '+pts[idx].v)
   let j=laneIndex(pts,lo),prev=null
   const density=laneIndex(pts,hi)-j
   if(density>pw*.79){
     g.rect(px,yy-14,pw,28,'#335561',4)
     g.mid(px+pw/2,yy,density+' changes · zoom in',12,D.white,500)
     continue
   }
   const limit=j+4500
   for(;j<pts.length&&pts[j].t<=hi&&j<limit;j++){
      const v=pts[j].v,on=v==='1',valid=on||v==='0',x0=X(pts[j].t),x1=X(pts[j+1]?.t??z.end),y0=yy+(on?-13:13)
      if(valid){
         if(prev!=null)g.line(x0,prev,x0,y0,c,1.5)
         g.line(x0,y0,x1,y0,c,1.9)
      }else{
         g.rect(x0,yy-13,x1-x0,26,v==='z'?'#3c5881':'#704a3a',1)
         if(x1-x0>17)g.mid((x0+x1)/2,yy,v.toUpperCase(),12,'white')
      }
      prev=valid?y0:null
   }
   if(j<pts.length&&pts[j].t<=hi){
      g.rect(X(pts[j].t),yy-17,px+pw-X(pts[j].t),34,'#273840',4)
      g.mid(px+pw/2,yy,'Dense region · zoom in',12,D.gold)
   }
 }
 g.line(X(at),t+51,X(at),t+h-69,D.gold,1.5,'4 3')
 g.label(px,t+h-47,si(lo*z.ts,'s'),12,'#bad3df',450,'start',true)
 g.label(px+pw,t+h-47,si(hi*z.ts,'s'),12,'#bad3df',450,'end',true)
 g.label(m+16,t+h-17,'Cursor   '+si(at*z.ts,'s',5),13,D.aqua,500,'start',true)
 s.bitRegion={x:px,w:pw,lo:lo/z.end,delta:span/z.end}
 g.hit(px,t+51,pw,h-118,'bit-cursor','Set timestamp. Arrows move between changes.')
 let u=t+h+12,bw=(left-9)/2
 act(g,m,u,bw,40,'edge:previous','Previous edge','normal','back')
 act(g,m+bw+9,u,bw,40,'edge:next','Next edge','normal','','arrow')
 u+=50
 segments(g,m,u,left,[['1','Full'],['4','4×'],['16','16×'],['64','64×']],String(s.logicZoom),'logic-zoom',false,39)
 u+=52
 const select=laneStats(z,s.lane),b=n?u:t,a=x+17,sw=side-34
 card(g,x,b,side,414)
 g.label(a,b+34,ellipsis(select.name,sw,17,true),17,D.ink,600)
 ;[['Transitions',select.changes],['Known time',(select.observed*100).toFixed(1)+'%'],['High when known',select.duty==null?'Unknown':(select.duty*100).toFixed(1)+'%'],['Mean rise rate',select.edgeHz?si(select.edgeHz,'Hz'):'Unavailable']].forEach(([k,v],i)=>rowD(g,a,b+74+i*31,sw,k,v))
 act(g,a,b+194,sw,40,'decode',s.decode?'Hide UART':'Decode UART · 8N1',s.decode?'tile':'primary','code')
 act(g,a,b+245,sw,36,'logic-demo','Serial example','normal','clock')
 act(g,a,b+289,sw,36,'logic-program','Use virtual controller','normal','branch')
 act(g,a,b+333,sw,36,'go:import','Import VCD','normal','upload')
 act(g,a,b+372,sw,34,'file:vcd','Download VCD','link','save')
 const base=n?b+430:u
 let extra=0
 if(s.decode){
    let frames,err=''
    try{frames=decodeUART(z,s.lane,s.baud)}catch(e){err=e.message}
    card(g,m,base,left,286)
    g.label(m+17,base+32,'UART  ·  8 data bits, no parity, 1 stop',14,D.ink,550)
    segments(g,m+16,base+49,left-32,[['4800','4800'],['9600','9600'],['19200','19200'],['115200','115200']],String(s.baud),'baud',false,36)
    const report=frames?.length?frames.map(q=>q.ascii).join(''):err||'No complete start edge. Choose another channel.'
    g.label(m+17,base+122,ellipsis(report,left-36,18,true),18,D.accent,600,'start',true)
    const bytes=frames?.map(q=>q.hex).join(' ')||''
    g.label(m+17,base+154,ellipsis(bytes,left-34,13,true),13,D.ink,500,'start',true)
    g.para(m+17,base+189,left-34,frames?.length?frames.length+' frames shown, '+frames.filter(q=>q.error).length+' with errors. Check the baud rate against the sender. First 512 frames only.':'Capture idle high before the first start bit.',13,18,D.quiet,3)
    act(g,m+17,base+235,Math.min(206,left-34),37,'file:uart','Download bytes CSV',frames?.length?'normal':'off','save')
    extra=302
 }
 const fy=base+extra
 const hint='A high row is logic 1. X is unknown and Z is high impedance. '+(z.coincident?z.coincident+' same-time updates use the last recorded value.':'Click a lane to inspect its edges.')
 return Math.max(b+418,g.para(m+5,fy+16,left-10,hint,13,18,D.quiet)+5)
}
