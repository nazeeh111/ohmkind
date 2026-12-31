#!/usr/bin/env python3
"""Compare three two-question policies. Only synthetic, fixed templates."""
from pathlib import Path
import json
import math
import random
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
T=runpy.run_path(str(HERE/'tolerance.py'))
D,P,S=T['D'],T['P'],T['S']
check,sha=P['check'],P['sha']
LOCK,DATA=LAB/'reading-freeze.json',LAB/'reading-rows.json'
READER=HERE/'reading-reader.cjs'
SEED=10071753
POLICIES=('fixed','signals','extended')
GRIDS={
 'twin':(.83,'tail',[('R61','tap mid',3300),('R28','mid tail',3300),('C24','mid 0',94e-9),
    ('C52','tap side',47e-9),('C37','side tail',47e-9),('R46','side 0',1650)]),
 'pi':(.71,'sink',[('R71','tap leg',180),('C77','leg 0',470e-9),('L23','leg sink',.033),
    ('R17','sink 0',560),('C58','sink 0',1e-6)]),
 'coupled':(.57,'tip',[('C11','tap gate',47e-9),('R07','gate 0',10000),('E13','feed 0 gate 0',1.3),
    ('R50','feed tip',3300),('C25','tip 0',68e-9),('R14','tip 0',10000)]),
 'bypass':(.94,'pad',[('R70','tap row',5600),('R49','row 0',10000),('R56','row pad',8200),
    ('R91','pad 0',12000),('C31','row 0',120e-9),('C03','tap pad',27e-9)]),
 'difference':(.46,'trace',[('R51','tap left',1500),('C46','left 0',180e-9),
    ('R15','tap right',3900),('R84','right 0',8200),('E72','trace 0 left right',1.4)]),
 'series':(.99,'end',[('C18','tap mid',1e-6),('L83','mid tip',.033),('R72','tip end',180),
    ('R52','end 0',270),('R13','mid 0',10000)])
}
check(not set(GRIDS).intersection(P['NETS']),'Keep the new cases separate')
P['NETS'].update(GRIDS)
D['SETS'].update(GRIDS)


def ids():
    files=[LAB/'READING.md',READER,Path(__file__),HERE/'tolerance.py',HERE/'adaptive.py',
           HERE/'pairs.py',HERE/'diagnosis.py',LAB/'design/reading-plan.js',
           LAB/'design/pair-tolerance.js',LAB/'design/pairs.js',LAB/'design/fault-study.js']
    return {'seed':SEED, 'inputs':{p.name:sha(p) for p in files}}


def cases():
    rng=random.Random(SEED)
    out=[]
    for family,(_,_,parts) in GRIDS.items():
        for n in (2,2,1,0):
            changed=sorted(rng.sample([k for k,_,_ in parts if k[0] in 'RCL'],n))
            actual={}
            for k,_,value in parts:
                tol=S['TOL'][k[0]]
                factor=1+rng.uniform(-tol,tol)
                if k in changed:
                    factor=rng.choice([rng.uniform(.27,.65),rng.uniform(1.6,3.4)])
                actual[k]=float(f'{factor*value:.12g}')
            out.append(dict(family=family,actual=actual,changed=changed))
    rng.shuffle(out)
    return out


def sample(i,point,row,ref,old):
    key=point.get('part') or (point['node']+'/'+str(point['hz']))
    rng=random.Random(f'{SEED}/{i}/{key}')
    value=D['observation'](i,point,row,ref,rng) if ref is not None else None
    if old is None:
        return value
    if value is not None:
        a,b=old.split(','),value.split(',')
        check(a[:2]==b[:2] and len(a)==len(b) and all(math.isclose(float(x),float(y),
              rel_tol=1e-7,abs_tol=1e-9) for x,y in zip(a[2:],b[2:])),'Observation changed')
    return old


def trace(proc,i,t,mode,signals,prior):
    design=S['source'](t['family'])
    point={'node':design['output'],'hz':100}
    notes,steps=[],[]
    for j in range(3):
        old=prior['notes'][j] if prior else None
        notes.append(sample(i,point,t,signals,old))
        direct=sum(s.startswith('part,') for s in notes)
        check(direct<=int(mode=='extended'),'Unplanned part access')
        request=dict(design,notes='\n'.join(notes),parts=mode=='extended' and not direct)
        print(json.dumps(request),file=proc.stdin,flush=True)
        response=proc.stdout.readline()
        check(response,'Reader stopped')
        step=json.loads(response)
        if prior:
            original=prior['steps'][j]
            step.update(ms=original['ms'],cpuMs=original['cpuMs'])
            check(step==original,f'Decision changed at {i+1}, {mode}, {j+1}')
        steps.append(step)
        if j==2:break
        if mode=='fixed':
            point={'node':design['output'],'hz':(1000,3000)[j]}
        elif step['steps']:
            point=step['steps'][0]
        else:
            break
    result=dict(notes=notes,steps=steps)
    if prior:check(prior==result,'Length of replay changed')
    return result


