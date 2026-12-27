"""Solve and replay ordinary-lead repairs on fixed local ngspice fixtures.

No user netlists, devices, external commands inside decks or hardware controls.
Generation and retrieval are separate. The normal check needs only saved samples.
"""
from array import array
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from spice import Simulator, here, root, need, tone, single, FREQ
from readback import voltages
from lead import db, ph
from revf.study.make import fabricate, families, sites


plan=here/'SEQUENCE-PLAN.md'
models=['large','parallel','restored']
limits={'dc':2e-6,'step':2e-6,'db':.0001,'phase':.001}


def digest(b):return hashlib.sha256(b).hexdigest()


def compact(data):return json.dumps(data,separators=(',',':'),sort_keys=True,allow_nan=False).encode()


def circuits():
    for k,family in enumerate(families):
        for i in range(4):
            uid=f'{family}-{i+1}'
            seed=420700+k*100+i
            frames=[fabricate(family,mode,seed,i,rev,uid)
                    for rev,mode in enumerate(('contact','healthy','healthy'),1)]
            # Use only the optical, structural and component outputs of the
            # earlier fixtures. All electrical readings come from the new solve.
            for obs in frames:obs.pop('samples',None)
            geometry=lambda q:{b['ref']:(b['kind'],b['value'],b['ends']) for b in q['raw']['bodies']}
            need(all(geometry(q)==geometry(frames[0]) and q['raw']['load']==frames[0]['raw']['load'] and
                     q['source']==frames[0]['source'] for q in frames),'Changed fixture')
            yield uid,sites[i],frames


def strip(hole):
    need(re.fullmatch(r'[A-E]([1-9]|1[012])',hole),'Unsupported hole')
    return int(hole[1:])


def netlist(raw,model):
    bodies={v['ref']:v for v in raw['bodies']}
    need(set(bodies) in ({'V1','C1','R1'},{'V1','C1','R1','E1'},{'V1','C1','R1','C2','R2'}),'Fixture changed')
    need(model in models and bodies['V1']['value']==1,'Unsupported primitive')
    src,ground=map(strip,bodies['V1']['ends'])
    out=strip(bodies['E1' if 'E1' in bodies else 'C2' if 'C2' in bodies else 'C1']['ends'][0])
    node=lambda n:'0' if n==ground else 's'+str(n)
    lines=['* Simulated inspection on occupied strips',
           f'V1 {node(src)} 0 DC 1 AC 1 PULSE(0 1 0 1n 1n 5m 10m)']
    used={src}
    for ref,b in sorted(bodies.items()):
        if ref=='V1':continue
        v=b['value']
        pins=[strip(hole) for hole in b['ends']]
        need(b['kind']==ref[0] and len(pins)==(4 if ref=='E1' else 2) and 1e-12<v<100000,'Invalid fixture part')
        used.update(pins)
        where=' '.join(map(node,pins))
        value=v*3.3 if ref=='C1' and model=='large' else v
        lines.append(f'{ref} {where} {value}')
        if ref=='C1' and model=='parallel':lines.append(f'Cparallel {where} {v*2.3}')
    s,r,c,t=(raw['load'][k] for k in ['series','rin','cin','stray'])
    need(4653<=s<=4747 and 5e8<=r<=1e11 and 2e-12<=c<=8.5e-12 and .5e-12<=t<=2.2e-12,'Outside modeled receiver')
    for n in sorted(used-{ground}):
        x=node(n)
        y='read' if n==out else 'p'+str(n)
        lines.extend([f'Rtap{n} {x} {y} {s}',f'Rin{n} {y} 0 {r}',f'Cin{n} {y} 0 {c}',f'Cstray{n} {x} 0 {t}'])
    lines.extend(['.tran 500n 3m 0 500n','.end',''])
    return '\n'.join(lines),[src,out]


def simulate(folder,library):
    folder.mkdir(exist_ok=False)
    with tempfile.TemporaryDirectory() as tmp, gzip.GzipFile(filename=str(folder/'adaptive.f64le.gz'),mode='xb',mtime=0) as data:
        sim=Simulator(library,Path(tmp))
        runs={}
        for name,site,frames in circuits():
            runs[name]={}
            for model in models:
                deck,pair=netlist(frames[1]['raw'],model)
                sim.start(deck)
                ts=sim.column('time')
                vs=sim.column('v(read)')
                need(len(ts)==len(vs) and len(ts)>5900,'Incomplete simulation')
                buf=array('d',(x for point in zip(ts,vs) for x in point))
                if sys.byteorder!='little':buf.byteswap()
                blob=buf.tobytes()
                data.write(blob)
                ac=[]
                for hz in FREQ:
                    tone(sim,hz)
                    z=single(sim,'v(read)')
                    ac.append([hz,z.real,z.imag])
                sim.command('op')
                dc=single(sim,'v(read)')
                sim.finish()
                runs[name][model]=dict(deck=deck,pair=pair,count=len(ts),wave=digest(blob),ac=ac,dc=dc)
            print(name,site,'three electrical models',flush=True)
    with (folder/'measurements.json').open('x') as f:
        json.dump(dict(ngspice=sim.version,plan=digest(plan.read_bytes()),runs=runs),f,indent=2,allow_nan=False)
        f.write('\n')


