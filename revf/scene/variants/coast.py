"""Render the unlit rotor so a simulated motor can coast to any of its 32 phases."""
import argparse
import json
from pathlib import Path
from produce import here, base, out, sha, inset_code, render, replace, compile_program


def main(d,keep):
    d=d.resolve()
    d.mkdir(parents=True,exist_ok=True)
    source=[base/'studio.hpp',base/'modules.hpp',base/'model.cpp',here/'produce.py',Path(__file__)]
    profile={str(p.relative_to(base)):sha(p) for p in source}
    config=d/'sources.json'
    if config.exists() and json.loads(config.read_text())!=profile:raise ValueError('Use a fresh folder for revised geometry.')
    config.write_text(json.dumps(profile,indent=2)+'\n')
    model=inset_code(d)
    fan=(d/'modules.hpp').read_text()
    fan=replace(fan,'TAU*poseIndex/40','TAU*poseIndex/160')
    # The blades keep their material and orientation. Only the indicator switches.
    fan=replace(fan,'on?amber:plastic','plastic')
    (d/'modules.hpp').write_text(fan)
    model=replace(model,'crop,6);','crop,3);')
    program=compile_program(d,model,'coast',2)
    rows=[]
    for n in range(32):
        rows.append(render(program,d,'coast-'+str(n),['soil',1,'fan',n,1600,6,2,1],95,keep))
    payload=dict(geometry=profile,images=rows,crop=[1024,0,576,352],rotorSteps=32)
    (out if keep else d).joinpath('coast.json').write_text(json.dumps(payload,indent=2)+'\n')
    print('Unlit rotor positions',len(rows),flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('--keep',action='store_true')
    z=p.parse_args()
    main(z.folder,z.keep)

