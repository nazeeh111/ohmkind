#!/usr/bin/env python3
"""Reproducibly extend the reviewed, self-contained device engine. No network or npm."""
import argparse
import hashlib
import json

if __package__:
    from . import chronology, import_rules, stream
else:
    import chronology, import_rules, stream
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
TARGET = ROOT / 'docs' / 'index.html'
BASE = '8a7df1fd4ba8373584d0a47df51b2e4230412b81f1c6963fd3352282e1ac5d69'


def tuner():
    # Same constrained search as the local CLI. Only import the pure numerical core.
    source = (ROOT / 'revf/tune.cjs').read_text()
    source = source[source.index('const values='):source.index('function shelf(')]
    used = sorted(set(re.findall(r'\ba\.([a-zA-Z0-9]+F)\b', source)))
    if not used or 'require(' in source or 'module.exports' in source:
        raise ValueError('Review changes to the tuner')
    return 'const tuneBG=(()=>{const a={' + ','.join(used) + '}\n' + source + '\nreturn tune})()\n'


def packed_examples(code):
    """Factor repeated sequences within four immutable JSON literals.

    A marker encodes an offset and a length in the previous 262143 bytes.
    Emit only nonoverlapping copies so String.slice needs one call per run.
    The offline script expands data only. No eval or external dependency.
    """
    marks = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_-'
    def encode(n):
        return marks[n//4096]+marks[n//64%64]+marks[n%64]

    def pack(m):
        name, raw = m.groups()
        if not raw.isascii() or any(t in raw for t in ('~','`','${','</script')):
            raise ValueError('Check fixture boundary '+name)
        json.loads(raw)
        index, out = {}, []
        i = 0
        while i < len(raw):
            best, offset = 0, 0
            for p in reversed(index.get(raw[i:i+8], [])):
                if i-p >= 262144:
                    break
                size = min(len(raw)-i, i-p, 262143)
                length = 0
                while length < size and raw[i+length] == raw[p+length]:
                    length += 1
                if length > best:
                    best, offset = length, i-p
            if best > 7:
                out.append('~'+encode(offset)+encode(best))
            else:
                out.append(raw[i])
                best = 1
            for j in range(i,i+best):
                key = raw[j:j+8]
                history = index.setdefault(key,[])
                history.append(j)
                if len(history)>12:
                    del history[0]
            i += best
        data = ''.join(out)
        if any(k in data.lower() for k in ('`','${','</script')) or data.endswith('\\'):
            raise ValueError('Unsafe literal compressed boundary')
        return ('const '+name+'=(()=>{const s=String.raw`'+data+
                '`,n=i=>"'+marks+'".indexOf(s[i]),read=i=>n(i)*4096+n(i+1)*64+n(i+2);'
                'let a="",i=0;for(;;){const j=s.indexOf("~",i);'
                'if(j<0)return JSON.parse(a+s.slice(i));a+=s.slice(i,j);'
                'const p=a.length-read(j+1);a+=a.slice(p,p+read(j+4));i=j+7}})();')

    data, count = re.subn(r'^const (KIT|recordingsE|draftReceiverF|caseStartF)=(.+?);?$', pack, code, flags=re.M)
    if count != 4:
        raise ValueError('Missing example data')
    return data


def build():
    data = (ROOT / 'Ohmkind.html').read_bytes()
    if hashlib.sha256(data).hexdigest() != BASE:
        raise ValueError('Unexpected parent application. Review its engine before rebasing.')
    text = chronology.apply(import_rules.apply(data.decode()))
    def edit(old, new, n=1):
        nonlocal text
        if text.count(old) != n:
            raise ValueError((old[:105], text.count(old), n))
        text = text.replace(old, new)
    def hook(signature, insert):
        start = 'function ' + signature + '{'
        edit(start, start + '\n ' + insert + '\n')
    # Preserve the historical release. Replace the limited orientation
    # search only in the current studio and use it for replanning too.
    planner = (ROOT/'revc/app/plan.js').read_text()
    prior = planner[planner.index('function adapt('):].strip()
    anchored = (HERE/'placement.js').read_text().strip()
    if '</script' in anchored.lower():
        raise ValueError('Unsafe layout boundary')
    edit(prior, anchored)
    # The studio draws its own callout and a separate marker for each
    # probe. All other retained workbench views use the original labels.
    edit(" if(large&&flavor!=='hardware'){\n   let p=v.point(v.site(hole))",
         " if(large&&flavor!=='hardware'&&!s.interactive){\n   let p=v.point(v.site(hole))")
    edit(" const wanted=[source.nets[0],w.d.out,'0']",
         " const covered=spanScreenBG(w,layout)\n const wanted=[source.nets[0],w.d.out,'0']")
    edit('stripPins(column(layout[k]))).find(h=>!occupied.has(h))',
         'stripPins(column(layout[k]))).find(h=>!occupied.has(h)&&!covered(h))')
    edit("'No free hole for '+net+'. Review a separate pickup.'",
         "'No free hole for '+net+' clears the planned spans. Review the layout.'")
    edit('const plan=planLayout(w.d,w.placed,variant)',
         'const plan=anchoredLayoutBG(w.d,w.placed,variant,w.plan)')
    wrapper = (HERE/'integration.js').read_text()
    if '</script' in wrapper.lower():
        raise ValueError('Unsafe integrator boundary')
    signature = 'function transitionD(sys,delta,steps=1024,all=false){'
    edit(signature, wrapper + signature.replace('transitionD', 'implicitD'))
    # Keep the original workbench's 16-bit default. A designer export
    # includes two twelve-bit buses in addition to the controller bits.
    edit("function parseVCD(text,title='Digital capture'){",
         "function parseVCD(text,title='Digital capture',limit=16){")
    edit("n+lanes.length<=16,'Use up to 16 digital lanes with unique VCD identifiers.'",
         "n+lanes.length<=limit,'Use up to '+limit+' digital lanes with unique VCD identifiers.'")
    edit('<title>Ohmkind · Device studio</title>', '<title>BenchGuide · Electronics studio</title>')
    edit('<main id="app" aria-label="Ohmkind">', '<main id="app" aria-label="BenchGuide">')
    edit("(activeF(s)?' · Ohmkind':' · BenchGuide')", "' · BenchGuide'")
    edit('else startGuideF(s,window.location?.hash)', '''else if(!startGuideF(s,window.location?.hash))openBG(s,window.location?.hash)
 s.studioBG=true
 stateBG(s.e.product)''')
    edit("const pagesF={", "const pagesF={bench:'Workspace',")
    edit("!['home','insight'].includes(f.page)", "!['home','insight','bench'].includes(f.page)")
    edit("animate&&f.page==='home'&&before[i]!==after[i]", "animate&&['home','bench'].includes(f.page)&&before[i]!==after[i]")
    edit("f.page==='home'&&f.mode==='hands'&&(f.at===155", "['home','bench'].includes(f.page)&&f.mode==='hands'&&(f.at===155")
    edit("if(id==='file-open'){picker.click();return}", """if(id==='file-open'){picker.click();return}
     if(id==='offline-app'){
        const a=document.createElement('a')
        a.href=locationForOfflineBG(window.location);a.download='BenchGuide.html';a.click()
        say('Requested the standalone BenchGuide application. Save your project separately.');return
     }""")
    edit("y=titleBarF(g,x,y,w,'Share individual files')", """y=listChoiceF(g,x,y,w,'offline-app','Save BenchGuide offline','One HTML file with the complete simulator. Save your project separately.','exportBG')
    y=titleBarF(g,x,y+12,w,'Share individual files')
    y=listChoiceF(g,x,y,w,'bg:grab:vcd','Logic analyzer trace','VCD file with the simulated gates, ADC codes and output.')""")
    edit("'f-download:zip','Download review ZIP'", "'bg:grab:zip','Download review ZIP'")
    edit("if(obj?.format===proposalVersionF){", """if(obj?.format===resumeVersionBG){restoreOfferBG(f,obj);return}
 if(obj?.format===proposalVersionF){""")
    edit("y=actionButtonF(g,x,y+131,w,'f-download:project','Save editable project','main','save')+5", """y=actionButtonF(g,x,y+131,w,'bg:resume','Save workspace','main','save')+5
    y=teeF(g,x,y,w,'Resume this view with the signal, placements and design. Inspection records stay separate. Run checks again after opening.',14,430,t.muted,5)+6
    y=actionButtonF(g,x,y,w,'f-download:project','Save editable project','normal','save')+5""")
    edit("Add a note for the next person, or yourself. This device, 20 earlier revisions, the custom test and your note travel together.", "Add a note for yourself or a teammate. Save the whole workspace or export the design on its own.")
    edit("if(e.key.toLowerCase()==='s')return 'f-download:project'", "if(e.key.toLowerCase()==='s')return e.shiftKey?'bg:resume':'f-download:project'")
    edit("'Expire the current observations after a board change'", "b.demo?'Replay the board edit and expire the current observations':'The board changed. Expire the current observations.'",2)
    hook('renderF(s,width,sim=false)', "if(s.e.product.page==='bench')return renderBG(s,width,sim)")
    hook('summaryF(f)', "if(f.page==='bench')return speakBG(f)")
    edit("if(id==='walk:leave'){leaveGuideF(s);return}", "if(id==='walk:leave'){leaveGuideF(s);if(s.studioBG)homeBG(s.e.product,'device');return}")
    hook('readerF(s,v)', "if(s.e.product.page==='bench')return readerBG(s,v)")
    hook('shortcutF(s,key,e)', "const special=keyBG(s,key,e);if(special)return special")
    hook('fieldWorkF(f,key,raw)', "if(key.startsWith('bg'))return fieldBG(f,key,raw)")
    hook('guideActionF(s,id,arg)', "if(!s.e.product.guide&&s.studioBG)return actBG(s,id,arg)")
    hook('destIdF(key)', "if(key.startsWith('bg:'))return key")
    edit("'f-confirm','Review in BenchGuide'", "'f-confirm','Choose bench or simulator'")
    edit("'f-walk:intake','Open in BenchGuide'", "'f-walk:intake','More import options'")
    edit("BenchGuide handles full circuit and record review. Only compatible passive component values can transfer to a device.", "Keep the entire design on the bench, or transfer compatible passive values to a device.")
    edit("q=titleBarF(g,z.x,q,z.main,context,count+' of 6')", """q=titleBarF(g,z.x,q,z.main,context,count+' of 6')
 if(i===1)q=teeF(g,z.x,q,z.main,'On this practice board, R1 and C1 are the parts labeled R2 and C2 in the design.',14,480,toneF.muted)+5""")
    edit(""" if(i===1){
    // Separate practice board. Its local SPICE file retains the RC reference labels.
    return teeF(g,z.x,h+14,z.iw,'Input B is a separate practice circuit. Its local R1 and C1 correspond to R2 and C2 on your PCB.',14,500,toneF.muted,4)
 }
 return h""", " return h")
    edit("base+27,'BenchGuide E',13", "base+27,'BenchGuide',13")
    edit("paper:'#fafaf7',light:'#ffffff',charcoal:'#112b2b'", "paper:'#f8fafc',light:'#ffffff',charcoal:'#132535'")
    edit("g.rect(x+1,y+4,w-2,bh,'#c8d0c9'", "g.rect(x+1,y+4,w-2,bh,'#e7edf1'")
    hook('pickF(s,x,y)', "if(s.e.product.page==='bench')return pickBG(s,x,y)")
    hook('navRailF(g,f,z,reader)', 'if(f.workspaceBG)return toolsNavBG(g,f,z,reader)')
    edit("loadDriveF(f,txt,f.filename||'Pasted CSV')", "loadDriveF(f,f.text,f.filename||'Pasted CSV')")
    hook('modelChangeF(f,d,why,pattern=null)', 'const previousBG=f.d')
    edit('f.rev++;f.d=copyF(d);f.pattern=p.slice()', 'f.rev++;f.d=copyF(d);f.pattern=p.slice()\n if(f.workspaceBG)dirtyBG(f,previousBG,why)')
    # Keep serialized schemas, original file names in importers and the old revision intact.
    edit("if(id==='f-return')return returnProductF(s)", "if(id==='f-return'){returnProductF(s);if(s.studioBG)homeBG(s.e.product);return}")
    edit("'f-return','Ohmkind','link','leftF','Return to my device in Ohmkind'", "'f-return','Workspace','link','leftF','Return to my project in BenchGuide'", 2)
    # Retain session-only build details across classic New / Switch. No
    # tracking token is serialized and imported names never identify owners.
    edit("return {doc:projectF(f),poster:", "return DockBG.retain(f,{doc:projectF(f),poster:")
    edit("boards:f.boards?copyF(f.boards):null}\n}", "boards:f.boards?copyF(f.boards):null})\n}")
    edit("const back=rememberF(f);switchProjectF(s,p.doc,false)",
         "const back=rememberF(f);switchProjectF(s,p.doc,false);DockBG.retain(p,s.e.product)")
    edit("function wordmarkF(", "function priorWordmarkF(")
    # Keep legacy library and file identifiers stable for old projects.
    for old, new in [('Use the current Ohmkind format.', 'Use a matching BenchGuide file.'),
                     ('Ohmkind   /   Passive input card', 'BenchGuide   /   Passive input card'),
                     ('G04 Ohmkind passive draft.', 'G04 BenchGuide passive draft.'),
                     ('; Ohmkind draft plated holes', '; BenchGuide draft plated holes'),
                     ('>Ohmkind</h1>', '>BenchGuide</h1>'),
                     ('>Ohmkind</text>', '>BenchGuide</text>')]:
        text = text.replace(old, new)
    edit("const next=frameUpdateE(s,view,root,imageBox,controls,reader)", "const next=activeF(s)&&s.e.product.page==='bench'?null:frameUpdateE(s,view,root,imageBox,controls,reader)")
    for old, new in [('Meet Ohmkind','Meet BenchGuide'),('Ohmkind project','BenchGuide project'),('an BenchGuide','a BenchGuide'),
                     ('Ohmkind. Give your idea','BenchGuide. Give your idea'),('Ohmkind. Portable','BenchGuide. Portable'),
                     ('Ohmkind passive input','BenchGuide passive input'),('Ohmkind    /','BenchGuide    /'),('<header>Ohmkind','<header>BenchGuide')]:
        text = text.replace(old,new)
    text = text.replace('</style>', (HERE / 'studio.css').read_text() + '\n</style>', 1)
    sources = ['model', 'resume', 'validation', 'instruments', 'geometry', 'board', 'views', 'controls', 'detail', 'workspace']
    modules = '\n'.join((HERE / (name + '.js')).read_text() for name in sources)
    # Add the project workspace on top of the same state and instrument tools.
    design = HERE / 'design'
    units = ['model', 'guide', 'render', 'drawing', 'copper', 'ui', 'companion', 'panels', 'pages', 'menus', 'practice', 'experiments', 'small', 'sketch', 'home', 'regression', 'response-analysis', 'station', 'lights', 'probe', 'compare', 'separation', 'compare-view', 'monitor', 'meter', 'logic-trace', 'decision', 'pulse', 'strip', 'capture', 'parallel', 'arrange', 'gauge', 'orbit', 'tone', 'probe-location', 'location-view', 'joint-probes', 'follow-notes', 'pairs', 'pair-tolerance', 'pairs-view', 'pair-panel', 'reading-plan', 'reading-view', 'reading-sites', 'fault-study', 'fault-packed', 'fault-proof', 'fault-actions', 'fault-view', 'as-built', 'bench-view', 'intake', 'actions', 'mount']
    sources_by_unit = {name: (design / (name+'.js')).read_text() for name in units}
    # The offline bundle shares a closure. A duplicate top-level function
    # would silently replace the first definition, even across distant views.
    bindings = {}
    # The scored search stays byte-for-byte replayable at its pinned path.
    # Give its object routines explicit names and supply the packed versions
    # for the interval calls. Joint feasibility still consumes raw vertices.
    # Both channel studies pin the original reader file. Apply only the
    # two UI dispatch hooks here. The waveform fit must remain identical.
    reader = sources_by_unit['tone']
    for old, new in [
            ("'reviewPoint','tryPoint'", "'reviewPoint','checkAll','tryPoint'"),
            (" const t=v.tone\n if(op==='open')", " const t=v.tone\n"
             " requireBG(!v.assumed,'Add a saved reading or return to the original waveform first.')\n"
             " if(op==='open')")]:
        if reader.count(old) != 1:
            raise ValueError('Unexpected tone action boundary')
        reader = reader.replace(old, new)
    sources_by_unit['tone'] = reader
    replay = sources_by_unit['fault-study']
    for old,new in [('function fxRows(', 'function fxReferenceRows('),
                    ('function fxBand(', 'function fxReferenceBand('),
                    ('terms=fxRows(bank,box,row.test)', 'terms=fxReferenceRows(bank,box,row.test)'),
                    ('low:corners(j,lo),high:corners(j,hi),fraction',
                     '...fxExtremes(corners,family[0].columns,base,axes,p,j,lo,hi),fraction')]:
        if replay.count(old) != 1:
            raise ValueError('Unexpected reference search boundary')
        replay = replay.replace(old,new)
    sources_by_unit['fault-study'] = replay
    # The adaptive experiment pins the original point-selection source.
    # Keep its decision rule and extend only the live two-change path.
    panel = sources_by_unit['pairs-view']
    # Keep the scored examples, proposal algorithm and portable view state.
    # The interactive controls and presentation live together in pair-panel.
    panel = (panel[:panel.index('function pairContinue(')] +
             panel[panel.index('function pairPreview('):panel.index('function pairQuestion(')] +
             panel[panel.index('function pairResume('):panel.index('function pairPanel(')])
    for old,new in [
        ('const d=withValues(b.d,e.values)', 'const d=withValues(b.d,{...e.neighbors,...e.values})'),
        ('function pairPreview(b,rows,values,mask)', 'function pairPreview(b,rows,values,mask,neighbors)'),
        ('const d=withValues(b.d,changed)', 'const d=withValues(b.d,{...neighbors,...changed})'),
    ]:
        if panel.count(old)!=1:
            raise ValueError('Review the two-change integration at '+old)
        panel=panel.replace(old,new)
    sources_by_unit['pairs-view']=panel

    for name, unit in sources_by_unit.items():
        for symbol in re.findall(r'^(?:(?:async )?function|const|let|class) (\w+)', unit, re.M):
            if symbol in bindings:
                raise ValueError(f'Duplicate designer binding {symbol} in {bindings[symbol]} and {name}')
            bindings[symbol] = name
    # Omit leading code indentation and standalone comments for first paint.
    # Keep line breaks, template contents, inline comments and notices.
    def bundle(src):
        lines, template = [], False
        for line in src.split('\n'):
            if not template:
                line = line.lstrip(' ')
            if not template and line.startswith('// '):
                if not re.search('copyright|license|SPDX|attribution|author|notice|credit|https?://',line,re.I):
                    line = ''
            elif len(re.findall(r'(?<!\\)`',line)) % 2:
                template = not template
            if line or template:
                lines.append(line)
        if template:
            raise ValueError('Review template literal boundaries')
        return '\n'.join(lines)
    modules = bundle(modules)
    body = '\n'.join(bundle(unit) for unit in sources_by_unit.values())
    samples = {key: (ROOT/'examples'/filename).read_text() for key,filename in
               [('passive','passive.asc'),('active','active.cir'),('multistage','multistage.cir')]}
    # This practice case was selected for teaching after scoring. Only
    # the proposed circuit and its eight observations enter the app.
    trial = HERE/'examples/recheck'
    samples['dispute'] = {'circuit':(trial/'ladder.cir').read_text(),
                          'notes':(trial/'ladder.txt').read_text().strip()}
    body = 'const benchFixtures=' + json.dumps(samples, ensure_ascii=True) + '\n' + body
    exposed = ('attach,fresh,action,render,change,verify,inspect,harness,chooseEnd,portable,restore,'
               'stock,sheet,pages,views,drawers,talk,importData,checkContext,currentReview,synchronize,'
               'cuInfo,cuRoute,cuSignal,renderScene,diagram,patchLayout,slide,zoom,movePart,showView,showPage,product,artwork,'
               'file,asUSD,practiceState,scenarioData,activeTarget:target,caseView:caseBG,valid:validDeviceF,'
               'diagnosticMetrics,launchStation,currentLab,assessedLab,labAction,prepareSignals,confirmImport,'
               'edgeNear,scoreTest,proofSummary,testResults,retain,validateTests,measureEdges,meterResult,currentMeter,meterTarget,readMeter,'
               'pairStudy,pairTolerance,pairNext,pairPreview,readingSites,readingPlan,readingOffers,followCompare,toneRead,toneLine,toneSample,toneRatio,portStudy,portRivals,jointReport,jointCurrent,branchPlan,branchTrial,portRatio,portShape,portExample,fxBank,fxAnalyze,fxParse,fxReport,fxSession,fxBand,fxRows,fxGet,fxScreen,fxJoint,fxDiscs,fxScore,'
               'fxChallenge,fxAlias,fxReferenceBand,fxReferenceRows,fxRegions,'
               'projectedSocket,sceneStep,scenePoint,turnBoard,sizingData,sizingEdit,arrangeValid,outlinePlan,layoutCandidate,anchoredLayoutBG,rangeGap,compareChecks,currentSeparation,splitResponse,splitView,captureMap,timingCounts,stripContext,pulseEdge,pulseResult,pulseRows,decisionAt,decisionReport,delayStudy,openEvents,traceReport,logicGoal,traceAdjust,measuredCircuit,plainIdea,componentSearch,studyResponse,studyModel,comparisonData,unwrapChain,drawingStatus,checkDrawing,ink,readSketch,gridScene,monitorOp,streamView,checkStream,bindMonitor,probeRows,probeValues,lampState,bindLights')
    modules += '\nconst DockBG=(()=>{\n' + body + '\nreturn {' + exposed + '}\n})()\n'
    edit('<main id="app" aria-label="BenchGuide">', '''<div id="designer" class="bdg" hidden></div>
<div id="backToDesign" class="bdg" hidden><button type="button" class="dg-b">← Back to designer</button><span>Simulation workbench</span></div>
<main id="app" aria-label="BenchGuide">''')
    css = '\n'.join((design / name).read_text() for name in ('design.css', 'bench.css', 'home.css', 'sketch.css', 'worktable.css', 'compare.css', 'logic-trace.css', 'decision.css', 'strip.css', 'capture.css', 'parallel.css', 'intake.css', 'arrange.css', 'pulse.css', 'gauge.css', 'orbit.css', 'fault.css', 'copper.css'))
    if '</style' in css.lower():
        raise ValueError('Unsafe style boundary')
    text = text.replace('</style>', css + '\n</style>', 1)
    edit('let keyboard=false', '''let keyboard=false
 const designer=byId('designer')
 const dock=designer?.classList?.contains?.('bdg')?
   DockBG.attach(s,designer,byId('backToDesign'),root,{paint,exportLocal,picker,offline:()=>dispatch('offline-app')}):null''')
    edit('function paint(quiet=false,typing=null){','''function paint(quiet=false,typing=null){
    if(dock?.redraw())return''')
    edit('picker.onchange=()=>readChosen(picker.files[0])', '''picker.onchange=()=>{
    if(!dock?.active())return readChosen(picker.files[0])
    const file=picker.files[0]
    picker.value=''
    return dock.read(file)
 }''')
    edit('const files=e.dataTransfer.files', '''const files=e.dataTransfer.files
    if(dock?.active())return dock.read(files.length===1?files[0]:{size:Infinity})''')
    edit("window.addEventListener('keydown',e=>{\n   keyboard=true", """window.addEventListener('keydown',e=>{
   if(dock?.active())return dock.key(e)
   keyboard=true""")
    # A closed native view cannot adopt a late port selection.
    edit("const port=await navigator.serial.requestPort()", """const port=await navigator.serial.requestPort()
   if(s.acceptLampSelection&&!s.acceptLampSelection())return""")
    edit('setInterval(()=>{if(!document.hidden&&!guidedE(s))guide.send()},200)',
         'setInterval(()=>{if(!document.hidden){if(!guidedE(s))guide.send();dock?.light()}},200)')
    edit('setInterval(()=>{if(!document.hidden)feed.poll()},100)',
         'setInterval(()=>{if(!document.hidden){feed.poll();dock?.watch()}},100)')
    edit('const closeAll=()=>{drag=null;', 'const closeAll=()=>{dock?.stop();drag=null;')
    edit('if(document.hidden||drag)return', '''if(document.hidden||drag)return
   if(dock?.active())return dock.tick(performance.now())''')
    if '</script' in modules.lower():
        raise ValueError('Unsafe script boundary')
    edit('function mountD(){', tuner() + '\n' + modules + '\nfunction mountD(){')
    # Apply the same indentation pass to the inherited script. Keep the
    # original archive, whitespace in multiline strings and all notices.
    # Leave the illustration payload out of JS processing.
    prefix, script = stream.apply(text).split('<script>', 1)
    code, suffix = script.split('</script>', 1)
    if '\\\n' in code or '<script>' in code:
        raise ValueError('Review script or continued-string boundary')
    return (prefix+'<script>'+bundle(packed_examples(code))+'</script>'+suffix).encode()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Check the shipped HTML without writing it')
    args = parser.parse_args()
    data = build()
    if args.check:
        if not TARGET.is_file() or TARGET.read_bytes() != data:
            raise SystemExit('Rebuild BenchGuide with python3 studio/build.py')
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_bytes(data)
    print(TARGET.name, len(data), 'bytes', hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    main()
