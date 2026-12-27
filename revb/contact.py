"""Conservative dry-contact classifier with independent occupancy and loop checks."""
import math,statistics
GAIN=5+80000/820
def ok(v):return type(v) in (float,int) and math.isfinite(v)
def estimate(raw):
    if raw.get('reference_ok') is not True or raw.get('pickup_ok') is not True:
        return 'unknown',None
    if not ok(raw.get("residual_uv")) or not 0<=raw["residual_uv"]<=5:return "unknown",None
    rows=raw['samples']
    if len(rows)<8 or any(len(r)!=4 or any(not ok(v) or abs(v)>1.8 for v in r) for r in rows):
        return 'unknown',None
    # Offset-cancelled on-minus-off. Both channels simultaneous in each state.
    amps=[(a-c)/GAIN/100 for a,b,c,d in rows]
    volts=[(b-d)/GAIN for a,b,c,d in rows]
    if any(not 8e-6<i<42e-6 for i in amps) or any(abs(v)>.012 for v in volts):
        return 'unknown',None
    ratios=[v/i for v,i in zip(volts,amps)]
    r=statistics.median(ratios)
    u=max(.15,3*statistics.stdev(ratios))+raw["residual_uv"]*1e-6/min(amps)
    if r-u<-.5 or u>1:return 'unknown',r
    if r+u<=1:return 'good',r
    if r-u>=2:return 'poor',r
    return 'unknown',r

def occupancy(values):
    if len(values)<3 or any(not ok(v) or not 0<=v<=1 for v in values):return None
    if min(values)>.8:return True
    if max(values)<.2:return False
    return None

def decode(raw):
    # Tag and pad mapping are external observations, never filled from the design.
    bodies={};used=set()
    for ref,tag in raw['tags'].items():
        pins=[]
        for h in tag['ends']:
            if h in used:raise ValueError('repeated hole')
            used.add(h)
            occ=occupancy(raw['optical'].get(h,[]))
            condition,r=estimate(raw['kelvin'].get(h,{})) if occ else ('unknown',None)
            pins.append(dict(hole=h,occupied=occ,contact=condition,ohm=r))
        bodies[ref]=dict(kind=tag['class'],reading=tag.get('value'),pins=pins)
    holes={a+str(i) for a in 'ABCDE' for i in range(1,13)}
    full=used<=holes and all(occupancy(raw['optical'].get(h,[])) is False for h in holes-used)
    links=[]
    for a in range(1,13):
        for b in range(a+1,13):
            v=raw['pairs'].get(str(a)+'-'+str(b))
            if not ok(v) or v<0 or 1<v<100:full=False
            elif v<=1:links.append([a,b])
    return dict(parts=bodies,links=links,complete_scan=full,revision=raw['revision'],load=raw['load'])