def collect(rows,signals,old):
    proc=subprocess.Popen(['node',str(READER)],cwd=LAB.parent,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True,bufsize=1)
    try:
        for i,t in enumerate(rows):
            for k in range(3):
                mode=POLICIES[(i+k)%3]
                prior=old['cases'][i][mode] if old else None
                t[mode]=trace(proc,i,t,mode,signals,prior)
            check(len({t[m]['notes'][0] for m in POLICIES})==1,'Different starting note')
        proc.stdin.close()
        check(proc.wait(timeout=60)==0,'Reader did not finish')
    finally:
        if proc.poll() is None:
            proc.terminate()
            proc.wait()
    if old:check(old['cases']==rows,'Prior run changed')


def summary(rows,errors):
    limits={'dcV':.02,'gainDb':.5,'phaseDeg':5,'valueFraction':.05}
    bad=sum(any(e[k]>v+1e-7 for k,v in limits.items()) for e in errors)
    def time(seq,target):
        def p95(key):return sorted(s[key] for s in seq)[math.ceil(.95*len(seq))-1]
        return dict(count=len(seq),target=target,elapsed95=p95('ms'),cpu95=p95('cpuMs'))
    def arm(mode):
        retained=unique=wrong=ordinary=part=ambiguous=answers=0
        misses=[]
        for i,t in enumerate(rows):
            final=t[mode]['steps'][-1]
            labels=[] if final['screened'] else final['candidates']
            part+=sum(s.startswith('part,') for s in t[mode]['notes'])
            hit=t['changed'] in labels
            if t['changed']:
                retained+=hit
                unique+=hit and len(labels)==1
            else:
                ordinary+=hit
            if not hit:misses.append(i+1)
            wrong+=len(labels)==1 and not hit
            ambiguous+=len(labels)>1
            answers+=bool(labels)
        return dict(retained=retained,unique=unique,controls=ordinary,wrongUnique=wrong,misses=misses,
                    ambiguous=ambiguous,noAnswer=len(rows)-answers,answered=answers,partChecks=part,
                    observations=sum(len(t[mode]['notes']) for t in rows))
    return dict(count=len(rows),changed=18,controls=6,arms={m:arm(m) for m in POLICIES},
                checked=len(errors),invalid=bad,first=time([t['extended']['steps'][0] for t in rows],1000),
                later=time([s for t in rows for s in t['extended']['steps'][1:]],250),
                participants=0,hardwarePermit=False,physical=False)


def main(mode):
    check(mode in ('--freeze','--score','--native','--check'),'Choose a study mode')
    if mode=='--freeze':
        check(not DATA.exists(),'Preserve the previous run')
        S['fresh'](LOCK,dict(ids(),program=sha(D['APP'])))
        print('Locked',sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in ids().items()),'Check the original protocol and sources')
    score=mode=='--score'
    if score:check(not DATA.exists() and sha(D['APP'])==lock['program'],'Keep the original program and run')
    old=None if score else json.loads(DATA.read_text())
    if old:check(old['freeze']==sha(LOCK),'Study identity changed')
    rows=cases()
    check(len(rows)==24 and len(GRIDS)==6,'Study size changed')
    if mode=='--check':
        version,signals=old['ngspice'],None
    else:
        version,signals=S['native'](rows)
    collect(rows,signals,old)
    finals=[dict(family=t['family'],notes=t[m]['notes']) for t in rows for m in POLICIES]
    results=[t[m]['steps'][-1] for t in rows for m in POLICIES]
    errors=old['errors'] if mode=='--check' else T['validate'](finals,results)
    check(len(errors)==sum(len(q['fits']) for q in results),'Missing independent replay')
    report=summary(rows,errors)
    if score:
        S['fresh'](DATA,dict(freeze=sha(LOCK),ngspice=version,cases=rows,errors=errors,report=report))
    else:
        check(report==old['report'],'Reported results changed')
        check(all(all(abs(e[k]-n)<1e-7 for k,n in p.items()) for e,p in zip(errors,old['errors'])),
              'Changed independent residuals')
    print(json.dumps(dict(report,ngspice=version,rows=sha(DATA)),separators=(',',':')))


if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else '')
