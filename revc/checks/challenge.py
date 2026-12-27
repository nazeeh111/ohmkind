"""Separate challenge and key. This generator does not import the JavaScript diagnosis or solver."""
import sys,random,json,gzip,math,cmath,hashlib,itertools
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from revc.examples.impedance import fixture
from revc.firmware.guide import CODES
from circuit import parse
D=root/'revc/data'
def store(name,obj):
    b=json.dumps(obj,sort_keys=True,allow_nan=False,separators=(',',':')).encode()
    (D/name).write_bytes(gzip.compress(b,mtime=0) if name.endswith('.gz') else b)
def matmul(a,b):
    return [[sum(x*y for x,y in zip(row,col)) for col in zip(*b)] for row in a]
def expstep(A,h):
    # Independent, continuous state-space model evaluated at each step using scaling and squaring.
    n=len(A);v=[[float(i==j) for j in range(n)] for i in range(n)];p=v
    B=[[x*h/1024 for x in row] for row in A]
    for k in range(1,16):
        p=[[x/k for x in row] for row in matmul(p,B)]
        v=[[x+y for x,y in zip(r,s)] for r,s in zip(v,p)]
    for _ in range(10):v=matmul(v,v)
    x=[[0] for _ in A];x[-1]=[1]
    for _ in range(60):
        x=matmul(v,x)
        yield x[-2][0]
def response(family,values,load,gain,rng):
    g=1/values['R1'];u=1/load['series'];q=1/load['rin'];p=load['cin'];c=values['C1']+load['stray']
    if family=='active':
        a=values['E1']
        matrix=[[-g/c,0,g/c],[u*a/p,-(u+q)/p,0],[0,0,0]]
        def transfer(s):return a*g/(g+s*c)*u/(u+q+p*s)
    elif family=='passive':
        matrix=[[-(g+u)/c,u/c,g/c],[u/p,-(u+q)/p,0],[0,0,0]]
        def transfer(s):return g*u/((g+u+s*c)*(u+q+s*p)-u*u)
    else:
        k=1/values['R2'];d=values['C2']+load['stray']
        matrix=[[-(g+k)/c,k/c,0,g/c],[k/d,-(k+u)/d,u/d,0],[0,u/p,-(u+q)/p,0],[0,0,0,0]]
        def transfer(s):return g*k*u/((g+k+s*c)*((k+u+s*d)*(u+q+s*p)-u*u)-k*k*(u+q+s*p))
    z=[gain*transfer(2j*math.pi*f) for f in [10,30,100,300,1000,3000,10000]]
    return dict(dc=[gain*transfer(0)+rng.uniform(-.002,.002)],
                step=[gain*x+rng.uniform(-.002,.002) for x in expstep(matrix,50e-6)],
                db=[20*math.log10(abs(x))+rng.uniform(-.04,.04) for x in z],
                phase=[math.degrees(cmath.phase(x))+rng.uniform(-.15,.15) for x in z])
def frame(lead_codes,rng,j):
    adc=[]
    for i in range(1,13):
        R=rng.uniform(9970,10030);r=rng.uniform(1060,1130)
        for t in 'A1BC2DE_':
            code=lead_codes.get(t+str(i))
            v=100000 if t=='_' else 330 if t=='1' else 22000 if t=='2' else CODES[code-1] if code else None
            if v:v=v*rng.uniform(.999,.001+1)
            ratio=(v+r)/(R+v+r) if v else .9997
            adc.append(max(0,min(65535,round((ratio+rng.gauss(0,.00018))*65535))))
    return dict(seq=j,v=3,ms=j*50,ack=1,adc=adc)
