"""Independent AC nodal check and synthetic paired reference experiment.
This is a design exercise. No instrument access, file intake or power permit.
"""
import cmath
from collections import Counter
from dataclasses import asdict, replace
import gzip
import itertools
import json
import math
from pathlib import Path
import random
import subprocess
import sys

base=Path(__file__).resolve().parents[1]
root=base.parent
sys.path.insert(0,str(root))
from revd.hi_z import nominal, edge, FREQ, PathModel, solve, reference, xy, ph, db, correct


def need(ok,reason):
    if not ok:raise ValueError(reason)


def nodal(p,rs,c_nf,hz,n=1):
    # Explicit extra buffer input nodes for tied strips. The other buffer
    # outputs do not feed the selected channel. No use of the web equations.
    omega=2*math.pi*hz
    s=1j*omega
    size=4+n
    matrix=[[0j]*(size+1) for i in range(size)]
    def branch(a,b,y):
        matrix[a][a]+=y
        if b is not None:
            matrix[b][b]+=y
            matrix[a][b]-=y
            matrix[b][a]-=y
    branch(0,None,1/rs+s*c_nf*1e-9)
    matrix[0][-1]=1/rs
    for j in range(1,n+1):
        branch(0,None,s*p.tap_pf*1e-12)
        branch(0,j,1/p.guard)
        branch(j,None,1/p.rin+s*p.input_pf*1e-12)
    x=n+1
    branch(x,None,1/p.isol+s*p.branch_pf*1e-12)
    matrix[x][1]-=p.gain/(1+s/(2*math.pi*p.gbw))/p.isol
    branch(x,x+1,1/p.switch)
    branch(x+1,None,s*p.common_pf*1e-12)
    branch(x+1,x+2,1/p.series)
    branch(x+2,None,1/p.ad2_ohm+s*(p.cable_pf+p.ad2_pf)*1e-12)
    y=solve(matrix)
    return y[0],y[x+2]*cmath.exp(-s*p.skew_ns*1e-9)


def grid(ui):
    rows=0
    peak=0
    table=Counter()
    tested=set()
    for series in ui['groups']:
        for q in series['rows']:
            r,c,h,e,n=(q[k] for k in ['r','c','hz','extra','taps'])
            key=(series['source'],h,e,n)
            need(key not in tested,'Duplicate comparison')
            tested.add(key)
            p=replace(edge,tap_pf=edge.tap_pf+e)
            probe,meter=nodal(p,r,c,h,n)
            unloaded=(1/r)/(1/r+2j*math.pi*h*c*1e-9)
            worst=[abs(db(v/unloaded)-q[k]['db']) for v,k in [(probe,'tap'),(meter,'raw')]]
            worst+=[abs(ph(v/unloaded)-q[k]['phase']) for v,k in [(probe,'tap'),(meter,'raw')]]
            worst+=[abs(abs(meter)-q['v']),abs(abs(unloaded)-q['bare'])]
            peak=max(peak,*worst)
            need(peak<1e-8,'Nodal mismatch')
            allowed=abs(db(probe/unloaded))+.1<=.5 and abs(ph(probe/unloaded))+.25<=5
            within=abs(db(meter/unloaded))<=.5 and abs(ph(meter/unloaded))<=5
            reason='shared' if n>1 else 'small' if abs(meter)<.05 else 'loading' if not allowed else 'within' if within else 'relative'
            need(allowed==q['withinBudget'] and within==q['withinRaw'] and not q['hardware'] and reason==q['reason'],'Incorrect screen decision')
            table[reason]+=1
            rows+=1
    need(rows==len(tested)==(4+12)*7*4*2 and len(ui['refused'])==7,'Missing study cases')
    return dict(points=rows,worst=peak,decisions=dict(table))


