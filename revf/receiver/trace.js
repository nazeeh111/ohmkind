// The only input is an embedded, precomputed comparison of the two issued fixtures.
'use strict'
function traceView(data){
 const modes=['step','db','phase']
 const labels={step:'Step response',db:'Gain',phase:'Phase',dc:'DC voltage'}
 const round=(v,d)=>Math.abs(v)<.5*10**-d?(0).toFixed(d):v.toFixed(d).replace('-','−')
 const unit=(mode,diff)=>mode==='db'?' dB':mode==='phase'?'°':diff?' mV':' V'
 const digits=(mode,diff)=>diff?3:mode==='db'||mode==='phase'?2:3
 const amount=(q,mode,diff=false)=>round(q,digits(mode,diff))+unit(mode,diff)
 const display=(row,mode)=>mode==='dc'?'Steady':mode==='step'?(row.x<1000?row.x+' µs':row.x/1000+' ms'):(row.x<1000?row.x+' Hz':row.x/1000+' kHz')
 const valid=(r,j)=>r[j]>=r.lo&&r[j]<=r.hi
 const sides=['before','after']
 const residual=(r,side,mode)=>(r[side]-r.model[side])*(mode==='step'?1e3:1)
 const gap=(r,mode)=>amount(Math.abs(r.after-r.before),mode)
 function state(mode,index,diff){
   const table=data[mode],row=table[index],moment=display(row,mode)
   const get=(r,j)=>diff?residual(r,j,mode):r[j]
   const summary=diff?'Residuals compare each circuit with its own model. They can be small even when the wrong part is fitted.':
     !valid(row,'before')&&valid(row,'after')?'The repair changes this sample by '+gap(row,mode)+'. Only the new reading is inside the design range.':
     'Both readings are inside the range here. A single passing sample can hide a fault elsewhere.'
   const readings=sides.map(side=>{
      const status=valid(row,side)
      const value=get(row,side)
      return {side,status,value,shown:amount(value,mode,diff),ng:'ngspice  '+amount(row.model[side],mode),
         label:(diff?'Design · ':'')+(status?'Inside range':'Outside range')}
   })
   const desc=labels[mode]+', '+moment+'. '+(diff?'SDK minus ngspice. ':'')+
      readings.map((r,i)=>(i?'After ':'Before ')+r.shown+', '+r.label+'.').join(' ')
   return {table,row,moment,readings,get,summary,desc,quantity:labels[mode]+(diff?' error':''),
      range:round(row.lo,digits(mode,false))+' to '+amount(row.hi,mode)}
 }
 function draw(mode,index,diff,width){
   const view=state(mode,index,diff)
   const rows=view.table
   const w=Math.max(266,Math.min(1190,Math.round(width)))
   const compact=w<476,small=w<380
   const h=Math.max(245,Math.min(370,Math.round(w*.445)))
   const L=small?45:56,R=w-(small?14:24),T=28,B=h-32
   const [base,top,marks]=diff?mode==='db'?[-.04,.04,[-.04,-.02,0,.02,.04]]:[-.24,.24,[-.2,-.1,0,.1,.2]]:
      mode==='step'?[-.07,1.09,[0,.25,.5,.75,1]]:mode==='db'?[-64,4,[-60,-45,-30,-15,0]]:[-100,10,[-90,-60,-30,0]]
   const px=n=>+n.toFixed(3)
   const x=j=>px(L+(R-L)*(mode==='step'?j/(rows.length-1):Math.log10(rows[j].x/10)/3))
   const y=u=>px(B-(B-T)*(u-base)/(top-base))
   const label=(u,v,msg,col,where='start',size=12)=>'<text x="'+u+'" y="'+v+'" text-anchor="'+where+'" font-family="Menlo,Consolas,monospace" font-size="'+size+'" fill="'+col+'">'+msg+'</text>'
   const line=(x0,y0,x1,y1,c,wt=1)=>'<path d="M'+x0+' '+y0+'L'+x1+' '+y1+'" stroke="'+c+'" stroke-width="'+wt+'" fill="none"/>'
   const trace=fn=>rows.map((p,i)=>x(i)+' '+y(fn(p)))
   let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+view.desc+'"><rect width="'+w+'" height="'+h+'" rx="9" fill="#102e31"/>'
   const titles=mode==='step'?(small?[0,19,39,59]:compact?[0,19,39,59]:[0,9,19,29,39,49,59]):compact?[0,2,4,6]:[0,1,2,3,4,5,6]
   const fg='#bbd4cf',grid='#335356'
   for(let j of titles){
     svg+=line(x(j),T,x(j),B,grid)
     svg+=label(x(j),B+23,display(rows[j],mode),fg,j===0?'start':j===rows.length-1?'end':'middle',small?11:12)
   }
   for(let mark of marks){
     svg+=line(L,y(mark),R,y(mark),Math.abs(mark)<1e-10?'#6f9391':grid)
     svg+=label(L-8,y(mark)+4,String(+mark.toFixed(3)).replace('-','−'),fg,'end',compact?11:12)
   }
   svg+=label(3,14,unit(mode,diff).trim(),fg)
   if(!diff){
      let pts=[...trace(p=>p.hi),...trace(p=>p.lo).reverse()]
      svg+='<path d="M'+pts.join('L')+'Z" fill="#566894" opacity=".8" stroke="#b3c5ff" stroke-width=".9"/>'
   }
   const cx=x(index)
   svg+=line(cx,T-4,cx,B,'#fff9e7',1.2)
   svg+=label(Math.max(L+13,Math.min(R-21,cx)),14,view.moment,'#fff6d8','middle',compact?12:14)
   const coords=[]
   for(const [j,side] of sides.entries()){
     const shade=j?'#68f6cd':'#ffb477'
     const pts=trace(p=>view.get(p,side))
     svg+='<path d="M'+pts.join('L')+'" fill="none" stroke="'+shade+'" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"'+(j?'':' stroke-dasharray="6 5"')+'/>'
     const cy=y(view.get(rows[index],side))
     coords.push([cx,cy])
     if(mode!=='step')for(const pt of pts){
       const [a,b]=pt.split(' ')
       svg+='<circle cx="'+a+'" cy="'+b+'" r="3" fill="'+shade+'"/>'
     }
     svg+=j?'<circle cx="'+cx+'" cy="'+cy+'" r="5" fill="#102e31" stroke="'+shade+'" stroke-width="3"/>':
        '<path d="M'+cx+' '+(cy-7)+'l7 7-7 7-7-7Z" stroke="'+shade+'" stroke-width="2.6" fill="#102e31"/>'
   }
   return {view,svg:svg+'</svg>',coords,width:w,limits:[L,R,T,B],at(position){
      const xp=position*w
      return rows.reduce((best,r,k)=>Math.abs(x(k)-xp)<Math.abs(x(best)-xp)?k:best,0)
   }}
 }
 return {state,draw,labels,modes,display,amount,valid,unit,sides}
}

