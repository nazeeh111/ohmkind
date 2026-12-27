"""Reference solver, geometry readback and compiled controller tests run entirely offline."""
from pathlib import Path
import argparse
import csv
import io
import json
import math
import subprocess
import tempfile
from card import unpack,inspect,adverse,require

root=Path(__file__).resolve().parents[2]


def lane(l,c,steady=None):
    """Integrate both voltage states with a 2x2 matrix exponential."""
    r=l['r']*(1+c[0]*.01)
    cap=l['c']*1e-9*(1+c[1]*.10)+1.8e-12
    series=4700
    rin=1e9
    cin=8e-12
    a=-(1/r+1/series)/cap
    b=1/(series*cap)
    e=1/(series*cin)
    f=-(1/series+1/rin)/cin
    big=(a+f-math.hypot(a-f,2*math.sqrt(b*e)))/2
    small=(a*f-e*b)/big
    k=(math.exp(.01*small)-math.exp(.01*big))/(small-big)
    gamma=math.exp(.01*big)
    M=(gamma+k*(a-big),k*b,k*e,gamma+k*(f-big))
    ratio=lambda v: ((series+rin)*v/(r+rin+series),rin*v/(r+rin+series))
    level=l['trip']/(50 if l['id']=='heat' else 100)
    if l['id'] in ['door','motion','push']:
        initial=int(l['side']=='low')
    else:
        initial=min(.99,level+.28) if l['side']=='low' else max(.01,level-.28)
    x,y=ratio(initial if steady is None else steady)
    def advance(u):
        nonlocal x,y
        xx,yy=ratio(u)
        x,y=xx+M[0]*(x-xx)+M[1]*(y-yy),yy+M[2]*(x-xx)+M[3]*(y-yy)
        return y
    return advance


def check_trace(d,corner,rows):
    functions=[lane(n,c) for n,c in zip(d['lanes'],corner)]
    error=0
    for i,q in enumerate(rows):
        require(q['ms']==(i+1)*10,'Sample clock changed')
        for j,advance in enumerate(functions):
            v=advance(q['drive'][j])
            error=max(error,abs(v-q['volts'][j]))
            require(round(abs(q['volts'][j]-max(0,min(4095,q['adc'][j]))/4095),12)<=.5/4095+1e-10,'ADC outside nearest step')
    require(error<=.00025,'Reference voltage error')
    return error


def ref_logic(d,adc):
    state=[False]*len(d['lanes'])
    first=None
    out=[]
    for j,values in enumerate(adc):
        for n,(code,l) in enumerate(zip(values,d['lanes'])):
            high=l['side']=='high'
            pct=l['trip']*(2 if l['id']=='heat' else 1)
            start=(4095*pct+50)//100
            stop=(4095*(pct+(-4 if high else 4))+50)//100
            if high:
                state[n]=code>stop if state[n] else code>=start
            else:
                state[n]=code<stop if state[n] else code<=start
        ok=any(state) if d['logic']=='any' else all(state)
        if not ok:first=None
        elif first is None:first=j
        out.append([*map(int,state),int(ok and (j-first)*10>=d['wait'])])
    return out


def host(archive,d,temp,probes):
    for name in ['controller.hpp','controller-test.cpp']:
        (temp/name).write_text(archive[name])
    subprocess.run(['c++','-std=c++17','-Werror','-Wall','-Wextra','controller-test.cpp','-o','controller'],cwd=temp,check=True)
    rows=list(csv.DictReader(io.StringIO(archive['pattern.csv'])))
    chans='AB'[:len(d['lanes'])]
    adc=[[int(r[n+'_ADC12']) for n in chans] for r in rows]
    decisions=[[*[int(r[n+'_gate']) for n in chans],int(r['request'])] for r in rows]
    require(len(rows)==400,'Trace length')
    groups=[(adc,decisions)]
    for probe in probes:
        groups.append(([r['adc'] for r in probe['q']],[[*map(int,r['gates']),int(r['on'])] for r in probe['q']]))
    ramps=list(range(4096))+list(range(4095,-1,-1))
    sweep=[[n if i==0 else 4095-n for i in range(len(chans))] for n in ramps]
    groups.append((sweep,ref_logic(d,sweep)))
    total=0
    for codes,expected in groups:
        require(expected==ref_logic(d,codes),'Controller and reference disagree')
        src=''.join(' '.join(map(str,line))+'\n' for line in codes)
        p=subprocess.run([str(temp/'controller')],input=src,text=True,capture_output=True,check=True)
        data=[list(map(int,v.split())) for v in p.stdout.splitlines()]
        require(data==expected,'Compiled C++ and simulator decisions differ')
        total+=len(expected)
    p=subprocess.run([str(temp/'controller')],input='4096\n',text=True,capture_output=True)
    require(p.returncode==2,'Invalid code accepted by host runner')
    return total


def main(work,record):
    details=dict(physical=False,nativeCheckRecordedSeparately=True,logicOnly=True,examples=[],voltageSamples=0,controllerRows=0,
        peakVoltError=0,decisionMismatches=0,goals=0,cards=[],refused=[])
    with tempfile.TemporaryDirectory(prefix='ohmkind-cpp-') as scratch:
        folder=Path(scratch)
        for p in sorted(work.glob('*.zip')):
            raw=p.read_bytes()
            archive=unpack(raw)
            details['cards'].append(inspect(archive))
            data=p.with_suffix('.json')
            if p.stem=='fern': details['refused']=adverse(archive)
            if not data.exists():continue
            q=json.loads(data.read_text())
            d=json.loads(archive['device.json'])['device']
            require(q['goals']['passed'] and q['goals']['problems']==0,'Starter device failed a goal')
            details['goals']+=q['total']
            voltages=0
            worst=0
            for test in q['patterns']:
                voltages+=len(test['q'])*len(d['lanes'])
                worst=max(worst,check_trace(d,test['corner'],test['q']))
            count=host(archive,d,folder,q['patterns'])
            details['examples'].append(dict(id=p.stem,peakVoltError=worst,voltageSamples=voltages,controllerRows=count,
                goals=q['total'],delayMs=q['goals']['delay'],releaseMs=q['goals']['drop']))
            details['voltageSamples']+=voltages
            details['controllerRows']+=count
            details['peakVoltError']=max(details['peakVoltError'],worst)
            print(p.stem,count,'controller rows, peak voltage difference',worst,flush=True)
    require(len(details['examples'])==8 and len(details['cards'])==11 and len(details['refused'])==13,'Missing engineering cases')
    if record:(root/'revf'/'data'/'engineering.json').write_text(json.dumps(details,indent=2)+'\n')
    print('Engineering replay',json.dumps({k:v for k,v in details.items() if not isinstance(v,list)}))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('dir',type=Path)
    parser.add_argument('--record',action='store_true')
    args=parser.parse_args()
    main(args.dir,args.record)

