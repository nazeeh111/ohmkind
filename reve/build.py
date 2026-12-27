"""Attach the guided experiments to the pinned offline Studio. The Rev D application stays intact."""
import hashlib
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
studio = root / 'BenchGuide-D.html'
release_d = '83c5186c9c7c57c1ae525bdcff13e8e244ad1e7270a17bcbc435067545460ecf'
modules = 'models scene shell pins play moment targets explore workshop repair bench bench-view observed explain chronology records design paper store intake files state access window'.split()


def build():
    base = studio.read_bytes()
    if hashlib.sha256(base).hexdigest() != release_d:
        raise ValueError('Expected the packaged Rev D HTML. Check the input before changing the Studio integration.')
    doc = base.decode()

    def patch(key, new):
        nonlocal doc
        if doc.count(key) != 1:
            raise ValueError('Non-unique Studio integration point ' + key)
        doc = doc.replace(key, new)

    def hook(signature, line):
        patch(signature, signature + '\n ' + line)

    patch('BenchGuide · Circuit studio</title>', 'Night light · BenchGuide</title>')
    patch('</style></head>\n<body><a', (here / 'app/window.css').read_text() + '\n</style></head>\n<body><a')
    # The same orientation proof governs Studio labels, printed exports and guide cues.
    begin = doc.index('function probePoints(w){')
    end = doc.index('function guideSites(s){',begin)
    doc = doc[:begin] + doc[end:]
    patch("if(large&&flavor!=='hardware'){",
          "if(large&&s.probes&&flavor!=='hardware')probeLabelsE(g,s.probeSites,v,x,y,w,h)\n else if(large&&flavor!=='hardware'){")
    patch("ellipsis(printableNet(p.nets[i]),62,12)","ellipsis(printableNet(netAtE(s.w,key)),62,12)")
    patch("pinRole(p,i)+'   '+printableNet(p.nets[i])", "pinRole(p,i)+'   '+printableNet(netAtE(s.w,k))")
    patch("printableNet(p.nets[j]),q.plan.map[k]","printableNet(netAtE(q,k)),q.plan.map[k]")
    patch("printableNet(p.nets[j]),(camera?", "printableNet(netAtE(q,k,(camera?s.camera?.plan||q.plan:q.plan).map)),(camera?")
    patch("p.nets.map(n=>n.replace(/^[+=-]/","pinsOf(p).map(k=>netAtE(w,k)).map(n=>n.replace(/^[+=-]/")
    # All project switch paths use the same time, identity and freshness gates.
    hook('function enter(s,w,kit=null,keepBook=false){',
         'if(s.e&&w.readOnly){const candidate={w};checkProjectFloorE(s,candidate);w=candidate.w}')
    hook('const change=stationStep(m,JSON.parse(text),received)','if(change)stationReviewE(s,m)')
    patch('s.station=m;m.demo=index','stationReviewE(s,m);s.station=m;m.demo=index')
    patch('cap.blockTimes.length===10&&cap.blockTimes.every', 'cap.blockTimes.length===10&&feasibleTimesE([cap])&&cap.blockTimes.every')
    hook('if(cap.blockTimes||prev.blockTimes){','checkBlockHistoryE(history,raw)')
    patch("lines.push(ref+' '+ns.join(' ')+' '+p.value.toExponential(12))",
          "lines.push(ref+' '+ns.join(' ')+' '+p.value.toExponential(12)+(p.kind==='C'&&capHintE(w,id)===false?' ; nonpolar':''))")
    patch("'* Return is the independently reported negative supply terminal.'",
          "'* Return is the independently reported negative supply terminal.', '* Capacitor type follows the record where supplied, otherwise the declared model. Check physical polarity independently.'")
    # Bind the entire set of saved acquisitions, and preserve an edit across
    # project/Studio swaps. Rev D import remains available for historical files.
    patch("function exportD(s){","function exportD(s){return s.w.waitingE?pendingDataE(s):reviewCopyE(dataProjectE(s))}\nfunction dataProjectE(s){")
    hook("function restoreD(data){","if(data?.format==='BenchGuide-E-pending-1')return pendingProjectE(data)\n checkCopyE(data)")
    patch("if(obj.format==='BenchGuide-D-1'){","if(obj.format==='BenchGuide-D-1'||obj.format==='BenchGuide-E-pending-1'){")
    hook("const result=restoreD(obj)","checkProjectFloorE(s,result)")
    hook("const next=restoreD(s.recent[+v].data)","checkProjectFloorE(s,next)")
    hook("const d=parseBench(obj.source,String(obj.title||'Observation'),obj.out)", "s=intakeRootE(s,obj,d)")
    # makeSurvey is an in-memory assembly helper, also used while creating synthetic observations.
    # Apply file consistency metadata only at the download boundary.
    patch("return obj(makeSurvey(w))","return obj(reviewCopyE(makeSurvey(w)))")
    patch("return obj(makeSurvey(recordD(s).history[s.recordIndex||0]))",
          "return obj(reviewCopyE(makeSurvey(recordD(s).history[s.recordIndex||0])))")
    # Carry the 405 ms start cadence minus the 190 ms maximum route window
    # across file boundaries. Record timestamps alone cannot prove actual openings.
    patch('BigInt(cap.blockTimes[0])>BigInt(prev.blockTimes.at(-1))',
          'BigInt(cap.blockTimes[0])-BigInt(prev.blockTimes.at(-1))>=215000000n')
    hook('function renderScreen(s,width,sim=false){', 'if(guidedE(s))return renderE(s,width,sim)')
    hook('let y=labTitle(g,s)', 'if(s.e)y=studioBarE(g,s,y)')
    hook('function renderA11y(s,view){', 'if(guidedE(s))return a11yE(s,view)')
    hook('function panelSummary(s){', 'if(guidedE(s))return summaryE(s)')
    hook('function assignField(s,key,raw){', 'if(guidedE(s))return fieldE(s,key,raw)')
    hook('function handle(s,id,argument){', "if(guidedE(s)||id.startsWith('e-'))return actionE(s,id,argument)")
    hook('function pointCommand(s,id,x,y){', 'if(guidedE(s))return pointE(s,id,x,y)')
    hook('function keyMove(s,id,k){', 'if(guidedE(s))return moveE(s,id,k)')
    patch('const s=initial(),byId=id=>', 'const s=createE(),byId=id=>')
    patch("document.title=labelsD[s.page]+' · '+s.w.d.name+' · BenchGuide'",
          "document.title=guidedE(s)?titleE(s)+' · BenchGuide':labelsD[s.page]+' · '+s.w.d.name+' · BenchGuide'")
    patch("s.note||labelsD[s.page]+'. '+panelSummary(s)", "s.note||(guidedE(s)?summaryE(s):labelsD[s.page]+'. '+panelSummary(s))")
    hook("el.dataset.key=key;el.dataset.idx=String(idx)", "if(item.roving!==undefined){el.tabIndex=item.roving?0:-1;el.setAttribute('aria-keyshortcuts','ArrowUp ArrowRight ArrowDown ArrowLeft Home End')}")
    patch("if(key==='go:'+s.page)", "if(key==='go:'+s.page||item.current)")
    patch("if(s.reader&&item.pressed)el.textContent='✓ '+item.label", "if(s.reader&&item.pressed)el.textContent='Selected · '+item.label")
    patch("if(item.key==='runName'||item.key==='runNote'){", """if(item.key==='aim'||item.key==='spares')el.maxLength=item.key==='aim'?140:240
           if(item.key==='memo'){el.maxLength=400;el.placeholder='What changed, and why?';el.spellcheck=true}
           if(item.key==='runName'||item.key==='runNote'){""")
    patch("el.spellcheck=item.key==='runNote'", "el.spellcheck=item.key==='runNote'||item.key==='memo'")
    hook('const page=s.page,prior=s.w', 'const location=locationE(s)')
    hook("if(id==='file-open'){picker.click();return}", """if(['e-return','e-review','e-adopt'].includes(id)){
       camera.stop();feed.close();await guide.close()
     }""")
    patch("if(page!==s.page||s.alert||id==='reader'", "if(location!==locationE(s)||page!==s.page||s.alert||id==='reader'")
    patch("if(s.page==='commands')focusKey('field:search')", "if(!guidedE(s)&&s.page==='commands')focusKey('field:search')")
    patch("if(s.page!=='import'||tag!==seq)return", """if(tag!==seq)return
     if(guidedE(s)){
        fileReadE(s,bytes,f.name)
        return
     }
     if(s.page!=='import')return""")
    patch('const tag=++seq', 'const tag=++seq,where=locationE(s)')
    patch('if(tag!==seq)return', 'if(tag!==seq||locationE(s)!==where)return')
    hook("const key=e.target?.dataset?.key||''", """if(guidedE(s)){
     if(e.isComposing)return
     const hole=roveE(s,key,e.key,view.buttons)
     if(hole){
       e.preventDefault()
       for(const b of controls.children)if(b.dataset?.key?.startsWith('hole:'))b.tabIndex=b.dataset.key===hole?0:-1
       focusKey(hole);return
     }
     const shortcut=shortcutE(s,key,e)
     if(shortcut){e.preventDefault();dispatch(shortcut)}
     else if(!key.startsWith('field:')&&keyMove(s,key,e.key)){e.preventDefault();paint()}
     return
   }""")
    patch('const closeAll=()=>{drag=null;', 'const closeAll=()=>{drag=null;pauseE(s);')
    hook('if(document.hidden||drag)return', 'if(guidedE(s)){if(advanceE(s,performance.now())){const next=frameUpdateE(s,view,root,imageBox,controls,reader);if(next)view=next;else paint()}return}')
    hook("if(window.matchMedia?.('(forced-colors: active)').matches)s.reader=true",
         "s.e.reduce=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches")
    patch('if(!document.hidden)guide.send()', 'if(!document.hidden&&!guidedE(s))guide.send()')
    # A guide picker that finishes after returning to the labs must never open a port.
    hook('const port=await navigator.serial.requestPort()', 'if(guidedE(s)||document.hidden)return')
    hook('async function send(){', 'if(guidedE(s))return')
    patch("}else if(id==='orbit')dispatch('yaw:15')","}else if(id==='orbit'&&guidedE(s)){keyMove(s,id,'ArrowRight');paint()}else if(id==='orbit')dispatch('yaw:15')")
    patch('assignField(s,item.key,el.value)', "const eHadResults=guidedE(s)&&(item.key==='aim'&&s.e.proposal||item.key==='spares'&&s.e.spares?.result||item.key.startsWith('limit')&&s.e.reviewed);assignField(s,item.key,el.value)")
    patch("if(item.key==='search')paint()","if(item.key==='search'||eHadResults)paint()")
    # Orbit uses the same camera geometry as Studio, including after a resize.
    hook('s.explode=!!s.explode', 'if(guidedE(s))rememberViewE(s)')
    code = '\n'.join((here / ('app/' + n + '.js')).read_text() for n in modules)
    recordings = {key: json.loads((here / ('examples/' + key + '.json')).read_text()) for key in ('before','after')}
    code = 'const recordingsE=' + json.dumps(recordings,separators=(',',':')).replace('<','\\u003c') + ';\n' + code
    if '</script' in code.lower():
        raise ValueError('Unexpected script delimiter')
    patch('function mountD(){', code + '\nfunction mountD(){')
    (root / 'BenchGuide-E.html').write_text(doc)
    print('BenchGuide E', len(doc.encode()), 'bytes, using pinned Rev D')


if __name__ == '__main__':
    build()
