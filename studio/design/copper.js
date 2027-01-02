// This graph is the planned filter card only. A projected route never
// claims connectivity or contact on a physical board.
function cuRoute(b,start,end){
 const pads=b.pads
 const [a,z]=[start,end].map(k=>pads.find(p=>p.key===k))
 if(!b.passed||!a||!z||a===z)return null
 const links=new Map()
 const id=(t,x,y)=>t.net+'/'+t.side+'/'+x+'/'+y
 function edge(x,y,meta){
    if(!links.has(x))links.set(x,[])
    if(!links.has(y))links.set(y,[])
    links.get(x).push({to:y,...meta})
    links.get(y).push({to:x,...meta})
 }
 // The generator emits integer orthogonal segments. Splitting on each
 // placement step includes mid-track junctions and overlapping runs.
 for(const t of b.tracks){
    if(![t.x1,t.y1,t.x2,t.y2].every(Number.isInteger)||t.x1!==t.x2&&t.y1!==t.y2)return null
    const dx=Math.sign(t.x2-t.x1),dy=Math.sign(t.y2-t.y1)
    for(let x=t.x1,y=t.y1;x!==t.x2||y!==t.y2;x+=dx,y+=dy){
       edge(id(t,x,y),id(t,x+dx,y+dy),{track:t,at:[x,y],toXY:[x+dx,y+dy]})
    }
 }
 // Two layers can meet only at a through pad of the same network.
 for(const pad of pads)for(const side of [0,1])edge(pad.key,id({net:pad.net,side},pad.x,pad.y),{pad})
 if(a.net!==z.net)for(const p of b.parts)if(['resistor','capacitor'].includes(p.type)){
    edge(p.pads[0].key,p.pads[1].key,{part:p})
 }
 // Prefer fewer passives, then shorter projected copper. Never count
 // a component body or drill barrel toward the planar distance.
 const best=new Map([[start,{parts:0,length:0}]]),open=new Set([start])
 const wins=(p,q)=>!q||p.parts<q.parts||p.parts===q.parts&&p.length<q.length
 while(open.size){
    let at
    for(const k of open)if(wins(best.get(k),best.get(at)))at=k
    open.delete(at)
    if(at===end)break
    const cost=best.get(at)
    for(const e of links.get(at)||[]){
       const c={parts:cost.parts+Number(!!e.part),length:cost.length+Number(!!e.track),via:e,from:at}
       if(!wins(c,best.get(e.to)))continue
       best.set(e.to,c);open.add(e.to)
    }
 }
 if(!best.has(end))return null
 const path=[],nets=new Set(),refs=[],sides=new Set()
 for(let k=end;k!==start;){
    const {via:e,from}=best.get(k)
    if(e.part){
       refs.unshift(e.part.ref)
       path.unshift({ref:e.part.ref,from,to:k})
    }else if(e.track){
       const {side,net}=e.track
       const [a,c]=id(e.track,...e.at)===from?[e.at,e.toXY]:[e.toXY,e.at]
       nets.add(net);sides.add(side)
       const first=path[0]
       if(first?.net===net&&first.side===side)first.points.unshift(a)
       else path.unshift({side,net,points:[a,c]})
    }else if(e.pad)nets.add(e.pad.net)
    k=from
 }
 return {path,refs,nets:[...nets],sides:[...sides],mm:mmF(best.get(end).length),physical:false}
}
function cuInfo(u){
 const f=product(u),b=boardForF(f)
 const pins=(u.cuPins||[]).map(k=>b.pads.find(p=>p.key===k)).filter(Boolean)
 const path=pins.length===2?cuRoute(b,pins[0].key,pins[1].key):null
 return {f,b,pins,path}
}
const cuLayer=k=>k?'Back':'Front'
const cuVisible=(u,t)=>u.layer==='both'||u.layer===cuLayer(t.side).toLowerCase()
const cuLength=tracks=>mmF(tracks.reduce((n,t)=>n+Math.hypot(t.x2-t.x1,t.y2-t.y1),0))
const cuPad=p=>p.key+' · '+p.net
function cuVoltage(p,q){
 if(p.net==='GND')return 0
 const i=p.net[0]==='A'?0:1
 return p.net.endsWith('_IN')?q.drive[i]:q.volts[i]
}
function cuSignal(u,info=cuInfo(u)){
 const {pins,f,path}=info
 if(!path||!inspect(f,u.build.wires).complete)return null
 const trace=traceForF(f),values=trace.map(q=>cuVoltage(pins[0],q)-cuVoltage(pins[1],q))
 const peak=values.reduce((i,v,j)=>Math.abs(v)>Math.abs(values[i])?j:i,0)
 return {trace,values,peak,value:values[f.at]}
}
function cuAction(u,op,key){
 const {f,b,pins}=cuInfo(u)
 const pad=k=>b.pads.find(p=>p.key===k)
 const pair=(a,z)=>{
    requireBG(pad(a)&&(!z||pad(z)&&z!==a),'Choose two different pads on this board.')
    u.cuPins=z?[a,z]:[a];u.focusNet=pad(a).net
    const p=b.parts.find(p=>p.pads.some(t=>t.net===u.focusNet)&&p.type==='resistor')||b.parts.find(p=>p.ref===pad(a).ref)
    if(p)setCardPartF(f,p.ref)
    u.component=null;u.panel='paths'
 }
 u.running=false
 if(op==='component'||op==='between'){
    const [a,z]=op==='component'?[key+'.1',key+'.2']:key
    requireBG(pad(a)&&pad(z)&&a!==z,'Use two different pads on this board, for example J1.1 to J2.1.')
    showView(u,'copper');u.layer='both';center(u)
    pair(a,z)
    if(op==='component')setCardPartF(f,key)
    return
 }
 if(op==='example'){
    const n=key==='B'?3:1
    requireBG(pad('J'+n+'.1'),'This board has one input.')
    if(u.lab?.active)labAction(u,'leave')
    showView(u,'copper')
    u.layer='both';u.cuScope=false;center(u)
    pair('J'+n+'.1','J'+(n+1)+'.1');return
 }
 requireBG(!u.modal&&u.page==='Board'&&u.view==='copper','Open the copper view.')
 if((op==='from'||op==='to')&&!key){
    if(op==='from'){u.cuPins=[];u.focusNet=''}
    else if(pins[0])pair(pins[0].key)
 }else if(op==='part'&&b.parts.some(p=>p.ref===key)){
    setCardPartF(f,key);u.component=null;u.focusNet='';reveal(u,'inspect')
 }else if(op==='pad'){
    if(pins.length===1&&pins[0].key!==key)pair(pins[0].key,key)
    else pair(key)
 }
 else if(op==='from')pair(key,key===pins[1]?.key?null:pins[1]?.key)
 else if(op==='to'){
    requireBG(pins[0],'Choose the first pad.')
    pair(pins[0].key,key)
 }else if(op==='reverse'&&pins.length===2)pair(pins[1].key,pins[0].key)
 else if(op==='net'||op==='clear'){
    requireBG(op==='clear'||b.nets.includes(key),'Choose a connection on this board.')
    u.focusNet=op==='clear'||u.focusNet===key?'':key
    u.cuPins=[];u.panel='paths'
 }else if(op==='peak'){
    const signal=cuSignal(u)
    requireBG(signal,'Finish the virtual wiring to inspect this signal.')
    setAtF(f,signal.peak)
 }else if(op==='grid')u.cuPlain=!u.cuPlain
 else if(op==='ruler')u.cuNoScale=!u.cuNoScale
 else if(op==='scope')u.cuScope=!u.cuScope
 else if(op==='details')reveal(u,'paths')
 else if(op==='schematic'){
    showPage(u,'Schematic');u.panel='inspect'
 }else if(op==='model'){
    showView(u,'assembled');u.panel='inspect'
 }else throw Error('Choose a visible copper tool.')
}

