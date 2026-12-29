const drawers={
 parallel:'One trace, two circuits',captureMap:'Capture map',decision:'Follow the signal',eventView:'Logic analyzer',experiment:'Compare component values',lights:'Hole indicators',loading:'Probe loading',start:'Start here',monitor:'Station monitor',sketch:'Draw a circuit',
 tests:'Saved tests',circuits:'Circuit bench',labfiles:'Bench files',project:'Your project',new:'What would you like to build?',tools:'All tools',history:'Revision history',commands:'Using BenchGuide',
 open:'Open a project or circuit',code:'Controller source',inputs:'Try the sensors',reviewFile:'Review this import',save:'Save your work',
 views:'Choose a board view',sequence:'Draw a signal',shifts:'Vary sensor timing',signals:'Input signals',patch:'Restart wiring?',puzzles:'Diagnose a fault',learn:'Find a part'
}
function toolList(list){
 return `<div class="dg-tool-list">${list.map(([name,id,sym,detail])=>`<button type="button" data-do="${quote(id)}"><span class="dg-badge">${icon(sym,19)}</span><span><b>${esc(name)}</b>${detail?'<small>'+esc(detail)+'</small>':''}</span>${icon('next',14)}</button>`).join('')}</div>`
}
function catalog(u){
 return toolList([
 ['Project brief','page:Brief','log','Change inputs and outputs'],
 ['Parts & cost','page:Parts','tag','Estimate a batch'],
 ['Try a component value','try-value','tune','Predict the effect on the selected sensor input'],
 ['Draw a circuit','sketch','edit','Create a passive schematic, then build it'],
 ['Schematic','page:Schematic','patch','Follow each connection'],
 ['PCB layout','view:copper','board','Move parts and reroute'],
 ['3D assembly','view:exploded','box','Inspect the layer stack'],
 ['Virtual wiring','view:wires','wire','Connect the signal pairs'],
 ['Breadboard','practice','grid','Place the selected part'],
 ['Case study','view:case','shell','Check the enclosure'],
 ['Controller','code','code','Read the generated C++'],
 ['Follow the signal','follow:open','tree','See why the controller turns on or off'],
 ['Logic analyzer','events:project','graph','Compare digital edges, open VCD or inspect serial data'],
 ['Signal trace','page:Simulate','graph','Change or replay the input'],
 ['Review & export','page:Release','check','Check the draft and save files'],
 ['Find a part','learn','aperture','Practice on your board']
 ])+line('Measure and repair')+toolList([
 ['Bench & AD2','lab:launch','graph','Trace contact, connectivity and signals'],
 ['One trace, two circuits','split:example','patch','Try two explanations for a slow signal'],
 ['Station monitor','monitor','aperture','Follow a local board survey or replay an edit'],
 ['Circuit examples','lab:drawer','folder','Try a design or a repair replay'],
 ['Instrument workbench','classic:lab','tune','Advanced tools and file formats'],
 ['Review evidence','classic:records','log','Inspect separate observations'],
 ['Find a fault','classic:debug','repair','Diagnose and verify repairs'],
 ['Probe loading','probe:open:project','aperture','Compare a circuit with and without the receiver'],
 ['High-impedance study','probe:open:receiver','graph','Explore hidden phase errors and channel skew'],
 ['Probe lab','classic:probe','aperture','Signal and load comparisons'],
 ['Component tester','lab:tester','tune','Simulate resistance, capacitance and inductance'],
 ['Sweep examples','walk:tester','tune','Inspect recorded ratios and unknown paths'],
 ['Circuit import','open','folder','SPICE, ASC and KiCad'],
 ['Saved tests','tests','check','Replay your recordings on each new revision'],
 ['Sequence editor','sequence','graph','Make an input trace'],
 ['Teach by example','classic:teach','book','Specify desired outputs'],
 ['Filter choices','classic:stock','res','Match available parts'],
 ['What if?','classic:experiment','tune','Compare alternatives'],
 ['Review a proposal','classic:agent','log','Inspect local change files'],
 ['All instrument tools','classic:more','grid','Open the full workbench']
 ])
}
function gallery(u){
 return `<p>Try one or two inputs with a lamp, flag, fan or silent chime.</p>
 <div class="dg-inputline"><input aria-label="New project idea" placeholder="A lamp when a door opens in the dark" data-field="idea" value="${quote(u.idea||'')}" maxlength="200">${btn('make','Preview','right','dg-primary')}</div>
 ${btn('sketch','Draw a circuit','edit','dg-out')}
 ${line('Start from an example')}
 <div class="dg-gallery">${presetsF.map(([id,name,copy])=>{
    const d=presetF(id),q=pointNowF(makeWorkF(d))
    return `<button type="button" data-do="preset:${id}"><div class="dg-photo">${photograph(d,q,'gallery'+id)}</div><b>${esc(name)}</b><small>${esc(copy)}</small></button>`
 }).join('')}</div>`
}
function identity(u){
 const f=product(u)
 return toolList([['Start here','start','aperture','Try a guided project'],['New project','new','plus','Describe an idea or choose an example'],['Open file','open','folder','Design, circuit or signal'],['Save locally','save','save','Get a portable project file'],['Rename or edit','page:Brief','edit',f.d.name],['Review history','history','clock',f.past.length+' previous design edits'],['Classic workbench','classic:bench','grid','Original view and instrument tools']])+
   (u.older.length?line('Also open this session')+toolList(u.older.map((o,i)=>[o.f.d.name,'older:'+i,'board','Revision '+o.f.rev]).reverse()):'')+
   '<p class="dg-sub">This session lives in memory. Save a file before reloading. The last eight projects stay in the menu during this session.</p>'
}
function history(u){
 const f=product(u)
 return `<p>Changes belong to this design. Restoring a revision invalidates previous results.</p>${links([['Undo','undo','undo'],['Redo','redo','redo']],'dg-out')}
 ${section('Revision '+f.rev,`<p>${esc(sentenceF(f.d))}</p>`)}
 ${f.past.length?toolList(f.past.map((v,i)=>[v.why,'restore:'+i,'clock','Preview the design before this edit']).reverse()):'<p>No previous edits in this project.</p>'}`
}
function commands(u){
 return `<p>BenchGuide runs the circuits and parses requests on this device. The guide uses a small set of rules. Your prompts stay in this tab.</p>
 ${line('Try a request') }${links([['Why C1?','example:why'],['Move R1 right','example:move'],['Set R1 to 15k and wait 180 ms','example:value'],['How much does it cost?','example:budget'],['Shorten the layout','example:shorten']],'dg-chip')}
 ${section('Shortcuts',pairs([['Design stages','1 – 6'],['Run or pause','Space'],['Find a tool','⌘ / Ctrl + K'],['Save design','⌘ / Ctrl + S'],['Undo / redo','⌘ / Ctrl + Z / ⇧ Z'],['Toggle the guide','G'],['Close a dialog or cancel a wire','Esc'],['Canvas orbit or pan','Arrow keys'],['Zoom or fit','+ / − / Home']]))}
 ${btn('shortcuts',u.noKeys?'Enable single-key shortcuts':'Disable single-key shortcuts','keyboard','dg-out')}
 <small>Only for this tab. You can still use shortcuts with Ctrl or ⌘.</small>
 <p>On the board, drag to orbit or Shift-drag to pan. The mouse wheel zooms. In Copper, drag a part or use placement arrows in Inspect. Select two sockets in Wire to connect them.</p>
 ${btn('classic:help','Workbench guide','book','dg-out')}`
}
function importSummary(u){
 const q=u.imported
 if(q?.drawing)return `<h3>${esc(q.drawing.name)}</h3><p>${q.drawing.pieces.length} lines and components. The previous drawing will be available with Undo.</p>${btn('confirm-file','Open drawing','edit','dg-primary')}`
 if(q?.candidate){
    const w=q.candidate,d=w.d,info=benchFactsE(w)
    return `<h3>${esc(q.name)}</h3>
     ${pairs([['Source',d.format],['Parts',d.parts.length],['Networks',d.nets.length],['Planned holes',w.plan.keys.length],['Output',d.out||'Not selected'],['Plan',info.planned?'Equivalent':'Review needed']])}
     <p>${q.kind==='attach'?'This survey will be checked against the selected circuit and its earlier revisions.':w.waitingE?'A fresh survey is still required.':w.readOnly?(info.origin==='simulated'?'Simulated observation. The file contains practice readings for this revision.':'Imported record. The original instrument and calibration remain unverified.'):'Open a separate bench for this circuit. Placing a part does not verify contact.'}</p>
     <div class="im-values">${d.parts.map(p=>`<div><b>${esc(p.ref)}</b><span>${esc(partValue(p))}</span><small>${esc(p.nets.map(printableNet).join(' → '))}</small></div>`).join('')}</div>
     ${d.parts.some(p=>p.kind==='C'&&p.polar)?'<p class="dg-sub">The plan treats the first terminal of a polarized capacitor as positive. Plain SPICE values alone cannot verify the package or its markings.</p>':''}
     ${d.modelOnly?'<p class="dg-sub">An ideal controlled source has no physical package here. Use it in simulation only.</p>':''}
     <details><summary>Normalized SPICE</summary><pre>${esc(d.normalized)}</pre></details>
     <div class="dg-actions">${btn('confirm-file',q.kind==='attach'?'Attach survey':'Open circuit bench','right','dg-primary',!info.planned)}${btn('close','Cancel')}</div>`
 }
 const detail=q.project?sentenceF(q.project.f.d):q.kind==='csv'?q.driver.points.length+' rows. Values repeat between rows. '+(q.driver.want?'Includes a target.':'No requested output.'):'The workbench will parse the circuit or observation and show the review before adoption.'
 return `<h3>${esc(q.name)}</h3><p>${esc(detail)}</p>
 <p class="dg-sub">${q.project?'Opens a local copy. Previous checks and conversation do not transfer.':q.kind==='csv'?'Replaces the current input trace. Save the design first to keep both.':'This file stays on your device.'}</p>
 <div class="dg-actions">${btn('confirm-file',q.project?'Open project':q.kind==='csv'?'Load signal':'Open in workbench','right','dg-primary')}${btn('close','Cancel')}</div>`
}
function modalContent(u){
 const f=product(u)
 switch(u.modal){
    case 'lights':return lampPanel(u)
    case 'parallel':return splitPanel(u)
    case 'captureMap':return capturePanel(u)
    case 'decision':return decisionPanel(u)
    case 'eventView':return tracePane(u,u.eventView)
    case 'experiment':return experimentPanel(u)
    case 'loading':return probePanel(u)
    case 'monitor':return watchPanel(u)
    case 'sketch':return sketchView(u)
    case 'circuits':return labProjectList(u)
    case 'labfiles':return labFiles(assessedLab(currentLab(u)))
    case 'project':return identity(u)
    case 'new':return gallery(u)
    case 'history':return history(u)
    case 'commands':return commands(u)
    case 'puzzles':return cases(u)
    case 'tests':return savedTests(u)
    case 'sequence':return editSequence(u)
    case 'views':return toolList(views.map((k,i)=>[viewName(k),'view:'+k,['patch','board','tree','shell','box','wire','grid'][i]]))
    case 'shifts':return timingGrid(u)
    case 'signals':return signalMenu(u)
    case 'tools':return inp('search','Find a tool',u.search,'class="dg-search" type="search" placeholder="Find a tool…"')+'<p class="dg-sub dg-no-tools" hidden>No matching tool. Try “signal” or “board”.</p>'+catalog(u)
    case 'reviewFile':return importSummary(u)
    case 'code':return `<p>Simulated controller · 10 ms steps · ${esc(outputName(f.d))}. This is portable logic without a physical pin driver.</p>
     ${links([['Save controller.hpp','download:code','save'],['Inspect controller','classic:code','code'],['Review timing','page:Simulate','graph']],'dg-out')}
     <pre>${esc(hostF(f.d))}</pre>`
    case 'inputs':return `<p>Sensor voltages are normalized to 0–1 V. Only this simulation changes.</p>
    <div class="dg-photo">${photograph(f.d,pointNowF(f),'inputs')}</div>
    <div class="dg-device"><strong>${esc(outputStatus(f,pointNowF(f)))}</strong>
    ${btn('page:Simulate','See signal','graph','dg-out')}</div>${inputs(u)}`
    case 'learn':return `<p>Identify each component on the 3D card by selecting it. You can also use the project list.</p>${btn('start-lesson','Find the first part','aperture','dg-primary')}`
    case 'patch':return `<p>Remove every virtual cord and reconnect the board. You can undo this step.</p>${links([['Remove all cords','clear-now','wire'],['Cancel','close']],'dg-out')}`
    case 'save':return toolList([
      ['Save design','download:save','save','Project, input data, placements, wiring and prices'],
      ['Review package','page:Release','box','Run checks and export the draft files'],
      ['Download offline app','offline','bottom','The simulator without your project'],
      ['More formats','classic:files','folder','Project, SPICE, C++ and reports']
     ])+'<p class="dg-sub">Saved designs include the input trace and any project note. They exclude chat, attached observations, approvals and physical evidence. Keep evidence files separately.</p>'
    case 'open':return `<p>${u.lab?.attachment?'Select a converted survey with the same circuit, output and fixture. An old recording cannot verify an edit.':'Drop one local file here or select it from your device. Nothing is uploaded.'}</p>
     ${u.lab?.attachment?'':labeled('Output node for a circuit (optional)',inp('outNode','Output node',u.outNode||'','maxlength="48" placeholder="Auto-detect"'))}
     <div class="dg-file">${icon('folder',34)}${btn('file','Choose a file','','dg-primary')}<small>${u.lab?.attachment?'BenchGuide survey JSON':'Project or survey JSON · CSV · VCD · SPICE · LTspice ASC · KiCad netlist'}<br>Up to 8 MB</small></div>
     ${line('Paste a circuit or trace')}
     <textarea data-field="paste" aria-label="Circuit or trace" rows="5" spellcheck="false" placeholder="Paste SPICE, LTspice, VCD or CSV here">${esc(u.paste||'')}</textarea>
     <div class="dg-actions">${btn('review-text','Review text','right','dg-out')}${u.lab?.attachment?'':btn('classic:open','More import options','folder')}</div>`
    default:throw Error('Choose a tool from the menu.')
 }
}
function dialog(u){
 if(u.modal==='start')return `<div class="dg-scrim hs-screen"><section class="dg-modal hs-dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="dg-title">${studioHome(u)}</section></div>`
 const wide=['new','tools','code','sequence','monitor','loading'].includes(u.modal)
 return `<div class="dg-scrim"><section role="dialog" aria-modal="true" aria-labelledby="dg-title" class="dg-modal ${u.modal==='parallel'?'sp-dialog':u.modal==='captureMap'?'cq-dialog':u.modal==='shifts'?'tm-dialog':u.modal==='decision'?'ds-dialog':u.modal==='eventView'?'lg-dialog':u.modal==='monitor'?'dg-roomy wm-station':wide?'dg-roomy':u.modal==='sketch'?'sk-dialog':u.modal==='experiment'?'cp-dialog':''}">
 <div class="dg-bar"><h2 id="dg-title">${esc(drawers[u.modal])}</h2>${mini('close','x','Close dialog')}</div>
 <div class="dg-scroll" data-scroll="modal:${u.modal}">${modalContent(u)}</div>
 </section></div>`
}
