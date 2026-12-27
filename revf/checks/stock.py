"""Independent complex impedance division and numerical half-power root."""
from pathlib import Path
import json,subprocess,sys,math
root=Path(__file__).resolve().parents[1]
p=subprocess.run(['node','checks/stock.cjs'],cwd=root,text=True,capture_output=True)
if p.returncode:raise RuntimeError(p.stderr[-1300:])
q=json.loads(p.stdout)
load=q['load']


def gain(r,c,f):
    s=complex(0,math.tau*f)
    receiver=1/(s*load['cin']+1/load['rin'])
    branch=receiver+load['series']
    output=1/(s*(c*1e-9+load['stray'])+1/branch)
    return abs(output/(r+output)*receiver/branch)


def half(r,c):
    lo,hi=0,1e8
    target=gain(r,c,0)/math.sqrt(2)
    for _ in range(84):
        mid=(lo+hi)/2
        if gain(r,c,mid)>target:lo=mid
        else:hi=mid
    return (lo+hi)/2


compiled={}
rows=0
worst=0
for result in q['reports']+[q['personal']]:
    goal=result['goal']
    scores=[]
    for row in result['items']:
        r,c=row['r'],row['c']
        if (r,c) not in compiled:
            nominal=half(r,c)
            hz=[half(r*dr,c*dc) for dr in [.99,1.01] for dc in [.9,1.1]]
            compiled[r,c]=[nominal,min(hz),max(hz)]
        values=compiled[r,c]
        diff=max(abs(row[field]/n-1) for field,n in zip(['hz','lo','hi'],values))
        score=max(abs(n/goal-1) for n in values)
        worst=max(diff,abs(row['score']-score)/max(1,score),worst)
        scores.append(score)
        rows+=1
    if not scores or any(x-y>max(1,y)*1e-10 for x,y in zip(scores,scores[1:])):
        raise ValueError('Part ranking differs')
if len(q['refusals'])!=9 or rows!=332 or worst>=1e-10:raise ValueError('Stock verification coverage')
q['independent']={'rankedRows':rows,'uniquePairs':len(compiled),'halfPowerRoots':5*len(compiled),'maxRelativeError':worst}
if '--record' in sys.argv:(root/'data/stock.json').write_text(json.dumps(q,indent=2)+'\n')
print('Verified all four frequency presets, custom choices and nine input refusals.',q['independent'])