// One placement coordinate is 0.635 mm. Tracks, through pads and holes
// use the exporter's dimensions. The annotation overlay is for inspection.
function cuDrawing(u,w,h){
 const info=cuInfo(u),{f,b,pins,path}=info,g=new Canvas(w)
 const scale=!u.cuNoScale&&w>=284&&h>=200,grid=!u.cuPlain
 const gap=scale?38:12
 const k=Math.max(.12,Math.min((w-gap-23)/b.w,(h-gap-22)/b.h)*f.view.zoom)
 const ox=(w-b.w*k)/2+u.shift[0]+(scale?10:0)
 const oy=(h-b.h*k)/2+u.shift[1]+(scale?9:0)
 const width=b.w*k,height=b.h*k
 const focus=path?path.nets:u.focusNet?[u.focusNet]:[]
 const layer=t=>t.side?'#80b9ff':'#ff9b70'
 const mark=['#a1ffcf','#ffd080'],silk='#cadfd8'
 if(scale&&width>145&&ox>=26&&oy>=22){
    const X=ox+width,Y=oy+height,c='#8092a1'
    g.path(`M${ox} ${oy-6}v-10m0 5H${X}m0 -5v10M${ox-7} ${oy}h-10m5 0V${Y}m-5 0h10`,c,1)
    const ruler=(len,size)=>{
       g.rect(len/2-43,-10,86,20,'#161e26',5)
       g.mid(len/2,0,mmF(size)+' mm',12,'#d3dee4',550,true)
    }
    g.add(`<g transform="translate(${ox} ${oy-11})">`);ruler(width,b.w);endE(g)
    g.add(`<g transform="translate(${ox-12} ${Y}) rotate(-90)">`);ruler(height,b.h);endE(g)
 }
 g.add(`<defs>
  <linearGradient id="cu-mask" x2="1" y2="1"><stop stop-color="#184943"/><stop offset=".58" stop-color="#103931"/><stop offset="1" stop-color="#0f302c"/></linearGradient>
  <linearGradient id="cu-pad" x1="0" y1="0" x2=".52" y2="1"><stop stop-color="#ffefa9"/><stop offset=".52" stop-color="#e2b86b"/><stop offset=".74" stop-color="#b88542"/><stop offset="1" stop-color="#e7c77d"/></linearGradient>
  <pattern id="cu-grid" width="4" height="4" patternUnits="userSpaceOnUse">
   <path d="M0 0H4M0 0V4" fill="none" stroke="#90c3bf" stroke-opacity=".15" stroke-width=".08"/>
   <path d="M0 1H4M0 2H4M0 3H4M1 0V4M2 0V4M3 0V4" stroke="#c3e4da" stroke-opacity=".07" stroke-width=".05"/>
  </pattern>
 </defs>`)
 g.rect(ox+2,oy+5,width,height,'#060c1066',4)
 g.add(`<g transform="translate(${ox} ${oy}) scale(${k})">`)
 g.rect(0,0,b.w,b.h,'url(#cu-mask)',.22,'#93bfa5',.105)
 if(grid)g.rect(0,0,b.w,b.h,'url(#cu-grid)')
 const refs=[],labels=stateBG(f).labels
 const text=(x,y,s,size,c=silk)=>g.mid(x,y,s,size,c,580,true)
 for(const t of [...b.tracks].sort((a,b)=>b.side-a.side)){
    if(!cuVisible(u,t))continue
    const active=!focus.length||focus.includes(t.net)
    const width=t.width/pitchF
    const d=`M${t.x1} ${t.y1}L${t.x2} ${t.y2}`
    group(g,'cu:net:'+t.net)
    g.add(`<title>${esc(t.net+' · '+cuLayer(t.side)+' · '+t.width+' mm')}</title><path d="${d}" stroke="transparent" stroke-width="${Math.min(2.4,16/k)}"/>
     <path d="${d}" stroke-linecap="round" stroke="${layer(t)}" stroke-width="${width}" opacity="${active?(path ? .53 : 1):.24}"/>`)
    endE(g)
 }
 if(path)for(const leg of path.path)if(leg.points&&cuVisible(u,leg)){
    const d='M'+leg.points.map(p=>p.join(',')).join('L')
    g.add(`<g pointer-events="none" fill="none" stroke-linejoin="round" stroke-linecap="round">
     <path d="${d}" stroke="#80faca" stroke-opacity=".18" stroke-width="1.46"/>
     <path d="${d}" stroke="#94ffcd" stroke-width="${trackF/pitchF}"/></g>`)
 }
 // The reference ink is drawn outside the footprint so a pin remains clickable.
 const boxes=b.parts.map(p=>[p.mx-p.w/2,p.my-p.h/2,p.mx+p.w/2,p.my+p.h/2])
 for(const t of b.tracks){
    const r=t.width/pitchF/2+.2
    boxes.push([Math.min(t.x1,t.x2)-r,Math.min(t.y1,t.y2)-r,Math.max(t.x1,t.x2)+r,Math.max(t.y1,t.y2)+r])
 }
 function label(p,title){
    const size=clip(12/k,1.35,2.3),d=size*title.length*.35
    for(const dir of p.type==='resistor'?[-1,1]:[1,-1]){
       const x=p.mx,y=p.my+dir*(p.h/2+size*.78)
       if(y-size*.5<0||y+size*.5>b.h||x-d<0||x+d>b.w)continue
       if(boxes.some(([l,t,r,z])=>l<x+d&&r>x-d&&t<y+size*.55&&z>y-size*.55))continue
       boxes.push([x-d,y-size*.55,x+d,y+size*.55])
       g.rect(x-d-.22,y-.61*size,d*2+.44,1.22*size,'#113a34',.24)
       text(x,y,title,size,'#e7f2ed');return
    }
 }
 for(const p of b.parts){
    const selected=path?path.refs.includes(p.ref):!u.focusNet&&f.ref===p.ref
    const c=selected?(path?'#ffd080':'#b0ffda'):silk
    const x=p.mx,y=p.my
    refs.push({ref:p.ref,p,cx:ox+x*k,cy:oy+y*k,r:k*Math.min(p.w,p.h)*.47,h:0})
    group(g,'part:'+p.ref)
    g.add(`<title>${esc(p.ref+' · '+p.value)}</title>`)
    if(p.type==='capacitor'){
       g.circle(x,y,3.92,selected?'#7ff3c320':'transparent',c,selected ? .22:.13)
       if(f.d.lanes[p.i].polar)text(x-2.57,p.y-2.04,'+',1.93,'#ffdf9f')
    }else if(p.type==='resistor'){
       g.rect(x-5.9,y-1.9,11.8,3.8,selected?'#235b4d':'#204d46',.5,c,selected ? .2:.13)
       if(labels)text(x,y,p.value,clip(11/k,1.29,1.8),c)
    }else{
       g.rect(x-2,y-4,4,8,selected?'#7ff3c320':'transparent',.18,c,selected ? .2:.13)
       const t=p.pads[0].net.endsWith('IN')?'IN':'OUT'
       if(labels&&y>7.8&&!boxes.some(([l,top,r,bottom])=>l<x+1.57&&r>x-1.57&&top<y-4.35&&bottom>y-7.55))
          text(x,y-5.95,t,clip(11/k,1.16,1.92),'#b9d9ce')
    }
    if(labels)label(p,p.ref)
    endE(g)
 }
 for(const pad of b.pads){
    const {x,y}=pad,i=pins.findIndex(t=>t.key===pad.key)
    const lit=i>=0||focus.includes(pad.net)
    group(g,'cu:pad:'+pad.key)
    g.add(`<title>${esc(cuPad(pad))}</title>`)
    const r=padF/2/pitchF,hole=holeF/2/pitchF
    g.circle(x,y,1.97,'transparent')
    if(lit)g.circle(x,y,r+.34,'none',i>=0?mark[i]:'#98eece',i>=0 ? .27 : .13)
    g.circle(x,y,r,'url(#cu-pad)','#6d4c27',.09)
    g.circle(x,y,hole,i>=0?mark[i]:'#081517','#755534',.1)
    if(i>=0)text(x,y,String(i+1),1.32,'#0d2923')
    else if(pad.no===1&&!pad.ref.startsWith('C'))g.circle(x-r-.21,y-r-.21,.17,silk)
    endE(g)
 }
 endE(g)
 // Keep the probe numbers and live values in the margins, automatic
 // labels never obscure a trace, a drill, or the dimension rulers.
 const live=inspect(f,u.build.wires).complete&&b.passed
 if(labels&&pins.length&&Math.min(ox,w-ox-width)>165&&height>170){
    const q=pointNowF(f)
    for(const [i,p] of pins.entries()){
       const left=pins.length===1?p.x<b.w/2:i===0?pins[0].x<=pins[1].x:pins[1].x<pins[0].x
       const y=clip(oy+p.y*k,48,h-51),x=left?ox-100:ox+width+96
       const v=live?cuVoltage(p,q):null
       const side=left?-1:1,join=left?ox:ox+width
       const label=v===null?'Paused':cuNumber(v)
       g.line(join+side*3,y,x-side*60,y,mark[i],1.25,'3 3')
       g.rect(x-64,y-40,128,80,'#1a262df5',10,'#3b5056',1)
       g.circle(x-42,y-20,9,mark[i])
       g.mid(x-42,y-20,String(i+1),11,'#10211e',700,true)
       g.mid(x,y-20,p.key,13,'#f3f6f4',620,true)
       g.mid(x,y+2,p.net,12,'#aac2c4',550,true)
       g.mid(x,y+23,label,15,mark[i],640,true)
    }
 }
 u.s.sceneRegion={x:0,y:0,w,h,refs}
 u.canvas={w,h,k,points:refs,flat:true}
 return stage(g,w,h,'cu')
}

