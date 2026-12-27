"""Generate ordinary-lead inputs. Uses a continuous state transition for each active and passive tap.
No call to the D UI, decision function, receiver correction or its numerical solver."""
from pathlib import Path
import cmath, math, random, itertools, json, gzip, sys
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from circuit import parse
from revc.examples.impedance import fixture
from revc.checks.challenge import expstep
D=root/'revd'/'data'
def store(name,obj):
    payload=json.dumps(obj,sort_keys=True,allow_nan=False,separators=(',',':')).encode()
    (D/name).write_bytes(gzip.compress(payload,mtime=0) if name.endswith('.gz') else payload)

def waveform(family,values,load,gain,rng):
    # For each tap the state includes the node voltage and the guarded input.
    # A zero output impedance at an ideal follower isolates its input load.
    g=1/values['R1'];u=1/load['series'];q=1/load['rin'];p=load['cin'];c=values['C1']+load['stray']
    first=[-(g+u)/c,u/c]
    tap=[u/p,-(u+q)/p]
    if family=='active':
        a=values['E1']
        matrix=[[*first,0,g/c],[*tap,0,0],[a*u/p,0,-(u+q)/p,0],[0]*4]
    elif family=='passive':
        matrix=[[*first,g/c],[*tap,0],[0]*3]
    else:
        k=1/values['R2'];d=values['C2']+load['stray']
        matrix=[[-(g+u+k)/c,u/c,k/c,0,g/c],[*tap,0,0,0],
                [k/d,0,-(k+u)/d,u/d,0],[0,0,*tap,0],[0]*5]
    def h(s):
        ratio=u/(u+q+p*s)
        den=g+s*c+u*(1-ratio)
        if family=='active':return gain*a*ratio*g/den
        if family=='passive':return gain*ratio*g/den
        return gain*ratio*g*k/((den+k)*(k+s*d+u*(1-ratio))-k*k)
    z=[h(2j*math.pi*f) for f in [10,30,100,300,1000,3000,10000]]
    return dict(dc=[h(0)+rng.uniform(-.002,.002)],
        step=[gain*x+rng.uniform(-.002,.002) for x in expstep(matrix,50e-6)],
        db=[20*math.log10(abs(x))+rng.uniform(-.04,.04) for x in z],
        phase=[math.degrees(cmath.phase(x))+rng.uniform(-.15,.15) for x in z])

