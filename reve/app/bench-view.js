function benchStatusE(s){
 const w=s.w,c=reportedE(w)
 return benchE(s).pending?'Readings expired':!c?w.readOnly?'Historical file':'Design & simulation':
   c.origin==='simulated'?'Simulated evidence':'Unverified external record'
}
function benchNameE(g,s,f){
 const t=inkE,b=benchE(s),x=f.x,w=f.iw,y=f.top
 buttonE(g,x-5,y+7,128,'e-close','Back to labs','link','back')
 g.label(x+w,y+34,benchStatusE(s),w<375?12:14,t.soft,500,'end')
 const title=s.w.d.name.replace(' · SDK simulation','')
 const size=f.phone&&widthOf(title,24,true)>w-84?19:24
 g.label(x,y+82,ellipsis(title,w-82,size,true),size,t.ink,600)
 g.label(x+w,y+81,'Rev '+s.w.rev,14,t.soft,500,'end',true)
 const items=[['plan','Plan'],['evidence',w<410?'Seen':'Observed'],['scope','Signals'],['files','Files']]
 const cell=Math.min(130,w/4),ty=y+97
 for(const [i,[id,label]] of items.entries()){
    const on=id===b.tab,u=x+cell*i
    g.mid(u+cell/2,ty+21,label,15,on?t.green:t.soft,on?600:500)
    g.hit(u,ty,cell,44,'e-btab:'+id,id==='evidence'?'Observe the board':label)
    if(on){g.rect(u+5,ty+41,cell-10,3,t.green,1);g.buttons.at(-1).current=true}
 }
 if(w>=725)buttonE(g,x+w-174,ty-4,174,'e-menu:open','Open a circuit','quiet','folder')
 g.line(x,ty+44,x+w,ty+44,t.line)
 return ty+65
}
function benchRowsE(g,x,y,w,pairs){
 const t=inkE
 for(const [label,value,flag] of pairs){
   g.line(x,y,x+w,y,t.line)
   const short=widthOf(label,14,true)+widthOf(value,14)+26<=w
   g.label(x,y+23,label,14,t.soft,450)
   if(short){g.label(x+w,y+23,value,14,flag?t.amber:t.ink,550,'end');y+=39}
   else y=g.para(x,y+45,w,value,14,20,flag?t.amber:t.ink,5,550)+2
 }
 return y
}
function benchPinsE(g,s,x,y,w,observed=false){
 const t=inkE,z=s.w,r=z.report,G=r?.graph,raw=reportedE(z)
 const unassigned=r?.assignment?.status==='unresolved',h=w<475,keys=z.plan.keys
 let y1=sectionE(g,x,y,w,observed?'Lead evidence':'Pin guide',keys.length+' leads')
 const label=(u,text)=>g.label(x+w*u,y1+18,text,12,t.soft,550)
 label(.025,'Lead')
 if(!observed)label(.38,'Wire to')
 else label(.31,'Hole')
 label(.62,observed?'Contact':'Plan')
 if(!h)label(.84,observed?'Node':'Placed')
 y1+=29
 for(const k of keys){
    const p=z.plan.pieces.find(p=>p.ref===pinName(k)),j=pinsOf(p).indexOf(k),edge=G?.status[k]
    const role=p.polar?' '+(j%2?'−':'+'):''
    const on=z.selected===k,c=on?t.green:t.ink
    if(on)g.rect(x,y1,w,44,t.tint,8)
    else g.line(x,y1,x+w,y1,t.line)
    const str=(fraction,text,span,color=c,mono=false)=>g.label(x+w*fraction,y1+27,ellipsis(text,w*span-8,14,true),14,color,on?600:450,'start',mono)
    str(.025,k+role,observed?.29:.35,c,true)
    if(!observed){
       str(.38,printableNet(netAtE(z,k)),.225)
       str(.62,z.plan.map[k],.18,c,true)
       if(!h)str(.84,z.placed[k]||'Open',.16,c,true)
    }else{
       const known=raw&&!unassigned&&!G.unresolved?.[p.ref]
       str(.31,known?G.leads[k]||'Absent':'Unclear',.30)
       str(.62,known?edge?.state||'Unknown':'Unknown',h?.37:.22,edge?.state==='poor'?t.red:c)
       if(!h)str(.84,known&&G.full&&G.nodes[k]!=null?'N'+G.nodes[k]:'?',.16,c,true)
    }
    g.hit(x,y1,w,44,'e-bpin:'+k,[k,pinRole(p,j),partValue(p),observed&&raw?'Reported at '+(unassigned?'unresolved':G.leads[k]||'unknown')+', contact '+(edge?.state||'unknown'):'Plan '+z.plan.map[k]+', '+netAtE(z,k)].join(', '))
    pressE(g,on)
    y1+=44
 }
 return y1
}
function benchBoardE(g,s,x,y,w,observed=false){
 const t=inkE,z=s.w,hs=z.placed
 const plan=observed?{...z.plan,pieces:z.plan.pieces.map(p=>evidencePartE(z,p))}:z.plan
 if(plan.pieces.some(p=>!p))return renderContactMapE(g,z,x,y,w)
 const p=activePart({...z,plan})
 const u={...s,w:{...z,plan,placed:observed?hs:{}}, view:{tilt:57,yaw:-11,zoom:1.04},explode:false,probes:false}
 const h=clip(w*.48,209,347)
 g.rect(x,y,w,h,'#e9f0ed',13)
 // A preview of the plan is never used in place of a missing observation.
 const n=g.buttons.length
 modelView(g,u,x+2,y+2,w-4,h-4,observed?'build':'design')
 g.buttons.length=n
 g.hit(x,y,w,h,'e-bench:build','Open the interactive 3D board')
 const k=z.selected,i=pinsOf(p).indexOf(k),addr=observed?hs[k]||'unresolved':z.plan.map[k]
 const line=p.ref+'  ·  '+partValue(p)+'  ·  '+pinRole(p,i)+'  ·  '+addr
 g.mid(x+w/2,y+h+23,ellipsis(line,w-10,14,true),14,t.ink,550)
 return y+h+47
}
function planBenchE(g,s,f,y){
 const w=s.w,d=w.d,t=inkE,b=benchE(s),info=benchFactsE(w),left=pending(w)
 return columnsE(g,f,y,(x,a,v)=>{
    a=sectionE(g,x,a,v,'Planned layout',d.format)
    a=benchBoardE(g,s,x,a,v)
    return benchPinsE(g,s,x,a,v)
 },(x,a,v)=>{
   if(b.pending)return benchWaitingE(g,s,x,a,v)
   a=messageE(g,x,a,v,info.planned?'Pin connections match':'Plan needs review',
     info.planned?'The proposed holes preserve the design’s electrical connections. Check your build independently.':'Review the planned conductor groups before any further work.',info.planned?'ok':'warn')+12
   const p=activePart(w)
   a=benchRowsE(g,x,a,v,[['Parts',String(d.parts.length)],['Electrical nets',String(d.nets.length)],['Output',d.out||'Unspecified'],['Placed leads',String(Object.keys(w.placed).length)+' of '+info.n]])
   if(d.modelOnly||d.acPractice||!d.canSim){
      a=messageE(g,x,a+6,v,'Model limits',d.modelOnly?'An ideal dependent source has no physical pin map. Keep this exercise virtual.':d.acPractice?'AC practice cannot qualify a physical step or DC reading.':'Choose a grounded source and an output before simulating.','warn')+5
   }
   a=g.para(x,a+21,v,p.ref+' · '+partExplain(p,false),14,20,t.soft)+6
   buttonE(g,x,a,v,'e-bench:build',w.readOnly?'Explore 3D record':'Open the board guide','main','cube','',53)
   a+=57
   if(!w.readOnly&&!w.conflict&&!info.current){
      buttonE(g,x,a,v,left.length?'e-bench:assemble':'e-bench:inspect',left.length?'Simulate all placements':'Check practice build','normal','checkD')
      a+=48
   }
   buttonE(g,x,a,v,'e-btab:evidence','Observe or replay','normal','probe')
   a+=54
   buttonE(g,x,a,v,'e-menu:try-part','Try a substitution','link','switch')
   return a+53
 })
}
function benchWaitingE(g,s,x,y,w){
 const b=benchE(s)
 let a=messageE(g,x,y,w,...benchMessageE(s))+12
 buttonE(g,x,a,w,b.demo?'e-bench:fresh':'file-open',b.demo?'Read the next revision':'Load the next survey','main','refresh','',54)
 buttonE(g,x,a+59,w,'e-bsave:pending','Save pending recheck','normal','save')
 return a+111
}
function benchRecordE(g,s,f,y){
 const w=s.w,t=inkE,b=benchE(s),info=benchFactsE(w),raw=reportedE(w),r=w.report
 return columnsE(g,f,y,(x,a,v)=>{
   if(!raw){
      if(b.pending)a=benchWaitingE(g,s,x,a,v)
      else{
        a=messageE(g,x,a,v,...benchMessageE(s))+13
        buttonE(g,x,a,v,'file-open','Load a board survey','main','folder','Open a D survey for this design',54)
        a+=75
      }
      a=sectionE(g,x,a,v,'What the record must show')
      for(let [title,text] of [
        ['Position','Which holes contain leads across three aligned optical frames?'],
        ['Contact','Does each lead touch its strip? A split pickup is independent of the camera.'],
        ['Connectivity','Which strips and jumpers actually conduct?'],
        ['Identity','Are part types, markings or measured values and polarity accounted for?'],
        ['Function','How does a fresh, calibrated response compare with the loaded circuit?']
      ]){
         g.line(x,a,x+v,a,t.line)
         g.label(x,a+25,title,15,t.ink,600)
         a=g.para(x,a+48,v,text,14,20,t.soft)+12
      }
      return a
   }
   if(!f.r){
     a=messageE(g,x,a,v,...benchMessageE(s))+10
     if(info.signals){buttonE(g,x,a,v,'e-btab:scope','Compare signals','main','scope','',52);a+=55}
     if(w.readOnly){buttonE(g,x,a,v,'e-bench:edit',b.demo?'Replay the board edit':'The board changed','normal','edit','Expire the current observations after a board change',51);a+=55}
     a+=15
   }
   a=sectionE(g,x,a,v,'What was observed','Rev '+w.rev)
   const rows=[
     ['Occupied holes',info.occupied+' visible'+(info.uncertain?', '+info.uncertain+' unclear':''),info.uncertain],
     ['Contact',info.good+' good · '+info.poor+' poor'+(info.good+info.poor<info.n?' · others unknown':''),info.good!==info.n],
     ['Connectivity',!info.full?'Incomplete':info.matched?'Nets match':'Different wiring',!info.matched],
     ['Part evidence',info.identities+' of '+info.expected+' values',info.identities!==info.expected],
     ['Signal tests',info.signals?Object.values(r.checks).filter(v=>v.pass).length+' of 4 passed':'No current response',!info.signals||!r.loadedAgreement]
   ]
   a=benchRowsE(g,x,a,v,rows)
   const complete=info.full&&info.identities===info.expected&&r.assignment?.status!=='unresolved'
   if(complete){
      a+=13
      a=rowE(g,x,a,v,[['e-bmap:shape','3D record','cube'],['e-bmap:holes','Contacts','probe']],'e-bmap:'+(b.show||'shape'))+9
   }
   a=complete&&b.show!=='holes'?benchBoardE(g,s,x,a,v,true):renderContactMapE(g,w,x,a+8,v)
   a=benchPinsE(g,s,x,a+9,v,true)
   a=benchPartsE(g,w,x,a+18,v)
   return a
 },(x,a,v)=>{
   if(raw){
     if(f.r)a=messageE(g,x,a,v,...benchMessageE(s))+14
     if(info.signals&&f.r){
        buttonE(g,x,a,v,'e-btab:scope','Compare signals','main','scope','',52)
        a+=57
     }
     if(w.readOnly&&f.r){
        buttonE(g,x,a,v,'e-bench:edit',b.demo?'Replay the board edit':'The board changed','normal','edit','Expire the current observations after a board change',51)
        a+=54
        if(!b.demo){buttonE(g,x,a,v,'file-open','Load newer survey','normal','folder');a+=50}
     }
     if(!f.r&&w.readOnly&&!b.demo){buttonE(g,x,a,v,'file-open','Load newer survey','normal','folder');a+=50}
     if(info.netlist){
        buttonE(g,x,a,v,'e-bsave:observed','Save as-built SPICE','link','save')
        a+=50
     }
     a=g.para(x,a+17,v,(raw.origin==='simulated'?'Simulated fixture. ':'External record. ')+raw.fixture+'. The record cannot authorize power or tests.',14,21,t.soft)+19
   }
   if(b.pending)return messageE(g,x,a,v,'History kept separately','The last observation is retained only for comparison with the next record. A new project starts a separate history.')
   a=sectionE(g,x,a,v,'Try a recorded example')
   a=optionListE(g,x,a,v,[['e-bench:ad2','AD2 signal repair','DC passes. Compare two simulated WaveForms acquisitions.','scope'],['e-bench:contact','Loose lead','See a filled hole with poor contact, then a fresh recheck.','probe']])
   return a
 })
}
function benchTraceE(w,mode,index){
 const raw=reportedE(w),r=w.report
 requireBG(raw&&r?.samples&&w.evidence?.capture,'No usable response on this revision.')
 const values=r.samples[mode],ref=r.model.nominal[mode],bounds=r.model.bounds[mode],unit=mode==='step'?'V':mode==='db'?'dB':'°'
 const at=mode==='step'?ref.map((v,i)=>(i+1)*r.model.dt):r.model.freq
 const before=w.observed.findLast(v=>v.revision<w.rev&&v.capture&&v.revision===w.trace?.from)
 let previous=null
 if(before&&w.trace?.accepted){
    const history=diagnosisD(w.d,before)
    if(history.e.capture&&history.r.samples)previous=history.r.samples[mode]
 }
 const unroll=q=>q.map((v,i)=>mode==='phase'?ref[i]+radDiff(v,ref[i]):v)
 const observed=unroll(values)
 const prior=previous?unroll(previous):null
 const i=clip(index,0,ref.length-1)
 const xLabel=j=>si(at[j],mode==='step'?'s':'Hz')
 const format=v=>v.toFixed(mode==='step'?3:2)+' '+unit
 return {ref,observed,prior,bounds,unit,at,i,xLabel,format}
}
function benchGraphE(g,s,x,y,w){
 const t=inkE,b=benchE(s),w0=s.w,kind=b.mode,z=benchTraceE(w0,kind,b.focus)
 const xx=x+52,ww=w-78,n=z.ref.length,i=z.i,h=w<415?151:200
 const guess=b.hypothesis?equivalentShuntE(w0).predicted?.[kind]:null
 const all=[...z.observed,...z.bounds.flat(),...(z.prior||[]),...(guess||[])]
 const min=Math.min(...all),max=Math.max(...all)
 const X=i=>xx+i*ww/(n-1),Y=v=>y+h-(v-min)*h/(max-min)
 const path=(v,rev=false)=>{
    const pts=v.map((q,j)=>X(j).toFixed(1)+' '+Y(q).toFixed(1))
    return (rev?pts.reverse():pts).join('L')
 }
 for(const k of [0,.5,1]){
    const value=min+(max-min)*k,yy=Y(value)
    g.line(xx,yy,xx+ww,yy,t.line)
    g.label(xx-7,yy+4,+value.toFixed(2),12,t.soft,400,'end',true)
 }
 g.label(xx-7,y-17,z.unit,12,t.ink,600,'end')
 g.path('M'+path(z.bounds.map(p=>p[1]))+'L'+path(z.bounds.map(p=>p[0]),true)+'Z','none',0,'#c9e4d7')
 const paint=(a,c,dash='')=>g.path('M'+path(a),c,2.3,'none',dash)
 paint(z.ref,t.ink,'5 4')
 if(z.prior)paint(z.prior,t.amber,'3 4')
 paint(z.observed,t.blue)
 if(guess)paint(guess,'#854482','1 5')
 if(kind!=='step')for(let j=0;j<n;j++)g.circle(X(j),Y(z.observed[j]),3,t.blue)
 g.line(X(i),y-6,X(i),y+h+6,t.ink,1.6)
 g.circle(X(i),Y(z.observed[i]),5,t.white,t.blue,2.5)
 for(let j of [0,Math.floor(n/2),n-1]){
    g.label(X(j),y+h+26,z.xLabel(j),12,t.soft,500,j===n-1?'end':j===0?'start':'middle',true)
 }
 const yy=y+h+41
 buttonE(g,x,yy,44,'e-bpoint:prev','','normal','leftE','Previous sample')
 g.mid(x+w/2,yy+22,z.xLabel(i),15,t.ink,550,true)
 buttonE(g,x+w-44,yy,44,'e-bpoint:next','','normal','right','Next sample')
 const pairs=[['Expected',z.format(z.ref[i]),t.ink],['This record',z.format(z.observed[i]),t.blue]]
 if(z.prior)pairs.push(['Before edit',z.format(z.prior[i]),t.amber])
 let top=yy+58
 for(let [name,v,c] of pairs){
   g.line(x,top+11,x+26,top+11,c,2.6,c===t.blue?'':'4 4')
   g.label(x+35,top+16,name,14,t.ink)
   g.label(x+w,top+16,v,14,c,550,'end',true)
   top+=31
 }
 if(guess){
   g.line(x,top+11,x+26,top+11,'#854482',2.7,'1 5')
   g.label(x+35,top+16,'Estimate',14,t.ink)
   g.label(x+w,top+16,z.format(guess[i]),14,'#854482',550,'end',true)
   top+=31
 }
 const [lo,hi]=z.bounds[i]
 return g.para(x,top+16,w,'Shaded range at this sample · '+z.format(lo)+' to '+z.format(hi)+'. It includes part tolerance and comparison allowances.',14,20,t.soft)+4
}
function benchScopeE(g,s,f,y){
 const t=inkE,z=s.w,r=z.report,b=benchE(s),info=benchFactsE(z),raw=reportedE(z)
 if(!info.signals)return columnsE(g,f,y,(x,a,w)=>{
    a=messageE(g,x,a,w,'No qualified trace',b.pending?'This board changed. Earlier signals have expired.':info.current?
       'Review the cold inspection before any signal test. Resolve missing contacts, shorts, wiring and polarity.':'Load a complete observation. A model alone cannot tell us how this board behaved.')+15
    buttonE(g,x,a,Math.min(w,227),'e-btab:evidence','Review observations','main','probe','',52)
    return a+60
 },(x,a,w)=>b.pending?benchWaitingE(g,s,x,a,w):optionListE(g,x,a,w,[['e-bench:ad2','Replay a signal repair','Two recorded simulations using the WaveForms SDK test double.','scope']]))
 return columnsE(g,f,y,(x,a,w)=>{
    if(!f.r)a=messageE(g,x,a,w,...benchMessageE(s))+16
    a=sectionE(g,x,a,w,'Model and record','Rev '+z.rev)
    a=rowE(g,x,a,w,[['e-bmode:step','Step'],['e-bmode:db','Gain'],['e-bmode:phase','Phase']],'e-bmode:'+b.mode)
    a=benchGraphE(g,s,x,a+51,w)
    if(info.timed){
       const cap=raw.capture
       const span=Number(BigInt(cap.blockTimes.at(-1))-BigInt(cap.blockTimes[0]))/1e9
       a=messageE(g,x,a+12,w,'One pair at a time','Channels 1 and 2 sample strips '+cap.pair.join(' and ')+' together within each block. Ten blocks run in sequence. The first and last acquisition timestamps are '+span.toFixed(3)+' s apart.')+8
    }else a=g.para(x,a+24,w,'Practice waveform. No independent SDK block timing was supplied.',14,20,t.soft)+6
    return a
 },(x,a,w)=>{
    if(f.r)a=messageE(g,x,a,w,...benchMessageE(s))+11
    a=benchRowsE(g,x,a,w,Object.entries(r.checks).map(([k,q])=>[checkLabelE[k],q.pass?'Passed':'Failed',!q.pass]))
    a=g.para(x,a+19,w,'DC output '+si(r.samples.dc[0],'V',4)+' · expected '+si(r.model.nominal.dc[0],'V',4)+'.',14,21,t.ink)+10
    if(b.demo||z.readOnly){
       buttonE(g,x,a,w,'e-bench:edit',b.demo?'Replay the board edit':'The board changed','main','edit','',52)
       a+=58
    }
    a=fitPanelE(g,s,x,a,w)
    buttonE(g,x,a,w,'e-bench:details',b.detail?'Hide receiver details':'Receiver details','normal','probe')
    a+=53
    if(b.detail){
       const p=raw.load
       a=g.para(x,a+17,w,'The recorded profile models '+si(p.series,'Ω')+' series resistance, '+si(p.rin,'Ω')+' input resistance, '+si(p.cin,'F')+' input capacitance and '+si(p.stray,'F')+' of stray capacitance per strip. '+(r.receiver?.why||'')+' The buffered model differs from a direct AD2 input.',14,21,t.soft)+10
       a=g.para(x,a+14,w,'At 100 kΩ and 10 kHz an extra 1 pF misses the modeled phase target. The physical budget still needs calibration.',14,21,t.amber)+10
    }
    return a
 })
}
function benchFilesE(g,s,f,y){
 const w=s.w,b=benchE(s),info=benchFactsE(w)
 return columnsE(g,f,y,(x,a,v)=>{
   if(b.pending)return benchWaitingE(g,s,x,a,v)
   const opts=[
      ['e-bsave:sheet','Printable bench record','Pin plan, observed connections, signal results and repair history in one HTML file.','book'],
      ['e-bsave:project','Save this bench','Keep the design, placements and linked records as a Studio project.','save'],
      ['e-bsave:parts','Pin and parts list','CSV with part values and plan addresses.','listE'],
      ['e-bsave:netlist','Planned SPICE','The intended circuit.','code']]
   if(info.current)opts.push(['e-bsave:survey','Inspection record','The latest independent survey, with its source and revision.','folder'])
   if(info.netlist)opts.push(['e-bsave:observed','As-built SPICE','Nodes reconstructed from the record.','branch'])
   opts.push(['e-bsave:report','Engineering note','Markdown with settings, observations and revision history.','book'])
   return optionListE(g,x,a,v,opts)
 },(x,a,v)=>{
    a=messageE(g,x,a,v,'Hardware remains inhibited','Do not energize a prototype. Check the isolated fixture, discharge, grounding, input protection and calibration independently. No tests are commanded here.','warn')+15
    if(b.pending)return a
    return optionListE(g,x,a,v,[
       ['e-bench:station','Follow a station','Read a local stream of board observations in Studio.','scope'],
       ['e-bench:camera','Camera view','Review position changes only in Studio.','camera'],
       ['e-bench:hardware','Guide lights & costs','Review prototype parts, limitations and optional guide lighting in Studio.','usb'],
       ['e-bench:loading','Probe loading','Explore high impedance and extra leads.','graph']
    ])
 })
}
function benchViewE(g,s,f,y){
 const b=benchE(s)
 return ({plan:planBenchE,evidence:benchRecordE,scope:benchScopeE,files:benchFilesE})[b.tab](g,s,f,y)
}
