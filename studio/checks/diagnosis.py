#!/usr/bin/env python3
"""Label-separated reading requests on fixed networks. No hardware I/O."""
from pathlib import Path
import cmath
import hashlib
import json
import math
import os
import random
import re
import secrets
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT/'studio'
DATA = HERE/'diagnosis-rows.json'
LOCK = HERE/'diagnosis-freeze.json'
TRIAL = HERE/'checks/diagnosis-reader.cjs'
APP = ROOT/'docs/index.html'
# All native inputs come from this small allowlist. Separate circuits
# get private node names. No user-provided text is sent to ngspice.
NETS = {
    'divider': (.8, 'bus', [('R31','tap bus',8200),('R94','bus 0',15000)]),
    'ladder': (1.0,'ear', [('R17','tap link',3300),('C47','link 0',220e-9),
                          ('R42','link ear',6800),('C09','ear 0',82e-9)]),
    'gain': (.7,'bus', [('R35','tap gate',6800),('C64','gate 0',150e-9),
                        ('E19','sip 0 gate 0',1.8),('R61','sip bus',820),('R26','bus 0',1500)]),
    'bridge': (1.2,'tail', [('R70','tap left',16000),('R12','left 0',12000),
                            ('R37','tap tail',6800),('R44','tail 0',18000),('C62','tail left',150e-9)]),
    'coil': (.9,'voice', [('R61','tap arm',75),('L86','arm voice',.012),
                          ('C49','voice 0',220e-9),('R17','voice 0',220)]),
    'parallel': (1.4,'bass', [('R87','tap bass',3900),('C90','bass 0',68e-9),('C31','bass 0',120e-9)]),
    'highpass': (.55,'fast', [('C32','tap nose',82e-9),('R17','nose 0',22000),
                               ('R80','nose fast',2700),('C94','fast 0',56e-9)]),
    'branch': (.65,'dry', [('R91','tap back',1000),('R03','back dry',5600),
                           ('C41','back 0',330e-9),('R45','back wet',4700),
                           ('C46','wet 0',220e-9),('R85','dry 0',8200)])
}
TOL = {'R':.01,'C':.05,'L':.05,'E':.02}
FREQ = (0,10,30,100,300,1000,3000,10000)
LOAD = {'rin':1e9,'cin':8e-12,'stray':1.8e-12,'series':4700}
LIMITS = {'retention':.95,'unique':.75,'falseUnique':0,'firstMs':1000,'updateMs':250}


def need(ok,why):
    if not ok:
        raise ValueError(why)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fresh(path,obj):
    with path.open('x',encoding='utf-8') as fd:
        json.dump(obj,fd,separators=(',',':'),allow_nan=False)
        fd.write('\n')
    need(json.loads(path.read_text())==obj,'Incomplete save')


def freeze():
    pinned = [HERE/'DIAGNOSIS-PLAN.md',Path(__file__).resolve(),TRIAL,HERE/'design/fault-study.js',HERE/'api.cjs']
    return {p.relative_to(ROOT).as_posix():digest(p) for p in pinned}


def cases(seed):
    rng=random.Random(seed)
    trials=[]
    for name,(_,_,items) in NETS.items():
        refs=[ref for ref,_,_ in items if ref[0] in 'RCL']
        rng.shuffle(refs)
        for j in range(7):
            wrong=refs[j%len(refs)] if j<6 else None
            values={}
            for ref,_,nom in items:
                t=TOL[ref[0]]
                factor=1+rng.uniform(-t,t)
                if ref==wrong:
                    factor=rng.uniform(.18,.64) if j%2==0 else rng.uniform(1.55,6.4)
                values[ref]=float(f'{nom*factor:.12g}')
            trials.append({'family':name,'actual':values,'changed':wrong})
    rng.shuffle(trials)
    return trials


def source(name):
    supply,output,items=NETS[name]
    lines=['* isolated example',f'V09 tap 0 {supply}']
    lines.extend(f'{ref} {nodes} {nom:.11g}' for ref,nodes,nom in items)
    return {'circuit':'\n'.join(lines+['.end','']),'output':output}


def fixed_deck(trials):
    deck=['Conditional diagnosis study. Fixed networks only.']
    points={}
    for i,t in enumerate(trials):
        def wire(node):
            return node+str(i) if node!='0' else '0'
        level,_,items=NETS[t['family']]
        deck.append(f'V{i} tap{i} 0 DC {level} AC {level}')
        for ref,nodes,_ in items:
            deck.append(f'{ref}z{i} ' + ' '.join(wire(n) for n in nodes.split())+f" {t['actual'][ref]:.12g}")
        for n in sorted({n for _,nodes,_ in items for n in nodes.split()}-{'0'}):
            k=wire(n)
            deck.extend([f'Rt{k} {k} y{k} 4700',f'Ri{k} y{k} 0 1e9',
                         f'Ci{k} y{k} 0 8p',f'Cs{k} {k} 0 1.8p'])
            if n!='tap':
                points['y'+k]=(i,n)
                deck.append(f'.save v(y{k})')
    deck.extend(['.options reltol=1e-9 abstol=1e-14 vntol=1e-11','.control','set noaskquit',
                 'set numdgt=15','set nobreakpage'])
    for hz in FREQ:
        deck.extend(['op' if not hz else f'ac lin 1 {hz} {hz}','echo SAMPLE'+str(hz)])
        deck.extend(f'print v({k})' for k in points)
    return '\n'.join(deck+['quit','.endc','.end','']),points


