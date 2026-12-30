#!/usr/bin/env python3
"""Bounded follow-up study on six fixed networks. No uploaded netlists."""
from pathlib import Path
import cmath
import json
import math
import random
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
APP=LAB.parent/'docs/index.html'
P=runpy.run_path(str(HERE/'pairs.py'))
S=P['SOURCE']
sha=P['sha']
check=P['check']
DATA=LAB/'adaptive-rows.json'
LOCK=LAB/'adaptive-freeze.json'
READER=HERE/'adaptive-reader.cjs'
SEED=708517
# All values in SI. There are at most five leads on one node, so a
# single loaded strip represents each signal point in the reference deck.
SETS={
 'lead':(.77,'pick',[('R81','tap sum',4700),('C19','tap sum',33e-9),('R26','sum 0',15000),
      ('R15','sum pick',1000),('C94','pick 0',68e-9)]),
 'loaded':(1.15,'last',[('R05','tap top',8200),('R45','top 0',10000),('R55','top last',3300),
      ('R33','last 0',4700),('C88','top 0',47e-9)]),
 'split':(.67,'join',[('R32','tap east',3900),('C39','east 0',100e-9),('R47','tap west',5100),
      ('C90','west 0',22e-9),('R60','east join',2700),('R79','west join',1200)]),
 'inductor':(.44,'link',[('L73','tap link',.022),('R25','link 0',270),
      ('R15','link desk',180),('C46','desk 0',470e-9)]),
 'bridgecap':(.9,'tray',[('R62','tap tray',7500),('C07','tray 0',82e-9),
      ('R91','tap arm',1100),('R13','arm 0',4700),('C34','arm tray',150e-9)]),
 'invert':(.52,'read',[('R45','tap entry',4700),('R50','entry 0',18000),('C17','entry 0',68e-9),
      ('E06','gain 0 entry 0',-1.2),('R37','gain read',2200),('C29','read 0',56e-9)])
}
check(not set(P['NETS']).intersection(SETS),'Keep these networks separate from the first study')
P['NETS'].update(SETS)

def ids():
    return dict(seed=SEED,protocol=sha(LAB/'ADAPTIVE.md'),reader=sha(READER),driver=sha(Path(__file__)),
        reference=sha(HERE/'diagnosis.py'),comparison=sha(HERE/'pairs.py'),
        search=sha(LAB/'design/pairs.js'),selection=sha(LAB/'design/pairs-view.js'))

def designs():
    rng=random.Random(SEED)
    rows=[]
    for name,(_,out,parts) in SETS.items():
        refs=[r for r,_,_ in parts if r[0]!='E']
        for count in [2,2,2,1,0]:
            changed=sorted(rng.sample(refs,count))
            values={}
            for p,_,nom in parts:
                tol=S['TOL'][p[0]]
                k=1+rng.uniform(-tol,tol)
                if p in changed:
                    k=rng.choice([rng.uniform(.27,.65),rng.uniform(1.6,3.4)])
                values[p]=float(f'{nom*k:.12g}')
            rows.append(dict(family=name,changed=changed,actual=values))
    rng.shuffle(rows)
    return rows

def observation(i,ask,case,ref,rng):
    if 'part' in ask:
        name=ask['part']
        value=case['actual'][name]*rng.uniform(.98,1.02)
        return f'part,{name},{value:.11g}'
    key,hz=ask['node'],ask['hz']
    z=ref[i,key,hz]
    if not hz:
        return f'dc,{key},{z.real+rng.uniform(-.005,.005):.10g}'
    magnitude=abs(z)*10**(rng.uniform(-.14,.14)/20)
    angle=math.degrees(cmath.phase(z))+rng.uniform(-1,1)
    return f'volts,{key},{hz},{magnitude:.10g},{angle:.10g}'

