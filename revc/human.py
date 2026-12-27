"""Read-only validation and paired summaries for a future three-system study.
Never mix synthetic trials with human performance records. No identifiers beyond random slot codes.
"""
from pathlib import Path
import itertools,csv,json,random,math,statistics,argparse,sys
from collections import Counter,defaultdict
base=Path(__file__).resolve().parents[1]
SYSTEMS={'A':'Standard solderless board + AD2','B':'Toastboard','C':'BenchGuide'}
KINDS={'contact','occupancy','capacitance','performance','polarity','wiring','short','healthy'}
COUNTS='probe_moves rewires hints unsafe_attempts hardware_interventions teaching_interventions safety_interventions failed_retests'.split()
COLS='slot period system family participant_code truth call elapsed_s outcome trace_key'.split()+COUNTS
def need(test,message):
    if not test:raise ValueError(message)
def plan():
    rows=list(csv.DictReader((base/'results/allocation.csv').read_text().splitlines()))
    groups=defaultdict(list)
    for r in rows:groups[r['slot']].append(r)
    need(len(groups)==18 and len(rows)==54,'expected a complete block of 18 slots')
    orders=Counter()
    for s,group in groups.items():
        need([r['period'] for r in group]==['1','2','3'],'periods')
        need({r['family'] for r in group}=={'passive','active','multistage'},'families')
        orders[tuple(r['system'] for r in group)]+=1
    need(orders==Counter({q:3 for q in itertools.permutations('ABC')}),'orders')
    for pair in [('period','system'),('system','family'),('period','family')]:
        counts=Counter(tuple(r[k] for k in pair) for r in rows)
        need(len(counts)==9 and set(counts.values())=={6},'assignment imbalance')
    return rows

def paired(diffs):
    n=len(diffs)
    if not n:return None
    value=statistics.mean(diffs)
    if n<2:return dict(n=n,mean_s=value,interval=None)
    rng=random.Random(38199)
    draws=sorted(statistics.mean(rng.choices(diffs,k=n)) for _ in range(2000))
    return dict(n=n,mean_s=value,interval=[draws[49],draws[1949]])

def summarize(rows):
    expected={(r['slot'],r['period']):r for r in plan()}
    participants={};assignments={};by=defaultdict(dict);traces=set();used=set()
    for r in rows:
        key=r['slot'],r['period']
        need(key in expected and key not in used and all(r[k]==v for k,v in expected[key].items()),'wrong sequence or duplicate slot')
        used.add(key)
        person=r['participant_code'].strip()
        if not person:
            need(all(not r[k].strip() for k in COLS[4:]),'unlinked data')
            continue
        need(participants.setdefault(person,r['slot'])==r['slot'] and assignments.setdefault(r['slot'],person)==person,'participant crossover')
        trace=r['trace_key'].strip()
        need(trace and trace not in traces,'missing or reused trace')
        traces.add(trace)
        need(r['truth'] in KINDS and r['call'] in KINDS|{'unknown'},'unscored observation')
        need(r['outcome'] in ['pass','timeout','stopped'],'invalid outcome')
        tm=float(r['elapsed_s'])
        need(0<=tm<=900 and (r['outcome']!='timeout' or tm==900),'invalid elapsed time')
        need(all(r[k].isdigit() for k in COUNTS),'nonnegative counts required')
        by[person][r['system']]={**r,'time':tm}
    records=[r for group in by.values() for r in group.values()]
    def score(arr):
        if not arr:return None
        known=[r for r in arr if r['call']!='unknown']
        healthy=[r for r in arr if r['truth']=='healthy']
        faults=[r for r in arr if r['truth']!='healthy']
        passed=[r for r in arr if r['outcome']=='pass']
        return dict(n=len(arr),healthy=len(healthy),faults=len(faults),determinate=len(known),
            coverage=len(known)/len(arr),accuracy=sum(r['truth']==r['call'] for r in arr)/len(arr),
            misses=sum(r['truth']!=r['call'] for r in faults),
            false_alarms=sum(r['call'] not in ('healthy','unknown') for r in healthy),
            missed_shorts=sum(r['truth']=='short' and r['call']!='short' for r in arr),
            completions=len(passed),timeouts=sum(r['outcome']=='timeout' for r in arr),stopped=sum(r['outcome']=='stopped' for r in arr),
            median_completed_s=statistics.median(r['time'] for r in passed) if passed else None,
            counts={k:sum(int(r[k]) for r in arr) for k in COUNTS},
            confusion=dict(Counter(r['truth']+' -> '+r['call'] for r in arr)))
    systems={}
    for sysid,label in SYSTEMS.items():
        cohort=[r for r in records if r['system']==sysid]
        systems[sysid]=dict(name=label,summary=score(cohort),families={f:score([r for r in cohort if r['family']==f]) for f in sorted({q['family'] for q in cohort})})
    deltas={}
    for comp in 'AB':
        pairs=[(group['C'],group[comp]) for group in by.values() if 'C' in group and comp in group]
        deltas['C minus '+comp]=dict(matched=len(pairs),
          both_completed=paired([c['time']-r['time'] for c,r in pairs if c['outcome']==r['outcome']=='pass']),
          including_timeouts=paired([c['time']-r['time'] for c,r in pairs if 'stopped' not in (c['outcome'],r['outcome'])]))
    return dict(planned_slots=18,planned_sessions=54,participants=len(by),sessions=len(records),
                systems=systems,paired_time_seconds=deltas,physical_effect='UNVERIFIED' if not records else 'DESCRIPTIVE ESTIMATE ONLY')
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('scores',type=Path,nargs='?')
    args.add_argument('--template',action='store_true')
    a=args.parse_args()
    if a.template:
        w=csv.DictWriter(sys.stdout,fieldnames=COLS)
        w.writeheader();w.writerows(plan())
    else:
        if a.scores is None:args.error('provide a scored CSV or --template')
        with a.scores.open(newline='') as f:print(json.dumps(summarize(csv.DictReader(f)),indent=2,allow_nan=False))