function cuScope(u,info){
 const s=cuSignal(u,info)
 if(!s)return info.path?`<p>Complete the virtual leads to see the signal.</p>${btn('view:wires','Check wiring','wire','dg-out')}`:''
 const {peak,value,trace,values}=s,{f,pins}=info
 const top=Math.max(.001,Math.abs(values[peak])),x=i=>trace[i].ms*320/4000,y=i=>36-31*values[i]/top
 const points=values.map((v,i)=>x(i)+','+round(y(i),2)).join(' ')
 const text=cuNumber(value),units=pins[0].key+' minus '+pins[1].key
 return `<div class="cu-signal">
 <div><span>${esc(units)}</span><b>${esc(text)}</b></div>
 <div class="cu-trace">
 <svg aria-hidden="true" viewBox="0 0 320 72" preserveAspectRatio="none">
 <path d="M0 36H320 M80 0V72M160 0V72M240 0V72" fill="none" stroke="#40505a" stroke-dasharray="3 4"/>
 <polyline points="${points}" stroke="#87ecc4" stroke-width="1.9" vector-effect="non-scaling-stroke" fill="none"/>
 <path d="M${x(f.at)} 0V72" stroke="#ffcc88"/>
 <circle cx="${x(f.at)}" cy="${y(f.at)}" r="3.6" fill="#ffd79a" stroke="#14231e" stroke-width="1.2"/>
 </svg><input type="range" min="0" max="399" value="${f.at}" data-range="sample" aria-label="Voltage difference sample" aria-valuetext="${quote(trace[f.at].ms+' ms, '+text)}"></div>
 <div><span>Simulated · ${trace[f.at].ms} ms</span>${btn('cu:peak','Find peak','graph','dg-light',false,'Largest absolute difference in four seconds')}</div>
 </div>`
}
function cuNumber(value){return Math.abs(value)<1e-9?'0 V':si(value,'V',4)}
function cuDescription(info){
 const {b,pins,path}=info
 if(!b.passed)return 'Resolve the layout before tracing a route.'
 if(!pins.length)return 'Select any two gold pads to see the path and compare their voltages.'
 if(pins.length===1)return 'Now pick another gold pad to trace from '+pins[0].key+'.'
 if(!path)return 'No complete path was found in this layout.'
 if(!path.refs.length)return 'Both pads share '+pins[0].net+'. The model treats the copper as an ideal connection.'
 return path.refs.join(' → ')+(path.refs.length>1?' connect':' connects')+' the two networks.'+(path.refs.some(k=>k.startsWith('C'))?' A capacitor passes changes and blocks steady current in this model.':'')
}
function cuNetList(u,info){
 const {b,path}=info
 return `<div class="cu-netlist">${b.nets.map(key=>{
    const tracks=b.tracks.filter(t=>t.net===key),pads=b.pads.filter(p=>p.net===key)
    const showing=tracks.some(t=>cuVisible(u,t)),chosen=u.focusNet===key&&!u.cuPins?.length
    const layer=!tracks.length?'none':tracks.every(t=>t.side)?'back':tracks.every(t=>!t.side)?'front':'both'
    return `<button type="button" class="cu-net ${path?.nets.includes(key)?'cu-included':''}" data-do="cu:net:${quote(key)}" aria-pressed="${chosen}">
    <i class="cu-${layer}"></i><b>${esc(key)}</b><span>${pads.length} pads</span><span>${showing?cuLength(tracks)+' mm':tracks.length?'Hidden':'Unrouted'}</span></button>`
 }).join('')}</div>`
}
function cuInspector(u){
 const info=cuInfo(u),{b,f,pins,path}=info
 const options=b.pads.map(p=>[p.key,p.key])
 const pick=(i,label)=>`<label class="cu-pad"><b aria-hidden="true">${i+1}</b>${sel('cu:'+(i?'to':'from'),label,pins[i]?.key||'',[['',i?'Pick pad':'First pad'],...options.filter(q=>!i||q[0]!==pins[0]?.key)])}${pins[i]?'<span>'+esc(pins[i].net)+'</span>':''}</label>`
 const selected=u.focusNet&&pins.length===0
 const routes=path?`<div class="cu-steps">${path.path.map(leg=>{
    if(leg.ref){
       const p=b.parts.find(q=>q.ref===leg.ref)
       return btn('cu:part:'+leg.ref,leg.ref+' · '+p.value,partIcon(p),'dg-out')
    }
    return `<div><i class="cu-${cuLayer(leg.side).toLowerCase()}"></i>${esc(leg.net)}<span>${cuLayer(leg.side)} · ${mmF(leg.points.length-1)} mm</span></div>`
 }).join('')}</div>`:''
 const hidden=u.layer!=='both'&&(path?path.sides.some(side=>!cuVisible(u,{side})):u.focusNet&&b.tracks.some(t=>t.net===u.focusNet&&!cuVisible(u,t)))
 const shortcuts=`<div class="dg-actions">${f.d.lanes.map((l,i)=>btn('cu:example:'+refLetter(i),'Trace '+inputsF[l.id].short,'graph','dg-out')).join('')}</div>`
 const extra=selected?`<div class="cu-steps">${b.pads.filter(p=>p.net===u.focusNet).map(p=>btn('cu:pad:'+p.key,p.key+' · '+partName(b.parts.find(q=>q.ref===p.ref)),'pin','dg-out')).join('')}</div>`:''
 return `<div class="cu-inspect" data-scroll="cu-${pins.map(p=>p.key).join('-')}${u.focusNet}">
 <section><div class="cu-head"><h3>${selected?esc(u.focusNet):'Trace two pads'}</h3>${u.focusNet||pins.length?btn('cu:clear','Clear','x','dg-light'):''}</div>
 <p>${esc(selected?'These pins are on the same planned net. Choose one to start a path.':cuDescription(info))}</p>
 ${extra}
 ${selected?'':`<div class="cu-pair">${pick(0,'First pad')}${pins.length?pick(1,'Second pad'):''}${pins.length===2?mini('cu:reverse','redo','Reverse the two pads','dg-out'):''}</div>`}
 ${!pins.length&&!selected?shortcuts:''}
 ${hidden?`<div class="cu-hidden">Part of this route is hidden. ${btn('layer:both','Show both layers','','dg-out')}</div>`:''}
 ${routes}
 ${path?`<div class="cu-total"><span>Planar copper</span><b>${path.mm} mm</b></div>`:''}
 ${cuScope(u,info)}
 ${path||selected?`<div class="dg-actions">${btn('cu:schematic','Trace on schematic','patch','dg-out')}${btn('cu:model','3D board','box','dg-out')}</div>`:''}
 </section><section><div class="cu-head"><h3>Connections</h3><span>${b.length} mm total</span></div>${cuNetList(u,info)}</section>
 <section><div class="cu-head"><h3>Display</h3><span>From above</span></div>
 <div class="dg-actions">${btn('cu:grid',u.cuPlain?'Show grid':'Hide grid','grid','dg-out')}${btn('cu:ruler',u.cuNoScale?'Dimensions on':'Dimensions off','fit','dg-out')}</div>
 <small>Grid · 0.635 mm. Distances follow the drawn centerlines. Part bodies and barrels are excluded. A path through parts is a layout aid. It cannot verify continuity, current or contact.</small></section></div>`
}
function cuBar(u){
 const info=cuInfo(u),{b,pins,path}=info
 const label=pins.length?pins.map(p=>p.key).join(' → ')+(pins.length===1?' → …':''):u.focusNet||b.nets.length+' nets'
 return `<div class="cu-bar"><div class="dg-actions">${btn('cu:details',label,'patch','dg-out',false,'Open path details')}${pins.length||u.focusNet?mini('cu:clear','x','Clear pad selection','dg-light'):btn('cu:example:A','Trace a path','graph','dg-light')}</div>
 <span class="cu-board-size">${sizeOf(b)}</span><span class="dg-grow"></span>
 ${path?`<b>${path.mm} mm</b>`:''}
 ${btn('cu:scope',u.cuScope?'Hide scope':'Scope','graph','dg-light')}</div>`
}