def scene(family,kind,seed,revision):
    rng=random.Random(seed)
    src=(root/'examples'/(family+('.asc' if family=='passive' else '.cir'))).read_text()
    parts=parse(src)
    values={k:p['value']*(rng.uniform(.996,1.004) if k[0]=='R' else rng.uniform(.984,1.016) if k[0]=='C' else 1) for k,p in parts.items()}
    load=dict(rin=rng.uniform(90e6,110e6),cin=rng.uniform(82e-12,110e-12),series=rng.uniform(10060,10150),stray=20e-12)
    perm=rng.sample(range(1,13),12)
    net_map={};rows={k:rng.sample(list('ABCDE'),5) for k in perm}
    inventory=[];plug={};ids=rng.sample(range(1,len(CODES)+1),len(CODES))
    for ref,part in parts.items():
        for pin,n in enumerate(part['nets'],1):
            code=ids.pop();inventory.append(dict(id=code,ref=ref,pin=pin,kind=ref[0]))
            col=net_map.setdefault(n,perm[len(net_map)])
            plug[ref+'.'+str(pin)]=(rows[col].pop()+str(col),code)
    if kind=='wiring':plug['R1.1']=('A'+str(perm[-1]),plug['R1.1'][1])
    if kind=='occupancy':del plug['R1.1']
    if kind=='polarity':
        a,b=plug['C1.1'],plug['C1.2'];plug['C1.1']=(b[0],a[1]);plug['C1.2']=(a[0],b[1])
    if kind=='capacitance':values['C1']*=10
    pairs={'%d-%d'%(a,b):1e6 for a,b in itertools.combinations(range(1,13),2)}
    if kind=='short':
        a,b=sorted([net_map['in'],net_map['0']]);pairs[f'{a}-{b}']=.26
    contacts={}
    for key,(address,_) in plug.items():
        ohm=rng.uniform(4,27) if kind=='contact' and key=='R1.1' else rng.uniform(.1,.46)
        I=.00892/(250+ohm+rng.uniform(120,400))
        samples=[]
        for _ in range(12):
            iz,vz=rng.uniform(-.02,.02),rng.uniform(-.02,.02)
            samples.append([iz+I*10256+rng.gauss(0,.00004),vz+I*ohm*102.56+rng.gauss(0,.000018),iz,vz])
        contacts[address]=dict(reference_ok=True,pickup_ok=True,residual_uv=2,samples=samples)
    frames=[frame(dict(plug.values()),rng,j) for j in range(1,4)]
    case=dict(source=src,inventory=inventory,frames=frames,pairs=pairs,readings=values,revision=revision,load=load,contacts=contacts)
    if kind in ('performance','healthy','capacitance'):
        case['samples']=response(family,values,load,.72 if kind=='performance' else 1.,rng)
    return case

def main():
    rng=random.Random(912603)
    challenges={};answers={};repairs={};sweeps={};sweep_keys={}
    cases=list(itertools.product(['passive','active','multistage'],['healthy','contact','occupancy','short','wiring','polarity','capacitance','performance'],range(5)))
    rng.shuffle(cases)
    for f,k,i in cases:
        token=rng.randbytes(8).hex();seed=rng.getrandbits(48)
        challenges[token]=scene(f,k,seed,1)
        answers[token]=[f,k]
        if k!='healthy':repairs[token]=scene(f,'healthy',seed,2)
    for k in 'RCL':
        for i in range(20):
            token=rng.randbytes(8).hex()
            v=10**rng.uniform(*dict(R=(2,4),C=(-7.5,-6.3),L=(-2.4,-1.2))[k])
            sweeps[token]=fixture(k,v,'series_path' if i%2 else 'plain',rng.getrandbits(31))
            sweep_keys[token]=[k,v]
    for i in range(20):
        token=rng.randbytes(8).hex()
        sweeps[token]=fixture('R',rng.uniform(1000,9000),'masked' if i%2 else 'unknown',i)
        sweep_keys[token]=['ambiguous',None]
    store('challenge.json.gz',challenges);store('ground-truth.json',answers);store('repairs.json.gz',repairs)
    store('sweeps.json.gz',sweeps);store('sweep-key.json',sweep_keys)
    print(len(challenges),'observations',len(repairs),'post-repair',len(sweeps),'sweeps')
if __name__=='__main__':main()
