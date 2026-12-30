#!/usr/bin/env python3
"""Independent checks for in-tolerance neighbors that exclude nominal."""
from pathlib import Path
import json
import math
import random
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
D=runpy.run_path(str(HERE/'adaptive.py'))
P,S=D['P'],D['S']
check,sha=P['check'],P['sha']
LOCK=LAB/'tolerance-freeze.json'
DATA=LAB/'tolerance-rows.json'
READER=HERE/'tolerance-reader.cjs'
RANDOM=19045712

def inputs():
    return dict(seed=RANDOM,plan=sha(LAB/'TOLERANCE.md'),reader=sha(READER),driver=sha(Path(__file__)),
                engine=sha(LAB/'design/pair-tolerance.js'),previous=sha(D['DATA']),adaptive=sha(HERE/'adaptive.py'),
                generator=sha(HERE/'diagnosis.py'),grader=sha(HERE/'pairs.py'),pair=sha(LAB/'design/pairs.js'))

def cases():
    rng=random.Random(RANDOM)
    rows=[]
    for name,(_,_,parts) in D['SETS'].items():
        for n in (2,2,2,1,0):
            neighbor=rng.choice([r for r,_,_ in parts if r[0] in 'LC'])
            refs=[r for r,_,_ in parts if r[0]!='E' and r!=neighbor]
            changed=sorted(rng.sample(refs,n))
            direction=rng.choice([-1,1])
            actual={}
            for r,_,v in parts:
                tol=S['TOL'][r[0]]
                if r==neighbor:
                    k=1+direction*rng.uniform(.043,.049)
                elif r in changed:
                    k=rng.choice([rng.uniform(.27,.65),rng.uniform(1.6,3.4)])
                else:k=1+rng.uniform(-tol,tol)
                actual[r]=float(f'{v*k:.12g}')
            reading=actual[neighbor]*(1+direction*rng.uniform(.016,.0195))
            line=f'part,{neighbor},{reading:.11g}'
            recorded=float(line.split(',')[-1])
            marked=next(v for r,_,v in parts if r==neighbor)
            check(abs(marked/recorded-1)>.05 and abs(actual[neighbor]/recorded-1)<.05,'Check stressed interval')
            rows.append(dict(family=name,changed=changed,actual=actual,indicated=line))
    rng.shuffle(rows)
    return rows

def observe(rows,signals):
    rng=random.Random(RANDOM+1)
    for i,t in enumerate(rows):
        out=D['SETS'][t['family']][1]
        t['notes']=[D['observation'](i,dict(node=out,hz=hz),t,signals,rng) for hz in (0,100,1000)]+[t['indicated']]

def read(rows):
    inputs=[dict(S['source'](q['family']),notes='\n'.join(q['notes'])) for q in rows]
    out=subprocess.run(['node',str(READER)],input=''.join(json.dumps(i)+'\n' for i in inputs),
                       cwd=LAB.parent,capture_output=True,text=True,timeout=1800)
    check(out.returncode==0,out.stderr[-430:])
    answers=[json.loads(s) for s in out.stdout.splitlines()]
    check(len(answers)==len(inputs)==60,'Reader omitted a case')
    return answers

def validate(rows,answers,native=True):
    trial=[dict(q,notes='\n'.join(q['notes'])) for q in rows]
    outputs=[dict(pairs=[v['values'] for v in z['fits']]) for z in answers]
    jobs=P['simulations'](trial,outputs)
    variants=[e for z in answers for e in z['fits']]
    for job,fit in zip(jobs,variants):
        nominal={r:v for r,_,v in D['SETS'][job['family']][2]}
        for key,n in fit['neighbors'].items():
            check(key in nominal and key not in fit['values'] and key[0] in 'RCL','Unexpected neighbor')
            check(isinstance(n,(int,float)) and math.isfinite(n) and
                abs(n/nominal[key]-1)<=S['TOL'][key[0]]+1e-9,'Neighbor out of tolerance')
            mark=next((float(s.split(',')[-1]) for s in rows[job['index']]['notes']
                       if s.startswith('part,'+key+',')),None)
            check(mark and abs(n/mark-1)<=.05+1e-9 and abs(nominal[key]/mark-1)>.05,
                  'Neighbor missing an overlapping independent reading')
            job['actual'][key]=n
    if not native:return []
    errors=[]
    for start in range(0,len(jobs),16):
        batch=jobs[start:start+16]
        _,points=S['native'](batch)
        errors.extend(P['residual'](job,j,trial[job['index']],points) for j,job in enumerate(batch))
    return errors

