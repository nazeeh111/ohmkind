"""Frequency and source screen plus single-factor deviations at the design envelope.
The script computes a phase crossover, never permission to measure a device.
"""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(here))
from hi_z import edge,nominal,replace,db,ph,reference,transfer,dc_error_mv
out=here/'data/margins.json'
def phase(p,r=100000,f=10000):
 v=transfer(p,r,f);u=reference(p,r,f)
 assert abs(v-u)<1e-12
 return abs(ph(u))
def crossing(parameter,start,end):
 assert parameter(start)<5<parameter(end)
 for _ in range(46):
    mid=.5*(start+end)
    if parameter(mid)>5:end=mid
    else:start=mid
 return (start+end)/2
cases=[]
for extra in (0,.25,.5,.75,1,1.5,2,5,10):
 p=replace(edge,tap_pf=edge.tap_pf+extra)
 val=phase(p)
 maxf=crossing(lambda f:phase(p,f=f),1,1e5)
 cases.append(dict(extra_pf=extra,phase_deg=val,cross_hz=maxf))
limits={'extra_tap_pf':crossing(lambda v:phase(replace(edge,tap_pf=edge.tap_pf+v)),0,8),
 'extra_buffer_pf':crossing(lambda v:phase(replace(edge,input_pf=edge.input_pf+v)),0,8),
 'source_ohm':crossing(lambda r:phase(edge,r=r),1000,200000),
 'max_total_skew_ns':crossing(lambda t:phase(replace(edge,skew_ns=t)),0,250)}
print("Extra tap pF crossing at 100 kΩ and 10 kHz",round(limits["extra_tap_pf"],6))
grid=[]
for i in range(101):
 r=10**(3+.02*i)
 largest=[0,0]
 for j in range(301):
    f=10**(1+.01*j)
    v=transfer(edge,r,f)
    if (i%10==0 and j%10==0):assert abs(v-reference(edge,r,f))<1e-12
    largest[0]=max(largest[0],abs(db(v)))
    largest[1]=max(largest[1],abs(ph(v)))
 assert largest[0]<.5 and largest[1]<5 and dc_error_mv(edge,r)<20
 grid.append(dict(source_ohms=r,max_abs_db=largest[0],max_abs_phase_deg=largest[1],dc_error_mv=dc_error_mv(edge,r)))
assert cases[4]['phase_deg']>5 and cases[3]['phase_deg']<5
out.write_text(json.dumps(dict(bundle_sha=hashlib.sha256((here.parent/'BenchGuide-D.html').read_bytes()).hexdigest(),sweep_points=101*301,comparison_points=11*31,limits=limits,lead_stress=cases,grid=grid),indent=2)+'\n')
assert .95<limits['extra_tap_pf']<.96 and .90<limits['extra_buffer_pf']<.92
print('30,401 grid points and 341 independent nodal checks passed. A 1 pF extra tap misses the phase target.')
