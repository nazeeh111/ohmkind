"""Render additional 3D flag and rotor positions between the original keyframes."""
from pathlib import Path
import argparse
import json
import math
from produce import here, base, out, sha, render, compile_program, replace, inset_code


def main(d,keep):
    d=d.resolve()
    d.mkdir(parents=True,exist_ok=True)
    sources=[base/'studio.hpp',base/'modules.hpp',base/'model.cpp',here/'produce.py',Path(__file__)]
    profile={str(p.relative_to(base)):sha(p) for p in sources}
    config=d/'sources.json'
    if config.exists() and json.loads(config.read_text())!=profile:raise ValueError('Use an empty directory for new models.')
    config.write_text(json.dumps(profile,indent=2)+'\n')
    # Sample the actual damped step and its reverse, including late sub-millimetre motion.
    # Reuse the older key positions when their projected error is under one pixel.
    scales=[n/8 for n in range(9)]
    for i in range(1,25):
        u=(1+.3*i)*math.exp(-.3*i)
        for x in (u,1-u):
            if min(abs(x-y) for y in scales)>.004:scales.append(x)
    model=inset_code(d)
    model=replace(model,'poseIndex/8.f','(poseIndex/100000.f)')
    fan=(d/'modules.hpp').read_text()
    fan=replace(fan,'TAU*poseIndex/40','TAU*poseIndex/160')
    (d/'modules.hpp').write_text(fan)
    model=replace(model,'crop,6);','crop,3);')
    program=compile_program(d,model,'smooth',2)
    rows=[]
    for key,indices in [('flag',[round(n*100000) for n in scales[9:]]),('fan',[i for i in range(32) if i%4])]:
        for n in indices:
            name=key+'-smooth-'+str(n)
            params=['soil',1,key,n,1600,6,2,1]
            rows.append(render(program,d,name,params,95,keep))
    payload=dict(geometry=profile,images=rows,crop=[1024,0,576,352],rotorSteps=32,flagSteps=100000)
    (out if keep else d).joinpath('motion.json').write_text(json.dumps(payload,indent=2)+'\n')
    print('Intermediate frames',len(rows),flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('--keep',action='store_true')
    z=p.parse_args()
    main(z.folder,z.keep)
