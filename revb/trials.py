"""Independent continuous RC oracle, measured-domain noise and opaque challenge records."""
import gzip,random,math,statistics,time,itertools,json,sys
from pathlib import Path
from bench import analyze,verify,fingerprint
from revb.contact import decode
from reduce import reduce
from response import FREQ

D=Path(__file__).parent/'data'
def save(file,obj):
    text=json.dumps(obj,sort_keys=True,allow_nan=False,indent=None if file.endswith('.gz') else 2)
    if file.endswith('.gz'):(D/file).write_bytes(gzip.compress(text.encode(),mtime=0))
    else:(D/file).write_text(text+'\n')
def load(file):
    data=(D/file).read_bytes()
    return json.loads(gzip.decompress(data) if file.endswith('.gz') else data)

def synth(seed,kind,revision):
    rng=random.Random(seed)
    a,b,c=rng.sample(range(1,13),3)
    R=rng.choice([6800,10000,15000])
    C=rng.choice([68,82,100])*1e-9
    src=f'V1 in 0 1\nR1 in out {R}\nC1 out 0 {C:.10g}\n.end'
    R*=rng.uniform(.996,1.004)
    C*=rng.uniform(.98,1.02)
    if kind=='capacitance':C*=10
    amp=.76 if kind=='performance' else 1.
    parts={'V1':('V',None,['A'+str(a),'A'+str(b)]),'R1':('R',R,['B'+str(a),'A'+str(c)]),
           'C1':('C',C,['B'+str(c),'B'+str(b)])}
    # Nominal buffered selector equivalent for this analytical experiment.
    raw=dict(revision=revision,tags={},optical={},kelvin={},pairs={},load=dict(series=10100.,rin=100e6,cin=95e-12,stray=20e-12))
    for h in [s+str(n) for s in 'ABCDE' for n in range(1,13)]:raw['optical'][h]=[rng.uniform(0,.12) for _ in range(3)]
    for i,j in itertools.combinations(range(1,13),2):raw['pairs'][str(i)+'-'+str(j)]=1e6
    for r,(k,v,ends) in parts.items():
        raw['tags'][r]={'class':k,'value':v,'ends':ends}
        for h in ends:
            target=h=='A'+str(c)
            if target and kind=='occupancy':continue
            raw['optical'][h]=[rng.uniform(.9,1) for _ in range(3)]
            resistance=rng.uniform(5,32) if target and kind=='contact' else rng.uniform(.08,.45)
            current=(2*150/33620)/(149.33+100+resistance)
            rows=[]
            for _ in range(12):
                o1,o2=rng.uniform(-.018,.018),rng.uniform(-.018,.018)
                rows.append([o1+102.56*100*current+rng.gauss(0,2e-5),o2+102.56*current*resistance+rng.gauss(0,3e-5),o1,o2])
            raw['kelvin'][h]=dict(reference_ok=True,pickup_ok=True,residual_uv=2,samples=rows)
    if kind=='dropout':raw['optical']['B'+str(c)]=[.1,.6,.88]
    case=dict(src=src,raw=raw,plan={k:list(v[2]) for k,v in parts.items()})
    if kind in ('contact','occupancy','dropout'):return case
    # Independent closed-form two-pole transfer of source R, C, probe branch and stray.
    r=10100.;g=1/100e6;cp=95e-12;ct=C+20e-12
    d0=1+(r+R)*g;d1=(r+R)*cp+R*ct*(1+r*g);d2=R*ct*r*cp
    u=(d1+math.sqrt(d1*d1-4*d2*d0))/(2*d0);v=d2/d0/u
    def block(a,b,fs):
        return dict(hz=fs,volts=[[round(x+rng.gauss(0,.0001),7) for x in row] for row in [a,b]],simultaneous=True)
    blocks={'dc':block([1]*128,[amp/d0]*128,20000),'tones':[]}
    times=[max(0,i-32)/20000 for i in range(128)]
    blocks['step']=block([0]*32+[1]*96,[amp/d0*(1-(u*math.exp(-t/u)-v*math.exp(-t/v))/(u-v)) for t in times],20000)
    for freq in FREQ:
        s=2j*math.pi*freq
        z=amp/(d0+s*d1+s*s*d2)
        angles=[2*math.pi*i/100 for i in range(200)]
        blocks['tones'].append(dict(**block([1+math.cos(t) for t in angles],[amp/d0+z.real*math.cos(t)-z.imag*math.sin(t) for t in angles],freq*100),frequency=freq,reference_phase_deg=0))
    # Freeze acquisition provenance when collecting, never rebind during scoring.
    blocks['binding']=fingerprint(src,'out',decode(raw))
    case['blocks']=blocks
    return case
