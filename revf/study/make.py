"""Create a clean comparison corpus without using the application or its electrical solver."""
from pathlib import Path
import gzip
import hashlib
import itertools
import json
import random
import sys

here=Path(__file__).resolve().parent
root=here.parents[1]
sys.path.insert(0,str(root))
from revd.checks.challenge import scene,waveform
from circuit import parse

families=['passive','active','multistage']
kinds=['healthy','occupancy','wiring','contact','polarity','short','capacitance','performance']
controls=['unsettled','unprobed','charged','missing-identity','old-capture','old-frame']
sites=['R1.2','C1.1','C1.2','R1.1']
variants=[('6.8k','150n','6.2k','39n','1.15'),('9.1k','120n','5.1k','56n','1.3'),
          ('12k','82n','3.9k','68n','1.25'),('15k','68n','6.8k','33n','1.08')]


def nominal(text,f,i):
    r,c,r2,c2,gain=variants[i]
    if f=='passive':
        return text.replace('Value 10k','Value '+r).replace('Value 100n','Value '+c)
    return (text.replace(' 10k\n',' '+r+'\n').replace(' 100n\n',' '+c+'\n').replace(' 4.7k\n',' '+r2+'\n')
            .replace(' 47n\n',' '+c2+'\n').replace(' 1.2\n',' '+gain+'\n'))


def at(hole):
    return 5*(int(hole[1:])-1)+'ABCDE'.index(hole[0])


def fabricate(f,kind,seed,i,revision,case_id):
    # Reuse the previous passive, active and ladder geometry. Always get a
    # separately generated sequence for rechecks. Body order is uninformative.
    org='short' if kind=='short' else 'polarity' if kind=='polarity' else 'contact' if kind=='contact' else 'healthy'
    b=scene(f,org,seed,revision)
    b.pop('samples',None)
    raw=b['raw']
    rng=random.Random(179*seed+revision)
    b['source']=nominal(b['source'],f,i)
    bodies={p['ref']:p for p in raw['bodies']}
    original=parse((root/'examples'/(f+('.asc' if f=='passive' else '.cir'))).read_text())
    changed=parse(b['source'])
    for ref,obj in bodies.items():obj['value']*=changed[ref]['value']/original[ref]['value']
    # A different fault site must not keep an old optical or contact reading.
    ref,lead=sites[i].split('.')
    lane=int(lead)-1
    fixture='Ordinary lead simulator '+case_id
    raw['fixture']=fixture
    def relocate(old,new):
        for frame in raw['frames']:
            z=frame['scores']
            if new:z[at(new)]=z[at(old)]
            z[at(old)]=rng.uniform(.03,.225)
        sample=raw['contacts'].pop(old)
        if new:
            sample['hole']=new
            raw['contacts'][new]=sample
    if kind=='wiring' or kind=='occupancy':
        old=bodies[ref]['ends'][lane]
        taken={int(h[1:]) for h in raw['contacts']}
        new=None if kind=='occupancy' else rng.choice('ABCDE')+str(rng.choice(sorted(set(range(1,13))-taken)))
        relocate(old,new)
        bodies[ref]['ends'][lane]=new
    if kind=='contact':
        initial=bodies['R1']['ends'][0]
        site=bodies[ref]['ends'][lane]
        bank=raw['contacts']
        bank[site],bank[initial]=bank[initial],bank[site]
    for hole,item in raw['contacts'].items():
        item['id']=f'{case_id}/{revision}/{hole}'
        item['hole']=hole
        item['fixture']=fixture
    if kind in ['capacitance','retry']:
        ratio=1.8 if kind=='retry' else [3.3,4.7,.33,.22][i]
        bodies['C1']['value']*=ratio
    if kind in ['healthy','performance','capacitance','retry','old-capture']:
        gain=[.70,.75,.79,.82][i] if kind=='performance' else 1.
        values={k:q['value'] for k,q in bodies.items()}
        b['samples']=waveform(f,values,raw['load'],gain,rng)
    hole=bodies[ref]['ends'][lane]
    if kind=='unsettled':raw['frames'][1]['scores'][at(hole)]=.51
    if kind=='unprobed':del raw['contacts'][hole]
    if kind=='charged':raw['cold']['discharged']=False
    if kind=='missing-identity':bodies['R1']['value']=None
    if kind=='old-frame':raw['frames'][2]['seq']=raw['frames'][1]['seq']
    if kind=='old-capture':b['sample_revision']=revision-1
    # All other records lack electrical stimuli for structural checks.
    return b


def packed(out,obj):
    raw=json.dumps(obj,separators=(',',':'),allow_nan=False).encode()
    with out.open('xb') as f:f.write(gzip.compress(raw,mtime=0))


def generate(folder):
    start=json.loads((here/'start.json').read_text())
    assert hashlib.sha256((here/'PLAN.md').read_bytes()).hexdigest()==start['protocol']
    rng=random.Random(start['seed'])
    sequence=list(itertools.product(families,kinds,range(4)))
    sequence.extend((fam,k,j%4) for fam in families for j,k in enumerate(controls))
    rng.shuffle(sequence)
    first={};truth={};edits={}
    for f,kind,i in sequence:
        code=rng.randbytes(10).hex()
        assert code not in first
        seed=rng.getrandbits(45)
        rev=rng.randrange(2,300)
        record=fabricate(f,kind,seed,i,rev,code)
        first[code]=record
        pin=sites[i] if kind in ('contact','occupancy','wiring') else None
        truth[code]={'family':f,'kind':kind,'pin':pin,'primary':kind in kinds,'variant':i}
        if kind in kinds and kind!='healthy':
            retries=['retry','healthy'] if kind=='capacitance' else ['healthy']
            edits[code]=[fabricate(f,q,seed,i,rev+j+1,code) for j,q in enumerate(retries)]
    assert len(first)==114 and len(edits)==84
    (folder/'blind').mkdir(parents=True,exist_ok=False)
    (folder/'scoring').mkdir(exist_ok=False)
    packed(folder/'blind/observations.json.gz',first)
    packed(folder/'scoring/followups.json.gz',edits)
    (folder/'scoring/key.json').write_text(json.dumps(truth,indent=2)+'\n')
    print('Prepared',len(first),'unlabeled records. Kept scoring data and follow-up observations separate.')


if __name__=='__main__':
    generate(Path(sys.argv[1]))
