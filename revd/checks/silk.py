from pathlib import Path
import sys,math,zipfile,json,csv
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'hardware'))
from inspect_cam import layer,h
results={}
for name in ['guide','scope','cold','kelvin','cutoff']:
    with zipfile.ZipFile(base/'hardware'/(name+'-cam.zip')) as z:
        get=lambda ext:z.read(name+'.'+ext).decode()
        pads=list(layer(get('GTS')))
        symbols=list(layer(get('GTO')))
    d=json.loads((base/'hardware'/name/'design.json').read_text())
    rows=[q for q in d['pads'] if q['ref'][0] in 'UK' and q['pin']==1]
    found=[];margin=20.
    for tool,pt in symbols:
        x,y=pt[:2]
        if len(pt)==2:
            assert tool[1]==.52
            nearest=min(rows,key=lambda p:math.hypot(p['x']-x,p['y']-y))
            assert math.hypot(nearest['x']-x,nearest['y']-y)<=7
            found.append(nearest['ref'])
        a,b=pt[-2:]
        for shape,(u,v) in pads:
            if (min(y,b)-v)*h>2 or (v-max(y,b))*h>2:continue
            for k in range(11):
                dx=abs(x+(a-x)*k/10-u)*h;dy=abs(y+(b-y)*k/10-v)*h
                diff=math.hypot(dx,dy)-shape[1]/2 if shape[0]=='C' else math.hypot(max(0,dx-shape[1]/2),max(0,dy-shape[2]/2))
                margin=min(margin,diff-tool[1]/2)
    assert set(found)==set(p['ref'] for p in rows) and len(found)==len(rows)
    assert margin>=.17,(name,margin)
    results[name]=dict(marks=found,strokes=len(symbols)-len(found),sampled_mask_gap_mm=round(margin,4))
(base/'data/silk.json').write_text(json.dumps(results,indent=2)+'\n')
print(results)
