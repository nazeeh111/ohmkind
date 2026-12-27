function tester(g,s,y){
 const m=s.margin,narrow=g.w<924,w=g.w-m*2,sw=narrow?w:318,lw=narrow?w:w-sw-20
 const key=s.testKey,board=key==='Board',choice=passiveChoice(s.w),p=choice.picked
 let fixture,r
 try{fixture=resolveSweep(s);r=identify(fixture)}catch(e){r={status:'ambiguous',reason:e.message}}
 g.label(m,y+31,'Identify a passive part',24,C.ink,600)
 const t=g.para(m,y+61,w,'Compare impedance at several frequencies. The tester subtracts known parallel paths and flags answers that are too uncertain.',14,21)+12
 const available=p&&!s.live&&!s.w.readOnly
 const head=available?(board?195:128):0
 if(available){
    g.panel(m,t,sw,head-14)
    const caption=ellipsis('Your build  ·  '+p.ref+'  ·  '+partValue(p),sw-36,15,true)
    g.label(m+18,t+32,caption,15,C.ink,600)
    if(board){
       g.label(m+18,t+59,ellipsis('Revision '+s.w.rev+'   /   '+(fixture?.route||'Awaiting checks'),sw-36,13),13,C.quiet)
       g.button(m+16,t+75,sw-32,40,'next-passive','Next component',choice.options.length>1?'basic':'off','refresh')
       g.button(m+16,t+124,sw-32,40,'nav:bench','Back to build','main','back')
    }else g.button(m+16,t+52,sw-32,44,'board-test','Check in place','main','tester')
 }
 const section=t+head
 function library(section){
 g.panel(m,section,sw,386)
 g.label(m+20,section+32,'Recorded sweeps',17,C.ink,600)
 Object.keys(KIT.impedances).forEach((title,i)=>{
    const on=title===key
    g.button(m+16,section+54+i*49,sw-32,41,'test:'+i,title,on?'soft':'basic','',on?'check':'right')
 })
 g.button(m+16,section+310,sw-32,42,'import','Open my sweep',s.live?'off':'basic','upload')
 g.label(m+20,section+374,'No stimulus commands are sent.',12,C.quiet)
 }
 function finishPanel(next){
   if(narrow&&board){library(next+16);return next+402}
   library(section);return Math.max(section+386,next)
 }
 const x=narrow?m:m+sw+20,top=narrow?section+(board?0:402):t
 s.sweepTop=narrow?top:0
 const a=x+22,iw=lw-44
 if(r.status==='identified'){
   const yy=top+132
   const extra=Math.max(0,r.data.length-4)*39;g.panel(x,top,lw,450+extra)
   g.tag(a,top+18,board?'In place · simulated':key==='External'&&fixture.origin!=='synthetic practice model'?'Imported sweep':'Synthetic sweep')
   g.label(a,top+84,NAMES[r.kind]+'  ·  '+si(r.value,UNITS[r.kind]),lw<380?21:25,C.ink,600)
   g.label(a,top+111,'Model spread ±'+(r.bound*100).toFixed(2)+'%   /   '+r.data.length+' frequencies',13,C.quiet)
   partArt(g,{kind:r.kind,value:r.value},x+lw-62,top+37,.72)
   const col=[a,a+iw*.58,a+iw]
   ;['Tone','Combined','Part only'].forEach((l,i)=>g.label(col[i],yy+28,l,13,C.quiet,500,i?'end':'start'))
   r.data.forEach((v,i)=>{
     g.line(a,yy+40+i*39,a+iw,yy+40+i*39)
     ;[si(v.hz,'Hz'),si(mod(v.terminal),'Ω'),si(mod(v.corrected),'Ω')].forEach((z,j)=>g.label(col[j],yy+66+i*39,z,lw<420?12:14,j===2?C.green:C.ink,500,j?'end':'start',true))
   })
   const text=r.kind==='R'?'Resistance stays nearly constant with frequency. The voltage and current are nearly in phase.':r.kind==='C'?'The capacitor passes more current at higher frequencies. Here the corrected impedance magnitude falls as frequency rises.':'The coil opposes faster changes in current. Its impedance increases with frequency.'
   g.para(a,yy+222+extra,iw,text,14,20,C.quiet)
   const relative=board&&p?Math.abs(r.value/p.value-1):0
   const comparison=board&&p?(p.kind!==r.kind||relative>p.tol+r.bound?'Outside tolerance. ':relative+r.bound<=p.tol?'Within tolerance. ':'Value near the tolerance limit. '):''
   const note=board?comparison+'The source is unplugged in this model. '+(fixture.network.length?'The estimate accounts for '+fixture.network.length+' other passive '+(fixture.network.length===1?'branch.':'branches.'):'No parallel branch is modeled.'):fixture.network.length?'The combined reading includes '+fixture.network.length+' modeled branches. Their tolerances enter the estimate.':'No other conducting path is modeled across this sample.'
   const bottom=top+466+extra,lines=wrap(note,iw-4,14).length
   g.panel(x,bottom,lw,78+lines*21)
   g.label(a,bottom+32,board?'Compared with the design':'Why the numbers differ',16,C.ink,550)
   g.para(a,bottom+59,iw,note,14,21)
   const dest=s.w.d.parts.filter(p=>p.kind===r.kind)
   const ref=(dest.find(p=>p.ref===pinName(s.w.selected))||dest[0])?.ref
   let next=bottom+78+lines*21
   if(board){
     const aw=(lw-8)/2
     g.button(x,next+12,aw,44,'export','Save sweep','basic','save')
     g.button(x+aw+8,next+12,aw,44,'nav:bench','View build','main','','arrow')
     next+=56
   }else if(ref&&!s.live){
     g.button(a-22,next+12,Math.min(lw,334),44,'try-value','Try this value at '+ref+' in a practice copy','main','','arrow')
     next+=56
   }
   return finishPanel(next)
 }
 g.panel(x,top,lw,386)
 g.tag(a,top+22,'Inconclusive',C.amber,C.warm)
 g.label(a,top+91,'No unique answer',23,C.ink,600)
 const end=g.para(a,top+128,iw,r.reason,15,22,C.ink)
 g.para(a,end+28,iw,'Check the markings and the surrounding wiring first. Only a separately qualified, isolated fixture can resolve an unknown parallel path.',14,21,C.quiet)
 return finishPanel(top+386)
}
function importView(g,s,y){
 const m=s.margin,w=g.w-2*m,narrow=w<860,left=narrow?w:Math.floor(w*.61),right=narrow?m:m+left+20,rw=narrow?w:w-left-20
 g.label(m,y+30,'Import a circuit or record',g.w<420?21:24,C.ink,600)
 const t=g.para(m,y+60,w,'Use a file or paste the text below. Opening a valid design replaces the current practice session.',14,20)+12
 g.panel(m,t,left,468)
 g.button(m+20,t+20,Math.min(144,left-170),40,'file','Choose file','basic','upload')
 g.button(m+left-144,t+20,124,40,'sample','Use example','link')
 g.label(m+20,t+96,ellipsis(s.fileName||'Design, session or sweep',left-40,14),14,C.ink,500)
 g.field(m+20,t+109,left-40,168,'source','Netlist or measurement data',s.draft,'textarea')
 g.label(m+20,t+311,'Output node (optional)',14,C.ink,500)
 g.field(m+20,t+324,left-40,44,'out','Output node',s.output||'')
 g.button(m+20,t+396,Math.min(166,left-148),44,'load','Check and open','main')
 g.button(m+left-115,t+396,95,44,'cancel','Cancel','basic')
 const yy=narrow?t+484:t,pad=20
 const data=[
  ['LTspice and SPICE','Use standard R, L, C and voltage symbols in .asc files or a linear R, L, C, V or ideal E deck. AC-only sources use practice drives.'],
  ['KiCad netlists','Export a KiCad S-expression .net or XML netlist. A schematic drawing needs a netlist export first.'],
  ['BenchGuide records','Open a saved C session, a qualified evidence bundle or a calibrated impedance JSON. Check the source before relying on any reading.']]
 let ty=yy+34
 const text=new Canvas(g.w)
 for(let [k,note] of data){
   text.label(right+pad,ty,k,16,C.ink,600)
   ty=text.para(right+pad,ty+26,rw-pad*2,note,14,20)+29
 }
 g.panel(right,yy,rw,ty-yy-20)
 g.add(text.body)
 return Math.max(t+468,ty-20)
}
function logView(g,s,y){
 const m=s.margin,w=g.w-2*m,work=s.w
 g.label(m,y+31,'Build history',24,C.ink,600)
 let top=g.para(m,y+61,w,'Every edit invalidates the previous measurements. Save a record before switching designs.',14,20)+12
 const records=[...work.events.map((v,i)=>({...v,idx:i})),...work.attempts.map((v,i)=>({...v,idx:1000+i,text:(tasks[v.finding]||v.finding)+' · '+(Object.values(v.checks).length?Object.values(v.checks).filter(k=>k.pass).length+' of 4 signal checks passed':'No usable response')}))].sort((a,b)=>b.revision-a.revision||b.idx-a.idx)
 if(!records.length)records.push({revision:work.rev,text:'Ready for the first lead. No measurements recorded.'})
 if(work.history.length){
    const v=work.history.at(-1)
    g.panel(m,top,w,168)
    g.tag(m+20,top+20,v.accepted?'Verified in replay':'Recheck needed',v.accepted?C.green:C.bad,v.accepted?C.pale:C.warm)
    g.label(m+20,top+76,'Revision '+v.from+' → '+v.to,18,C.ink,550)
    g.para(m+20,top+104,w-40,'Repeated wiring, contact, identity, DC, step, magnitude and phase checks. '+(v.accepted?'The recorded fault cleared.':'A fault remains or fresh evidence is missing.'),14,20,C.quiet,3)
    top+=184
 }
 const inner=new Canvas(g.w)
 let pos=top+34
 for(let rec of records.slice(0,80)){
   inner.label(m+18,pos,'R'+rec.revision,13,C.green,500,'start',true)
   pos=inner.para(m+76,pos,w-96,rec.text,14,20,C.ink)
   if(rec!==records.at(-1))inner.line(m+18,pos,w+m-18,pos,C.line)
   pos+=28
 }
 g.panel(m,top,w,pos-top-18);g.add(inner.body)
 g.button(m,pos,w<400?132:168,42,'export','Save record','main','save')
 g.button(m+(w<400?140:180),pos,w<400?142:184,42,'nav:bench','Workbench','basic','back')
 return pos+44
}
function deviceView(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<840,side=n?w:Math.floor(w*.54),x=n?m:m+side+16,rw=n?w:w-side-16
 g.label(m,y+32,'Board connection',24,C.ink,600)
 const top=g.para(m,y+62,w,'Use the indicator and tag controller only. Keep the circuit unpowered. The measurement and supply switches remain locked.',14,20)+16
 const h=414
 g.panel(m,top,side,h)
 g.icon('usb',m+34,top+36,24,C.green);g.label(m+56,top+43,'BenchGuide C',19,C.ink,600)
 g.tag(m+20,top+70,s.live?'Tag input active':'Disconnected',s.live?C.green:C.quiet,s.live?C.pale:C.shade)
 const body=s.live?s.linkNote||'Waiting for three matching snapshots. Tag identity does not prove electrical contact.':'The light marks a socket. Check the adapter label against the tag ID. A station record needs matching optical and electrical evidence.'
 g.para(m+20,top+128,side-40,body,15,22,C.ink)
 g.button(m+20,top+237,side-40,44,s.live?'disconnect':'connect',s.live?'Disconnect guide':'Choose serial port','main','usb')
 g.button(m+20,top+292,side-40,44,s.live?'cancel':'tour:start',s.live?'Back to workbench':'Watch a sensor replay','basic')
 if(!s.live)g.button(m+20,top+347,side-40,44,'follow','Follow station file','basic','scope')
 else g.label(m+20,top+375,s.fileMonitor?'Read-only file stream':'Read-only sensing and LED cues',13,C.quiet)
 const b=n?top+h+16:top
 g.panel(x,b,rw,h)
 g.label(x+20,b+33,'What can I trust?',17,C.ink,600)
 let py=b+67
 const notes=[['Location','Three readings suggest an ID. Match the printed label separately.'],['Contact','A separate Kelvin reading checks the electrical connection.'],['Value','Use a verified part marking or a calibrated impedance sweep.'],['Power','All physical test outputs remain disabled.']]
 for(const [k,v] of notes){
   g.label(x+20,py,k,14,C.green,600)
   py=g.para(x+20,py+20,rw-40,v,14,18)+23
 }
 const next=b+h+16
 g.panel(m,next,w,96+Math.ceil(s.w.inventory.length/(n?2:4))*36)
 g.label(m+20,next+32,'Lead adapter assignments',16,C.ink,600)
 g.label(m+20,next+56,w<420?'Tags identify leads. Values need a test.':'Tag resistance is separate from the component value.',13,C.quiet)
 const cols=n?2:4
 s.w.inventory.forEach((p,i)=>{
   let str=p.id+'  '+p.ref+'.'+p.pin+'   '+(codes[p.id-1]?si(codes[p.id-1],'Ω'):'Manual')
   g.label(m+20+(i%cols)*(w-40)/cols,next+90+Math.floor(i/cols)*36,ellipsis(str,(w-40)/cols-9,12),12,C.ink,500,'start',true)
 })
 return next+96+Math.ceil(s.w.inventory.length/cols)*36
}
function renderScreen(s,width,sim=false){
 const g=new Canvas(Math.min(1520,Math.max(320,Math.round(width))))
 s.margin=g.w>=1100?Math.round(g.w/32):g.w>=740?24:12
 let y=header(g,s)
 if(['bench','inspect','repair'].includes(s.page))y=projectRow(g,s,y)
 else y+=12
 if(s.alert){
    const iw=g.w-2*s.margin,ph=32+wrap(s.alert,iw-88,14).length*20
    g.rect(s.margin,y,iw,ph,C.warm,12)
    g.icon('warning',s.margin+22,y+24,18,C.amber)
    g.para(s.margin+42,y+26,iw-84,s.alert,14,20,C.amber)
    g.button(g.w-s.margin-40,y+7,32,32,'dismiss','','link','close')
    y+=ph+12
 }
 let end
 switch(s.page){
 case 'lesson':end=lesson(g,s,y);break
 case 'tour':end=tourView(g,s,y);break
 case 'tester':end=tester(g,s,y);break
 case 'import':end=importView(g,s,y);break
 case 'tune':end=tuner(g,s,y);break
 case 'projects':case 'examples':case 'level':end=choiceView(g,s,y,s.page);break
 case 'history':end=logView(g,s,y);break
 case 'device':end=deviceView(g,s,y);break
 default:end=benchView(g,s,y)
 }
 g.icon('lock',s.margin+8,end+27,16,C.quiet)
 let foot='Physical outputs locked. '+(s.live?(s.fileMonitor?'Station readings are unverified.':'Tag data only.'):s.w.readOnly?'Imported evidence is unverified.':'Practice readings are simulated.')
 const height=g.para(s.margin+22,end+31,g.w-2*s.margin-22,foot,12,18,C.quiet)+12
 return {svg:g.svg(height,sim),w:g.w,h:height,buttons:g.buttons,fields:g.fields,texts:g.texts}
}