def read(cases,ref,saved):
    rng=random.Random(SEED+1)
    proc=subprocess.Popen(['node',str(READER)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                          cwd=LAB.parent,text=True,bufsize=1)
    def feed(q):
        print(json.dumps(q),file=proc.stdin,flush=True)
        result=proc.stdout.readline()
        check(result,'Reader stopped')
        return json.loads(result)
    try:
        traced=[]
        for i,t in enumerate(cases):
            original=saved['traces'][i] if saved else None
            def measured(ask,j):
                value=observation(i,ask,t,ref,rng) if ref is not None else None
                if original is None:
                    return value
                prior=original['notes'][j]
                if value is not None and value!=prior:
                    a,b=value.split(','),prior.split(',')
                    check(len(a)==len(b) and all(l==r or math.isclose(float(l),float(r),rel_tol=1e-7,abs_tol=1e-9)
                        for l,r in zip(a,b)),'New native observation disagrees with the stored value')
                return prior
            deck=S['source'](t['family'])
            point=deck['output']
            notes=[measured(dict(node=point,hz=h),j) for j,h in enumerate((100,1000))]
            steps=[feed(dict(deck,first='\n'.join(notes)))]
            for j in range(3):
                choice=steps[-1]['request']
                if not choice:break
                notes.append(measured(choice,len(notes)))
                steps.append(feed({'add':notes[-1]}))
            if original:
                def signature(steps):
                    return [{k:v for k,v in q.items() if k not in ('ms','cpuMs')} for q in steps]
                check(original['notes']==notes and signature(steps)==signature(original['steps']),
                      'Replayed choices changed at case '+str(i+1))
                steps=original['steps']
            check(sum(s.startswith('part,') for s in notes)<=1,'Repeated direct check')
            traced.append(dict(t,notes=notes,steps=steps))
        proc.stdin.close()
        check(proc.wait(timeout=60)==0,'Reader failed')
        return traced
    finally:
        if proc.poll() is None:
            proc.terminate()
            proc.wait()

def confirm(rows):
    runs=[dict(q,notes='\n'.join(q['notes'])) for q in rows]
    jobs=P['simulations'](runs,[q['steps'][-1] for q in runs])
    errors=[]
    for start in range(0,len(jobs),16):
        batch=jobs[start:start+16]
        _,result=S['native'](batch)
        errors.extend(P['residual'](job,j,runs[job['index']],result) for j,job in enumerate(batch))
    return errors

def statistics(rows,errors):
    limits={'dcV':.02,'gainDb':.5,'phaseDeg':5,'valueFraction':.05}
    planted=[q for q in rows if len(q['changed'])==2]
    def matches(row,k):
        c=row['changed']
        z=row['steps'][k]
        return any(sorted(p)==c for p in z['pairs']) if len(c)==2 else (c or [None])[0] in z['single']
    def stage(k):
        return dict(pairsIncluded=sum(matches(q,k) for q in planted),
            exampleCount=sum(len(q['steps'][k]['pairs']) for q in planted),
            ordinaryAllowed=sum(matches(q,k) for q in rows if not q['changed']),
            singleKept=sum(matches(q,k) for q in rows if len(q['changed'])==1),
            controlsWithAlternatives=sum(bool(q['steps'][k]['pairs']) for q in rows if not q['changed']),
            alsoFitsSingle=sum(bool(q['steps'][k]['single']) for q in planted),
            alone=sum(matches(q,k) and len(q['steps'][k]['pairs'])==1 and not q['steps'][k]['single'] for q in planted))
    def time(first):
        points=[s for q in rows for i,s in enumerate(q['steps']) if (i==0)==first]
        idx=math.ceil(.95*len(points))-1
        return dict(n=len(points),wall95=sorted(s['ms'] for s in points)[idx],cpu95=sorted(s['cpuMs'] for s in points)[idx])
    initial,final=stage(0),stage(-1)
    invalid=sum(any(abs(r[k])>limit+1e-8 or not math.isfinite(r[k]) for k,limit in limits.items()) for r in errors)
    first,update=time(True),time(False)
    return dict(count=len(rows),pairs=len(planted),ordinary=6,single=6,initial=initial,final=final,
        misses=[i+1 for i,q in enumerate(rows) if len(q['changed'])==2 and not matches(q,-1)],
        checks=sum(len(q['notes']) for q in rows),direct=sum(n.startswith('part,') for q in rows for n in q['notes']),
        additional=update['n'],fromPair=sum(s['via']=='pair' for q in rows for s in q['steps'][:-1]),
        casesScreened=sum(any(not t['checked'] for t in q['steps']) for q in rows),
        examples=len(errors),invalid=invalid,first=first,update=update,hardwarePermit=False,participants=0,
        targets=dict(valid=invalid==0,retained=final['pairsIncluded']>=.75*len(planted),
                     controls=final['ordinaryAllowed']==6,reduced=final['exampleCount']<initial['exampleCount'],
                     first=first['wall95']<1000,update=update['wall95']<250))

def main(flag):
    check(flag in ['--freeze','--score','--check','--native'],'Choose one study mode')
    cases=designs()
    check(len(cases)==30 and len(SETS)==6,'Wrong number of trials')
    if flag=='--freeze':
        check(not DATA.exists(),'Keep original results')
        S['fresh'](LOCK,dict(ids(),program=sha(APP)))
        print('Frozen',sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in ids().items()),'Frozen source changed')
    score=flag=='--score'
    if score:check(not DATA.exists() and sha(APP)==lock['program'],'Unexpected app version or earlier results')
    saved=None if score else json.loads(DATA.read_text())
    if saved:
        check(saved['freeze']==sha(LOCK) and len(saved['traces'])==30,'Unexpected record')
    if flag=='--check':
        version,ref=saved['ngspice'],None
    else:
        version,ref=S['native'](cases)
    traces=read(cases,ref,saved)
    if saved:check(saved['traces']==traces,'Replayed input or result differs')
    errors=saved['errors'] if flag=='--check' else confirm(traces)
    check(len(errors)==sum(len(q['steps'][-1]['pairs']) for q in traces),'Reference count differs')
    result=statistics(traces,errors)
    if score:
        S['fresh'](DATA,dict(freeze=sha(LOCK),ngspice=version,traces=traces,errors=errors,result=result))
    else:
        check(result==saved['result'],'Original score changed')
        check(all(all(abs(v-b[k])<1e-7 for k,v in a.items()) for a,b in zip(errors,saved['errors'])),'Reference disagrees')
    print(json.dumps(dict(result,ngspice=version,sha256=sha(DATA)),separators=(',',':')))

if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else None)
