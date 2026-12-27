"""Build Ohmkind from the reviewed BenchGuide E application and local modules."""
import hashlib
import os
import base64
import json
from pathlib import Path

here=Path(__file__).resolve().parent
root=here.parent
prior=root/'BenchGuide-E.html'
pinned='d030e22ff8b8e8a8d9602712b5a7611a35957c259e026cadf9b7eff3aa7eea99'
order='device signal card cad review handoff work scene frame experience board engineer projects recording access hello product scope desk manipulate mechanics practice diagnose timing cases records stock probe inside teach fileshelf session fit experiment compare-view receiver'.split()


def receiver_drawing():
    # Describe the reviewed lands and routes, not a generic board picture.
    directory=here/'receiver/draft'
    filename=directory/'lead/design.json'
    record=json.loads((directory/'record.json').read_text())
    contents=filename.read_bytes()
    if hashlib.sha256(contents).hexdigest()!=record['files']['lead/design.json']:
        raise ValueError('Receiver layout has been edited since its readback.')
    d=json.loads(contents)
    paths={}
    for net,layer,x,y,u,v in d['tracks']:
        edges=paths.setdefault((net,layer),[])
        if edges and edges[-1][-1]==(x,y):
            points=edges[-1]
            if len(points)>1 and (x-points[-2][0])*(v-y)==(y-points[-2][1])*(u-x):
                points.pop()
            points.append((u,v))
        else:edges.append([(x,y),(u,v)])
    segments=[]
    for (net,layer),lines in paths.items():
        parts=['M'+'L'.join(str(x)+' '+str(y) for x,y in p) for p in lines]
        segments.append([net,layer,''.join(parts)])
    h=d['pitch']
    unit=lambda n:round(n/h,5)
    parts=[[q['ref'],unit(q['x']),unit(q['y']),q['package'],int(q['rotation']!=0)] for q in d['components']]
    pads=[[p['x'],p['y'],p['ref'],unit(p['w']),unit(p['h']),p['pin'],unit(p['drill']),p['net']] for p in d['pads']]
    return dict(pads=pads,parts=parts,vias=[v[1:] for v in d['vias']],holes=d['holes'],segments=segments)


def state_photos(preview=None):
    """Only embed issued, verified local assets in a release."""
    assets=here/'assets'
    files={}
    tiles={}
    def read(name):
        manifest=assets/name
        if preview and not manifest.exists():return {}
        index=json.loads(manifest.read_text())
        for path,digest in index.get('geometry',index.get('profile',{}).get('source',{})).items():
            if hashlib.sha256((here/'scene'/path).read_bytes()).hexdigest()!=digest:
                raise ValueError('Source for artwork changed '+path)
        for item in index['images']:
            jpg=assets/item['file']
            key=jpg.stem
            if key in files or jpg.suffix!='.jpg' or jpg.parent!=assets:
                raise ValueError('Conflicting image '+key)
            if hashlib.sha256(jpg.read_bytes()).hexdigest()!=item['sha256']:
                raise ValueError('Asset changed '+key)
            files[key]=jpg
        return index
    read('sources.json')
    read('poses.json')
    tiles=read('positions.json').get('tiles',{})
    read('motion.json')
    read('coast.json')
    if not preview:
        for key,count in [('flag-smooth-',36),('fan-smooth-',24),('coast-',32),('flag-at-',7),('fan-at-',7)]:
            if sum(k.startswith(key) for k in files)!=count:raise ValueError('Incomplete travel '+key)
    if not preview and {p.stem for p in assets.glob('*.jpg')}!=set(files):
        raise ValueError('A generated image has no matching render manifest')
    del files['soil0'],files['soil1']
    for i in '01':
        files['soil'+i]=files.pop('fern'+i)
        for label in ['bell','lamp']:
            if label+'-point-'+i in files:
                files[label+i]=files.pop(label+'-point-'+i)
    images={}
    for key,p in sorted(files.items()):
        raw=p.read_bytes()
        if not raw.startswith(b'\xff\xd8') or not raw.endswith(b'\xff\xd9'):raise ValueError('Invalid JPEG')
        entry={'data':'data:image/jpeg;base64,'+base64.b64encode(raw).decode()}
        if '-point-' in key:entry['crop']=tiles[key.split('-')[0]]
        images[key]=entry
    return images


