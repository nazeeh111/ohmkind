"""Replay both sides of every input experiment with a separate circuit calculation."""
from pathlib import Path
import sys
import argparse
import gzip
import json
import math
import hashlib
import shutil
import tempfile
import subprocess
from verify_engine import lane

base=Path(__file__).resolve().parents[1]


def expect(ok,what):
    if not ok:raise ValueError(what)


def level(channel,high):
    if channel['id'] in ['push','motion','door']:return int(high)
    trip=channel['trip']/(50 if channel['id']=='heat' else 100)
    return min(trip+.28,.99) if high else max(trip-.28,.01)


def replay(name,d,initial,stimulus,keep=None):
    # Continuous two-node state update and a separate clocked state machine.
    parts=d['lanes']
    steps=[lane(l,[0,0],initial[i] if initial else None) for i,l in enumerate(parts)]
    ends=[]
    for l in parts:
        pct=l['trip']*(2 if l['id']=='heat' else 1)
        rising=l['side']=='high'
        ends.append((rising,(pct*4095+50)//100,((pct+(-4 if rising else 4))*4095+50)//100))
    states=[False]*len(steps)
    active=-d['wait'] if initial else None
    outputs=[]
    worst=0
    for i,u in enumerate(stimulus):
        volts=[solve(v) for solve,v in zip(steps,u)]
        code=[min(4095,max(0,math.floor(.5+4095*v))) for v in volts]
        for j,(high,trip,release) in enumerate(ends):
            if high:states[j]=code[j]>release if states[j] else code[j]>=trip
            else:states[j]=code[j]<release if states[j] else code[j]<=trip
        clock=i*10
        met=any(states) if d['logic']=='any' else all(states)
        if not met:active=None
        elif active is None:active=clock
        elapsed=clock-active if met else 0
        on=met and elapsed>=d['wait']
        outputs.append(on)
        if keep:
            ms,raw,v,adc,g,m,h,request=keep[i]
            worst=max(worst,max(abs(a-b) for a,b in zip(v,volts)))
            expect(ms==clock+10 and raw==u,(name,i,'time or stimulus'))
            expect(adc==code,(name,i,'code',code,adc))
            expect([states,met,elapsed,on]==[g,m,h,request],(name,i,'controller'))
    expect(worst<.00025,(name,'voltage mismatch',worst))
    return outputs,worst


def audit(folder,save):
    raw=folder/'trial.json'
    data=json.loads(raw.read_text())
    samples=searches=alternatives=0
    largest=0
    detail=[]
    names=set()
    for case in data['cases']:
        name=case['name']
        expect(name not in names,'Duplicate experiment')
        names.add(name)
        d=case['device']
        original,changed=case['original'],case['changed']
        steady=case['steady']
        cut,i,high=case['cut'],case['lane'],case['high']
        base_input=[v[1] for v in original]
        expect(len(original)==len(changed)==400 and original[:cut+1]==changed[:cut+1],'Prefix changed')
        intervention=level(d['lanes'][i],high)
        def override(size):
            values=[v[:] for v in base_input]
            for j in range(cut+1,cut+size+1):
                values[j][i]=intervention
            return values
        first,before=replay(name,d,steady,base_input,original)
        other,after=replay(name,d,steady,override(case['count']),changed)
        largest=max(largest,before,after)
        samples+=len(first)*len(d['lanes'])*2
        altered=[j for j in range(400) if first[j]!=other[j]]
        expect(len(altered)==case['diff']['apart'] and (altered[0] if altered else -1)==case['diff']['output'],'Output event changed')
        if case['search'] is not None:
            shortest=None
            for k in range(1,400-cut):
                commands,_=replay(name,d,steady,override(k))
                alternatives+=1
                if first!=commands:
                    shortest=k
                    break
            searches+=1
            expect(shortest==case['search']['shortest'],(name,'shortest',shortest))
        row={k:case[k] for k in ['name','count','cut','lane','diff','search','words']}
        row.update({'peak_V':max(before,after),'change_V':intervention})
        detail.append(row)
    expect(samples>70000 and searches>20 and len(detail)>=66 and data['restored']==2*len(detail),'Experiment coverage')
    expect(len(data['denied'])>=15,'Refusal coverage')
    out={k:v for k,v in data.items() if k!='cases'}
    out.update({'samples':samples,'controllerTicks':800*len(detail),'shortest':searches,'holdsChecked':alternatives,'peak_V':largest,'cases':detail,
                'rawSha256':hashlib.sha256(raw.read_bytes()).hexdigest()})
    if save:
        (base/'data/experiments.json').write_text(json.dumps(out,indent=2)+'\n')
        (base/'data/experiments.json.gz').write_bytes(gzip.compress(raw.read_bytes(),mtime=0))
        shutil.copyfile(folder/'shadow.json',base/'examples/fern-shadow.json')
    print(len(detail),'pairs matched,',samples,'voltage samples, max difference',largest,'V.',searches,'searches and',alternatives,'individual durations checked.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--record',action='store_true')
    p.add_argument('--inputs',type=Path,help='Use the output of experiment.cjs for a separate analysis.')
    args=p.parse_args()
    if args.inputs:
        audit(args.inputs,args.record)
    else:
        with tempfile.TemporaryDirectory(prefix='ohm-compare-') as tmp:
            folder=Path(tmp)/'trials'
            subprocess.run(['node',str(base/'checks/experiment.cjs'),str(folder)],check=True)
            audit(folder,args.record)
