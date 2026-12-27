"""Single-file distribution. No external scripts, remote fonts or account required."""
from pathlib import Path
import json
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
APP=HERE/'app'
MODULES='import plan sim impedance inplace evidence lab art board plots views panels tools controller serial tour decisions feed snapshot learn'.split()
def build():
    kit=dict(decks={p.stem:p.read_text() for p in [*sorted((ROOT/'examples').glob('*.asc')),*sorted((ROOT/'examples').glob('*.cir')),HERE/'examples/inductor.cir',HERE/'examples/fanout.cir']},impedances=json.loads((HERE/'examples/impedance.json').read_text()))
    import sys
    sys.path.insert(0,str(ROOT))
    from strategy import choose
    kit["advice"]={k:choose(k) for k in ["contact","occupancy","wiring","short","polarity","identity","capacitance","performance"]}
    kit["tour"]=json.loads((HERE/"data/sensor-tour.json").read_text())
    kit["labels"]=json.loads((HERE/'hardware/optical-codes.json').read_text())
    code=['"use strict";','const KIT='+json.dumps(kit,separators=(',',':')).replace('<','\\u003c')+';',(APP/'asc.js').read_text()]
    code+=[(APP/(mod+'.js')).read_text() for mod in MODULES+['browser']]
    js='\n'.join(code)
    assert '</script' not in js.lower()
    html=(APP/'window.html').read_text().replace('/*BUNDLE*/',js)
    (ROOT/'BenchGuide-C.html').write_text(html)
    print('Built BenchGuide-C.html',len(html),'characters')
if __name__=='__main__':build()
