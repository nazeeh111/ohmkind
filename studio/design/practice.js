// The same independent placement, observation and repair reducers that power
// the full bench. A fault exercise always gets its own practice copy.
function practiceState(u){
 const f=product(u),lab=practiceF(f),l=currentE(lab)
 const drill=u.exercise?challengeF(f):null
 const board=drill?.s||l.s,w=board.w
 const facts=benchFactsE(w),lead=drill?.lead||w.selected
 const site=w.placed[lead]||w.plan.map[lead]
 const key=k=>k[0]==='V'?(k.endsWith('1')?'Input +':'Return'):k[0]+(f.lane+1)+'.'+k.split('.')[1]
 const l0=f.d.lanes[f.lane]
 const names={'R1.1':'Resistor · input','R1.2':'Resistor · output',
    'C1.1':l0.polar?'Capacitor · positive':'Capacitor · signal','C1.2':l0.polar?'Capacitor · striped negative':'Capacitor · return',
    'V1.1':'Source marker · signal','V1.2':'Source marker · return'}
 return {f,l,lab,board,w,drill,lead,site,facts,key,names}
}
function goPractice(u){
 const f=product(u)
 showView(u,'breadboard')
 u.exercise=false
 const {w,board}=practiceState(u)
 if(!w.conflict&&!board.probes&&pending(w).length){
    const cue=cueBG(f)
    if(!w.placed[cue.local])w.selected=cue.local
 }
}
function practiceOp(u,cmd){
 const {f,w,lab,l,board,lead,drill,facts}=practiceState(u)
 const [op,id]=cmd.split(':')
 u.running=false
 if(op==='lane'){
    setCardPartF(f,'R'+(Number(id)+1));u.exercise=false;goPractice(u);return
 }
 if(op==='practice-file'){
    if(drill){
       const trace=trailF(f,drill)
       return {file:{body:JSON.stringify(trace,null,2)+'\n',mime:'application/json',filename:'benchguide-simulation-'+refLetter(f.lane)+'-r'+f.rev+'.json'}}
    }
    requireBG(facts.current&&facts.netlist,'Inspect this layout first.')
    return {file:{body:facts.netlist,mime:'text/plain',filename:'benchguide-simulated-'+refLetter(f.lane)+'-r'+w.rev+'.cir'}}
 }
 if(op==='puzzle'){
    u.modal=''
    if(id==='leave'){u.exercise=false;return}
    if(id==='resume'){requireBG(challengeF(f),'Choose a practice case.');u.exercise=true;return}
    challengeNewF(f,id);u.exercise=true
    return
 }
 if(op==='drill'){
    requireBG(drill,'Open a repair exercise first.')
    if(id==='signal')requireBG(facts.signals,'Signal tests are unavailable until the connections are resolved.')
    const previous=f.page
    try{
       f.page='debug'
       if(id==='find')challengeActionF(u.s,'f-find')
       else if(id==='again')challengeActionF(u.s,'e-recheck')
       else if(id.startsWith('fix-'))challengeActionF(u.s,'e-fix:'+id.slice(4))
       else challengeActionF(u.s,'e-reveal:'+id)
    }finally{f.page=previous}
    return
 }
 requireBG(!drill,'Return to the original circuit before changing its leads.')
 const commands={place:'place',correct:'correct',remove:'remove',undo:'undo',probes:'probes',inspect:'inspect',assemble:'assemble',layout:'layout'}
 const before=w.rev,keys=pinsOf(activePart(w))
 if(op==='lead'||op==='socket'){
    requireBG(!board.probes,'Hide the probe positions before moving a lead.')
    boardActionE(lab,(op==='lead'?'pin:':'hole:')+id)
 }else{
    requireBG(op==='bench'&&Object.hasOwn(commands,id),'Choose a practice action.')
    boardActionE(lab,'e-board:'+commands[id])
 }
 if(before!==w.rev){
    u.check=null
    if(!w.conflict&&w.placed[lead]&&(op==='socket'||id==='place'||id==='correct')){
       continuePartBG({l,w,lead,keys})
    }
 }
 if(!w.conflict){
    const ref=w.selected[0]==='V'?'J'+(f.lane*2+1):w.selected[0]+(f.lane+1)
    setCardPartF(f,ref)
 }
}
function boardDisplay(u,ctx){
 const {f,w,board,site,key,drill,lead}=ctx
 const show=drill?drill.stage==='found'||drill.stage==='edited':!board.probes
 const lit=board.probes?board.probeSites:[]
 const occupied=Object.fromEntries(Object.entries(w.placed).map(([k,v])=>[v,k]))
 const x=c=>76+(c-1)*51,y=r=>75+r*46,W=715,H=328
 const at=hole=>[x(parseInt(hole.slice(1))),y('ABCDE'.indexOf(hole[0]))]
 const g=new Canvas(W),mat=materialsBG(g)
 g.add('<defs><linearGradient id="bg-resin" x1="0" y1="0" x2=".15" y2="1"><stop stop-color="#fbf8ed"/><stop offset=".54" stop-color="#e5e4db"/><stop offset="1" stop-color="#cfd5d3"/></linearGradient><linearGradient id="bg-strip" x2="0" y2="1"><stop stop-color="#cccfc9"/><stop offset="1" stop-color="#e8e9df"/></linearGradient></defs>')
 g.rect(11,22,693,300,'#070a0edb',20)
 g.rect(11,16,693,294,'#6b787a',16,'#222b30',2)
 g.rect(11,12,693,291,'url(#bg-resin)',15,'#fffff7',1.2)
 for(let row=0;row<5;row++)for(const p of [32,682])g.mid(p,y(row),'ABCDE'[row],14,'#596972',650,true)
 let hits=''
 for(let c=1;c<=12;c++){
    const hot=show&&column(site)===c,probe=lit.findIndex(h=>column(h)===c)
    const col=probe>=0?[orange,green,'#9cb6ee'][probe]:hot?(drill||w.conflict?'#f29779':'#7de5bf'):null
    g.mid(x(c),36,c,15,hot?'#00795b':'#596972',650,true)
    g.rect(x(c)-20,52,40,229,col||'url(#bg-strip)',9,col?'#5b8b84':'#c0c6c4',1)
    g.line(x(c),75,x(c),259,col?'#316c6c66':'#8e9c9d73',4.2)
    for(let r=0;r<5;r++){
       const hole='ABCDE'[r]+c,k=occupied[hole],p=lit.indexOf(hole),now=site===hole&&show
       const cx=x(c),cy=y(r)
       g.rect(cx-12,cy-12,24,25,'#fcfdf5',5)
       g.rect(cx-12,cy-13,24,25,'#8e9a9b',5)
       g.rect(cx-10,cy-10,20,21,'#4c575b',4)
       g.rect(cx-7,cy-7,14,15,'#161e23',3)
       if(k){
          g.circle(cx,cy,5.3,k[0]==='V'?k==='V1.1'?'#eb5845':'#212934':mat.aluminium,'#f7f7eb',1)
          if(k[0]==='V')g.mid(cx,cy,k==='V1.1'?'+':'−',13,'#ffffff',680)
       }
       if(p>=0){
          g.circle(cx,cy,14,'#102338',col,3);g.mid(cx,cy,['IN','OUT','0'][p],10.5,col,620,true)
       }
       if(now){
          g.circle(cx,cy,18,'none',drill||w.conflict?'#b73723':'#00654e',3.6)
          if(!k&&!drill)g.circle(cx,cy,5,green)
       }
       const label=hole+(k?' holds '+key(k):', place '+key(lead))+(now?', selected lead':'')
       if(!board.probes&&!drill)hits+=`<button type="button" data-do="socket:${hole}" data-grid="${hole}" aria-label="${quote(label)}" title="${quote(label)}" tabindex="${site===hole?0:-1}" style="left:${(cx-24)/W*100}%;top:${(cy-22)/H*100}%;width:${48/W*100}%;height:${44/H*100}%"></button>`
    }
 }
 for(const id of ['R1','C1']){
    const one=w.placed[id+'.1'],two=w.placed[id+'.2']
    if(!(one&&two))continue
    const [x0,y0]=at(one),[x1,y1]=at(two),midX=(x0+x1)/2,midY=(y0+y1)/2
    const degrees=Math.atan2(y1-y0,x1-x0)*180/Math.PI,length=Math.hypot(x1-x0,y1-y0)
    g.line(x0,y0+3,x1,y1+3,'#36404a49',7)
    g.line(x0,y0,x1,y1,'#485663',5.2);g.line(x0,y0-1,x1,y1-1,'#ecf5f9',2.2)
    if(id==='R1')resistorBG(g,midX,midY,degrees,Math.min(length*.93,108),23,f.d.lanes[f.lane].r,mat)
    else{
       g.add(`<g transform="translate(${midX} ${midY}) rotate(${degrees})">`)
       const polar=f.d.lanes[f.lane].polar
       g.rect(-24,-13,49,29,'#1126304d',8)
       g.rect(-24,-15,48,28,polar?mat.can:mat.ceramic,7,'#273643',1.2)
       if(polar){
          g.rect(11,-14,8,26,'#b3c6d2',1)
          g.mid(15,-1,'−',13,'#23313a',750,true);g.mid(-16,-1,'+',12,'#ffffff',650,true)
       }
       endE(g)
    }
 }
 if(show){
    const [cx,cy]=at(site)
    g.circle(cx,cy,17,'none',drill||w.conflict?'#bd4933':'#00664d',2.1)
 }
 g.mid(358,289,'B E N C H G U I D E    /    1 2   S T R I P S',9,'#718083',620,true)
 return `<div class="dg-strip"><div class="dg-plan">${stage(g,W,H,'strip')}${hits}</div></div>`
}
function reportPanel(ctx){
 const {f,drill,w,facts,key}=ctx
 if(!facts.current)return ''
 const checks=w.report.checks||{}
 const tags=[['dc','DC'],['step','Step'],['db','Gain'],['phase','Phase']].filter(([name])=>checks[name]).map(([name,label])=>
    `<span class="${checks[name].pass?'':'dg-miss'}">${icon(checks[name].pass?'check':'x',14)}${label}</span>`).join('')
 const valves=Object.entries(w.report.graph.status).map(([id,p])=>[key(id)+' · '+(w.placed[id]||'missing'),p.r==null?p.state:p.r.toFixed(2)+' Ω · '+p.state])
 return `<div class="dg-observation"><div class="dg-between"><strong>Simulated scan · r${w.rev}</strong><div class="dg-tags">${tags}</div></div>
 ${pairs([['Occupied holes',facts.occupied+' / '+facts.n],['Good contacts',facts.good+' / '+facts.n],['Identified parts',facts.identities+' / '+facts.expected],['Connectivity',facts.matched?'Matches':'Unconfirmed']])}
 <details><summary>Lead readings & reconstructed circuit</summary>
 ${pairs(valves)}${facts.netlist?`<pre>${esc(facts.netlist)}</pre>`:''}
 ${f.lane===1?'<small>The separate input B fixture calls R2 and C2 by the local names R1 and C1.</small>':''}</details>
 ${drill||!facts.netlist?'':btn('practice-file','Save simulated SPICE','save','dg-out')}
 </div>`
}
function faultPanel(ctx){
 const {drill:q,w,key,f}=ctx,l=q.lead,hole=q.hole
 const title=mysteriesE.find(v=>v[0]===q.name)
 const complete=q.stage==='done'
 let note='',buttons='',heading=title[1]
 if(q.stage==='look'){
    note=q.last?cluesE(w)[q.last]:title[2]
    buttons=btn('drill:look','Look at holes','grid','dg-out')+btn('drill:contact','Check contact','aperture','dg-out')+btn('drill:wiring','Trace wiring','wire','dg-out')+btn('drill:signal','Compare signals','graph','dg-out',!ctx.facts.signals)+btn('drill:find','Suggest a check','help','dg-light')
 }else if(q.stage==='found'){
    const [what,why,fix]=explanationD(w)
    const local=text=>text.replace(/\b([RC])1\b/g,(_,c)=>c+(f.lane+1))
    heading=local(what)
    note=local(why)
    const selectable=['capacitance','identity'].includes(w.report.finding)
    buttons=selectable?[.1,1,10].map(n=>btn('drill:fix-'+n,'Try '+fmtCF(f.d.lanes[f.lane].c*n),'cap','dg-out')).join(''):btn('drill:fix-apply',local(fix),'repair','dg-primary')
 }else if(q.stage==='edited'){
    heading='The repair changed the circuit.'
    note='The earlier readings have expired. Repeat the failed checks and the full functional test.'
    buttons=btn('drill:again','Retest repair','graph','dg-primary')
 }else{
    heading=q.checks?.passed?'Repair verified in simulation':'Circuit repaired. Review controller timing.'
    note=key(l)+' at '+hole+' · revisions '+w.trace.from+' to '+w.trace.to+'. The new scan checks connectivity, identity, DC, transient response, gain and phase.'
    buttons=btn('practice-file','Save repair trace','save','dg-out')+btn('puzzles','Another case','grid','dg-out')
 }
 return `<section class="dg-instruct"><div class="dg-between"><h3>${esc(heading)}</h3>${btn('puzzle:leave','Back to assembly','left','dg-light')}</div><p>${esc(note)}</p>
 <div class="dg-actions">${buttons}</div></section>${complete||q.stage==='found'?reportPanel(ctx):''}`
}
function buildPanel(ctx){
 const {f,w,site,board,names,key,lead,facts}=ctx
 const done=!pending(w).length,filled=w.placed[lead],complete=done&&!w.conflict
 const title=w.conflict?'Check '+key(lead)+' at '+site:board.probes?'Three free probe holes':filled?key(lead)+' is in '+site:'Place '+key(lead)+' in '+site
 const body=board.probes?['Input','Output','Return'].map((v,i)=>v+' '+board.probeSites[i]).join(' · '):
    w.conflict?w.conflict.why:names[lead]+'. '+(filled?'Select another lead, or choose an empty hole to move this one.':'The five holes in a column share a strip. An equivalent empty hole works too.')
 const tools=w.conflict?btn('bench:correct','Use suggestion','repair','dg-primary'):
   complete?btn('bench:inspect',facts.current?'Checked':'Simulate scan','aperture','dg-primary',facts.current)+btn('bench:probes',board.probes?'Hide probes':'Probe cues','pin','dg-out'):
   btn('bench:place','Place in '+site,'plus','dg-primary',!!filled)+btn('bench:assemble','Fill remaining','grid','dg-out')
 return `<section class="dg-instruct"><h3>${esc(title)}</h3><p>${esc(body)}</p>
  <div class="dg-actions">${tools}${!board.probes?mini('bench:remove','minus','Remove selected lead','dg-out',!filled)+mini('bench:undo','undo','Undo placement','dg-out',!w.undo.length):''}</div></section>
 <div class="dg-pins">${w.plan.keys.map(k=>`<button type="button" class="${on(k===lead)}" data-do="lead:${k}" ${board.probes?'disabled':''}><b>${esc(key(k))}</b> <em>${w.placed[k]?'✓ ':''}${esc(w.placed[k]||w.plan.map[k])}</em></button>`).join('')}</div>
 ${reportPanel(ctx)}`
}
function practicePage(u){
 const ctx=practiceState(u),{f,w,drill}=ctx
 const lanes=f.d.lanes.map((l,i)=>btn('lane:'+i,refLetter(i)+' · '+inputsF[l.id].short,'',on(f.lane===i))).join('')
 return `<div class="dg-assembly" data-scroll="practice"><div class="dg-between dg-buildhead">
 <div class="dg-seg">${lanes}</div>${drill?'<b>Repair exercise · copy</b>':'<b>'+Object.keys(w.placed).length+' / 6 leads</b>'}
 ${btn('puzzles','Try a fault','repair','dg-out')}
 </div>${boardDisplay(u,ctx)}
 <div class="dg-buildcontent">${drill?faultPanel(ctx):buildPanel(ctx)}
 <div class="dg-between"><small>${drill?'Practice copy. Original placements stay unchanged.':'Virtual markers only. No physical power or contact check.'}</small>${btn('classic-practice','3D workbench','box','dg-light')}</div>
 </div></div>`
}
function cases(u){
 const {f,l}=practiceState(u),current=challengeF(f)
 const list=mysteryListE(l).map(([k,name,detail])=>[name,'puzzle:'+k,'repair',detail])
 return `<p>Try a simulated fault on a copy of input ${refLetter(f.lane)}. Use the observations to choose a repair. Recheck it on a fresh reading.</p>
 ${current?btn('puzzle:resume','Resume '+mysteriesE.find(t=>t[0]===current.name)[1],'right','dg-out'):''}
 ${toolList(list)}`
}
