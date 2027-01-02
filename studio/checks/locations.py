#!/usr/bin/env python3
"""Known nets, unknown channel order. Only generated samples and fixed decks."""
import cmath
import json
import math
from pathlib import Path
import random
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent
LAB=HERE.parent
M=runpy.run_path(str(HERE/'reading.py'))
S=M['S']
check,sha=M['check'],M['sha']
DATA,LOCK=LAB/'location-rows.json',LAB/'location-freeze.json'
SAMPLES=LAB/'examples/recheck'
READER=HERE/'location-reader.cjs'
SEED=7719451
NEW={
 'shared':(.84,'last',[('R27','tap first',1200),('R34','tap last',3900),
    ('C27','first 0',330e-9),('R72','last 0',2700),('C20','first last',220e-9)]),
 'matched':(.68,'west',[('R12','tap west',5600),('C61','west 0',82e-9),
    ('R29','tap east',5600),('C54','east 0',82e-9)])
}
DESIGNS={**M['GRIDS'],**NEW}
check(not set(NEW).intersection(S['NETS']),'Keep new networks separate')
S['NETS'].update(NEW)
LOAD=S['LOAD']
APP=LAB.parent/'docs/index.html'


def freeze():
    files=[LAB/'LOCATIONS.md',Path(__file__),READER,HERE/'reading.py',HERE/'diagnosis.py',
           LAB/'design/probe-location.js',LAB/'design/tone.js',LAB/'design/fault-study.js']
    return dict(seed=SEED,files={p.name:sha(p) for p in files})


def builds():
    rng=random.Random(SEED)
    result=[]
    for name,(_,_,parts) in DESIGNS.items():
        for randomize in (False,True):
            values={}
            for ref,_,nom in parts:
                delta=S['TOL'][ref[0]]
                gain=1+rng.uniform(-delta,delta) if randomize else 1
                values[ref]=float(f'{nom*gain:.12g}')
            result.append(dict(family=name,actual=values))
    # Standalone samples from the original filter. Never scored.
    result.append(dict(family='ladder',actual={k:z for k,_,z in S['NETS']['ladder'][2]}))
    return result


def references(boards,old,native):
    if not native:
        return old['ngspice'],old['signals']
    version,solved=S['native'](boards)
    signals={f'{i}/{n}/{f}':[z.real,z.imag] for (i,n,f),z in sorted(solved.items()) if f}
    if old:
        prior=old['signals']
        check(prior.keys()==signals.keys() and all(abs(complex(*v)-complex(*prior[k]))<1e-8
              for k,v in signals.items()),'Reference voltage changed')
        return version,prior
    return version,signals


def channel_pair(boards,signals,k,hz):
    i,point,ref=k
    level=S['NETS'][boards[i]['family']][0]
    source=level/(1+LOAD['series']*(1/LOAD['rin']+2j*math.pi*hz*LOAD['cin']))
    a,b=source,complex(*signals[f'{i}/{point}/{hz}'])
    if ref==2:a,b=b,a
    rng=random.Random(f'{SEED}/{i}/{point}/{ref}')
    b*=cmath.rect(10**(rng.uniform(-.08,.08)/20),math.radians(rng.uniform(-1,1)))
    offsets=[rng.uniform(-.03,.03) for _ in range(2)]
    sample=random.Random(f'{SEED}/{i}/{point}/{ref}/{hz}')
    start=sample.random()*math.tau
    rows=['time_s,ch1_v,ch2_v']
    for n in range(257):
        spin=cmath.exp(1j*(math.tau*n/32+start))
        v=[(z*spin).real+dc+abs(z)*sample.uniform(-.001,.001) for z,dc in zip((a,b),offsets)]
        rows.append(','.join(f'{x:.11g}' for x in [n/(32*hz),*v]))
    return '\n'.join(rows)+'\n'


def scenarios(boards):
    choices=[]
    for i,t in enumerate(boards[:-1]):
        nets=sorted({n for _,pair,_ in DESIGNS[t['family']][2] for n in pair.split()}-{'tap','0'})
        choices.extend((i,n,r) for n in nets for r in [1,2])
    random.Random(SEED+1).shuffle(choices)
    return choices