function runTrace(document,win,source){
 const tools=traceView(source)
 let mode='step',diff=false,timeIndex=19,toneIndex=4,gesture=null,plot
 const el=k=>document.getElementById(k)
 const send=(id,text)=>{el(id).textContent=text}
 const cursor=el('cursor'),chart=el('chart')
 const now=()=>mode==='step'?timeIndex:toneIndex
 const active=(name,v)=>el(name).setAttribute('aria-pressed',String(v))
 function render(announce=true){
    const i=now()
    plot=tools.draw(mode,i,diff,chart.clientWidth)
    const v=plot.view
    chart.innerHTML=plot.svg
    for(const k of tools.modes)active(k,k===mode)
    active('delta',diff)
    el('band').hidden=diff
    cursor.max=String(v.table.length-1)
    cursor.value=String(i)
    cursor.setAttribute('aria-valuetext',v.moment)
    el('prev').disabled=i===0
    el('next').disabled=i===v.table.length-1
    send('time',v.moment)
    send('at',v.moment)
    send('quantity',v.quantity)
    send('meaning',v.summary)
    send('rangeLabel',diff?'Design limits for SDK':'Design range')
    send('range',v.range)
    for(const q of v.readings){
       send(q.side+'-value',q.shown)
       send(q.side+'-status',q.label)
       send(q.side+'-model',diff?'SDK  '+tools.amount(v.row[q.side],mode):q.ng)
       el(q.side+'-status').className='flag'+(q.status?' good':'')
    }
    send('hint',diff?'SDK simulation minus ngspice at the same sample. Each model uses its own circuit values.':'Select a point or use the arrows. The shaded range includes part tolerances and the check allowance.')
    if(announce)send('announce',v.desc)
 }
 function choose(index){
    const next=Math.min(source[mode].length-1,Math.max(0,Math.round(index)))
    if(!Number.isFinite(next)||next===now())return
    if(mode==='step')timeIndex=next
    else toneIndex=next
    render()
 }
 for(const k of tools.modes)el(k).onclick=()=>{mode=k;gesture=null;render()}
 el('delta').onclick=()=>{diff=!diff;render()}
 el('prev').onclick=()=>choose(now()-1)
 el('next').onclick=()=>choose(now()+1)
 cursor.oninput=()=>choose(Number(cursor.value))
 function sample(e){
    const r=chart.getBoundingClientRect()
    if(r.width>0)choose(plot.at((e.clientX-r.left)/r.width))
 }
 chart.onpointerdown=e=>{
    if(e.isPrimary===false||e.button!==0)return
    gesture=e.pointerId
    chart.setPointerCapture?.(gesture)
    sample(e)
 }
 chart.onpointermove=e=>{if(e.pointerId===gesture)sample(e)}
 chart.onpointerup=e=>{if(e.pointerId===gesture){sample(e);gesture=null}}
 chart.onpointercancel=chart.onlostpointercapture=()=>{gesture=null}
 win.addEventListener('resize',()=>{gesture=null;render(false)})
 render(false)
}