def make():
    rng=random.Random(48904)
    labels=['healthy','contact','occupancy','capacitance','performance']*12+['dropout']*2
    rng.shuffle(labels);cases={};truth={};repaired={}
    for k in labels:
        token='%014x'%rng.getrandbits(56);seed=rng.getrandbits(30)
        cases[token]=synth(seed,k,1);truth[token]=k
        if k not in ('healthy','dropout'):repaired[token]=synth(seed,'healthy',2)
    save('inputs.json.gz',cases);save('labels.json',truth);save('returns.json.gz',repaired)
def ingest(record):
    obs=decode(record['raw'])
    plan=record.get('plan')
    case=dict(src=record['src'],out=record.get('out','out'),obs=obs,plan=plan)
    if 'blocks' in record:case=reduce(case,record['blocks'])
    return case
def predict():
    out={}
    for key,row in load('inputs.json.gz').items():
        start=time.perf_counter();case=ingest(row);d=analyze(**case)
        out[key]=dict(ms=(time.perf_counter()-start)*1000,result=d['diagnosis'],checks=d['checks'],next=d['follow_up'])
    save('calls.json',out)
def score():
    gold=load('labels.json');out=load('calls.json')
    assert gold.keys()==out.keys()
    fixes=load('returns.json.gz');inputs=load('inputs.json.gz')
    traces={};matrix={}
    for key,k in gold.items():
        pred=out[key]['result']
        counts=matrix.setdefault(k,{})
        counts[pred]=counts.get(pred,0)+1
        if key in fixes and pred not in ('unknown','healthy'):
            a,b=ingest(inputs[key]),ingest(fixes[key])
            traces[key]=dict(**verify(a,b),action='synthetic restore',checks=analyze(**b)['checks'])
    targets=[k for k in gold if gold[k]!='dropout']
    count=lambda test:sum(test(gold[k],out[k]['result']) for k in targets)
    summary=dict(matrix=matrix,scorable=len(targets),total=len(gold),
                 correct=count(lambda a,b:a==b),misses=count(lambda a,b:a!='healthy' and a!=b),
                 false_alarms=count(lambda a,b:a=='healthy' and b not in ('healthy','unknown')),
                 abstentions=sum(row['result']=='unknown' for row in out.values()),
                 coverage=sum(row['result']!='unknown' for row in out.values())/len(out),
                 conservative_accuracy=count(lambda a,b:a==b)/len(out),
                 p95_ms=statistics.quantiles([row['ms'] for row in out.values()],n=20,method='inclusive')[18],
                 interventions=len(traces),passed=sum(t['verified_replay'] for t in traces.values()))
    save('traces.json',traces);save('summary.json',summary)
    print(summary)
    assert summary['misses']==summary['false_alarms']==0 and summary['passed']==48
    assert matrix['dropout']=={'unknown':2}
    assert all(out[key]['checks']['dc']['pass'] and not out[key]['checks']['db']['pass'] for key,k in gold.items() if k=='capacitance')
if __name__=='__main__':{'make':make,'predict':predict,'score':score}[sys.argv[1]]()
