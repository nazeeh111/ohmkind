"""Cross-check the displayed calculations and projected board against native sources."""
from pathlib import Path
import gzip,hashlib,json,math,sys,subprocess,csv
from dataclasses import replace
from lead import db,ph,nodal,edge,components,corners
from revd.hi_z import reference

base=Path(__file__).resolve().parent

def need(ok,reason):
    if not ok:raise ValueError(reason)


def check(save=False):
    current=subprocess.run(['node',str(base.parent/'checks/receiver.cjs')],capture_output=True,text=True)
    if current.returncode:raise ValueError(current.stderr[-750:])
    doc=json.loads(current.stdout)
    parts=json.loads((base/'draft/lead/design.json').read_text())
    board=doc['board']
    need(len(board['pads'])==len(parts['pads'])==319,'Lands missing')
    for entry,drawn in zip(parts['pads'],board['pads']):
        x,y,ref,w,h,k,drill,net=drawn
        need([entry[a] for a in ('x','y','ref','pin','net')]==[x,y,ref,k,net],'Moved terminal')
        need(all(abs(q*parts['pitch']-entry[key])<.000005 for q,key in zip((w,h,drill),('w','h','drill'))),'Land size')
    need(len(board['parts'])==len(parts['components'])==108,'Components missing')
    # Re-expand the app's polylines into signed grid steps and compare every track.
    from collections import Counter
    steps=[]
    for net,side,d in board['segments']:
        for route in d.split('M')[1:]:
            coords=[tuple(map(int,p.split())) for p in route.split('L')]
            for (x,y),(u,v) in zip(coords,coords[1:]):
                need((x==u)!=(y==v),'Only orthogonal segments')
                dx=int(u>x)-int(u<x);dy=int(v>y)-int(v<y)
                while (x,y)!=(u,v):
                    steps.append((net,side,x,y,x+dx,y+dy))
                    x+=dx;y+=dy
    need(Counter(steps)==Counter(map(tuple,parts['tracks'])),'Missing or invented track')
    errors=[]
    rows=doc['designs']
    need(len(rows)==21,'Displayed comparison rows missing')
    for q in rows:
        p=replace(edge,tap_pf=edge.tap_pf+q['extra'],skew_ns=q['skew'])
        node,candidate=nodal(p,components,100000,q['hz'])
        old=reference(p,100000,q['hz'])
        bounds=[nodal(p,m,100000,q['hz'])[1] for m in corners]
        for label,v in [('node',node),('lead',candidate),('old',old)]:
            errors.extend([abs(q[label]['db']-db(v)),abs(q[label]['phase']-ph(v))])
        errors.extend([abs(q['worst']['db']-max(abs(db(v)) for v in bounds)),
                       abs(q['worst']['phase']-max(abs(ph(v)) for v in bounds))])
        need(q['permit'] is False and q['hardware'] is False,'Hardware claim')
    need(max(errors)<1e-8,('Plot and reference disagree',max(errors)))
    flat=list(csv.DictReader(doc['csv'].splitlines()))
    for row in flat:
        r=next(q for q in rows if q['hz']==int(row['hz']) and q['extra']==float(row['extra_pf']))
        need(r['reason']==row['reason'] and float(row['proposed_deg'])==r['lead']['phase'],'Wrong CSV comparison')
    need(len(flat)==21,'Truncated CSV')
    raw=gzip.decompress((base/'responses.json.gz').read_bytes())
    summary=json.loads((base/'summary.json').read_text())
    need(hashlib.sha256(raw).hexdigest()==summary['raw_sha256'],'Raw response hash')
    source=json.loads(raw)
    need(len(source['step'])==summary['stepCases']==32,'Transient coverage')
    blocks=source['ac']['blocks']
    need(sum(len(b['complex']) for b in blocks)==summary['ac']==24576,'AC coverage')
    result={'max_abs_numerical_error':max(errors),'comparisons':len(errors),'rows':rows,'strips':12,
        'invalid_actions_refused':doc['refusals'],'matching_copper_steps':len(steps),'terminal_positions':len(board['pads']),'hardware':False}
    if save:
        (base/'study.csv').write_text(doc['csv'])
        (base/'display.json').write_text(json.dumps(result,indent=2)+'\n')
    print('Matched',len(errors),'outputs and',len(steps),'copper steps. Error below',max(errors)+1e-15)


if __name__=='__main__':
    check('--record' in sys.argv)