def native(trials):
    deck,points=fixed_deck(trials)
    command=['ngspice'] if shutil.which('ngspice') else ['stack+','native','ngspice']
    with tempfile.TemporaryDirectory(prefix='bg-isolation-') as tmp:
        folder=Path(tmp)
        for name in ('.spiceinit','spinit'):
            (folder/name).touch(exist_ok=False)
        env=dict(os.environ,HOME=tmp,SPICE_SCRIPTS=tmp,SPICE_LIB_DIR=tmp,SPICE_USERHOME=tmp,OMP_NUM_THREADS='1')
        path=folder/'check.cir'
        with path.open('x') as f:
            f.write(deck)
        p=subprocess.run([*command,'-n','-D','nospinit','-b',str(path)],stdin=subprocess.DEVNULL,cwd=tmp,
                         env=env,capture_output=True,text=True,timeout=900)
    need(p.returncode==0 and not re.search('error:|fatal:|aborted',p.stdout+p.stderr,re.I),
         'Reference calculation failed. '+p.stderr[-270:])
    tag=re.search(r'ngspice-([0-9.]+) done',p.stdout)
    need(tag,'Missing ngspice version')
    group=None
    solved={}
    for line in p.stdout.splitlines():
        if line.startswith('SAMPLE'):
            group=int(line[6:])
        m=re.fullmatch(r'v\((y[a-z]+[0-9]+)\)\s+=\s*([-+.0-9eE]+)(?:,\s*([-+.0-9eE]+))?',line.strip())
        if not m:
            continue
        key=(*points[m[1]],group)
        need(key not in solved and bool(group)==bool(m[3]),'Duplicate or incomplete sample')
        z=complex(float(m[2]),float(m[3] or 0))
        need(math.isfinite(abs(z)),'Nonfinite voltage')
        solved[key]=z
    need(len(solved)==len(FREQ)*len(points),'Missing samples')
    return tag[1],solved


def supply(ref,i,solved,trial,rng):
    if 'part' in ref:
        value=trial['actual'][ref['part']]
        return dict(ref,value=float(f'{value*rng.uniform(.97,1.03):.12g}'))
    z=solved[i,ref['node'],ref['hz']]
    if ref['hz']:
        volts=abs(z)*10**(rng.uniform(-.35,.35)/20)
        angle=math.degrees(cmath.phase(z))+rng.uniform(-3,3)
    else:
        volts=z.real+rng.uniform(-.01,.01)
        angle=0
    return dict(ref,volts=round(volts,13),deg=round(angle,10))

def run(trials,seed,solved,saved=None):
    history=[]
    rng=random.Random(seed+1)
    worker=subprocess.Popen(['node',str(TRIAL)],cwd=ROOT,text=True,stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE,bufsize=1)
    try:
        for i,t in enumerate(trials):
            request=source(t['family'])
            next_test={'node':request['output'],'hz':100}
            part=False
            steps=[]
            while next_test and len(steps)<5:
                if 'part' in next_test:
                    if part:
                        break
                    part=True
                if saved is not None:
                    old=saved[i]['steps'][len(steps)]
                    reading=old['reading']
                    need(all(reading[k]==v for k,v in next_test.items()),'Measurement order changed')
                    if solved is not None:
                        match=supply(next_test,i,solved,t,rng)
                        for key in ('volts','deg','value'):
                            if key in reading:
                                need(math.isclose(match[key],reading[key],abs_tol=1e-9,rel_tol=1e-9),
                                     'Reference sample changed')
                else:
                    reading=supply(next_test,i,solved,t,rng)
                request['reading']=reading
                worker.stdin.write(json.dumps(request,allow_nan=False)+'\n')
                worker.stdin.flush()
                line=worker.stdout.readline()
                need(line,'Missing response')
                answer=json.loads(line)
                if saved is not None:
                    for k in ('ms','cpuMs'):
                        need(math.isfinite(old[k]) and old[k]>=0,'Invalid historical time')
                        answer[k]=old[k]
                steps.append(dict(reading=reading,**answer))
                next_test=answer['next']
                request={}
            history.append(steps)
        worker.stdin.close()
        need(worker.wait(timeout=60)==0,'Reader stopped')
    finally:
        if worker.poll() is None:
            worker.kill()
            worker.wait()
        if worker.stdout:
            worker.stdout.close()
        if not worker.stdin.closed:
            worker.stdin.close()
    # No more queries after this point.
    return [dict(t,steps=steps) for t,steps in zip(trials,history)]