def grade(rows,replies,errors):
    def hit(i,mode):
        row=rows[i]
        choices=valid[i] if mode=='fits' else replies[i][mode]
        return any(sorted(p['values'] if mode=='fits' else p)==row['changed'] for p in choices)
    limits=dict(dcV=.02,gainDb=.5,phaseDeg=5,valueFraction=.05)
    check(len(errors)==sum(len(z['fits']) for z in replies),'Wrong comparison count')
    flags=[all(math.isfinite(e[k]) and e[k]<=v+1e-8 for k,v in limits.items()) for e in errors]
    valid=[]
    offset=0
    for reply in replies:
        valid.append([e for j,e in enumerate(reply['fits']) if flags[offset+j]])
        offset+=len(reply['fits'])
    check(offset==len(flags),'Wrong flags')
    def group(first):
        ids=range(first,first+30)
        pairs=[i for i in ids if len(rows[i]['changed'])==2]
        controls=[i for i in ids if not rows[i]['changed']]
        check(len(pairs)==18 and len(controls)==6,'Cohort changed')
        time=lambda k:sorted(replies[i][k] for i in ids)[28]
        return dict(planted=len(pairs),earlier=sum(hit(i,'earlier') for i in pairs),included=sum(hit(i,'fits') for i in pairs),
            misses=[i-first+1 for i in pairs if not hit(i,'fits')],controlsRetained=sum(replies[i]['normal'] for i in controls),
            controlsWithExamples=sum(bool(replies[i]['fits']) for i in controls),examples=sum(len(replies[i]['fits']) for i in ids),
            wall95=time('ms'),cpu95=time('cpuMs'))
    old,new=group(0),group(30)
    return dict(replay=old,fresh=new,invalid=flags.count(False),checked=len(flags),
        targets=dict(valid=all(flags),included=new['included']>=14,controls=new['controlsRetained']==6,time=new['wall95']<1000),
        hardwarePermit=False,participants=0)

def main(mode):
    check(mode in ['--freeze','--score','--check','--native'],'Choose --freeze, --score, --check or --native')
    original=json.loads(D['DATA'].read_text())['traces']
    new=cases()
    if mode=='--freeze':
        check(len(new)==30 and not DATA.exists(),'Unexpected set or prior results')
        S['fresh'](LOCK,dict(inputs(),program=sha(D['APP'])))
        print(sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in inputs().items()),'Frozen study input changed')
    score=mode=='--score'
    if score:check(not DATA.exists() and sha(D['APP'])==lock['program'],'Preserve earlier grades or review the program')
    prior=None if score else json.loads(DATA.read_text())
    if mode!='--check':
        version,solved=S['native'](new)
        observe(new,solved)
    else:version=prior['ngspice']
    if prior:
        check(prior['freeze']==sha(LOCK) and len(prior['new'])==len(new),'Unexpected reference')
        for rec,old in zip(new,prior['new']):
            if 'notes' in rec:
                check(len(rec['notes'])==len(old['notes']),'Reading count changed')
                for a,b in zip(rec['notes'],old['notes']):
                    check(len(a.split(','))==len(b.split(',')),'Row changed')
                    check(all(x==y or math.isclose(float(x),float(y),rel_tol=1e-7,abs_tol=1e-9)
                        for x,y in zip(a.split(','),b.split(','))),'Observation changed')
            rec['notes']=old['notes']
            check(rec==old,'Changed trial design')
    rows=original+new
    replies=read(rows)
    check([r['earlier'] for r in replies[:30]]==[t['steps'][-1]['pairs'] for t in original],
          'Original pair search no longer matches')
    if prior:
        sig=lambda r:{k:v for k,v in r.items() if k not in ('ms','cpuMs')}
        check(list(map(sig,replies))==list(map(sig,prior['answers'])),'Changed search')
        replies=prior['answers']
    errors=validate(rows,replies,mode!='--check')
    if mode=='--check':errors=prior['errors']
    result=grade(rows,replies,errors)
    if score:
        S['fresh'](DATA,dict(freeze=sha(LOCK),ngspice=version,new=new,answers=replies,errors=errors,result=result))
    else:
        check(prior['result']==result,'Changed outcomes')
        check(all(all(abs(a[k]-v)<1e-7 for k,v in b.items()) for a,b in zip(errors,prior['errors'])),'Changed residuals')
    print(json.dumps(dict(result,ngspice=version,rows=sha(DATA)),separators=(',',':')))

if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else None)
