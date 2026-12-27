from pathlib import Path
import json
from bench import ROOT
web=ROOT/'revb/web'
def emit():
    code='\n'.join((web/n).read_text() for n in ['asc.js','board.js','work.js'])
    db=json.loads((ROOT/'Replay.html').read_text().split('const db=')[1].split('\n')[0])
    from revb.trials import load,ingest
    from bench import analyze,verify
    cases,labels,fixes=map(load,['inputs.json.gz','labels.json','returns.json.gz'])
    for key,k in labels.items():
        name='measured-'+k+'-0'
        if name in db or k=='dropout':continue
        c=ingest(cases[key])
        d=dict(**analyze(**c),case=c)
        if key in fixes:
            fixed=ingest(fixes[key])
            d.update(fixed=dict(**analyze(**fixed),case=fixed),trace=verify(c,fixed))
        db[name]=d
    template=(web/'view.html').read_text()
    html=template.replace('/*DATA*/','const DB='+json.dumps(db,separators=(',',':')).replace('<','\\u003c')+';').replace('/*CODE*/',code)
    (ROOT/'BenchGuide.html').write_text(html)
if __name__=='__main__':emit()
