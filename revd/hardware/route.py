from boards import BOARDS,P
from pathlib import Path
import csv,subprocess,sys,math,itertools,json,random
here=Path(__file__).parent
def clearance(p,q):
    axes=[]
    for k,a in [('x','w'),('y','h')]:
        axes.append(max(0,abs(p[k]-q[k])*P-sum(v[a]/2 for v in (p,q) if not v['drill'])))
    return math.hypot(*axes)-sum(v['w']/2 for v in (p,q) if v['drill'])
def csvsave(path,data):
    with open(path,'w',newline='') as f:
        c=csv.DictWriter(f,fieldnames=data[0].keys());c.writeheader();c.writerows(data)
def build(b,solver):
    rng=random.Random(245)
    out=here/b.name;out.mkdir(exist_ok=True)
    mounts=[dict(x=x,y=y,w=4.8,h=4.8,drill=2.7,net='M',ref='mount') for x,y in b.mounts]
    for p,q in itertools.combinations(b.pads+mounts,2):
        assert clearance(p,q)>=.14999,(b.name,p,q,clearance(p,q))
    routefile=here/(b.name+'.order')
    groups={}
    for p in b.pads:groups.setdefault(p['net'],[]).append(p)
    def size(key):
        ps=groups[key]
        return sum(max(v[k] for v in ps)-min(v[k] for v in ps) for k in 'xy')
    keys=sorted(groups,key=lambda n:(0 if n=='G' or n=='V' else 1 if n.startswith(('T','IN')) else 2,size(n),n))
    if routefile.exists() and sorted(keys)==sorted(routefile.read_text().split()):keys=routefile.read_text().split()
    for k in range(20):
        nums={t:i+1 for i,t in enumerate(keys)}
        inp=f'{b.w} {b.h}\n'+''.join('%d %d %d %d %.4f %.4f\n'%(nums.get(p['net'],-1),p['x'],p['y'],int(bool(p['drill'])) if p['ref']!='mount' else 2,p['w'],p['h']) for p in b.pads+mounts)
        result=subprocess.run([str(solver)],input=inp,text=True,capture_output=True)
        if not result.returncode:break
        fail=keys.pop(int(result.stderr)-1);keys.insert(0,fail)
        if k%6==0:print(b.name,'retry',k,fail,flush=True)
        if k%10==9:rng.shuffle(keys)
    else:raise RuntimeError('No route '+b.name)
    routefile.write_text(' '.join(keys)+'\n')
    traces=[];vias={}
    S=b.w*b.h
    for line in result.stdout.splitlines():
        id,*path=map(int,line.split())
        points=[(p%b.w,p%S//b.w,p//S) for p in path]
        net=keys[id-1]
        for (x,y,l),(a,t,j) in zip(points,points[1:]):
            if l==j:traces.append([net,l,x,y,a,t])
            else:vias[x,y]=net
    data=dict(name=b.name,pitch=P,w=b.w,h=b.h,components=b.parts,pads=b.pads,holes=b.mounts,vias=[[n,*xy] for xy,n in vias.items()],tracks=traces)
    csvsave(out/'pins.csv',[dict(ref=p['ref'],pad=p['pin'],net=p['net'],x_mm=round(p['x']*P,5),y_mm=round(p['y']*P,5),width=p['w'],height=p['h'],drill_mm=p['drill']) for p in b.pads])
    csvsave(out/'parts.csv',b.parts)
    (out/'design.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
    print(b.name,'parts',len(b.parts),'pads',len(b.pads),'nets',len(groups),'vias',len(vias),'steps',len(traces),flush=True)
if __name__=='__main__':
    byname={b.name:b for b in BOARDS}
    for name in (sys.argv[2:] or list(byname)):build(byname[name],Path(sys.argv[1]).resolve())
