#!/usr/bin/env python3
"""Fresh synthetic two-value cases with labels outside the JS reader."""
import cmath
import hashlib
import json
import math
from pathlib import Path
import random
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
SOURCE=runpy.run_path(str(HERE/'diagnosis.py'))
NETS=SOURCE['NETS']
PLAN=LAB/'PAIRS.md'
READER=HERE/'pair-reader.cjs'
APP=LAB.parent/'docs/index.html'
SEED=82411319
LOCK=LAB/'pair-freeze.json'
RECORD=LAB/'pair-rows.json'

def check(ok,reason):
    if not ok:
        raise ValueError(reason)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def inputs():
    return dict(seed=SEED,protocol=sha(PLAN),generator=sha(Path(__file__)),
                harness=sha(HERE/'diagnosis.py'),reader=sha(READER),engine=sha(LAB/'design/pairs.js'))

def build():
    cases=[]
    rng=random.Random(SEED)
    for key,(_,out,items) in NETS.items():
        nominal={r:v for r,_,v in items}
        passive=[r for r in nominal if r[0]!='E']
        for category in ('pair','independent','single','ordinary','conflict'):
            count={'pair':2,'independent':2,'single':1}.get(category,0)
            actual=dict(nominal)
            changed=rng.sample(passive,count)
            for ref in changed:
                ratio=rng.choice([rng.uniform(.28,.65),rng.uniform(1.55,3.7)])
                actual[ref]=float(f'{ratio*nominal[ref]:.12g}')
            given=changed[:1] if category=='independent' else [] if category in ('pair','conflict') else passive
            cases.append(dict(family=key,kind=category,actual=actual,changed=sorted(changed),given=given))
    rng.shuffle(cases)
    return cases

def notes(cases,signals):
    rng=random.Random(SEED+42)
    for i,case in enumerate(cases):
        family=case['family']
        supply,out,parts=NETS[family]
        nodes=sorted({n for _,nets,_ in parts for n in nets.split()}-{'0','tap'})
        rows=[]
        for node in nodes:
            for hz in (0,100,1000,3000):
                z=signals[i,node,hz]
                if case['kind']=='conflict' and node==out and hz in (100,1000):
                    z*=1e-2 if hz==100 else 12
                if not hz:
                    y=z.real+rng.uniform(-.002,.002)
                    rows.append(f'dc,{node},{y:.12g}')
                else:
                    amp=abs(z)*10**(rng.uniform(-.08,.08)/20)
                    phase=math.degrees(cmath.phase(z))+rng.uniform(-.5,.5)
                    rows.append(f'volts,{node},{hz},{amp:.12g},{phase:.12g}')
        for ref in case['given']:
            value=case['actual'][ref]*rng.uniform(.99,1.01)
            rows.append(f'part,{ref},{value:.12g}')
        case['notes']='\n'.join(rows)

def analyze(cases):
    requests=[dict(SOURCE['source'](row['family']),notes=row['notes']) for row in cases]
    run=subprocess.run(['node',str(READER)],input=''.join(json.dumps(q)+'\n' for q in requests),
                       text=True,capture_output=True,timeout=1800)
    check(run.returncode==0,run.stderr[-520:])
    result=[json.loads(line) for line in run.stdout.splitlines()]
    check(len(cases)==len(result),'Reader did not finish')
    return result

def simulations(cases,answers):
    # Pass to the reference solver only validated values for known parts
    # of the fixed templates. Never use a supplied identifier in a deck.
    jobs=[]
    for i,(trial,answer) in enumerate(zip(cases,answers)):
        net=trial['family']
        parts={p:v for p,_,v in NETS[net][2]}
        for values in answer['pairs']:
            check(len(values)==2 and all(p in parts and p[0] in 'RLC' for p in values),'Bad pair')
            for ref,num in values.items():
                check(isinstance(num,(int,float)) and math.isfinite(num),'Invalid numeric fit')
                value=num/parts[ref]
                check(.1-1e-9<=value<=10+1e-9 and abs(value-1)>SOURCE['TOL'][ref[0]],'Invalid change')
            jobs.append(dict(index=i,family=net,actual={**parts,**values},values=values))
    return jobs

def residual(job,j,trial,data):
    # Angular errors wrap across +180/-180. Compare dB to dB, volts to
    # volts and indicated part values to the interval for that reading.
    errors=dict(dcV=0,gainDb=0,phaseDeg=0,valueFraction=0)
    for line in trial['notes'].splitlines():
        tag,key,a,*tail=line.split(',')
        if tag=='part':
            e=abs(job['actual'][key]/float(a)-1)
            errors['valueFraction']=max(errors['valueFraction'],e)
        elif tag=='dc':
            e=abs(data[j,key,0].real-float(a))
            errors['dcV']=max(errors['dcV'],e)
        else:
            voltage=data[j,key,int(a)]
            gain=abs(20*math.log10(abs(voltage)/float(tail[0])))
            ang=abs(math.remainder(math.degrees(cmath.phase(voltage))-float(tail[1]),360))
            errors['gainDb']=max(errors['gainDb'],gain)
            errors['phaseDeg']=max(errors['phaseDeg'],ang)
    return errors