def compose(preview=None,*,frozen=False):
    if hashlib.sha256(prior.read_bytes()).hexdigest()!=pinned:raise ValueError('Unexpected BenchGuide base. Check its release evidence first.')
    text=prior.read_text(encoding='utf8')
    def edit(a,b):
        nonlocal text
        if text.count(a)!=1:raise ValueError('Integration point changed: '+a[:75]+' / '+str(text.count(a)))
        text=text.replace(a,b)
    def hook(signature,expression):
        a='function '+signature+'{'
        edit(a,a+'\n '+expression)
    edit(r"if(f.kind==='textarea')String(f.value).split('\n').slice(0,Math.floor((f.h-12)/20)).forEach((s,i)=>preview.label(f.x+12,f.y+23+20*i,ellipsis(s,f.w-24,14),14,C.ink,400,'start',true))",
         "if(f.kind==='textarea')previewFieldF(preview,f)")
    edit('.kicad_sch,.vcd">','.kicad_sch,.vcd,.csv">')
    edit(" if(before&&w.trace?.accepted){"," if(before&&w.trace?.accepted&&comparableCaptureF(w,before)){")
    edit(" out+=h2('Design and pin plan')", " out+=historyNoteF(z,h2,p,table)\n out+=h2('Design and pin plan')")
    edit('<title>Night light · BenchGuide</title>','<title>Ohmkind · Device studio</title>')
    edit('<main id="app" aria-label="BenchGuide">','<main id="app" aria-label="Ohmkind">')
    edit('</style></head>\n<body><a class="jump"',(here/'app/surface.css').read_text()+'</style></head>\n<body><a class="jump"')
    edit("const s=createE(),byId=id=>document.getElementById(id)","const s=createF(),byId=id=>document.getElementById(id)")
    edit("function exercise(d,kind='healthy'){", """function exercise(d,kind='healthy',layout=null){""")
    edit(" w.placed=clone(w.plan.map)\n requireBG(!['polarity','capacitance'].includes(kind)", """ if(layout){
    requireBG(provePlan(d,layout.plan.map),'Use a proved placement before starting this exercise.')
    w.plan=clone(layout.plan)
    if(layout.surface)w.surface=layout.surface
 }
 w.placed=clone(w.plan.map)
 requireBG(!['polarity','capacitance'].includes(kind)""")
    edit('The design goals are tested separately in Try it.', 'Check the device goals separately.')
    edit(" v.site=mini?miniPoint:site3D"," v.site=mini?miniPoint:site3D\n v.practice=!!s.ohmPractice")
    edit("const end=[i?61:15,5.5,6.7],c1=", "if(v.practice){terminalF(v,pt,i);return}\n      const end=[i?61:15,5.5,6.7],c1=")
    edit("""     g.circle(p[0],p[1],Math.max(5,v.scale*1.5),'none','#df5b2a',2.2)
     g.line(a,b+9,p[0],p[1]-4,'#d95022',1.6,'4 3')
     g.rect(a-22,b-13,44,25,'#ad431e',7)""","""     const ok=v.practice&&s.w.report?.finding==='healthy'&&s.w.report.revision===s.w.rev
     const tone=ok?'#006956':v.practice&&!s.w.report?'#185386':'#ad431e'
     g.circle(p[0],p[1],Math.max(5,v.scale*1.5),'none',tone,2.2)
     g.line(a,b+9,p[0],p[1]-4,tone,1.6,'4 3')
     g.rect(a-22,b-13,44,25,tone,7)""")
    hook('locationE(s)',"if(activeF(s))return 'device.'+s.e.product.page+'.'+s.e.product.epoch")
    edit("let width=root.clientWidth", "let width=root.clientWidth,screenHeightF=window.innerHeight")
    edit("if(width!==root.clientWidth){width=root.clientWidth;drag=null;paint()}",
         "if(width!==root.clientWidth||screenHeightF!==window.innerHeight){width=root.clientWidth;screenHeightF=window.innerHeight;drag=null;clearGestureF(s);paint()}")
    edit("view=renderScreen(s,s.reader?1080:root.clientWidth)", "s.screenHeight=window.innerHeight;view=renderScreen(s,s.reader?1080:root.clientWidth)")
    hook('titleE(s)',"if(activeF(s))return s.e.product.d.name+' · '+pagesF[s.e.product.page]")
    hook('summaryE(s)',"if(activeF(s))return summaryF(s.e.product)")
    hook('a11yE(s,view)',"if(activeF(s))return readerF(s,view)")
    hook('renderE(s,width,sim=false)',"if(activeF(s))return renderF(s,width,sim)")
    hook('actionE(s,id,arg)',"""if(id==='f-return')return returnProductF(s)
 if(activeF(s))return onActionF(s,id,arg)""")
    hook('fieldE(s,key,raw)',"if(activeF(s))return fieldWorkF(s.e.product,key,raw)")
    hook('fileReadE(s,bytes,name)',"if(activeF(s))return readFileF(s,bytes,name)")
    hook('shortcutE(s,key,e)',"if(activeF(s))return shortcutF(s,key,e)")
    hook('moveE(s,id,k)',"if(activeF(s))return workKeyF(s,id,k)")
    hook('rememberViewE(s)',"if(activeF(s)){if(s.e.product.page==='debug'){const q=challengeF(s.e.product);if(q)q.s.view={...s.view}}else if(s.e.product.page==='practice'){const p=practiceF(s.e.product);p.view={...s.view};rememberViewE(p)}else s.e.product.face='3d';return}")
    hook('pointE(s,id,x,y)',"if(activeF(s)&&id==='orbit')return pickF(s,x,y)\n if(activeF(s)&&id==='cursor'&&['example','probe'].includes(s.e.product.page)&&s.scopeRegion)return clip((x-s.scopeRegion.x)/s.scopeRegion.w,0,1)\n if(activeF(s)&&id==='cursor'&&s.scopeRegion?.from!=null){const q=s.scopeRegion;return (q.from+clip((x-q.x)/q.w,0,1)*(q.to-q.from))/399}")
    hook('liveE(s)',"if(activeF(s))return timelineForF(s).replay\n ")
    hook('advanceE(s,now)',"if(activeF(s))return tickFrameF(s,now)")
    hook('pauseE(s)',"if(activeF(s))pauseF(timelineForF(s))")
    edit("document.title=guidedE(s)?titleE(s)+' · BenchGuide'","document.title=guidedE(s)?titleE(s)+(activeF(s)?' · Ohmkind':' · BenchGuide')")
    edit("if(!['cursor','e-play','e-menu:moment'].includes(id))continue","if(!activeF(s)&&!['cursor','e-play','e-menu:moment'].includes(id))continue")
    edit("node.title=item.label\n    node.setAttribute('aria-label',item.label)","""node.title=item.label
    node.setAttribute('aria-label',item.label)
    if(typeof item.pressed==='boolean')node.setAttribute('aria-pressed',String(item.pressed))""")
    # Keep the actual typing control mounted while suggestions change.
    edit("function paint(quiet=false){", "function paint(quiet=false,typing=null){")
    edit("const el=document.createElement(field?", """if(typing&&typing===focus&&typing.dataset.key===key&&!s.reader){
           position(typing,item)
           continue
        }
        const el=document.createElement(field?""")
    edit("controls.replaceChildren(list)", """if(typing&&typing===focus&&!s.reader){
         for(const el of Array.from(controls.children))if(el!==typing)controls.removeChild(el)
         controls.appendChild(list)
      }else controls.replaceChildren(list)""")
    edit("el.oninput=()=>{\n              const eHadResults=", "el.oninput=ev=>{\n              const eHadResults=")
    edit("if(item.key==='search'||eHadResults)paint()", """if(activeF(s)&&['searchF','ideaF','cutoffF','shelfRF','shelfCF'].includes(item.key)&&!ev?.isComposing){
                 s.alert=s.note=''
                 if(s.reader)paint()
                 else paint(true,el)
                 if(item.key==='searchF')say(matchesF(s.e.product.query).length+' matching tools.')
              }else if(item.key==='search'||eHadResults)paint()""")
    edit("if(!guidedE(s)&&s.page==='commands')focusKey('field:search')","""if(activeF(s)&&s.e.product.page==='more'&&keyboard&&!s.reader)focusKey('field:searchF')
       else if(!guidedE(s)&&s.page==='commands')focusKey('field:search')""")
    edit("if(item.key==='memo'){el.maxLength=400;", """if(['cutoffF','shelfRF','shelfCF'].includes(item.key))el.maxLength=180
           if(item.key==='searchF'){el.maxLength=80;el.placeholder='Search for a task, tool or file type';el.spellcheck=false}
           if(['ideaF','textF','noteF','nameF','nodeF'].includes(item.key)){
             el.maxLength=({ideaF:200,textF:8000000,noteF:800,nameF:36,nodeF:48})[item.key]
           }
           if(item.key==='memo'){el.maxLength=400;""")
    edit("el.spellcheck=item.key==='runNote'||item.key==='memo'", "el.spellcheck=['runNote','memo','ideaF','noteF','nameF'].includes(item.key)")
    edit("logo(g,20,y+5)\n   g.label(63,y+29,'BenchGuide',20,t.ink,600)","""if(s.e.product)buttonE(g,11,y,171,'f-return','Ohmkind','link','leftF','Return to my device in Ohmkind')
   else{logo(g,20,y+5);g.label(63,y+29,'BenchGuide',20,t.ink,600)}""")
    edit("""if(f.w>=374)logo(g,52,y+5)
   g.label(f.w>=374?94:52,y+28,'BenchGuide',f.w<374?16:18,t.ink,600)""","""if(s.e.product)buttonE(g,52,y,Math.min(148,r-212),'f-return','Ohmkind','link','leftF','Return to my device in Ohmkind')
   else{if(f.w>=374)logo(g,52,y+5);g.label(f.w>=374?94:52,y+28,'BenchGuide',f.w<374?16:18,t.ink,600)}""")
    edit('<body><a class="jump"', '<body><svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs id="ohm-photo-defs"></defs></svg><a class="jump"')
    edit("const guide=lampLink(s,paint),camera=cameraIO(s,video,paint),feed=stationFollower(s,paint)", "bootArtworkF()\n const guide=lampLink(s,paint),camera=cameraIO(s,video,paint),feed=stationFollower(s,paint)")
    edit("if(key==='cursor'||key==='values'){", "if(key.startsWith('sensor:'))sliderAriaF(s,el,key)\n           if(key==='cursor'||key==='values'){")
    edit("if(id==='cursor'){\n       node.setAttribute", "if(id.startsWith('sensor:'))sliderAriaF(s,node,id)\n    if(id==='cursor'){\n       node.setAttribute")
    edit("if(!['orbit','cursor','values'].includes(id))return","prepareGestureF(s,id)\n    if(!id?.startsWith('sensor:')&&!['orbit','cursor','values'].includes(id))return")
    edit("if(activeF(s)&&id==='orbit')return pickF(s,x,y)", """if(activeF(s)&&id.startsWith('sensor:')){
    const track=s.slidersF?.[Number(id.split(':')[1])]
    if(track)return clip((x-track.x)/track.w,0,1)
    const z=frameF(s.workWidthF||1080)
    return clip((x-z.rx-1)/(z.side-2),0,1)
 }
 if(activeF(s)&&id==='orbit')return s.e.product.page==='debug'?null:s.e.product.page==='practice'?pointE(practiceF(s.e.product),id,x,y):pickF(s,x,y)""")
    edit(""" picker.onchange=async()=>{
   const f=picker.files[0]
   if(!f)return
   const tag=++seq,where=locationE(s)""",""" picker.onchange=()=>readChosen(picker.files[0])
 const isDrop=e=>Array.from(e.dataTransfer?.types||[]).includes('Files')
 window.addEventListener('dragover',e=>{
    if(!activeF(s)||!isDrop(e))return
    e.preventDefault()
    e.dataTransfer.dropEffect='copy'
 })
 window.addEventListener('drop',e=>{
    if(!activeF(s)||!isDrop(e))return
    e.preventDefault()
    const files=e.dataTransfer.files
    if(files.length!==1){s.alert='Drop one project, circuit or data file at a time.';paint();return}
    const f=s.e.product
    if(f.page!=='open'){
       if(f.page==='records'&&recordSourceF(s)===s&&s.w.waitingE)return readChosen(files[0])
       goF(f,'open');paint();window.scrollTo(0,0)
    }
    return readChosen(files[0])
 })
 async function readChosen(f){
   if(!f)return
   const tag=++seq,where=locationE(s)
   const draft=activeF(s)?s.e.product:null,priorText=draft?.text,priorNode=draft?.node
   const valid=()=>tag===seq&&locationE(s)===where&&(!draft||draft===s.e.product&&draft.text===priorText&&draft.node===priorNode)""")
    edit('if(tag!==seq||locationE(s)!==where)return','if(!valid())return')
    edit("""   }catch(e){s.alert=e.message}
   finally{picker.value='';paint()}""","""   }catch(e){if(valid())s.alert=e.message}
   finally{if(tag===seq){picker.value='';paint()}}""")
    edit("window.addEventListener('pointerup',e=>move(e,true))","window.addEventListener('pointerup',e=>{move(e,true);clearGestureF(s)})")
    edit("window.addEventListener('pointercancel',()=>{drag=null})","window.addEventListener('pointercancel',()=>{drag=null;clearGestureF(s)})")
    edit("}else if(['orbit','cursor','values'].includes(id)){","}else if(id.startsWith('sensor:')||['orbit','cursor','values'].includes(id)){")
    hook('roveE(s,key,k,items)',"if(activeF(s)&&s.e.product.page==='practice')return roveE(practiceF(s.e.product),key,k,items)")
    def module(file):
        # Preserve the exact first-study code while the active record viewer evolves.
        folder=here/'study/locked' if frozen and file=='records' else here/'app'
        return (folder/(file+'.js')).read_text(encoding='utf8')
    src='\n'.join(module(file) for file in (order if frozen else order+['history']))
    if src.count("'@@PHOTOS@@'")!=1:raise ValueError('Scene integration point changed')
    if src.count("'@@EXAMPLES@@'")!=1:raise ValueError('Example hook changed')
    samples={k:dict(name=n,content=(root/'examples'/n).read_text()) for k,n in [('passive','passive.asc'),('ladder','multistage.cir')]}
    src=src.replace("'@@EXAMPLES@@'",json.dumps(samples,ensure_ascii=True).replace('<',r'\u003c'))
    if src.count("'@@LEAD@@'")!=1:raise ValueError('Receiver drawing hook changed')
    src=src.replace("'@@LEAD@@'",json.dumps(receiver_drawing(),separators=(',',':')))
    src=src.replace("'@@PHOTOS@@'",json.dumps(state_photos(preview),separators=(',',':')))
    if '</script' in src.lower():raise ValueError('Unexpected script tag')
    edit('function mountD(){',src+'\nfunction mountD(){')
    # Recreate the exact pre-guidance program for the first label-separated study.
    # New applications always receive these hooks, including when built offline.
    if frozen:return text
    first=(here/'examples/inspection-6.json').read_text(encoding='utf8')
    edit("'@@FIRST_INSPECTION@@'",json.dumps(json.loads(first),separators=(',',':'),ensure_ascii=True).replace('<',r'\u003c'))
    edit("const before=w.observed.findLast(v=>v.revision<w.rev&&v.capture&&v.revision===w.trace?.from)", "const before=earlierSurveyF(w)")
    edit("['Revisions','Finding','Failed signals','Repeated','Outcome']", "['Revisions','First finding','New finding','Initial signals','Repeated','Outcome']")
    edit("t.from+' to '+t.to,t.before,t.failed.join(', ')||'Structure or identity'", "t.from+' to '+t.to,t.before,t.after,t.failed.join(', ')||'No failed signal recorded'")
    edit("['f-series','f-record-view','f-fit-evidence'", "['f-series','f-record-view','f-revision','f-fit-evidence'")
    addon=(here/'app/guide.js').read_text(encoding='utf8')
    if '</script' in addon.lower():raise ValueError('Unexpected script tag in guide')
    edit('function mountD(){',addon+'\nfunction mountD(){')
    edit("const s=createF(),byId=id=>document.getElementById(id)","const s=createF(),byId=id=>document.getElementById(id)\n if(window.location?.hash==='#case-01')openCaseF(s)\n else startGuideF(s,window.location?.hash)")
    edit("if(activeF(s))return onActionF(s,id,arg)","if(activeF(s))return guideActionF(s,id,arg)")
    edit(" navRailF(g,f,z,s.reader)", " if(f.guide)guideBandF(g,s,z)\n else navRailF(g,f,z,s.reader)")
    edit("const bottom=deskFootF(g,z,f,render(g,s,z,y)+15,s)","const bottom=deskFootF(g,z,f,render(g,s,z,y)+15,s)\n if(f.guide)markStepF(g,s)")
    edit("function helpF(g,s,z,y){", "function helpF(g,s,z,y){\n y=guideListF(g,z,y)+14")
    edit("help:'Quick guide'", "help:'Guided experiments'")
    edit(" ['help','Quick guide','helpE','keyboard shortcuts help tutorial beginner guide start']","")
    edit("const destinationsF=[","const destinationsF=[\n ['help','Guided experiments','pathK','keyboard shortcuts help tutorial beginner guide start learn lessons hands on practice'],")
    edit("    if(f.past.length){\n       next-=48","""    if(w>=1180){
       next-=113
       buttonF(g,next,cy-22,106,'f-page:help','Learn','link','pathK','Learn with a guided experiment')
    }
    if(f.past.length){
       next-=48""")
    edit("function shortcutF(s,key,e){","function shortcutF(s,key,e){\n if(s.e.product.guide&&e.key==='Escape')return 'walk:leave'")
    edit("if(activeF(s))return summaryF(s.e.product)","if(activeF(s))return guideSpokenF(s.e.product)||summaryF(s.e.product)")
    edit("if(s.alert||s.note)out+=p(s.alert||s.note)\n if(f.page==='records')","if(f.guide)out+=p(guideSpokenF(f))\n if(s.alert||s.note)out+=p(s.alert||s.note)\n if(f.page==='records')")
    edit("const f=s.e.product\n    if(f.page!=='open'){", "const f=s.e.product\n    leaveGuideF(s)\n    if(f.page!=='open'){")
    edit("const el=document.createElement(field?(item.kind==='textarea'?'textarea':'input'):'button')","""const guideLink=key.startsWith('guide-link:')&&Object.hasOwn(liveGuidesF,key.slice(11))
        const el=document.createElement(field?(item.kind==='textarea'?'textarea':'input'):guideLink?'a':'button')""")
    edit("el.type='button'\n           if(s.reader)el.textContent", """if(guideLink){
             el.className='guide-link'
             el.href='#try-'+key.slice(11)
             el.target='_blank'
             el.rel='noopener noreferrer'
           }else el.type='button'
           if(s.reader)el.textContent""")
    edit('</style></head>\n<body><svg width="0"','''#app:not(.reader) a.guide-link{display:block;position:absolute;cursor:pointer;border-radius:8px}
#app:not(.reader) a.guide-link:hover{box-shadow:inset 0 0 0 1px #035f50;background:#00997710}
#app a.guide-link:focus-visible{outline:3px solid #15479a;outline-offset:2px}
#app.reader a.guide-link{display:inline-flex;align-items:center;min-height:44px;padding:8px 12px;color:#075247}
</style></head>\n<body><svg width="0"''')
    return text


def save(name,content):
    file=root/name
    raw=content.encode('utf-8')
    if file.exists() and file.read_bytes()==raw:return
    temp=file.with_name(name+'.building')
    with temp.open('xb') as f:f.write(raw)
    os.replace(temp,file)


if __name__=='__main__':
    text=compose()
    save('Ohmkind.html',text)
    start='const s=createF(),byId=id=>document.getElementById(id)'
    assert text.count(start)==1
    intro=text.replace(start,start+"\n goF(s.e.product,'welcome')").replace('Ohmkind · Device studio','Ohmkind · Give your idea a circuit.')
    save('Meet-Ohmkind.html',intro)
    print('Ohmkind',len(text.encode()),'bytes, sha256',hashlib.sha256(text.encode()).hexdigest())