def legacy(p):
    def z(r,f):return xy(reference(p,r,f))
    names=dict(mode='scan-D',serial='SIMULATOR',build='D-coupon',route=1,channel=1,range_v=5)
    w=dict(**names,made_ns=1,expires_ns=5000,frequencies=[10,10000],standard=1000000,
           low=[z(r,10) for r in (0,1e6)],high=[z(r,10000) for r in (0,1e6)])
    profile=dict(**names,hz=10000,made_ns=1,expires_ns=5000,witness=w,direct=z(0,10000),span_ohm=220000,
                 span=z(220000,10000),check_ohm=68000,check=z(68000,10000))
    target=dict(**names,hz=10000,raw=z(1e5,10000),at_ns=100,source_ohm=1e5,source_verified=True,tap_count=1,uncoupled=True)
    return correct(profile,target)


def compare(records):
    need(len(records)==3,'Block count')
    first,second,last=records
    ratio=[]
    prior=0
    for r,impedance in zip(records,[0,68000,100000]):
        fields=['route','referenceRoute','channel','hz','device','range','revision','fixture','extraPF','mode']
        need(all(k in r and r[k]==first[k] for k in fields),'Different profile')
        need(r['device']=='SIMULATOR' and r['mode']=='model-F' and r['range']==5,'Simulated example only')
        need(1<=r['route']<=12 and 1<=r['referenceRoute']<=12 and r['route']!=r['referenceRoute'] and r['channel'] in (1,2) and r['hz'] in FREQ,'Route identity')
        need(r['source']==impedance and r['verifiedSource'] is True,'Unknown or incorrect standard')
        need(type(r['time']) is int and prior<r['time']<=5000 and r['paired'] is True,'Sequential blocks with simultaneous samples required')
        prior=r['time']
        need(r['strips']==1 and r['stable'] is True and r['contact'] is True,'No valid connection')
        signal=complex(*r['signal']);ref=complex(*r['reference'])
        need(.95<=abs(ref)<=1.05 and .05<=abs(signal)<1.1,'Signal level')
        ratio.append(signal/ref)
    through,check,test=ratio
    need(abs(db(through))<=.3 and abs(ph(through))<1,'Through disagreement')
    need(first['extraPF'] in (0,1,2,5),'Outside study')
    v=replace(edge,tap_pf=edge.tap_pf+first['extraPF'])
    expected,_=nodal(v,68000,0,last['hz'])
    # The signal path may be any model between nominal and the edge. The
    # check is independent of the data under test. Reject a displaced reference.
    a,_=nodal(replace(nominal,tap_pf=nominal.tap_pf+first['extraPF']),68000,0,last['hz'])
    for scale,margin in [(ph,.25),(db,.1)]:
        lo,hi=sorted([scale(expected),scale(a)])
        need(lo-margin<=scale(check/through)<=hi+margin,'Witness mismatch')
    limit,_=nodal(v,100000,0,last['hz'])
    need(abs(ph(limit))+.25<=5 and abs(db(limit))+.1<=.5,'Node budget exceeded')
    estimate=test/through
    need(abs(db(estimate))<=.5 and abs(ph(estimate))<=5,'Estimate outside target')
    return estimate


