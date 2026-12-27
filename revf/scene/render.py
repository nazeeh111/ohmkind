"""Build the card illustrations with a local CPU ray tracer. No renderer, device or remote assets required."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import subprocess
import tempfile
import time

here=Path(__file__).resolve().parent
deck=here.parent/'assets'
models={'sensor':['soil','heat','motion','light','level','sound','door','push'],'output':['flag','lamp','fan','bell']}


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def parts():
    for i in (0,1):
        for n in range(8):
            yield models['sensor'][n],i,-1
            if n<4:yield models['output'][n],i,1


def shoot(argv):
    scratch=argv.work.resolve()
    scratch.mkdir(parents=True,exist_ok=True)
    out=deck if argv.keep else scratch
    out.mkdir(exist_ok=True)
    program=argv.bin.resolve() if argv.bin else scratch/'model'
    if not argv.bin:
        if program.exists():raise FileExistsError(program)
        subprocess.run(['c++','-std=c++17','-O2','-ffast-math',str(here/'model.cpp'),'-lz','-o',str(program)],check=True)
    sources={f.name:digest(f) for f in sorted(here.glob('*')) if f.suffix in ['.cpp','.hpp']}
    profile=dict(source=sources,width=argv.width,samples=argv.rays,antialias=argv.aa,quality=argv.quality)
    sidecar=scratch/'preset.json'
    if sidecar.exists():
        if json.loads(sidecar.read_text())!=profile:raise ValueError('Pick a fresh render directory for the changed settings.')
    else:sidecar.write_text(json.dumps(profile,indent=2)+'\n')
    images=[]
    for key,bit,side in parts():
        if argv.select and key not in argv.select:continue
        name=key+str(bit)
        dest=out/(name+'.jpg')
        log=scratch/(name+'.json')
        if dest.exists() and log.exists():
            q=json.loads(log.read_text())
            if q['sha256']!=digest(dest):raise ValueError('Previous image changed '+name)
            print('Reusing checked render',name,flush=True)
            images.append(q)
            continue
        if dest.exists():raise FileExistsError(dest)
        full=scratch/(name+'.png')
        sensor=key if side==-1 else 'soil'
        output=key if side==1 else 'flag'
        args=[sensor,bit if side==-1 else 1,output,bit if side==1 else 0,argv.width,argv.rays,argv.aa,side]
        if not full.exists():subprocess.run([str(program),str(full),*map(str,args)],check=True)
        raw=full.read_bytes()
        if raw[:8]!=b'\x89PNG\r\n\x1a\n' or int.from_bytes(raw[16:20],'big')!=argv.width//2:raise ValueError('Unexpected render dimensions')
        # Native conversion from the original RGB render to an embeddable JPEG.
        subprocess.run(['sips','-s','format','jpeg','-s','formatOptions',str(argv.quality),str(full),'--out',str(dest)],check=True,stdout=subprocess.DEVNULL)
        if not dest.read_bytes().startswith(b'\xff\xd8'):raise ValueError('JPEG conversion failed')
        q=dict(file=dest.name,sha256=digest(dest),frame=digest(full),args=args)
        log.write_text(json.dumps(q)+'\n')
        images.append(q)
        print('Checked',name,dest.stat().st_size,'bytes',flush=True)
    if len(images)==24:
        manifest=dict(profile=profile,images=images)
        file=out/'sources.json'
        file.write_text(json.dumps(manifest,indent=2)+'\n')
        print('Complete. 24 sensor and actuator states.',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path,help='Empty directory or the previous directory used with this exact preset.')
    p.add_argument('--bin',type=Path)
    p.add_argument('--select',nargs='+')
    p.add_argument('--keep',action='store_true',help='Install the generated state images into an empty assets directory.')
    p.add_argument('--width',type=int,default=1600)
    p.add_argument('--rays',type=int,default=6)
    p.add_argument('--aa',type=int,default=2)
    p.add_argument('--quality',type=int,default=95)
    shoot(p.parse_args())

