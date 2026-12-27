from strategy import choose
"""Observation analysis. Only fixture() and replay() know how faults are injected."""
import hashlib,json,random
from copy import deepcopy
from functools import lru_cache
from pathlib import Path
from circuit import parse,layout,equivalence,inspect,strip
from response import simulate,envelope,compare,LOAD,FREQ,DT

ROOT=Path(__file__).resolve().parent
DECKS={p.stem:p.read_text() for p in sorted((ROOT/'examples').glob('*')) if p.suffix in ('.asc','.cir')}
FAULTS=['healthy','contact','occupancy','short','wiring','polarity','capacitance','performance']

def fingerprint(src,out,obs):
    return hashlib.sha256(json.dumps([src,out,obs],sort_keys=True,allow_nan=False).encode()).hexdigest()

@lru_cache(maxsize=24)
def predicted(src,out,load_text):
    return envelope(parse(src),out,json.loads(load_text))

def analyze(src,out,obs,capture=None,plan=None):
    parts=parse(src)
    if type(obs.get('revision')) is not int or obs['revision']<1: raise ValueError('invalid revision')
    if plan is None: plan=layout(parts)
    if not equivalence(parts,plan): raise ValueError('plan does not reproduce the netlist')
    measured,errors=inspect(parts,obs)
    digest=fingerprint(src,out,obs)
    result=dict(parts=parts,plan=plan,as_built=measured,issues=errors,digest=digest,
                simulated_only=True,checks={},frequencies=FREQ,dt=DT)
    def decision(kind,action):
        return dict(**result,diagnosis=kind,next=action,follow_up=choose(kind))
    if errors:
        return decision(errors[0][0],'Keep power disconnected. Inspect '+str(errors[0][1])+' and repeat structural checks.')
    if not capture or capture.get('binding')!=digest:
        return decision('unknown','No current capture. Repeat checks for this revision.')
    nominal,bounds=predicted(src,out,json.dumps(obs['load'],sort_keys=True))
    checks=compare(capture['samples'],nominal,bounds)
    result.update(nominal=nominal,bounds=bounds,checks=checks)
    for r,p in parts.items():
        v=measured[r]['value']
        if r[0] in 'RCL':
            if type(v) not in (float,int) or not 0<v<1e15:
                return decision('unknown','Obtain independent part evidence for '+r)
            if abs(v/p['value']-1)>.10:
                return decision('capacitance' if r[0]=='C' else 'identity',
                                'Check the marking on '+r+' first. Confirm off-board before replacement.')
    if not all(x['pass'] for x in checks.values()):
        return decision('performance','Review the two recorded channels for clipping and gain error before probing again.')
    return decision('healthy','All supplied replay checks passed. Physical validation pending.')

def replay(src,out,fault,seed,rev=1,alternate=False):
    parts=parse(src)
    plan=layout(parts)
    rng=random.Random(seed)
    if alternate:
        ids=list(range(1,13));rng.shuffle(ids)
        plan={r:[h[0]+str(ids[strip(h)-1]) for h in hs] for r,hs in plan.items()}
    obs={'revision':rev,'load':LOAD.copy(),'complete_scan':True,'links':[],'parts':{}}
    plant=deepcopy(parts)
    for r,p in parts.items():
        if r[0] in 'RCL': plant[r]['value']*=rng.uniform(.995,1.005)
        obs['parts'][r]=dict(kind=r[0],reading=plant[r]['value'] if r[0] in 'RCL' else None,
                            pins=[dict(hole=h,occupied=True,contact='good') for h in plan[r]])
    def first(k):
        return next((r for r in parts if r[0]==k),None)
    c=first('C'); v=first('V'); r=first('R') or c or v
    if fault in ('capacitance','polarity') and not c: raise ValueError('fixture needs C')
    if fault not in FAULTS or not v: raise ValueError('select a valid fixture with voltage source')
    pin=obs['parts'][r]['pins'][0]
    if fault=='contact': pin['contact']='poor'
    if fault=='occupancy': pin.update(occupied=False,contact='open')
    if fault=='short': obs['links']=[list(map(strip,plan[v]))]
    if fault=='wiring':
        free=set(range(1,13))-{strip(h) for hs in plan.values() for h in hs}
        if not free: raise ValueError('need a free strip')
        pin['hole']='E'+str(min(free))
    if fault=='polarity': obs['parts'][c]['pins'].reverse()
    if fault=='capacitance':
        plant[c]['value']*=10
        obs['parts'][c]['reading']=plant[c]['value']
    if fault=='performance' and first('E'): plant[first('E')]['value']*=.72
    capture=None
    if fault in ('healthy','capacitance','performance'):
        samples=simulate(plant,out,obs['load'],sub=4)
        for key,row in samples.items():
            for i,x in enumerate(row):
                if fault=='performance' and not first('E'):
                    x+=-3 if key=='db' else 0
                    if key in ('dc','step'): x*=.71
                row[i]=x+rng.uniform(-1,1)*{'dc':.002,'step':.002,'db':.07,'phase':.25}[key]
        capture={'binding':fingerprint(src,out,obs),'samples':samples,'origin':'synthetic'}
    return dict(src=src,out=out,obs=obs,capture=capture,plan=plan)

def verify(before,after):
    if before['src']!=after['src'] or before['out']!=after['out']:
        raise ValueError('design changed')
    if after['obs']['revision']<=before['obs']['revision']: raise ValueError('stale revision')
    a,b=analyze(**before),analyze(**after)
    if a['diagnosis'] in ('healthy','unknown'): raise ValueError('no established initial failure')
    return {'before':a['diagnosis'],'after':b['diagnosis'],'repeat':['structure','identity','dc','step','db','phase'],
            'verified_replay':b['diagnosis']=='healthy' and len(b['checks'])==4,
            'revisions':[a['digest'],b['digest']]}