def experiment():
    rng=random.Random(7210398)
    routes=[]
    groups=Counter()
    maximum={'absolute_deg':0,'relative_deg':0,'relative_db':0,'residual_deg':0,'residual_db':0}
    outliers=[]
    acceptedByRoute=Counter()
    def pick():
        return PathModel(**{k:rng.uniform(v,getattr(edge,k)) for k,v in asdict(nominal).items()})
    for col,lane in itertools.product(range(1,13),[1,2]):
        path=edge if col==12 else pick()
        other=pick()
        for extra,hz in itertools.product([0,1,2,5],FREQ):
            p=replace(path,tap_pf=path.tap_pf+extra)
            data=[]
            # Each ratio is obtained from two simultaneous channel phasors.
            # The following perturbations are assumed test inputs.
            for j,source in enumerate([0,68000,100000]):
                amp=rng.uniform(.998,1.002)*cmath.exp(1j*rng.uniform(-.7,.7))
                ref=reference(other,0,hz)*amp
                drift=rng.uniform(-.001,.001)+1j*rng.uniform(-.0009,.0009)
                waveform=amp*reference(p,source,hz)*(1+drift)
                noise=lambda:complex(rng.uniform(-.00015,.00015),rng.uniform(-.00015,.00015))
                data.append(dict(device='SIMULATOR',mode='model-F',route=col,referenceRoute=col%12+1,channel=lane,range=5,hz=hz,
                        source=source,verifiedSource=True,paired=True,time=100+j*1500,contact=True,stable=True,strips=1,
                        revision=1,fixture='known single source',extraPF=extra,signal=xy(waveform+noise()),reference=xy(ref+noise())))
            record={'records':data,'p':asdict(path),'q':asdict(other)}
            routes.append(record)
            try:
                value=compare(data)
            except ValueError as err:
                need(str(err)=='Node budget exceeded' and hz==10000 and extra==5,'Unexpected refusal '+str(err))
                record['refused']=str(err)
                groups['refused']+=1
                continue
            need(hz!=10000 or extra!=5,'Too much loading accepted')
            groups['admitted']+=1
            acceptedByRoute[f'{col}:{lane}']+=1
            voltage,raw=nodal(p,100000,0,hz)
            error=value/voltage
            measures=dict(absolute_deg=abs(ph(raw)),relative_deg=abs(ph(value)),relative_db=abs(db(value)),
                          residual_deg=abs(ph(error)),residual_db=abs(db(error)))
            record.update(measures)
            for name,val in measures.items():maximum[name]=max(maximum[name],val)
            if col==12 and lane==1 and hz==10000 and extra==1:edgeRun=record
    for which,k,v in [(1,'revision',2),(2,'device','other'),(2,'strips',2),(1,'channel',3),(2,'route',4),(1,'time',100),(2,'time',5010),
            (0,'paired',False),(1,'source',0),(2,'verifiedSource',False),(2,'stable',False),(1,'contact',False),
            (1,'reference',[0,0]),(1,'signal',[.88,0]),(0,'signal',[.5,0]),(2,'signal',[.2,0]),(0,'mode','cold')]:
        trial=[dict(x) for x in edgeRun['records']]
        trial[which][k]=v
        try:compare(trial)
        except ValueError as err:outliers.append(dict(block=which,field=k,value=v,reason=str(err)))
        else:raise ValueError('Incorrectly accepted '+k)
    need(len(acceptedByRoute)==24 and set(acceptedByRoute.values())=={27} and groups==dict(admitted=648,refused=24),'Route coverage')
    need(maximum['residual_deg']<=.25 and maximum['residual_db']<=.10 and maximum['absolute_deg']>5 and maximum['relative_deg']<5 and maximum['relative_db']<.5,'Probe error budget')
    need(edgeRun['absolute_deg']>5 and edgeRun['relative_deg']<4.5,'1 pF stress did not exercise the limit')
    return dict(series=len(routes),decisions=dict(groups),maximum=maximum,edgeCase=edgeRun,refusedControls=outliers),routes


def main():
    source=base/'checks/probe.cjs'
    p=subprocess.run(['node',source],capture_output=True,text=True)
    if p.returncode:raise RuntimeError(p.stderr[:540])
    ui=json.loads(p.stdout)
    screen=grid(ui)
    report,rows=experiment()
    baseline=legacy(edge)
    need(abs(baseline-1)<.0001,'D control failed')
    try:legacy(replace(edge,tap_pf=edge.tap_pf+1))
    except ValueError as err:legacyError=str(err)
    else:raise AssertionError('D limit relaxed')
    summary=dict(hardware=False,modelOnly=True,grid=screen,legacyRefused=legacyError,**report)
    if '--record' in sys.argv:
        dest=base/'data'
        (dest/'probe.json').write_text(json.dumps(summary,indent=2)+'\n')
        payload=json.dumps(dict(study=ui,synthetic=rows),separators=(',',':'),allow_nan=False).encode()
        (dest/'probe-raw.json.gz').write_bytes(gzip.compress(payload,mtime=0))
    print('Probe study. Original D still refuses:',legacyError)
    print(screen,report['series'],report['decisions'],report['maximum'],len(report['refusedControls']),'controls.')


if __name__=='__main__':main()
