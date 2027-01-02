#!/usr/bin/env python3
"""Adversarial paired-branch fixtures. Designed tests, separate from LOCATIONS."""
import cmath
import json
import math
from pathlib import Path
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
M=runpy.run_path(str(HERE/'locations.py'))
S,check,sha=M['S'],M['check'],M['sha']
READER=HERE/'lookalike-reader.cjs'
DATA=LAB/'lookalike-rows.json'
LOCK=LAB/'lookalike-freeze.json'
# A part in either branch can be replaced with the part in the other branch.
BRANCHES={
 'shunt':(.93,'gold',[('R12','tap blue',10000),('C45','blue 0',100e-9),
                       ('R31','tap gold',10000),('C22','gold 0',220e-9)]),
 'block':(.77,'blue',[('R73','blue 0',3900),('C71','tap blue',68e-9),
                       ('R95','gold 0',3900),('C38','tap gold',220e-9)]),
 'coilpair':(.66,'blue',[('R10','tap blue',68),('L66','blue 0',.010),
                         ('R74','tap gold',68),('L99','gold 0',.047)]),
 'amp':(.65,'gold',[('C95','blue 0',100e-9),('R33','feed blue',2200),
                     ('C33','gold 0',100e-9),('R77','feed gold',6800),
                     ('E89','feed 0 tap 0',1.3)])
}
check(not set(BRANCHES).intersection(S['NETS']),'Duplicate template')
S['NETS'].update(BRANCHES)
TONES=(300,1000)
LOAD=S['LOAD']
# Targets set before running. A location under an incorrect nominal model
# must not be counted as a recovery. The real fault must be among the
# concrete rivals. None of the reported examples may fail the independent
# numerical check. Control cases may admit counterexamples too.
GOAL=dict(controlsRetained=16,faultsCovered=16,invalid=0,unchecked=0)


def freeze():
    paths=[Path(__file__),READER,HERE/'locations.py',HERE/'diagnosis.py',
           LAB/'design/probe-location.js',LAB/'design/fault-proof.js',LAB/'design/tone.js']
    return dict(target=GOAL,files={p.name:sha(p) for p in paths})


def setups():
    cases=[]
    for family,(_,_,parts) in BRANCHES.items():
        for k,node in enumerate(('blue','gold')):
            for swap in (False,True):
                ref=parts[1+2*k][0]
                actual={k:z for k,_,z in parts}
                if swap:actual[ref]=parts[3-2*k][2]
                cases.append(dict(family=family,actual=actual,defect=ref if swap else '',truth=node))
    return cases


def search(cases,signals):
    lines=[]
    for i,t in enumerate(cases):
        for channel in (1,2):
            key=i,t['truth'],channel
            files=[M['channel_pair'](cases,signals,key,hz) for hz in TONES]
            lines.append(json.dumps(dict(S['source'](t['family']),files=files)))
    result=subprocess.run(['node',str(READER)],input='\n'.join(lines)+'\n',capture_output=True,text=True,check=True)
    out=[json.loads(line) for line in result.stdout.splitlines()]
    check(len(out)==len(lines)==32,'Missing case')
    return out


def verify(cases,answers,old,native):
    tally={k:0 for k in GOAL}
    tally.update(decoys=0,ambiguous=0,controlsWithAlternatives=0)
    models,tests=[],[]
    for i,r in enumerate(answers):
        t,ref=cases[i//2],1+i%2
        family=t['family']
        correct=lambda p:p['node']==t['truth'] and p['reference']==ref
        if r['status']=='limited':tally['unchecked']+=1
        if r['status']=='ambiguous':tally['ambiguous']+=1
        if t['defect']:
            tally['faultsCovered']+=any(correct(p) and p['ref']==t['defect'] for p in r['alternatives'])
            tally['decoys']+=r['status']=='conditional' and not any(map(correct,r['nominal']))
        else:
            tally['controlsRetained']+=any(map(correct,r['nominal']))
            tally['controlsWithAlternatives']+=bool(r['alternatives'])
        for p in r['alternatives']:
            value={k:z for k,_,z in BRANCHES[family][2]}
            check(p['ref'] in value and p['node'] in ('blue','gold','feed'),'Unexpected example')
            value[p['ref']]=p['value']
            models.append(dict(family=family,actual=value))
            tests.append((i,p))
    check(models,'No competing examples to validate')
    # Re-run each distinct returned row in a new native deck. Check the
    # predicted receiver voltage against the recorded ratio after correcting
    # the input tap. No simulator results pass back to the reader.
    if native:
        _,solved=S['native'](models)
    errors=[]
    for j,(i,p) in enumerate(tests):
        worst=0
        for k,(hz,db,phase) in enumerate(answers[i]['ratios']):
            f=TONES[k]
            check(hz==f,'Unexpected measured frequency')
            ratio=cmath.rect(10**(db/20),math.radians(phase))
            if p['reference']==2:ratio=1/ratio
            level=BRANCHES[models[j]['family']][0]
            observed=ratio*level/(1+LOAD['series']*(1/LOAD['rin']+2j*math.pi*hz*LOAD['cin']))
            allowance=abs(observed)*abs(10**(.5/20)-cmath.exp(1j*math.pi/36))+.0001
            if native:
                predicted=solved[j,p['node'],f]
                worst=max(worst,abs(predicted-observed)/allowance)
        if not native:worst=old['errors'][j]
        check(math.isfinite(worst) and abs(worst-p['relative'])<1e-6,'Independent solve differs')
        errors.append(worst)
        tally['invalid']+=worst>1+1e-6
    tally.update(examples=len(errors),trials=len(answers),targetsMet=all(tally[k]==v for k,v in GOAL.items()),
                 physical=False,hardwarePermit=False,participants=0)
    return errors,tally


def main(mode):
    check(mode in ('--freeze','--score','--native','--check'),'Choose a study mode')
    if mode=='--freeze':
        check(not DATA.exists(),'Preserve the first run')
        S['fresh'](LOCK,dict(freeze(),program=sha(M['APP'])))
        print(sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in freeze().items()),'Inputs changed')
    score=mode=='--score'
    if score:check(not DATA.exists() and sha(M['APP'])==lock['program'],'Keep the original inputs')
    old=None if score else json.loads(DATA.read_text())
    cases=setups()
    if old:check(old['boards']==cases and old['freeze']==sha(LOCK),'Definition changed')
    native=mode!='--check'
    version,signals=M['references'](cases,old,native)
    answers=search(cases,signals)
    errors,tally=verify(cases,answers,old,native)
    if score:
        S['fresh'](DATA,dict(freeze=sha(LOCK),ngspice=version,boards=cases,signals=signals,
                            answers=answers,errors=errors,report=tally))
    else:
        check(tally==old['report'] and len(errors)==len(old['errors']),'Changed results')
        check(all(abs(e-p)<1e-7 for e,p in zip(errors,old['errors'])),'Changed residuals')
        def same(a,b):
            if type(a) is list:return len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
            if type(a) is dict:return a.keys()==b.keys() and all(same(a[k],b[k]) for k in a)
            if type(a) is float:return math.isclose(a,b,rel_tol=1e-7,abs_tol=1e-11)
            return a==b
        check(same(answers,old['answers']),'Changed assignments')
    print(json.dumps(dict(tally,ngspice=version,rows=sha(DATA)),separators=(',',':')))


if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else '')
