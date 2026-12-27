"""Score only a previously frozen run. A missed goal stays visible in the evidence."""
from pathlib import Path
from collections import Counter
import argparse
import gzip
import hashlib
import json
import math
import sys

here=Path(__file__).resolve().parent
root=here.parents[1]


def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_text())
def need(flag,message):
    if not flag:raise ValueError(message)


def score(folder):
    blind=folder/'blind'
    grades=folder/'scoring'
    start=read(here/'start.json')
    receipt=read(blind/'receipt.json')
    need(start['protocol']==sha(here/'PLAN.md'),'Registration changed')
    need(receipt['count']==114 and sha(blind/'observations.json.gz')==receipt['input'],'Observation file changed')
    need(receipt['calls']==sha(blind/'first.json'),'First predictions changed')
    if folder.resolve()==(here/'first-run').resolve():
        # The scored build predates the guided exercises. Verify its bytes
        # separately from the current program, which must pass a paired replay.
        sys.path.insert(0,str(root))
        from revf.build import compose
        need(receipt['bundle']==start['bundle']==hashlib.sha256(compose(frozen=True).encode()).hexdigest(),'Frozen study program changed')
    else:
        need(receipt['bundle']==sha(root/'Ohmkind.html'),'Different program')
    predicted=read(blind/'first.json')
    labels=read(grades/'key.json')
    traces=read(grades/'rechecks.json')
    need(predicted.keys()==labels.keys() and len(labels)==114,'Missing decisions')
    need(len(traces)==84 and set(traces)=={k for k,v in labels.items() if v['primary'] and v['kind']!='healthy'},'Missing repairs')
    primary=[k for k,v in labels.items() if v['primary']]
    denied=[k for k in labels if k not in primary]
    need(len(primary)==96 and len(denied)==18,'Case count')
    report={'first_program':receipt['bundle']==start['bundle'],'bundle':receipt['bundle'],'physical':False,'participants':0,
            'limits':{'accuracy':.9,'coverage':.95,'false_alarm':.05,'missed_shorts':0,'p95_ms':2000},'families':{}}
    held={'unknown','stale','possible-short','withheld'}
    for name in ['passive','active','multistage','all']:
        chosen=[k for k in primary if name=='all' or labels[k]['family']==name]
        n=len(chosen)
        expected=Counter(labels[k]['kind'] for k in chosen)
        need(len(expected)==8 and set(expected.values())=={12 if name=='all' else 4},'Class balance')
        times=sorted(predicted[k]['ms'] for k in chosen)
        need(all(math.isfinite(q) and q>=0 for q in times),'Timing entries')
        matrix=Counter((labels[k]['kind'],predicted[k]['decision']) for k in chosen)
        total=lambda fn:sum(v for (a,b),v in matrix.items() if fn(a,b))
        good=total(lambda a,b:a==b)
        miss=total(lambda a,b:a!='healthy' and a!=b)
        alarm=total(lambda a,b:a=='healthy' and a!=b and b not in held)
        bridges=total(lambda a,b:a=='short' and a!=b)
        withheld=total(lambda a,b:b in held)
        p95=times[math.ceil(n*.95)-1]
        results={'count':n,'correct':good,'accuracy':good/n,'coverage':(n-withheld)/n,'withheld':withheld,
            'false_alarms':alarm,'healthy':expected['healthy'],'missed_shorts':bridges,'misses':miss,'faults':n-expected['healthy'],
            'p50_ms':times[math.ceil(n*.50)-1],'p95_ms':p95,'max_ms':times[-1],
            'decisions':{a+' -> '+b:v for (a,b),v in sorted(matrix.items())},
            'goals_met':good/n>=.9 and (n-withheld)/n>=.95 and alarm/expected['healthy']<=.05 and bridges==0 and p95<2000}
        report['families'][name]=results
    report['errors']=[dict(id=k,**labels[k],first=predicted[k]['decision']) for k in primary if predicted[k]['decision']!=labels[k]['kind']]
    report['controls']=[dict(id=k,case=labels[k]['kind'],decision=predicted[k]['decision']) for k in denied]
    report['healthy_on_control']=sum(predicted[k]['decision']=='healthy' for k in denied)
    def part(k,kind):return labels[k]['kind']==kind
    report['contact_sites']=[dict(expected=labels[k]['pin'],called=predicted[k].get('pin')) for k in primary if part(k,'contact')]
    report['contact_localized']=sum(t['expected']==t['called'] for t in report['contact_sites'])
    def missed_by_dc(k):
        checks=predicted[k].get('checks',{})
        return checks.get('dc',{}).get('pass') is True and all(checks.get(t,{}).get('pass') is False for t in ['step','db'])
    report['dc_blind']=sum(missed_by_dc(k) for k in primary if part(k,'capacitance'))
    attempts=successful=wrong=mistakes=0
    for k,row in traces.items():
        trials=row['changes']
        attempts+=len(trials)
        for j,t in enumerate(trials):
            result=t['result'] or {}
            if part(k,'capacitance') and j==0:
                wrong+=1;mistakes+=bool(result.get('accepted'))
                continue
            if not result.get('accepted'):continue
            need(result['to']>result['from'] and result['after']=='healthy','Invalid revision or final finding')
            need(set(result['repeat'])=={'structure','identity','dc','step','db','phase'},'Incomplete repeat')
            need(set(t['checks'])=={'dc','step','db','phase'} and all(v['pass'] for v in t['checks'].values()),'Missing functional recheck')
            successful+=1
    report['interventions']={'logged':attempts,'wrong_replacements':wrong,'wrong_accepted':mistakes,'verified':successful}
    report['passed']=all(r['goals_met'] for r in report['families'].values()) and not report['healthy_on_control'] and not mistakes and successful==84 and attempts==96 and wrong==12
    report['digests']={p.relative_to(folder).as_posix():sha(p) for p in sorted([*blind.iterdir(),*grades.iterdir()]) if p.is_file() and not p.name.startswith('.')}
    return report


if __name__=='__main__':
    options=argparse.ArgumentParser()
    options.add_argument('path',type=Path)
    options.add_argument('--record',action='store_true')
    args=options.parse_args()
    output=args.path/'results.json'
    status=score(args.path)
    if args.record:
        with output.open('x') as f:f.write(json.dumps(status,indent=2)+'\n')
    need(read(output)==status,'Saved metrics have changed')
    print('Initial build?',status['first_program'],'thresholds met?',status['passed'])
    for key,values in status['families'].items():
        print(key,values['correct'],values['count'],'p95',values['p95_ms'],'ms')
    print('Contact locations',status['contact_localized'],'DC blind',status['dc_blind'],'controls miscalled healthy',status['healthy_on_control'])
    print(status['interventions'],status['errors'][:3])
