"""D high-Z scan path. Models and reduces existing measurements, never drives the board."""
from dataclasses import dataclass,asdict,replace
from math import log10,pi,degrees,cos,sin,isfinite,sqrt
import cmath,json,itertools,random,csv,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent))
from response import FREQ,solve
@dataclass(frozen=True)
class PathModel:
    tap_pf:float=1.8
    input_pf:float=8.
    rin:float=1e9
    guard:float=4700.
    gbw:float=10e6
    isol:float=330.
    switch:float=135.
    branch_pf:float=15.
    common_pf:float=65.
    series:float=470.
    cable_pf:float=25.
    ad2_pf:float=24.
    ad2_ohm:float=1e6
    skew_ns:float=12.
    gain:float=.9999
    offset:float=.0005
    leakage_na:float=1.
    mux_na:float=300.
nominal=PathModel()
# These are explicit engineering acceptance bounds, not guaranteed component extremes.
edge=PathModel(2.2,8.5,5e8,4747.,7e6,333.3,240.,25.,85.,474.7,35.,28.,975000.,40.,.998, .002,10.,2500.)
def db(v):return 20*log10(max(1e-20,abs(v)))
def ph(v):return degrees(cmath.phase(v))
def transfer(p,rs,f):
    """Terminal capacitance, protected follower, mux and probe, solved right to left."""
    s=2j*pi*f
    ya=1/p.ad2_ohm+s*(p.cable_pf+p.ad2_pf)*1e-12
    ym=s*p.common_pf*1e-12+ya/(1+p.series*ya)
    yp=s*p.branch_pf*1e-12+ym/(1+p.switch*ym)
    hi=p.gain*cmath.exp(-s*p.skew_ns*1e-9)/(1+s/(2*pi*p.gbw))
    yi=1/p.rin+s*p.input_pf*1e-12
    yt=s*p.tap_pf*1e-12+yi/(1+p.guard*yi)
    return hi/((1+rs*yt)*(1+p.guard*yi)*(1+p.isol*yp)*(1+p.switch*ym)*(1+p.series*ya))
def reference(p,rs,f):
    # Independent nodal equations for raw synthetic complex readings.
    s=2j*pi*f;g=1/max(rs,1e-6);r=1/p.guard;i=1/p.isol;k=1/p.switch;o=1/p.series
    v=1/p.ad2_ohm
    a=solve([[g+r+s*1e-12*p.tap_pf,-r,0,0,0,g],
      [-r,r+1/p.rin+s*1e-12*p.input_pf,0,0,0,0],
      [0,-i*p.gain/(1+s/(2*pi*p.gbw)),i+k+s*1e-12*p.branch_pf,-k,0,0],
      [0,0,-k,k+o+s*1e-12*p.common_pf,-o,0],
      [0,0,0,-o,o+v+s*1e-12*(p.cable_pf+p.ad2_pf),0]])
    return a[4]*cmath.exp(-s*p.skew_ns*1e-9)
def dc_error_mv(p,rs):
    # 1.75 V maximum tested level. Sum magnitudes conservatively.
    return 1000*(1.75*abs(1-transfer(p,rs,0))+abs(p.offset)+
        abs(p.leakage_na)*1e-9*(rs+p.guard)+abs(p.mux_na)*1e-9*(p.isol+p.switch+p.series))
def step_trace(p,rs):
    # Backward Euler integration at fine internal time steps. 0 to 1 V small-signal increment.
    # Limit test to aligned samples after 50 us. Not a model of overload recovery.
    dt=50e-9;g=1/rs;r=1/p.guard;i=1/p.isol;k=1/p.switch;o=1/p.series
    q=[z*1e-12/dt for z in [p.tap_pf,p.input_pf,1e12/(2*pi*p.gbw),p.branch_pf,p.common_pf,p.cable_pf+p.ad2_pf]]
    a=[[g+r+q[0],-r,0,0,0,0],[-r,r+1/p.rin+q[1],0,0,0,0],[0,-p.gain,1+q[2],0,0,0],
       [0,0,-i,i+k+q[3],-k,0],[0,0,0,-k,k+o+q[4],-o],[0,0,0,0,-o,o+1/p.ad2_ohm+q[5]]]
    cols=[solve([row+[int(j==u)] for u,row in enumerate(a)]) for j in range(6)]
    def mul(x):return [sum(v*c for v,c in zip(row,x)) for row in zip(*cols)]
    x=[0.]*6;trace=[]
    # 250 us is enough to establish the single-pole tail for the slowest test here.
    for t in range(1,5001):
        b=[v*c for v,c in zip(x,q)];b[0]+=g;x=mul(b)
        if t%1000==0 or t in (1,2,5,10,20,40,60,100,200,400,800):trace.append([t*dt*1e6,x[-1]])
    return trace