def collect(boards,signals,prior):
    proc=subprocess.Popen(['node',str(READER)],text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    results=[]
    try:
        for j,k in enumerate(scenarios(boards)):
            i,name,channel=k
            circuit=S['source'](boards[i]['family'])
            cache={}
            def ask(frequencies):
                key=','.join(map(str,frequencies))
                if key not in cache:
                    files=[channel_pair(boards,signals,k,hz) for hz in frequencies]
                    print(json.dumps(dict(circuit,files=files)),file=proc.stdin,flush=True)
                    line=proc.stdout.readline()
                    check(line,'Stopped before returning a location')
                    reply=json.loads(line)
                    if 'frequencies' in reply:
                        check(len(reply['frequencies'])==len(frequencies) and
                              all(abs(a-b)<.0002*b for a,b in zip(reply['frequencies'],frequencies)),
                              'Frequency estimate more than 0.02% off')
                    if prior:
                        expected=prior[j]['queries'][key]
                        reply.update(ms=expected['ms'],cpuMs=expected['cpuMs'])
                    cache[key]=reply
                return cache[key]
            first=ask([100])
            record=dict(board=i,point=name,reference=channel,queries=cache)
            for policy in ('fixed','adaptive'):
                hz=[100]
                current=first
                while current['status']=='ambiguous' and len(hz)<3:
                    freq=current['next'] if policy=='adaptive' else (300,30)[len(hz)-1]
                    if not freq or freq in hz:break
                    check(freq in S['FREQ'],'Bad next frequency')
                    hz.append(freq)
                    current=ask(hz)
                record[policy]=','.join(map(str,hz))
            results.append(record)
        proc.stdin.close()
        check(proc.wait(timeout=40)==0,'Incomplete reader exit')
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
        proc.stdout.close()
    if prior:check(prior==results,'Comparison changed')
    return results


def summarize(boards,rows):
    def metrics(policy):
        tally=dict(correct=0,wrong=0,ambiguous=0,limited=0,unexplained=0,rejected=0,
                   retained=0,matchedSingle=0,files=0)
        for row in rows:
            key=row[policy] if policy else '100'
            q=row['queries'][key]
            tally['files']+=key.count(',')+1
            retained=[row['point'],row['reference']] in q['remaining']
            tally['retained']+=int(retained)
            status=q['status']
            if status=='conditional':
                check(len(q['remaining'])==1 and not q['unchecked'],'Premature single result')
                tally['correct' if retained else 'wrong']+=1
                tally['matchedSingle']+=int(boards[row['board']]['family']=='matched')
            else:
                tally[status]+=1
        n=len(rows)
        return dict(tally,targetsMet=tally['correct']>=.75*n and tally['retained']>=.95*n
                    and not tally['wrong'] and not tally['matchedSingle'])
    timing={}
    for update in (False,True):
        calls=[q for r in rows for key,q in r['queries'].items() if (',' in key)==update]
        idx=math.ceil(len(calls)*.95)-1
        wall,cpu=(sorted(q[k] for q in calls)[idx] for k in ('ms','cpuMs'))
        timing['update' if update else 'initial']=dict(count=len(calls),p95=wall,cpu95=cpu,met=wall<(250 if update else 1000))
    return dict(cases=len(rows),designs=len(DESIGNS),first=metrics(None),fixed=metrics('fixed'),
                adaptive=metrics('adaptive'),timing=timing,physical=False,participants=0,hardwarePermit=False)


def main(mode):
    check(mode in ('--freeze','--score','--check','--native'),'Choose a study mode')
    samples=[(SAMPLES/f'probes-{hz}.csv',hz) for hz in (10,3000)]
    if mode=='--freeze':
        check(not DATA.exists() and not any(p.exists() for p,_ in samples),'Keep the original files')
        S['fresh'](LOCK,dict(freeze(),program=sha(APP)))
        print(sha(LOCK))
        return
    lock=json.loads(LOCK.read_text())
    check(all(lock[k]==v for k,v in freeze().items()),'Protocol changed')
    score=mode=='--score'
    if score:
        check(not DATA.exists() and not any(p.exists() for p,_ in samples) and sha(APP)==lock['program'],
              'Preserve existing files and the locked program')
    old=None if score else json.loads(DATA.read_text())
    boards=builds()
    if old:
        check(old['freeze']==sha(LOCK) and old['load']==LOAD and old['boards']==boards,'Study identity changed')
    version,signals=references(boards,old,mode!='--check')
    rows=collect(boards,signals,old and old['rows'])
    report=summarize(boards,rows)
    if old:check(report==old['report'],'Summary changed')
    for p,hz in samples:
        csv=channel_pair(boards,signals,(len(boards)-1,'ear',2),hz)
        if score:
            with p.open('x') as fd:fd.write(csv)
        check(p.read_text()==csv,'Example changed')
    if score:
        S['fresh'](DATA,dict(freeze=sha(LOCK),ngspice=version,load=LOAD,boards=boards,
                            signals=signals,rows=rows,report=report))
    print(json.dumps(dict(report,ngspice=version,rows=sha(DATA)),separators=(',',':')))


if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)==2 else '')
