#!/usr/bin/env python3
"""A label-separated, synthetic two-fault study. Never overwrite an issued run."""
from pathlib import Path
import hashlib
import itertools
import json
import math
import random
import secrets
import subprocess
import sys

HERE=Path(__file__).resolve().parents[1]
ROOT=HERE.parent
sys.path.insert(0,str(ROOT))
from revf.study.make import families, sites, fabricate

SEAL=HERE/'chain-seal.json'
FIRST=HERE/'chain-first.json'
RESULTS=HERE/'chain-results.json'
RUNNER=HERE/'checks/chain.cjs'
PROGRAM=ROOT/'docs/index.html'
SOURCES=[HERE/'CHAIN-PLAN.md',Path(__file__).resolve(),RUNNER,HERE/'api.cjs',
         ROOT/'revf/study/make.py',ROOT/'revd/checks/challenge.py',
         *(ROOT/'examples'/x for x in ['passive.asc','active.cir','multistage.cir'])]
PLAN='a80677ba46ebba8068a65dc5fa1d16159fcee7aa8531bd4ed48068a548e1ed38'


def need(ok,text):
    if not ok:
        raise ValueError(text)


def packed(data):
    return json.dumps(data,sort_keys=True,separators=(',',':'),allow_nan=False).encode()


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def read(p):
    return json.loads(p.read_bytes())