def valid_z(z):return len(z)==2 and all(type(q) in (float,int) and isfinite(q) for q in z)
def correct(profile,measurement):
    # Calibration applies only to the exact acquired lane, frequency and assembly.
    for k in ('route','channel','serial','hz','build','range_v'):
        if measurement.get(k)!=profile.get(k) or not profile.get(k):raise ValueError('different or missing '+k)
    for record in [profile,measurement,profile['witness']]:
        if any(type(record.get(k)) is not int for k in ['route','channel','range_v']) or record['range_v']!=5:
            raise ValueError('invalid ADC metadata')
        if any(type(record.get(k)) is not str or not record[k].strip() for k in ['serial','build']):raise ValueError('missing hardware identity')
    if not all(type(q) is int for q in [profile['hz'],measurement['hz'],profile['made_ns'],profile['expires_ns'],measurement['at_ns']]):raise ValueError('invalid time or frequency')
    if type(measurement.get('tap_count')) is not int or measurement['tap_count']!=1 or measurement.get('uncoupled') is not True:
        raise ValueError('multiple or unknown taps require a separate loaded model')
    if profile['mode']!='scan-D' or measurement['mode']!='scan-D':raise ValueError('wrong mode')
    if not 0<=profile['made_ns']<=measurement['at_ns']<profile['expires_ns']:raise ValueError('profile timing')
    if not (1<=profile['route']<=12 and profile['hz'] in FREQ and profile['channel'] in [1,2]):raise ValueError('route bounds')
    a,b,h,z=[complex(*v) if valid_z(v) else None for v in [profile['direct'],profile['span'],profile['check'],measurement['raw']]]
    if None in (a,b,h,z) or min(map(abs,(a,b,h)))<.1 or abs(a-b)<1e-7:raise ValueError('insufficient separation')
    r=measurement['source_ohm']
    if type(r) not in (int,float) or not 0<=r<=1e5 or measurement.get('source_verified') is not True:raise ValueError('unknown source')
    if not (profile['span_ohm']==220000 and profile['check_ohm']==68000):raise ValueError('standards')
    yin=(a/b-1)/profile['span_ohm']
    # Low-frequency phase differences do not establish picofarads. Use a separate
    # full-scale complex span at 10 kHz and a low-frequency conductance witness.
    witness=profile['witness']
    if any(witness.get(k)!=profile.get(k) for k in ('route','channel','serial','build','range_v','made_ns','expires_ns')):raise ValueError('wrong witness')
    if witness['mode']!='scan-D' or witness['frequencies']!=[10,10000] or witness['standard']!=1000000:raise ValueError('missing low and high anchors')
    def calc(pair):
        if len(pair)!=2 or not all(valid_z(x) for x in pair):raise ValueError('anchor record')
        open_,span=map(lambda x:complex(*x),pair)
        if not .93<abs(open_)<1.07 or abs(span)<.45:raise ValueError('invalid anchor')
        return (open_/span-1)/witness['standard']
    lo=calc(witness['low']);hi=calc(witness['high'])
    for drive,f in [(a,profile['hz']),(complex(*witness['low'][0]),10),(complex(*witness['high'][0]),10000)]:
        ratio=drive/transfer(nominal,0,f)
        if abs(db(ratio))>.08 or abs(ph(ratio))>.3:raise ValueError('direct transfer outside qualified range')
    if profile['hz'] in [10,10000]:
        anchor=complex(*witness['low' if profile['hz']==10 else 'high'][0])
        if abs(a/anchor-1)>.001:raise ValueError('direct and open witness disagree')
    cap=hi.imag/(2*pi*10000)
    if not 3e-12<=cap<=11e-12 or not 0<lo.real<=2.2e-9:raise ValueError('outside loading window')
    estimated=lo.real+(hi.real-lo.real)*(profile['hz']/10000)**2+2j*pi*profile['hz']*cap
    if abs(estimated-yin)*profile['span_ohm']>.0007:raise ValueError('span and anchors disagree')
    # Retain the actual per-frequency transfer, with the fitted loading term.
    yin=estimated
    verify=h*(1+profile['check_ohm']*yin)/a
    if abs(verify-1)>.005:raise ValueError('withheld check')
    factor=(1+r*yin)/a
    if abs(db(factor))>.5 or abs(ph(factor))>5:raise ValueError('raw transfer outside D envelope')
    return z*factor
