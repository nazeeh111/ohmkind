"""Check the joint timing and resistor proposal with a separate state solver and C++."""
from pathlib import Path
import argparse
import csv
import gzip
import hashlib
import io
import itertools
import json
import math
import subprocess
import tempfile

from verify_engine import lane,ref_logic,check_trace,require

base=Path(__file__).resolve().parents[1]
project=base.parent
source=base/'examples/fern-sensors.csv'
conditions=[((0,0),(0,0)),*itertools.product(list(itertools.product((-1,1),repeat=2)),repeat=2)]
modes=['original','delay','selected']


def sha(b):return hashlib.sha256(b).hexdigest()


def load(p):return json.loads(p.read_text())


def stimuli():
    with source.open() as f:raw=list(csv.DictReader(f))
    points={int(t['time_ms']):((float(t['A_V']),float(t['B_V'])),int(t['want'])) for t in raw}
    rows=[]
    for ms in range(10,4001,10):
        if ms in points:v=points[ms]
        rows.append(v)
    return list(zip(*rows))


def voltages(d,u,corner):
    lanes=[lane(v,c) for v,c in zip(d['lanes'],corner)]
    return [[min(4095,max(0,math.floor(fn(value)*4095+.5))) for fn,value in zip(lanes,point)] for point in u]


def exhaust(d,drive,want,out):
    # Bit i represents a timer of i ticks. Update the entire set of waits
    # for each observation independently of the JS interval intersection.
    values=tuple(1000*k for k in [10,11,12,13,15,16,18,20,22])
    def one(i,r,c):
        el=dict(d['lanes'][i],r=r)
        sample=lane(el,c)
        n=el['trip']
        high=el['side']=='high'
        start=(n*4095+50)//100
        stop=((n+(-4 if high else 4))*4095+50)//100
        state=False
        bit=[]
        distance=4096
        for item in drive:
            code=math.floor(sample(item[i])*4095+.5)
            # First integer code belonging to the upper region.
            cut=stop+int(high) if state else start+int(not high)
            state=(code>=cut)==high
            distance=min(distance,abs(code-cut+.5))
            bit.append(state)
        return bit,distance
    lookup={(i,v,c):one(i,v,c) for i in (0,1) for v in values for c in {x[i] for x in conditions}}
    rows=[]
    for x,y in itertools.product(values,repeat=2):
        possible=(1<<201)-1
        margin=4096
        for a,b in conditions:
            A,m=lookup[0,x,a]
            B,n=lookup[1,y,b]
            margin=min(margin,m,n)
            duration=0
            for u,v,truth in zip(A,B,want):
                duration=duration+1 if u and v else 0
                reached=(1<<min(duration,201))-1
                possible&=reached if truth else ~reached
        waits=[j*10 for j in range(201) if possible&(1<<j)]
        rows.append(dict(ohms=[x,y],waits=[min(waits),max(waits)] if waits else None,count=len(waits),marginADC=margin))
    require(rows==out['rows'],'Independent wait eligibility or gate margin differs')
    accepted=[row for row in rows if row['count']]
    require(sum(r['count'] for r in accepted)==out['matching'],'Search totals')
    strongest=max(accepted,key=lambda r:r['marginADC'])
    require(strongest['ohms']==out['selected']['ohms'] and strongest['waits']==[out['selected']['wait']]*2,'Ranking changed')
    return accepted


def new_inputs():
    for start,end in itertools.product((-160,-50,0,50,160),(-200,-70,0,70,200)):
        a,b=800,800+start
        c,d=2300,2300+end
        rise,fall=max(a,b)+200,min(c,d)+20
        drive=[(.02 if a<=ms<c else .58,.63 if b<=ms<d else .07) for ms in range(10,4001,10)]
        demand=[int(rise<=ms<fall) for ms in range(10,4001,10)]
        yield start,end,drive,demand,rise,fall


harness='''#include "active.hpp"
#include <iostream>
int main(){
  int a,b;
  int n=0;
  Controller c{};
  while (std::cin>>a>>b){
    if (n++ % 400==0) c=Controller{};
    if (a<0 || b<0 || a>4095 || b>4095) return 2;
    bool q=c.sample({static_cast<std::uint16_t>(a),static_cast<std::uint16_t>(b)});
    std::cout<<int(c.gate[0])<<int(c.gate[1])<<int(q)<<'\\n';
  }
  return n && n%400==0 ? 0 : 3;
}
'''


