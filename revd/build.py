"""Bundle the local D workbench using the proven C parsers, layout and evidence functions."""
from pathlib import Path
import json,sys
here=Path(__file__).resolve().parent
root=here.parent
sys.path.insert(0,str(root))
from strategy import choose
def shared(path):
    """Use C's proven components, leaving its reader protocol and synthetic sensor generator out of D."""
    code=path.read_text()
    def before(marker):
        assert code.count(marker)==1
        return code[:code.index(marker)]
    def fix(old,new):
        assert code.count(old)==1,old
        return code.replace(old,new)
    if path.stem=='inplace':
        code=before('function simulateSelected')
        code=fix('discharged:true,sourceRemoved:true','discharged:true,sourceRemoved:true,reboundChecked:true,stimuliDisconnected:true')
        code=fix("origin:'synthetic practice model'", "origin:'simulated',fixture:w.observed.at(-1).fixture,boardSeq:w.observed.at(-1).frames[2].seq")
    if path.stem=='evidence':
        code=code[code.index('function stableKey'):code.index('class Watch')]+code[code.index('const median='):]
        code=code.replace('unmatched lead tag','unmatched lead observation').replace('adapter identifiers','lead identifiers')
    if path.stem=='lab':
        code=before('function observation(')+code[code.index('function faultPin('):code.index('function reportCopy(')]
    if path.stem=='decisions':code=before('function useTesterValue')
    if path.stem=='plots':
        code=before('function plot(')
        code=fix('drawAsBuilt(g,s,x,y,w,h)','drawObservedD(g,s,x,y,w,h)')
    if path.stem=='art':
        code=before('function colorsForR')+code[code.index('function partArt'):]
        code=fix("colorsForR(p.value).forEach((c,i)=>g.rect([-27,-14,-1,20][i]", "stripeColorsD(p.value).forEach((c,i,arr)=>g.rect((arr.length===5?[-29,-18,-7,4,22]:[-27,-14,-1,20])[i]")
    return code
def build():
    c=root/'revc';app=here/'app'
    decks={p.stem:p.read_text() for p in [root/'examples'/'passive.asc',*sorted((root/'examples').glob('*.cir')),c/'examples'/'inductor.cir',c/'examples'/'fanout.cir',*sorted(p for p in (here/'examples').glob('*.cir') if p.name!='reconstructed.cir')]}
    kit=dict(decks=decks,advice={k:choose(k) for k in ['contact','occupancy','wiring','short','polarity','identity','capacitance','performance']},impedances=json.loads((c/'examples/impedance.json').read_text()))
    for fixture in kit['impedances'].values():
        fixture.update(origin='simulated',deenergized=True,discharged=True,sourceRemoved=True,reboundChecked=True,stimuliDisconnected=True)
    for k,p in [('survey','data/survey.json'),('cost','hardware/cost.json'),('scan','data/scan-summary.json'),('cam','data/cam.json')]:kit[k]=json.loads((here/p).read_text())
    for n in ('guide','scope','cold','cutoff','kelvin'):
        m=json.loads((here/'hardware'/n/'design.json').read_text())
        kit.setdefault('parts',{})[n]=m['components']
    for name in ['session','before','after','ad2']:
        if (here/'examples'/(name+'.json')).exists():kit[name]=json.loads((here/'examples'/(name+'.json')).read_text())
    first=['"use strict";','const KIT='+json.dumps(kit,separators=(',',':')).replace('<','\\u003c')+';']
    from_c='asc import plan impedance inplace evidence lab art plots decisions'.split()
    d_files='sim engine experiments match qualification observe optics digital station logic probes contract systems replay markings scene mini draw schematic scope studio assembly inspect projects program cases hardware budget sessions first notebook paper access io shell'.split()
    code=first+[shared(c/'app'/(name+'.js')) for name in from_c]
    code.extend((app/(name+'.js')).read_text() for name in d_files)
    code.append((app/'mount.js').read_text())
    js='\n'.join(code)
    assert '</script' not in js.lower()
    html=(app/'window.html').read_text().replace('/*BUNDLE*/',js)
    (root/'BenchGuide-D.html').write_text(html)
    print('BenchGuide D',len(html.encode()),'bytes,',len(decks),'projects')
if __name__=='__main__':build()