def summary(records):
    def retained(trial,step):
        for ref,ranges in step['groups']:
            if ref==trial['changed']:
                if ref is None:
                    return True
                value=trial['actual'][ref]
                return any(lo*(1-1e-9)<=value<=hi*(1+1e-9) for lo,hi in ranges)
        return False

    def metrics(rows,signals=False):
        answered=unique=kept=rejected=abstain=missed=false_unique=alarms=controls=0
        for t in rows:
            steps=t['steps']
            # If the independent clue comes first, later signals are selected
            # with its help. Exclude every step at and after this clue.
            if signals:
                steps=t['steps'][:next((i for i,s in enumerate(t['steps']) if 'part' in s['reading']),len(t['steps']))]
            last=steps[-1]
            fit=retained(t,last)
            incorrect=last['status']=='isolated' and last['groups'][0][0]!=t['changed']
            controls+=int(not t['changed'])
            alarms+=int(not t['changed'] and not fit)
            if t['changed']:
                answered+=int(last['status']=='isolated')
                unique+=int(last['status']=='isolated' and not incorrect)
                kept+=int(fit)
                missed+=int(last['status']=='nominal' or not fit)
            false_unique+=int(incorrect)
            abstain+=int(last['status']=='ambiguous')
            rejected+=int(last['status']=='unexplained')
        faults=len(rows)-controls
        return dict(faults=faults,controls=controls,partAndValueRetained=kept,correctUnique=unique,
                    coverage=round(answered/faults,6),accuracyWhenNamed=round(unique/(unique+false_unique),6)
                    if unique+false_unique else None,falseUnique=false_unique,healthyAlarms=alarms,
                    missedFaults=missed,ambiguous=abstain,unexplained=rejected)

    def time(steps,key):
        samples=sorted(s[key] for s in steps)
        return {'n':len(steps),'p50':samples[math.ceil(len(steps)*.5)-1],'p95':samples[math.ceil(len(steps)*.95)-1]}

    first=[t['steps'][0] for t in records]
    rest=[s for t in records for s in t['steps'][1:]]
    timings={name:{k:time(steps,k) for k in ('ms','cpuMs')} for name,steps in [('first',first),('updates',rest)]}
    value_checks=sum('part' in s['reading'] for s in rest)
    m=metrics(records)
    return dict(modelOnly=True,hardwarePermit=False,participants=0,physical=False,final=m,
        signalPrefix=metrics(records,True),observations=len(first)+len(rest),independentPartChecks=value_checks,
        networks={name:metrics([t for t in records if t['family']==name]) for name in NETS},
        latency=timings,targets=LIMITS,met={
            'retention':m['partAndValueRetained']>=m['faults']*LIMITS['retention'],
            'unique':m['correctUnique']>=m['faults']*LIMITS['unique'],
            'falseUnique':m['falseUnique']==0,
            'firstMs':timings['first']['ms']['p95']<LIMITS['firstMs'],
            'updateMs':timings['updates']['ms']['p95']<LIMITS['updateMs']})


def main():
    args=sys.argv[1:]
    if args==['--freeze']:
        need(not LOCK.exists() and not DATA.exists(),'Study files already exist')
        fresh(LOCK,dict(seed=secrets.randbits(48),program=digest(APP),files=freeze()))
        print(digest(LOCK))
        return
    need(args in (['--score'],['--check'],['--check','--native']),'Choose --freeze, --score or --check [--native]')
    archive=json.loads(LOCK.read_text())
    need(archive['files']==freeze(),'Protocol, algorithm or reader changed')
    scoring=args==['--score']
    saved=None
    if scoring:
        need(not DATA.exists() and archive['program']==digest(APP),'Initial score needs the frozen program and empty results path')
    else:
        saved=json.loads(DATA.read_text())
        need(saved['freeze']==digest(LOCK),'Different study manifest')
    seed=archive['seed']
    trials=cases(seed)
    version=solved=None
    if scoring or '--native' in args:
        version,solved=native(trials)
    records=run(trials,seed,solved,saved['cases'] if saved else None)
    result=summary(records)
    if scoring:
        fresh(DATA,{'freeze':digest(LOCK),'ngspice':version,'load':LOAD,'result':result,'cases':records})
    else:
        need(saved['cases']==records and saved['result']==result and saved['load']==LOAD,
             'Saved trials or outcomes changed')
    report={k:v for k,v in result.items() if k!='networks'}
    report.update(freeze=digest(LOCK),data=digest(DATA),scored=archive['program'],ngspice=version or saved['ngspice'])
    print(json.dumps(report,separators=(',',':')))


if __name__=='__main__':
    main()