def create(p,obj):
    with p.open('x') as handle:
        handle.write(json.dumps(obj,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
    need(obj==read(p),'Study readback failed')


def signatures():
    return {p.relative_to(ROOT).as_posix():digest(p.read_bytes()) for p in SOURCES}


def seal():
    need(not any(p.exists() for p in [FIRST,RESULTS,SEAL]),'Existing study')
    files=signatures()
    need(files['studio/CHAIN-PLAN.md']==PLAN,'Changed protocol')
    create(SEAL,dict(seed=secrets.randbits(48),program=digest(PROGRAM.read_bytes()),files=files))
    print('Protocol, seed, runner and program fixed. No inputs generated.')


def cases(seed):
    rng=random.Random(seed)
    order=list(itertools.product(families,range(4),['healthy','contact','combined']))
    rng.shuffle(order)
    inputs,keys={},{}
    for f,i,kind in order:
        ident=rng.randbytes(10).hex()
        salt=rng.getrandbits(45)
        rev=rng.randrange(2,300)
        first=fabricate(f,'healthy' if kind=='healthy' else 'contact',salt,i,rev,ident)
        if kind=='combined':
            cap=next(p for p in first['raw']['bodies'] if p['ref']=='C1')
            cap['value']*=[3.3,4.7,.33,.22][i]
        need(('samples' in first)==(kind=='healthy'),'Bad initial capture')
        inputs[ident]=[first]
        keys[ident]=(f,i,kind,salt,rev)
    need(len(inputs)==36,'Nonunique IDs')
    return inputs,keys


def later(inputs,keys):
    history={}
    for ident,(f,i,kind,salt,rev) in keys.items():
        if kind=='healthy':
            continue
        jobs=['capacitance','retry','healthy'] if kind=='combined' else ['healthy']
        rows=[fabricate(f,k,salt,i,rev+j+1,ident) for j,k in enumerate(jobs)]
        first=inputs[ident][0]['raw']
        placement=lambda raw:{q['ref']:q['ends'] for q in raw['bodies']}
        need(all(placement(row['raw'])==placement(first) and row['raw']['load']==first['load']
                 for row in rows),'Different board')
        value=lambda raw:next(p for p in raw['bodies'] if p['ref']=='C1')['value']
        need(value(first)==value(rows[0]['raw']),'A reseat changed the capacitor')
        history[ident]=inputs[ident]+rows
    return history


def run(inputs):
    # Keep all later data outside the first Node process. Input order is the
    # pseudorandom insertion order. Canonical sorting is only for digests.
    payload=json.dumps(inputs,separators=(',',':'),allow_nan=False).encode()
    out=subprocess.check_output(['node',str(RUNNER)],cwd=ROOT,input=payload)
    result=json.loads(out)
    need(list(result)==list(inputs) and all(len(result[k])==len(inputs[k]) for k in inputs),'Missing decisions')
    return result


def strip_times(data):
    return {k:[{i:v for i,v in row.items() if i!='ms'} for row in seq] for k,seq in data.items()}


def scored(inputs,keys,decisions,history,rechecks):
    labels={}
    for ident,(family,i,kind,_,_) in keys.items():
        expected='healthy' if kind=='healthy' else 'contact'
        first=decisions[ident][0]
        pin=sites[i] if expected=='contact' else None
        correct=first['decision']==expected and (not pin or first['pin']==pin)
        decided=first['decision'] not in ['unknown','stale','withheld','possible-short']
        labels[ident]=dict(family=family,variant=i,condition=kind,pin=pin,correct=correct,decided=decided)
    def grade(f):
        items=[(k,v) for k,v in labels.items() if not f or v['family']==f]
        n=len(items)
        healthy=[(k,v) for k,v in items if v['condition']=='healthy']
        hits=sum(v['correct'] for k,v in items)
        answered=sum(v['decided'] for k,v in items)
        false=sum(v['decided'] and not v['correct'] for k,v in healthy)
        missed=sum(not v['correct'] for k,v in items if v['condition']!='healthy')
        times=sorted(decisions[k][0]['ms'] for k,v in items)
        p95=times[math.ceil(.95*n)-1]
        return dict(count=n,hits=hits,misses=missed,healthy=len(healthy),falseAlarms=false,
                    decisive=answered,accuracy=hits/n,coverage=answered/n,p95ms=p95,
                    meetsTargets=hits/n>=.9 and answered/n>=.95 and false/len(healthy)<=.05 and p95<2000)
    scores={f:grade(f) for f in families}
    scores['overall']=grade(None)
    summaries={}
    for key,sequence in rechecks.items():
        rows=strip_times({key:sequence})[key]
        need(rows[0]==strip_times({key:decisions[key]})[key][0],'Initial diagnosis changed on replay')
        combined=labels[key]['condition']=='combined'
        original=rows[0]
        last=rows[-1]
        flags=rows[1]['checks']
        dc_only=combined and rows[1]['decision']=='capacitance' and flags.get('dc') is True and all(flags.get(k) is False for k in ['step','db'])
        all_required={'structure','identity','dc','step','db','phase'}
        passed=last['accepted'] and last['decision']=='healthy' and set(last['repeat'])==all_required and last['checks']==dict(dc=True,step=True,db=True,phase=True)
        summaries[key]=dict(attempts=len(rows)-1,contactFirst=labels[key]['correct'] and not original['checks'],
            hiddenCapacitanceRevealed=dc_only,acceptedEarly=any(r['accepted'] for r in rows[:-1]),
            acceptedWrongReplacement=combined and rows[2]['accepted'],acceptedFinal=passed,
            failedEarlier=sorted({k for r in rows[:-1] for k,v in r['checks'].items() if not v}),
            trace=rows[1:])
    outcomes={k:sum(q[k] for q in summaries.values()) for k in
         ('attempts','contactFirst','hiddenCapacitanceRevealed','acceptedEarly','acceptedWrongReplacement','acceptedFinal')}
    expected=dict(attempts=48,contactFirst=24,hiddenCapacitanceRevealed=12,acceptedEarly=0,acceptedWrongReplacement=0,acceptedFinal=24)
    return dict(synthetic=True,physical=False,participants=0,firstDigest=digest(packed(decisions)),
                allInputs=digest(packed(history)),labels=labels,scores=scores,interventions=outcomes,
                met=outcomes==expected and all(s['meetsTargets'] for s in scores.values()),repairs=summaries)


def study(mode):
    if mode=='--seal':
        seal()
        return
    frozen=read(SEAL)
    need(signatures()==frozen['files'] and frozen['files']['studio/CHAIN-PLAN.md']==PLAN,'Study inputs changed')
    program=digest(PROGRAM.read_bytes())
    if mode in ('--record','--resume'):
        need(not RESULTS.exists() and frozen['program']==program,'Results exist or program changed')
        need(FIRST.exists()==(mode=='--resume'),'Check the first result before resuming')
    else:
        need(RESULTS.exists() and FIRST.exists(),'No issued study to replay')
    inputs,keys=cases(frozen['seed'])
    input_digest=digest(packed(inputs))
    if mode=='--record':
        first=run(inputs)
        create(FIRST,dict(inputs=input_digest,decisions=first,receipt=digest(packed(first)),program=program))
    recorded=read(FIRST)
    need(recorded['inputs']==input_digest and recorded['program']==frozen['program'] and
         digest(packed(recorded['decisions']))==recorded['receipt'],'First-pass receipt mismatch')
    if mode=='--check':
        need(strip_times(run(inputs))==strip_times(recorded['decisions']),'First decisions changed')
    history=later(inputs,keys)
    if mode=='--raw':
        prior=read(RESULTS)
        need(digest(packed(history))==prior['allInputs'],'Follow-ups changed')
        print(json.dumps(dict(first=inputs,histories=history),separators=(',',':')))
        return
    result=scored(inputs,keys,recorded['decisions'],history,run(history))
    if mode!='--check':
        create(RESULTS,result)
    need(result==read(RESULTS),'Follow-up results changed')
    print(json.dumps(dict(program=program,original=frozen['program'],scores=result['scores'],interventions=result['interventions'],
                          met=result['met'],physical=False,participants=0),sort_keys=True))


if __name__=='__main__':
    need(len(sys.argv)==2 and sys.argv[1] in ['--seal','--record','--resume','--check','--raw'],
         'Use --check for an issued run or --raw to regenerate inputs on stdout')
    study(sys.argv[1])