def xy(q):return [q.real,q.imag]
def model_grid():
    rng=random.Random(41312);profiles={};calls=[]
    def sample(v):return xy(v*(1+complex(rng.uniform(-.00002,.00002),rng.uniform(-.00002,.00002))))
    independent=random.Random(11983)
    def anchor(v):return xy(v*(1+complex(independent.uniform(-.00002,.00002),independent.uniform(-.00002,.00002))))
    for col,lane in itertools.product(range(1,13),[1,2]):
        d=asdict(nominal);ext=asdict(edge)
        p=PathModel(**{k:rng.uniform(min(v,ext[k]),max(v,ext[k])) for k,v in d.items()})
        witness=dict(mode='scan-D',serial='SIMULATOR',build='D-coupon',route=col,channel=lane,range_v=5,made_ns=1,expires_ns=5000,
                     frequencies=[10,10000],standard=1000000,
                     low=[anchor(reference(p,r,10)) for r in (0,1e6)],high=[anchor(reference(p,r,10000)) for r in (0,1e6)])
        for hz in FREQ:
            base=dict(mode='scan-D',serial='SIMULATOR',build='D-coupon',route=col,channel=lane,hz=hz,range_v=5)
            key=f'{col}-{lane}-{hz}'
            pr=dict(**base,made_ns=1,expires_ns=5000,witness=witness,direct=sample(reference(p,0,hz)),span_ohm=220000,
                    span=sample(reference(p,220000,hz)),check_ohm=68000,check=sample(reference(p,68000,hz)))
            profiles[key]=pr
            for r in [1000,10000,100000,1000000]:
                v=reference(p,r,hz)
                assert abs(v-transfer(p,r,hz))<1e-9
                actual=1/(1+.00003j*hz)
                measurement=dict(**base,raw=sample(v*actual),at_ns=160,source_ohm=r,source_verified=True,tap_count=1,uncoupled=True)
                try:
                    corr=correct(pr,measurement)/actual
                    ref=dict(db=db(corr),phase=ph(corr))
                except ValueError as why:ref=dict(refusal=str(why))
                calls.append(dict(key=key,raw=measurement,truth=xy(actual),before=[db(v),ph(v)],after=ref))
    return profiles,calls

def run():
    data=ROOT/'data'
    profiles,calls=model_grid()
    (data/'scan-trials.json').write_text(json.dumps(dict(profiles=profiles,measurements=calls),separators=(',',':'))+'\n')
    stats={}
    for r in [1000,10000,100000,1000000]:
        rows=[c for c in calls if c['raw']['source_ohm']==r];good=[c for c in rows if 'db' in c['after']]
        vals=[[a for a in (db(transfer(edge,r,f)),ph(transfer(edge,r,f)))] for f in FREQ]
        stats[r]=dict(total=len(rows),accepted=len(good),
         worst_raw_db=max(abs(z[0]) for z in vals),worst_raw_deg=max(abs(z[1]) for z in vals),
         worst_dc_mv=dc_error_mv(edge,r),nominal_10k=[db(transfer(nominal,r,10000)),ph(transfer(nominal,r,10000))],
         corrected_db=max((abs(c['after']['db']) for c in good),default=None),corrected_deg=max((abs(c['after']['phase']) for c in good),default=None))
    wave={str(r):step_trace(edge,r) for r in stats}
    (data/'step-response.json').write_text(json.dumps(wave,indent=1)+'\n')
    stress=replace(edge,tap_pf=8,input_pf=18.)
    stats['stress_26pF']=[db(transfer(stress,1e5,1e4)),ph(transfer(stress,1e5,1e4))]
    old=1/(1+(1/1e8+2j*pi*10000*95e-12)*110100)
    stats['revC']=[db(old),ph(old)]
    stats['nominal']=asdict(nominal);stats['envelope_point']=asdict(edge)
    stats['coupled_raw_deg']={str(n):ph(transfer(edge,1e5*n,1e4)) for n in [1,2,3]}
    stats['timing']=dict(skew_40ns_deg=360*10000*40e-9,settle_us=5000,
      unbuffered_1pC_into_85pF_mv=1e3/85,minimum_after_enable_ms=405,active_bound_ms=185)
    if (data/'survey.json').exists():
        survey=json.loads((data/'survey.json').read_text())
        assert survey['virtual'] and len(survey['starts_ns'])==11 and 0<survey['seconds']<5
        gaps=[(b-a)/1e6 for a,b in zip(survey['starts_ns'],survey['starts_ns'][1:])]
        assert min(gaps)>=405
        assert len(survey['routes'])==11
        for j,r in enumerate(survey['routes']):
            assert r['enable_ns']-r['address_ns']>=3000000 and r['before_ns']-r['enable_ns']>=5000000
            if j:assert r['open_ns']-survey['routes'][j-1]['enable_ns']>=405000000
        stats['timing'].update(route_cadence_ms=min(gaps),survey_11_last_start_s=sum(gaps)/1000,
            simulated_completion_s=survey['seconds'],switch_initial_v=max(x['initial_v'] for x in survey['settling']),
            largest_tau_us=max(x['tau_s'] for x in survey['settling'])*1e6)

    (data/'scan-summary.json').write_text(json.dumps(stats,indent=2)+'\n')
    print(stats[100000],stats[1000000],stats['stress_26pF'],flush=True)
    for r in [1000,10000,100000]:
        q=stats[r]
        assert q['accepted']==168 and q['worst_raw_db']<.5 and q['worst_raw_deg']<5 and q['worst_dc_mv']<20
        assert max(abs(1-y) for t,y in wave[str(r)] if t>=49.9)+q['worst_dc_mv']/1000<.05
        assert q['corrected_db']<.5 and q['corrected_deg']<5
    assert stats[1000000]['accepted']==0
    assert abs(stats['stress_26pF'][1])>5 and stats[1000000]['worst_raw_deg']>5
if __name__=='__main__':run()
