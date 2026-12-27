"""Illustrative sensor sequence with independent tag and contact evidence."""
from challenge import frame,response,D
import json,random,itertools
def replay():
    r=random.Random(1794)
    target={'B5':1,'B7':2,'D7':3,'D9':4,'A5':5,'A9':6}
    raw=[]
    tags={}
    for h,i in target.items():
        tags[h]=i
        raw.append([frame(tags,r,len(raw)*3+j) for j in range(1,4)])
    for state in [target,{k:v for k,v in target.items() if k!='B5'},target,target]:
        raw.append([frame(state,r,len(raw)*3+j) for j in range(1,4)])
    def measure(bad):
        c={}
        for h in target:
            amp=20e-6
            R=12.4 if bad and h=='B5' else r.uniform(.2,.42)
            c[h]=dict(samples=[[10256*amp+.004,102.56*amp*R+.012+r.uniform(-.00003,.00003),.004,.012] for _ in range(12)],reference_ok=True,pickup_ok=True,residual_uv=2)
        values=dict(R1=10000,C1=1e-7,V1=1)
        load=dict(series=10100,rin=1e8,cin=95e-12,stray=20e-12)
        pairs={'%d-%d'%(a,b):1000000 for a,b in itertools.combinations(range(1,13),2)}
        return dict(contacts=c,pairs=pairs,readings=values,load=load,samples=None if bad else response('passive',values,load,1,r))
    (D/'sensor-tour.json').write_text(json.dumps(dict(frames=raw,bad=measure(True),good=measure(False)),separators=(',',':'))+'\n')
if __name__=='__main__':replay()
