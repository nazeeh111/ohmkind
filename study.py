"""File-separated blinded interface. The generator and classifier share a simulator."""
from bench import *
import time,statistics,itertools,sys,csv
from collections import Counter
base=ROOT/'results'
def save(name,obj):
    (base/name).write_text(json.dumps(obj,sort_keys=True,allow_nan=False,indent=1)+'\n')
def read(name): return json.loads((base/name).read_text())
def generate():
    cases={}; labels={}; fixes={}
    rng=random.Random(21120)
    order=list(itertools.product(DECKS,FAULTS,range(4)))
    rng.shuffle(order)
    for f,k,n in order:
        key='%016x'%rng.getrandbits(64)
        seed=rng.getrandbits(32)
        cases[key]=replay(DECKS[f],'out',k,seed,alternate=n%2)
        labels[key]=[f,k]
        if k!='healthy':
            fixes[key]=replay(DECKS[f],'out','healthy',seed,2,n%2)
    save('observations.json',cases);save('answers.json',labels);save('repairs.json',fixes)
    allocate()
def allocate():
    with (base/'allocation.csv').open('w') as file:
        w=csv.writer(file);w.writerow(['slot','period','system','family'])
        for i,p in enumerate(list(itertools.permutations('ABC'))*3):
            for j,s in enumerate(p): w.writerow([i+1,j+1,s,list(DECKS)[(i//6+j)%3]])
def classify():
    predictions={}
    for key,case in read('observations.json').items():
        start=time.perf_counter()
        d=analyze(**case)
        predictions[key]=dict(diagnosis=d['diagnosis'],checks=d['checks'],issues=d['issues'],
                              next=d['next'],follow_up=d['follow_up'],ms=(time.perf_counter()-start)*1000)
    save('predictions.json',predictions)
def grade():
    labels=read('answers.json'); guesses=read('predictions.json')
    cases=read('observations.json'); fixes=read('repairs.json')
    assert cases.keys()==guesses.keys()==labels.keys()
    traces={}; scores={}
    for group in ['all',*DECKS]:
        keys=[k for k,(f,l) in labels.items() if group in ('all',f)]
        pairs=[(labels[k][1],guesses[k]['diagnosis']) for k in keys]
        scores[group]=dict(n=len(keys),accuracy=sum(a==b for a,b in pairs)/len(keys),
            coverage=sum(b!='unknown' for a,b in pairs)/len(keys),
            misses=sum(a!='healthy' and a!=b for a,b in pairs),
            false_alarms=sum(a=='healthy' and b not in ('healthy','unknown') for a,b in pairs),
            healthy=sum(a=='healthy' for a,b in pairs),
            p95_ms=statistics.quantiles([guesses[k]['ms'] for k in keys],n=20,method='inclusive')[18],
            confusion=dict(Counter(a+' -> '+b for a,b in pairs)))
    for k,fix in fixes.items():
        if guesses[k]['diagnosis'] in ('unknown','healthy'): continue
        trace=verify(cases[k],fix)
        traces[k]=dict(**trace,intervention='oracle fixture restore',checks=analyze(**fix)['checks'])
    scores['oracle_interventions']=len(traces)
    scores['repaired']=sum(t['verified_replay'] for t in traces.values())
    save('traces.json',traces);save('summary.json',scores)
    print(json.dumps(scores,indent=1))
if __name__=='__main__':
    {'generate':generate,'classify':classify,'grade':grade}[sys.argv[1]]()
