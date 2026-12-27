"""Small-signal AC and backward Euler step response by modified nodal analysis."""
from math import pi, isfinite, log10, degrees
from cmath import phase
from itertools import product

FREQ=[10,30,100,300,1000,3000,10000]
DT=50e-6
LOAD=dict(series=10100.,rin=1e6,cin=100e-12,stray=20e-12)
TOL={'R':.01,'L':.05,'C':.05,'E':.02}

def solve(a):
    n=len(a)
    for j in range(n):
        k=max(range(j,n),key=lambda k:abs(a[k][j]))
        a[k],a[j]=a[j],a[k]
        if abs(a[j][j])<1e-18: raise ValueError('singular or floating circuit')
        for k in range(j+1,n):
            s=a[k][j]/a[j][j]
            if s:
                for i in range(j,n+1): a[k][i]-=s*a[j][i]
    x=[0]*n
    for i in reversed(range(n)):
        x[i]=(a[i][-1]-sum(a[i][j]*x[j] for j in range(i+1,n)))/a[i][i]
    return x

def simulate(parts, out='out', load=LOAD, sub=1):
    nodes=list(dict.fromkeys(n for p in parts.values() for n in p['nets'] if n!='0'))
    if out not in nodes or sum(r.startswith('V') for r in parts)!=1:
        raise ValueError('select a non-ground output and one source')
    p={k:(v['nets'],v['value']) for k,v in parts.items()}
    # Simultaneous input and output capture. Duplicate probes at the same node are rejected.
    source=next(v['nets'] for k,v in parts.items() if k[0]=='V')
    if source[1]!='0' or source[0]==out: raise ValueError('expected distinct single-ended source and output')
    for key in LOAD:
        if not isfinite(load[key]) or load[key]<=0: raise ValueError('bad load')
    for idx,u in enumerate((source[0],out)):
        q='@'+str(idx)
        nodes.append(q)
        p['R'+q]=([u,q],load['series'])
        p['R@in'+q]=([q,'0'],load['rin'])
        p['C'+q]=([q,'0'],load['cin'])
    for n in nodes:
        if not n.startswith('@'): p['C@s'+n]=([n,'0'],load['stray'])
    ix={n:i for i,n in enumerate(nodes)}
    branch={k:len(nodes)+i for i,k in enumerate(k for k in p if k[0] in 'VEL')}
    size=len(ix)+len(branch)
    def step(s=0,prev=None):
        a=[[0]*(size+1) for _ in range(size)]
        def add(i,j,v):
            if i!=None and j!=None: a[i][j]+=v
        for k,(ns,v) in p.items():
            i,j,*ctrl=map(ix.get,ns)
            if k[0] in 'RC':
                g=1/v if k[0]=='R' else s*v
                add(i,i,g); add(i,j,-g); add(j,i,-g); add(j,j,g)
                if prev is not None and k[0]=='C':
                    h=g*((prev[i] if i!=None else 0)-(prev[j] if j!=None else 0))
                    add(i,-1,h); add(j,-1,-h)
            else:
                m=branch[k]
                add(i,m,1); add(j,m,-1); add(m,i,1); add(m,j,-1)
                if k[0]=='V': add(m,-1,v)
                if k[0]=='L':
                    add(m,m,-v*s)
                    if prev is not None: add(m,-1,-v*s*prev[m])
                if k[0]=='E':
                    add(m,ctrl[0],-v); add(m,ctrl[1],v)
        return solve(a)
    target=ix['@1']
    dc=step()[target]
    ac=[step(2j*pi*f)[target] for f in FREQ]
    prev=[0]*size; transient=[]
    for i in range(60):
        for _ in range(sub): prev=step(sub/DT,prev)
        transient.append(prev[target])
    return {'dc':[dc],'step':transient,'db':[20*log10(max(1e-12,abs(z))) for z in ac],
            'phase':[degrees(phase(z)) for z in ac]}

def envelope(parts,out,load):
    keys=[r for r in parts if r[0] in TOL]
    if len(keys)>6: raise ValueError('tolerance sweep limited to six variable parts')
    nominal=simulate(parts,out,load)
    curves=[nominal]
    for signs in product((-1,1),repeat=len(keys)):
        p=parts.copy()
        for k,s in zip(keys,signs):
            p[k]={**p[k],'value':p[k]['value']*(1+s*TOL[k[0]])}
        curves.append(simulate(p,out,load))
    bounds={}
    for mode,v in nominal.items():
        extra={'dc':.02,'step':.05,'db':.5,'phase':5}[mode]
        bounds[mode]=[]
        for i,x in enumerate(v):
            a=[c[mode][i] for c in curves]
            if mode=='phase': a=[x+(y-x+180)%360-180 for y in a]
            bounds[mode].append([min(a)-extra,max(a)+extra])
    return nominal,bounds

def compare(data,nominal,bounds):
    results={}
    for mode,row in bounds.items():
        vals=data.get(mode,[])
        if len(vals)!=len(row) or any(type(y) not in (int,float) or not isfinite(y) for y in vals):
            raise ValueError('invalid capture '+mode)
        errors=[]
        for y,x,(lo,hi) in zip(vals,nominal[mode],row):
            if mode=='phase': y=x+(y-x+180)%360-180
            errors.append(max(0,lo-y,y-hi))
        results[mode]={'pass':max(errors)==0,'excess':max(errors),'index':errors.index(max(errors))}
    return results