def score(cases,answers,errors):
    limits=dict(dcV=.02,gainDb=.5,phaseDeg=5,valueFraction=.05)
    invalid=[any(not math.isfinite(a) or a>limits[k]+1e-8 for k,a in r.items()) for r in errors]
    wrong=sum(invalid)
    offset=0
    valid=[]
    for row in answers:
        n=len(row['pairs'])
        valid.append([p for j,p in enumerate(row['pairs']) if not invalid[offset+j]])
        offset+=n
    check(offset==len(invalid),'Residual count mismatch')
    def found(i):
        return any(sorted(p)==cases[i]['changed'] for p in valid[i])
    def timing(key):
        s=sorted(a[key] for a in answers)
        return s[math.ceil(.95*len(s))-1]
    pairs=[i for i,r in enumerate(cases) if len(r['changed'])==2]
    hits=[i for i in pairs if found(i)]
    controls=sum(bool(a['pairs']) for i,a in enumerate(answers) if i not in pairs)
    return dict(trials=len(cases),planted=len(pairs),controls=len(cases)-len(pairs),included=len(hits),
        signalOnly=sum(cases[i]['kind']=='pair' for i in hits),independent=sum(cases[i]['kind']=='independent' for i in hits),
        misses=[i+1 for i in pairs if i not in hits],examples=len(errors),invalid=wrong,other=len(errors)-wrong-len(hits),
        controlCalls=controls,ambiguous=sum(len(a['pairs'])>1 for a in answers),
        noExample=sum(not a['pairs'] for a in answers),screened=sum(a['screened'] for a in answers),
        held=sum(a['failed'] for a in answers),wall95=timing('ms'),cpu95=timing('cpuMs'),
        targets=dict(valid=wrong==0,coverage=len(hits)>=12,controls=controls==0,wall=timing('ms')<1000),
        hardwarePermit=False,repairEvidence=False,participants=0)

def main(mode):
    check(mode in ('--freeze','--score','--check','--native'),'Use --freeze, --score, --check or --native')
    state=inputs()
    if mode=='--freeze':
        check(len(build())==40 and len(NETS)==8,'Unexpected trial set')
        check(not RECORD.exists(),'Keep the prior study.')
        SOURCE['fresh'](LOCK,dict(state,program=sha(APP)))
        print('Frozen',sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in state.items()),'Locked inputs changed')
    cases=build()
    fresh=mode=='--score'
    previous=None if fresh else json.loads(RECORD.read_text())
    if fresh:
        check(not RECORD.exists() and sha(APP)==lock['program'],'Check the frozen app and preserve any earlier result.')
    if mode!='--check':
        native,measured=SOURCE['native'](cases)
        notes(cases,measured)
    if not fresh:
        for a,b in zip(cases,previous['cases']):
            a.setdefault('notes',b['notes'])
        check(len(previous['cases'])==len(cases) and previous['lock']==sha(LOCK),'Case count or lock changed')
        for one,two in zip(previous['cases'],cases):
            check({k:v for k,v in one.items() if k!='notes'}=={k:v for k,v in two.items() if k!='notes'},'Circuit changed')
            if one['notes']!=two['notes']:
                a=one['notes'].replace(',', ' ').split()
                b=two['notes'].replace(',', ' ').split()
                check(len(a)==len(b) and all(x==y or math.isclose(float(x),float(y),rel_tol=1e-8,abs_tol=1e-9) for x,y in zip(a,b)),'Original readings changed')
                two['notes']=one['notes']
    actual=analyze(cases)
    answers=actual if fresh else previous['answers']
    check(len(cases)==len(answers)==40,'Wrong study size')
    compare=lambda a:{k:v for k,v in a.items() if k not in ('ms','cpuMs')}
    check([compare(a) for a in actual]==[compare(a) for a in answers],'Response changed. Keep this study and evaluate separately.')
    jobs=simulations(cases,answers)
    if mode=='--check':
        errors=previous['errors']
        native=previous['ngspice']
    else:
        if jobs:
            _,fitted=SOURCE['native'](jobs)
        errors=[residual(job,j,cases[job['index']],fitted) for j,job in enumerate(jobs)]
    check(len(errors)==len(jobs),'Missing independent comparison')
    summary=score(cases,answers,errors)
    if fresh:
        SOURCE['fresh'](RECORD,dict(lock=sha(LOCK),cases=cases,answers=answers,errors=errors,ngspice=native,summary=summary))
    else:
        check(previous['summary']==summary,'Grade changed')
        for a,b in zip(errors,previous['errors']):
            check(all(abs(v-b[k])<1e-7 for k,v in a.items()),'Independent comparison changed')
    print(json.dumps(dict(summary,ngspice=native,rows=sha(RECORD)),separators=(',',':')))

if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else '')
