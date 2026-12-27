"""Convert independent, externally collected inspection records into a case.
No test commands. Resistance cutoffs are hypotheses for fixture characterization.
"""
import json,sys,itertools,math
from bench import fingerprint

def resistance(v):
    if type(v) not in (float,int) or not math.isfinite(v) or v<0:
        raise ValueError('expected finite compensated resistance')
    return 'good' if v<=1 else 'open' if v>=100 else 'poor'

def observe(record):
    contacts=record['contact_ohm']
    seen=set(); bodies={};links=[]
    occupied=set(record['occupied'])
    for r,body in record['tags'].items():
        pins=[]
        for h in body['holes']:
            if h in seen: raise ValueError('socket collision')
            seen.add(h)
            pins.append(dict(hole=h,occupied=h in occupied,
                             contact=resistance(contacts[h]) if h in contacts else 'unknown'))
        bodies[r]=dict(kind=body['kind'],reading=body.get('reading'),pins=pins)
    complete=not (occupied-seen)
    pairs=record['pairs_ohm']
    for a,b in itertools.combinations(range(1,13),2):
        key='%d-%d'%(a,b)
        if key not in pairs:
            complete=False
            continue
        state=resistance(pairs[key])
        if state=='good': links.append([a,b])
        if state=='poor': complete=False
    return dict(parts=bodies,links=links,complete_scan=complete,load=record['load'],revision=record['revision'])

if __name__=='__main__':
    raw=json.load(open(sys.argv[1]))
    case=dict(src=raw['src'],out=raw['out'],obs=observe(raw))
    print('Capture binding',fingerprint(**case),file=sys.stderr)
    print(json.dumps(case,indent=2))
