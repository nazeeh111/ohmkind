"""Offline feedback circuit analysis. No acquisition, calibration or controls."""
from pathlib import Path
import cmath
from dataclasses import asdict,replace
import gzip
import hashlib
import itertools
import json
import math
import os
import subprocess
import sys
from math import pi
import tempfile

here=Path(__file__).resolve().parent
root=here.parents[1]
sys.path.insert(0,str(root))
from revd.hi_z import nominal,edge,FREQ,transfer,db,ph,solve,dc_error_mv

components=(100.,3300.,3.3e-9)
edges=list(itertools.product([-.01,.01],[-.01,.01],[-.05,.05]))
corners=[tuple(a*(1+b) for a,b in zip(components,c)) for c in edges]


def need(ok,reason):
    if not ok:raise ValueError(reason)


def model(p,parts,r,hz):
    s=2j*pi*hz
    y=1/p.rin+s*p.input_pf*1e-12
    node=1/(1+r*(s*p.tap_pf*1e-12+y/(1+p.guard*y)))
    rf,rg,c=parts
    beta=(1+s*rg*c)/(1+s*(rf+rg)*c)
    h=s/(2*pi*p.gbw)
    legacy=transfer(p,r,hz)
    return node,legacy*(1+h)/(beta+h)


def nodal(p,parts,r,hz):
    """Eight circuit unknowns. Enforce the op-amp equations at signal nodes."""
    s=2j*pi*hz
    rows=[[0j]*9 for _ in range(8)]
    def link(a,b,y):
        rows[a][a]+=y
        if b is not None:
            rows[a][b]-=y;rows[b][a]-=y;rows[b][b]+=y
    # 0 is the contacted node, 1 the noninverting input. The negative input
    # and its series feedback capacitor are nodes 2 and 3. 4 is the op-amp output.
    link(0,None,1/r+s*p.tap_pf*1e-12)
    rows[0][-1]=1/r
    link(0,1,1/p.guard);link(1,None,1/p.rin+s*p.input_pf*1e-12)
    link(2,4,1/parts[0]);link(2,3,1/parts[1]);link(3,None,s*parts[2])
    link(4,5,1/p.isol);link(5,None,s*p.branch_pf*1e-12)
    link(5,6,1/p.switch);link(6,None,s*p.common_pf*1e-12)
    link(6,7,1/p.series);link(7,None,1/p.ad2_ohm+s*(p.cable_pf+p.ad2_pf)*1e-12)
    # Controlled output has zero small-signal impedance in this approximation.
    rows[4]=[0,-p.gain,1,0,s/(2*pi*p.gbw),0,0,0,0]
    x=solve(rows)
    return x[0],x[-1]*cmath.exp(-s*p.skew_ns*1e-9)


def transient(p,parts,r,ns,duration=250):
    """Trapezoidally integrate seven states. Delay the sampled output by skew."""
    n=7
    a=[[0.]*n for _ in range(n)]
    ct=p.tap_pf*1e-12
    ci=p.input_pf*1e-12
    cb=p.branch_pf*1e-12
    cm=p.common_pf*1e-12
    co=(p.cable_pf+p.ad2_pf)*1e-12
    rf,rg,c=parts
    tau=(rf+rg)*c
    ratio=rf/(rf+rg)
    a[0][0]=-(1/r+1/p.guard)/ct
    a[0][1]=1/(p.guard*ct)
    a[1][0]=1/(p.guard*ci)
    a[1][1]=-(1/p.guard+1/p.rin)/ci
    a[2][2]=-1/tau
    a[2][3]=1/tau
    pole=2*pi*p.gbw
    a[3][1]=p.gain*pole
    a[3][2]=-pole*ratio
    a[3][3]=-pole*(1-ratio)
    a[4][3]=1/(p.isol*cb)
    a[4][4]=-(1/p.isol+1/p.switch)/cb
    a[4][5]=1/(p.switch*cb)
    a[5][4]=1/(p.switch*cm)
    a[5][5]=-(1/p.switch+1/p.series)/cm
    a[5][6]=1/(p.series*cm)
    a[6][5]=1/(p.series*co)
    a[6][6]=-(1/p.series+1/p.ad2_ohm)/co
    # y[n+1] = inv(I - A h/2) (2 y[n] + h b) - y[n].
    h=ns*1e-9
    coeff=[[int(i==j)-h*v/2 for j,v in enumerate(row)] for i,row in enumerate(a)]
    columns=[solve([q+[int(i==j)] for i,q in enumerate(coeff)]) for j in range(n)]
    matrix=[tuple(2*v-int(i==j) for j,v in enumerate(row)) for i,row in enumerate(zip(*columns))]
    inc=[v*h/(r*ct) for v in columns[0]]
    values=[0.]*n
    signal=[0.]
    peak=(-math.inf,0)
    for k in range(1,int((duration*1000+50)/ns)+1):
        u,v,w,x,y,z,t=values
        values=[b+q[0]*u+q[1]*v+q[2]*w+q[3]*x+q[4]*y+q[5]*z+q[6]*t for b,q in zip(inc,matrix)]
        signal.append(values[-1])
        if values[-1]>peak[0]:peak=(values[-1],k*ns)
    def sample(ns_at):
        x=(ns_at-p.skew_ns)/ns
        if x<=0:return 0.
        a=int(x)
        return signal[a]+(x-a)*(signal[a+1]-signal[a])
    return {'sample_ns':ns,'peak':peak[0],'peak_ns':peak[1]+p.skew_ns,
            'step':[sample(i*1000) for i in range(50,251,50)],
            'early':[sample(i) for i in [20,50,100,200,500,1000,2000,5000,10000,20000,40000]]}