def measurements(row,data):
    n=row['count']
    need(5900<n<20000,'Unrecognized point count')
    buf=data.read(n*16)
    need(len(buf)==n*16 and digest(buf)==row['wave'],'Changed simulated waveform')
    values=array('d',buf)
    if sys.byteorder!='little':values.byteswap()
    ts,vs=values[::2],values[1::2]
    need(all(map(math.isfinite,values)) and ts[0]==0 and abs(ts[-1]-.003)<1e-12 and
         all(0<b-a<=5.001e-7 for a,b in zip(ts,ts[1:])),'Missing transient interval')
    need([v[0] for v in row['ac']]==list(FREQ),'Incomplete frequency response')
    ac=[complex(re,im) for _,re,im in row['ac']]
    return dict(dc=[row['dc']],step=[voltages((ts,vs),k*50e-6) for k in range(1,61)],
                db=[db(z) for z in ac],phase=[ph(z) for z in ac])


def replay(folder,record):
    info=json.loads((folder/'measurements.json').read_text())
    need(info['plan']==digest(plan.read_bytes()),'Changed predeclared plan')
    jobs={}
    deltas={k:0 for k in limits}
    count=0
    with gzip.open(folder/'adaptive.f64le.gz','rb') as stream:
        for name,site,frames in circuits():
            records=info['runs'][name]
            sets={}
            for model in models:
                row=records[model]
                deck,pair=netlist(frames[1]['raw'],model)
                need((deck,pair)==(row['deck'],row['pair']),'Incorrect circuit or route')
                sets[model]=measurements(row,stream)
                count+=row['count']
            for key in limits:
                deltas[key]=max(deltas[key],*(abs(u-v) for u,v in zip(sets['large'][key],sets['parallel'][key],strict=True)))
            jobs[name]=dict(site=site,stages=frames,pair=pair,values=sets)
        need(not stream.read(1) and jobs.keys()==info['runs'].keys(),'Extra traces')
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)
        (out/'jobs.json').write_bytes(compact(jobs))
        subprocess.run(['node',here/'sequence.cjs',tmp],cwd=root,check=True)
        report=json.loads((out/'report.json').read_text())
        observations=(out/'inputs.json').read_bytes()
        initial=(out/'initial.json').read_bytes()
        first=here/'sequence/first'
        if not first.is_dir():first=folder/'first'
        first_report=(first/'report.json').read_bytes()
        need(digest(first_report)=='43dc329403227bfa55f89d6d0554daf4e60991da1c423edd031d666e3cf3faec','First gate record changed')
        submitted=json.loads(first_report)
        need(gzip.decompress((first/'inputs.json.gz').read_bytes())==initial and submitted['observations']==digest(initial),'Initial receiver records changed')
        need(not submitted['passed'] and len(submitted['errors'])==12 and
             all(k['id'].startswith('active-') for k in submitted['errors']),'First pass scope changed')
    report.update(firstReport=digest(first_report),initialInputs=digest(initial),method='Known-answer software integration with synthetic contact evidence and native ngspice. No device or human study.',
                  observations=digest(observations),ngspice=info['ngspice'],maxDifference=deltas,points=count,plan=info['plan'],
                  program=digest((root/'Ohmkind.html').read_bytes()),files={p:digest((folder/p).read_bytes()) for p in ['measurements.json','adaptive.f64le.gz']})
    report['passed']=all(deltas[k]<=v for k,v in limits.items()) and not report['errors'] and report['receiverWithheld']==12 and report['contact']==12 and report['blocked']==24 and report['repaired']==24 and report['controls']==12 and report['refused']==60
    if record:
        with (folder/'inputs.json.gz').open('xb') as f:f.write(gzip.compress(observations,mtime=0))
        with (folder/'report.json').open('x') as f:
            json.dump(report,f,indent=2,allow_nan=False)
            f.write('\n')
    else:
        need(report==json.loads((folder/'report.json').read_text()),'Replayed decisions differ')
        need(gzip.decompress((folder/'inputs.json.gz').read_bytes())==observations,'Issued input files changed')
    print({k:v for k,v in report.items() if k not in ('cases','errors','files')},flush=True)
    if report['errors']:print(report['errors'][:4])
    need(report['passed'],'Two-fault integration is outside the declared criteria')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--library',type=Path,help='Trusted local ngspice library. Use with --out and --record for a fresh run.')
    p.add_argument('--out',type=Path,default=here/'sequence')
    p.add_argument('--record',action='store_true',help='Create new evidence files. Never replace old ones.')
    arg=p.parse_args()
    if arg.library:simulate(arg.out.resolve(),arg.library.resolve())
    replay(arg.out.resolve(),arg.record)
