function projectsPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<720,cols=w<642?1:w<1070?2:3,cw=(w-(cols-1)*14)/cols
 let t=sectionTitle(g,s,m,y,w,'Projects','Begin with a signal goal, draw your own circuit or explore a working model. Save your current design before switching.',true)
 const topButtons=[['go:goals','Design from a goal','tune'],['draw-new','Blank drawing','new'],['go:import','Import circuit','upload']]
 const tb=n?w:Math.min(217,(w-20)/3)
 topButtons.forEach(([id,k,ico],i)=>act(g,m+(n?0:i*(tb+10)),t+(n?i*52:0),tb,43,id,k,i?'normal':'primary',ico))
 t+=n?174:64
 if(s.recent.length){
    g.label(m,t+21,'Recently open',17,D.ink,550)
    g.label(m+w,t+21,'This session',13,D.quiet,400,'end')
    t+=37
    s.recent.forEach(({data},i)=>act(g,m+(i%cols)*(cw+14),t+Math.floor(i/cols)*47,cw,39,'recent:'+i,data.title+' · r'+data.revision,'mint','history'))
    t+=Math.ceil(s.recent.length/cols)*47+17
    g.label(m,t+16,'Example circuits',17,D.ink,550);t+=32
 }
 KITLIST.forEach(([id,name,about,category],i)=>{
   const x=m+i%cols*(cw+14),b=t+Math.floor(i/cols)*192
   card(g,x,b,cw,178)
   const item=projectD(id),comp=item.d.parts.filter(p=>p.kind!=='V')
   const p=comp.find(p=>p.kind==='L')||comp.find(p=>p.kind==='E')||comp.find(p=>p.kind==='C')||comp[0]
   partArt(g,p,x+41,b+36,.61)
   g.label(x+86,b+40,category,13,D.accent,500)
   g.icon('arrowup',x+cw-25,b+31,17,D.quiet)
   g.label(x+20,b+84,name,18,D.ink,600)
   g.para(x+20,b+112,cw-39,about,14,20,D.quiet,3)
   g.hit(x,b,cw,178,'kit:'+id,'Open '+name+' · '+about)
 })
 return t+Math.ceil(KITLIST.length/cols)*192
}
function importPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<895,left=n?w:Math.round(.59*w),x=n?m:m+left+16,rw=n?w:w-left-16
 const t=sectionTitle(g,s,m,y,w,'Open a circuit or project','Pick a local file or paste a design. Reading and simulation happen on this device.',true)
 const iw=left-36,a=m+18
 card(g,m,t,left,488)
 act(g,a,t+17,128,38,'file-open','Choose file','normal','upload')
 act(g,m+left-142,t+17,124,38,'sample','Use example','link')
 g.label(a,t+86,ellipsis(s.filename||'Circuit, workspace or observation file',iw,13),13,D.quiet,500)
 fieldD(g,a,t+102,iw,196,'source','Circuit, workspace or observation text',s.draft??'','textarea')
 g.label(a,t+331,'Output node (optional)',13,D.quiet,500)
 fieldD(g,a,t+343,iw,42,'out','Output node',s.out)
 act(g,a,t+417,iw,47,'import','Check and open','primary','','arrow')
 const b=n?t+504:t
 card(g,x,b,rw,488)
 const info=[
   ['SPICE & LTspice','R, L, C, DC voltage and ideal E. Import a linear deck or an .asc with supported symbols. AC-only inputs are practice models.'],
   ['KiCad & CircuitJS','Export KiCad XML or S-expression netlists. Simple CircuitJS text drawings also work. Unresolved models are flagged.'],
   ['BenchGuide records','Open a D workspace, observation file, impedance sweep or digital VCD recording. Stored passes are checked again.']
 ]
 let top=b+36
 for(let [title,body] of info){
   g.label(x+18,top,title,16,D.ink,550)
   top=g.para(x+18,top+25,rw-36,body,14,19,D.quiet,5)+27
 }
 return b+488
}
function historyPage(g,s,y){
 const m=s.margin,w=g.w-2*m,q=s.w
 let t=sectionTitle(g,s,m,y,w,'Project history','Every placement, correction and measurement belongs to a build revision. Rechecking is required after an edit.',true)
 const stack=w<505
 act(g,m,t,stack?w:228,42,'go:notebook','Lab notebook','primary','book')
 act(g,stack?m:m+238,stack?t+50:t,stack?w:230,42,'file:paper','Export HTML report','normal','save')
 t+=stack?112:62
 if(q.history.length){
   q.history.slice().reverse().slice(0,6).forEach(v=>{
      const ht=w<480?186:155
      card(g,m,t,w,ht)
      pill(g,m+18,t+17,v.accepted?'Verified in record':'Recheck needed',v.accepted?D.accent:D.red,v.accepted?D.mint:D.sand)
      g.label(m+w-18,t+34,'Rev '+v.from+' → '+v.to,13,D.quiet,500,'end')
      const title=(gatesD[v.before]||v.before)+'  →  '+(gatesD[v.after]||v.after)
      g.para(m+18,t+72,w-36,title,17,22,D.ink,2,600)
      g.para(m+18,t+(w<480?125:107),w-36,v.accepted?'Contacts, values, wiring, DC, transient, gain and phase were checked again.':'An earlier fault remains or another required check is incomplete.',14,19,D.quiet,3)
      t+=ht+13
   })
 }
 const log=[...q.events,...q.attempts.map(v=>({revision:v.revision,text:gatesD[v.finding]+'    /    '+Object.values(v.checks).filter(q=>q.pass).length+' of 4 signal checks passed'}))]
 log.sort((a,b)=>a.revision-b.revision).reverse()
 let top=t
 for(let evt of log.slice(0,30)){
   const ht=24+wrap(evt.text,w-122,14).length*20
   g.label(m+3,top+23,'Rev '+evt.revision,13,D.accent,550,'start',true)
   g.para(m+84,top+23,w-112,evt.text,14,20,D.ink,4)
   top+=ht;divider(g,m,top,w)
 }
 if(!log.length)top=g.para(m,t+31,w,'Your first placement or test will appear here. Load a fault to try a repair.',16,22,D.quiet)+18
 act(g,m,top+19,Math.min(w,234),42,'go:cases','Practice a repair','primary','wrench')
 return top+62
}
const commandList=[
 ['first-start','First lab · guided build','book'],['go:studio','Circuit studio','studio'],['go:goals','Design from a goal','tune'],['go:projects','Project library','folder'],['draw-new','Blank schematic','new'],
 ['go:editor','Edit netlist','edit'],['go:parts','Parts and leads','layers'],['go:probes','Signal explorer','probe'],['go:lab','Signal lab and sweeps','scope'],['go:spec','Design checks','checkD'],
 ['go:logic','Logic analyzer · VCD','clock'],['go:systems','Feedback lab','branch'],['go:optimize','Tune a filter','graph'],['go:program','Controller lab','code'],['go:build','3D assembly','cube'],
 ['go:test','Test and diagnose','probe'],['go:cases','Fault practice','wrench'],['go:challenge','Mystery diagnosis','book'],
 ['go:markings','Read a part marking','layers'],['go:sweep','Part tester','tester'],['go:loading','Probe loading','graph'],['go:camera','Optical monitor','camera'],
 ['go:hardware','Hardware and costs','usb'],['go:learn','Learn electronics','book'],['go:tour','Watch a repair','play'],
 ['go:station','Station monitor','usb'],['go:recordings','Measurement replay','clock'],['match-demo','Match unlabelled parts','branch'],['go:history','Project history','history'],['go:access','Text and keyboard view','book'],
 ['go:notebook','Lab notebook · compare runs','book'],['file:paper','Export printable HTML report','save'],['file:report','Export Markdown notebook','save'],['file:netlist','Export SPICE','save'],['save','Save project','save'],['go:import','Open a file','upload']
]
function commandPage(g,s,y){
 const m=s.margin,w=g.w-2*m,cols=w<685?1:w<1100?2:3
 let t=sectionTitle(g,s,m,y,w,'Find a tool','Use ⌘K or Ctrl K anywhere. Press Escape to return.',true)
 fieldD(g,m,t,w,44,'search','Search commands',s.search||'')
 t+=59
 const results=commandList.filter(r=>r[1].toLowerCase().includes((s.search||'').toLowerCase()))
 if(!results.length)return g.para(m,t+22,w,'No matching tool. Try “scope”, “signal” or “test”.',15,21)
 const bw=(w-(cols-1)*10)/cols
 results.forEach(([id,label,icon],i)=>act(g,m+(i%cols)*(bw+10),t+Math.floor(i/cols)*50,bw,41,id,label,'normal',icon))
 return t+Math.ceil(results.length/cols)*50
}