def scan():
    sources=[1e3,10e3,22e3,47e3,68e3,100e3]
    freq=sorted(set([round(10*1000**(i/60),6) for i in range(61)]+FREQ))
    records=[]
    rows=[]
    for name,x in [('nominal',nominal),('edge',edge)]:
        for sign,extra,index in itertools.product([-1,1],[0,1],range(8)):
            parts=corners[index]
            p=replace(x,tap_pf=x.tap_pf+extra,skew_ns=sign*x.skew_ns)
            counter=[0.]*6
            values=[]
            for r in sources:
                dc=dc_error_mv(p,r)+parts[0]*1e-5
                for hz in freq:
                    node,out=model(p,parts,r,hz)
                    values.append([r,hz,*[v for z in (node,out) for v in (z.real,z.imag)]])
                    paired=0.
                    if hz in FREQ:
                        a,b=nodal(p,parts,r,hz)
                        paired=max(abs(a-node),abs(b-out))
                    counter=list(map(max,counter,(abs(db(out)),abs(ph(out)),abs(db(node)),abs(ph(node)),paired,dc)))
            records.append({'profile':name,'skew_ns':p.skew_ns,'extra_pf':extra,'parts':parts,'complex':values})
            rows.append(counter)
    worst=dict(zip(['raw_db','raw_deg','node_db','node_deg','crosscheck','dc_mv'],map(max,zip(*rows))))
    p=replace(edge,tap_pf=edge.tap_pf+1)
    comparison=[]
    for extra in [0,1,2,3,4,5]:
        m=replace(edge,tap_pf=edge.tap_pf+extra)
        original=transfer(m,100000,10000)
        node,out=model(m,components,100000,10000)
        comparison.append(dict(extra=extra,original=ph(original),node=ph(node),with_lead=ph(out),gain_db=db(out)))
    shown=abs(comparison[1]['with_lead'])
    print('AC/DC',worst,comparison,flush=True)
    need(worst['raw_db']<=.5 and worst['raw_deg']<=4.5,'Output margin')
    need(worst['node_db']<=.5 and worst['node_deg']<=5,'Node margin')
    need(worst['dc_mv']<20 and worst['crosscheck']<=1e-8,'Cross-check')
    need(abs(comparison[1]['original'])>5>shown,'Edge case')
    # Additional adversarial case. A favorable skew sign can conceal loading.
    trap=replace(edge,tap_pf=edge.tap_pf+3.5,skew_ns=-edge.skew_ns)
    tap,read=model(trap,components,100000,10000)
    witness=dict(extra_pf=3.5,skew_ns=trap.skew_ns,node_deg=ph(tap),raw_deg=ph(read),admitted=False)
    print('Cancellation check',witness,flush=True)
    need(abs(ph(tap))>5>=abs(ph(read)),'The loading control does not demonstrate cancellation')
    raw={'profiles':[asdict(nominal),asdict(edge)],'columns':['ohm','Hz','node_re','node_im','out_re','out_im'],'blocks':records}
    return dict(raw=raw,summary=dict(worst=worst,witness=witness,comparison=comparison,frequencies=len(freq),blocks=len(records),sources=len(sources),ac=len(freq)*len(records)*len(sources),independent=len(FREQ)*len(records)*len(sources)))


def steps():
    # Include both resistive endpoints with 1 pF of extra input load. Evaluate
    # both 10 ns and 5 ns internal time steps on every stated corner.
    batch=[]
    peak=error=delta=0
    for name,x in [('nominal',nominal),('edge',edge)]:
        p=replace(x,tap_pf=x.tap_pf+1)
        for r,parts in itertools.product([1000,100000],corners):
            coarse=transient(p,parts,r,10)
            fine=transient(p,parts,r,5)
            batch.append({'profile':name,'ohm':r,'parts':parts,'fine':fine,'coarse':coarse})
            error=max(error,*[abs(q-1) for q in fine['step']])
            peak=max(peak,fine['peak']-1)
            delta=max(delta,abs(coarse['peak']-fine['peak']),*[abs(a-b) for a,b in zip(coarse['step'],fine['step'])])
    print('Step',len(batch),'peak over one',peak,'aligned max error',error,'convergence',delta,flush=True)
    need(max(error,peak)<.05 and delta<.00025,'Transient envelope')
    return dict(raw=batch,summary=dict(stepCases=len(batch),early_overshoot=peak,max_aligned=error,convergence=delta))


def run(save):
    q=scan()
    t=steps()
    def write_raw(doc):
        return (json.dumps(doc,separators=(',',':'))+'\n').encode()
    data=write_raw({'ac':q['raw'],'step':t['raw']})
    out=dict(hardware=False,authorizes=False,reference_change=False,raw_sha256=hashlib.sha256(data).hexdigest(),parts=components,
             **q['summary'],**t['summary'])
    if save:
        (here/'responses.json.gz').write_bytes(gzip.compress(data,mtime=0))
        (here/'summary.json').write_text(json.dumps(out,indent=2)+'\n')
    return out


if __name__=='__main__':
    run('--record' in sys.argv)