def independent(work,mode,grid,drive,want):
    d=grid['device']
    compiled,oracle=io.StringIO(),io.StringIO()
    def feed(codes,decisions):
        compiled.writelines(f'{a} {b}\n' for a,b in codes)
        oracle.writelines(f'{a}{b}{v}\n' for a,b,v in decisions)
    peak=0
    errors=[]
    for corner,q in zip(conditions,grid['traces'],strict=True):
        require(list(map(tuple,q['corner']))==list(corner),'Component corner order')
        traces=q['rows']
        peak=max(peak,check_trace(d,corner,traces))
        codes=voltages(d,drive,corner)
        require([p['adc'] for p in traces]==codes,'Cross-solver ADC discrepancy')
        decision=ref_logic(d,codes)
        require(all(list(map(int,obs['gates']))+[int(obs['on'])]==truth for obs,truth in zip(traces,decision,strict=True)),'Control replay')
        feed(codes,decision)
        errors.append([(idx+1)*10 for idx,(x,t) in enumerate(zip(decision,want)) if x[-1]!=t])
    rows=[]
    for start,end,levels,targets,rise,fall in new_inputs():
        for i,corner in enumerate(conditions):
            codes=voltages(d,levels,corner)
            decision=ref_logic(d,codes)
            feed(codes,decision)
            output=[q[-1] for q in decision]
            edges=[(i+1)*10 for i,c in enumerate(output) if c!=(output[i-1] if i else False)]
            require(len(edges)==2,'Unexpected edge count')
            rows.append([start,end,i,rise,fall,*edges,sum(v!=w for v,w in zip(targets,output))])
    (work/'active.hpp').write_bytes((work/(mode+'.hpp')).read_bytes())
    (work/'check.cpp').write_text(harness)
    subprocess.run(['c++','-std=c++17','-Wall','-Wextra','-Werror','check.cpp','-o','control'],cwd=work,check=True)
    native=subprocess.run([work/'control'],input=compiled.getvalue(),capture_output=True,text=True,cwd=work,check=True)
    require(native.stdout==oracle.getvalue(),'Compiled controller differs from independent decisions')
    require(len(rows)==425,'Held-out sample count')
    timing=[max(abs(q[3]-q[5]),abs(q[4]-q[6])) for q in rows]
    return dict(trained=errors,peakVoltageError=peak,compiledRows=native.stdout.count('\n'),
                newFiles=len(rows)//len(conditions),newRuns=len(rows),exact=sum(v==0 for v in timing),
                withinOneTick=sum(v<=10 for v in timing),worstEdgeMs=max(timing),wrongSamples=sum(q[-1] for q in rows),rows=rows)


def compare(work):
    drive,want=stimuli()
    search=load(work/'search.json')
    signals=load(work/'signals.json')
    require(sha(source.read_bytes())=='71f0848d3af71b11cf0d2e75060468289065cd7eda19356b6bd87c8803ff0b41','Trainer changed')
    result=dict(training=sha(source.read_bytes()),program=sha((project/'Ohmkind.html').read_bytes()),
                plan=sha((base/'TUNING-PLAN.md').read_bytes()),scope='Software models only. No physical inputs or measurements.',
                columns=['startOffsetB_ms','endOffsetB_ms','corner','expectedOn_ms','expectedOff_ms','modeledOn_ms','modeledOff_ms','wrongSamples'])
    result['choices']=exhaust(signals['original']['device'],drive,want,search)
    result['conditions']=conditions
    for key in modes:
        outcome=independent(work,key,signals[key],drive,want)
        result[key]=outcome
        n=search[{'original':'before','delay':'waitOnly','selected':'selected'}[key]]
        require([u['disagreements'] for u in n['details']]==list(map(len,outcome['trained'])),'Recorded decisions')
        print(key,'new exact',outcome['exact'],'of',outcome['newRuns'],'within 10 ms',outcome['withinOneTick'],
              'largest error (ms)',outcome['worstEdgeMs'],'compiled',outcome['compiledRows'],flush=True)
    require(not any(result['selected']['trained']),'Incomplete trained fit')
    require(result['delay']['trained'][0]==[2220],'Lost the original residual')
    artifact=work/'timing.json'
    artifact.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    print('Checked',search['designs'],'settings, eligible',search['matching'],'across',len(conditions),'conditions',flush=True)


def check():
    with tempfile.TemporaryDirectory() as tmp:
        work=Path(tmp)
        subprocess.run(['node',base/'checks/tune.cjs',work],cwd=project,check=True)
        compare(work)
        installed={'search.json':'data/timing-search.json','timing.json':'data/timing.json',
                   'fern-timing.json':'examples/fern-timing.json','fern-timing-change.json':'examples/fern-timing-change.json',
                   'selected.hpp':'examples/fern-timing.hpp'}
        for name,path in installed.items():
            require((work/name).read_bytes()==(base/path).read_bytes(),'Unexpected file '+path)
        require((work/'signals.json').read_bytes()==gzip.decompress((base/'data/timing-inputs.json.gz').read_bytes()),'Changed ADC rows')
        print('Issued timing files and all 51 source traces agree.')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--generate',type=Path,help='Use a new scratch folder to generate candidate files')
    arg=p.parse_args()
    if arg.generate:
        w=arg.generate.resolve()
        w.mkdir()
        subprocess.run(['node',base/'checks/tune.cjs',w],cwd=project,check=True)
        compare(w)
    else:check()