def scene(family,kind,seed,revision):
    # Reuse geometry and components for a repair, generate all new observations.
    fixed=random.Random(seed);rng=random.Random(seed*157+revision)
    src=(root/'examples'/(family+('.asc' if family=='passive' else '.cir'))).read_text()
    parts=parse(src)
    values={k:p['value']*(fixed.uniform(.997,1.003) if k[0]=='R' else fixed.uniform(.978,1.022) if k[0]=='C' else 1) for k,p in parts.items()}
    load=dict(rin=fixed.uniform(6e8,1.8e9),cin=fixed.uniform(7.1,8.5)*1e-12,series=fixed.uniform(4653,4747),stray=fixed.uniform(1.5,2.2)*1e-12)
    strips=fixed.sample(range(1,13),12)
    group={};rows={k:fixed.sample(list('ABCDE'),5) for k in strips}
    plug={}
    for ref,part in parts.items():
        for pin,n in enumerate(part['nets'],1):
            col=group.setdefault(n,strips[len(group)])
            plug[ref+'.'+str(pin)]=rows[col].pop()+str(col)
    if kind=='wiring':plug['R1.1']='A'+str(strips[-1])
    if kind=='occupancy':del plug['R1.1']
    if kind=='polarity':plug['C1.1'],plug['C1.2']=plug['C1.2'],plug['C1.1']
    if kind=='capacitance':values['C1']*=10
    pairs={'%d-%d'%(a,b):rng.uniform(1e4,1e7) for a,b in itertools.combinations(range(1,13),2)}
    if kind=='short':
        a,b=sorted([group['in'],group['0']]);pairs[f'{a}-{b}']=rng.uniform(.12,.5)
    contacts={}
    for key,hole in plug.items():
        ohm=rng.uniform(4,27) if kind=='contact' and key=='R1.1' else rng.uniform(.08,.4)
        I=.00892/(250+ohm+rng.uniform(120,400))
        samples=[]
        for _ in range(12):
            iz,vz=rng.uniform(-.02,.02),rng.uniform(-.02,.02)
            samples.append([iz+I*10256+rng.gauss(0,.00004),vz+I*ohm*102.56+rng.gauss(0,.000018),iz,vz])
        contacts[hole]=dict(origin='simulated',fixture='ordinary leads, independent simulation',hole=hole,pickup='split',
                            boardSeq=3*revision+2,id=f'{revision}/{hole}',reference_ok=True,pickup_ok=True,residual_uv=2,samples=samples,revision=revision)
    sites=[row+str(col) for col in range(1,13) for row in 'ABCDE']
    frames=[dict(ms=revision*1200+50*i,seq=3*revision+i,scores=[rng.uniform(.77,1) if addr in plug.values() else rng.uniform(0,.23) for addr in sites],revision=revision) for i in range(3)]
    bodies=[dict(ref=k,kind=k[0],ends=[plug.get(k+'.'+str(j+1)) for j in range(len(p['nets']))],value=values[k],orientation=True,revision=revision,source='simulation') for k,p in parts.items()]
    rng.shuffle(bodies)
    cold=dict(revision=revision,isolated=True,off=True,discharged=True,reboundChecked=True,sourceRemoved=True,stimuliDisconnected=True)
    raw=dict(origin='simulated',fixture='ordinary leads, independent simulation',revision=revision,frames=frames,contacts=contacts,
             load=load,bodies=bodies,cold=cold,dt=50e-6,pairs=dict(revision=revision,ohms=pairs,compensated=True))
    case=dict(source=src,raw=raw)
    if kind in ('performance','healthy','capacitance'):
        case['samples']=waveform(family,values,load,.72 if kind=='performance' else 1.,rng)
    return case

def main():
    rng=random.Random(266081)
    challenges={};answers={};repairs={};sweeps={};sweep_keys={}
    cases=list(itertools.product(['passive','active','multistage'],['healthy','contact','occupancy','short','wiring','polarity','capacitance','performance'],range(6)))
    rng.shuffle(cases)
    for f,k,i in cases:
        token=rng.randbytes(8).hex();seed=rng.getrandbits(48)
        challenges[token]=scene(f,k,seed,1)
        answers[token]=[f,k]
        if k!='healthy':repairs[token]=scene(f,'healthy',seed,2)
    for k in 'RCL':
        for i in range(28):
            token=rng.randbytes(8).hex()
            v=10**rng.uniform(*dict(R=(2,4),C=(-7.5,-6.3),L=(-2.4,-1.2))[k])
            sweeps[token]=fixture(k,v,'series_path' if i%2 else 'plain',rng.getrandbits(31))
            sweep_keys[token]=[k,v]
    for i in range(28):
        token=rng.randbytes(8).hex()
        sweeps[token]=fixture('R',rng.uniform(1000,9000),'masked' if i%2 else 'unknown',i)
        sweep_keys[token]=['ambiguous',None]
    for q in sweeps.values():q.update(deenergized=True,discharged=True,sourceRemoved=True,reboundChecked=True,stimuliDisconnected=True,origin='simulated')
    store('challenge.json.gz',challenges);store('ground-truth.json',answers);store('repairs.json.gz',repairs)
    store('sweeps.json.gz',sweeps);store('sweep-key.json',sweep_keys)
    print(len(challenges),'ordinary-lead surveys',len(repairs),'post-repair',len(sweeps),'sweeps')
if __name__=='__main__':main()
