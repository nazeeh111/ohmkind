"""Generate the compound fern plus separate 3D poses for the flag and rotor.

The inset uses the very same camera and random samples as the full render. The scope
of the fixed camera crop is explicit here. No images are morphed or reprojected.
"""
import argparse
from pathlib import Path
import hashlib
import json
import subprocess
import shutil

here=Path(__file__).resolve().parent
base=here.parent
out=base.parent/'assets'


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def replace(src,key,updated):
    if src.count(key)!=1:
        raise ValueError('Renderer has changed near '+key[:42])
    return src.replace(key,updated)


def fern_code():
    text=(base/'model.cpp').read_text()
    return text[:text.index(' for(int i=0;i<21;i++){')]+(here/'fern.inc').read_text()+text[text.index(' {\n    Local mount'):]


def inset_code(folder):
    # Render a tile at x=1024, y=0 of the 1600 x 760 sensor image.
    source=(base/'studio.hpp').read_text()
    source=replace(source,'const int minX=crop>0?width/2:0,w=crop?width/2:width;', 'const int minX=1024,w=576; height=352;')
    source=replace(source,'(H*.5f-y-.5f)','(380.f*aa-y-.5f)')
    (folder/'studio.hpp').write_text(source)
    fan=(base/'modules.hpp').read_text()
    fan=replace(fan,'TAU*k/5+.37f*on','TAU*k/5+.37f*on+TAU*poseIndex/40')
    (folder/'modules.hpp').write_text(fan)
    model=(base/'model.cpp').read_text()
    model=replace(model,'void signalFlag(bool on){','int poseIndex=0;\nvoid signalFlag(bool on){')
    model=replace(model,'const float h=on?4.329f:2.57f;','const float h=2.57f+(4.329f-2.57f)*poseIndex/8.f;')
    model=replace(model,'instrument(output,on);','poseIndex=on;instrument(output,true);')
    return model


def compile_program(folder,cpp,name,level):
    p=folder/(name+'.cpp')
    p.write_text(cpp)
    target=folder/name
    subprocess.run(['c++','-std=c++17','-O'+str(level),'-ffast-math','-Wno-c++11-narrowing','-I'+str(base),str(p),'-lz','-o',str(target)],check=True)
    return target


def render(exe,directory,name,params,quality,install):
    png=directory/(name+'.png')
    file=(out if install else directory)/(name+'.jpg')
    info=directory/(name+'.json')
    if info.exists():
        prior=json.loads(info.read_text())
        if prior['sha256']!=sha(file) or prior['png']!=sha(png) or prior['params']!=params:raise ValueError('Previous render changed')
        return prior
    if file.exists():raise FileExistsError(file)
    if not png.exists():subprocess.run([str(exe),str(png),*map(str,params)],check=True)
    subprocess.run(['sips','-s','format','jpeg','-s','formatOptions',str(quality),str(png),'--out',str(file)],check=True,stdout=subprocess.DEVNULL)
    q={'file':file.name,'sha256':sha(file),'png':sha(png),'params':params,'quality':quality}
    info.write_text(json.dumps(q,indent=2)+'\n')
    print(name,file.stat().st_size,'bytes',flush=True)
    return q


def build(args):
    d=args.work.resolve()
    d.mkdir(parents=True,exist_ok=True)
    sources=[base/'studio.hpp',base/'modules.hpp',base/'model.cpp',here/'fern.inc',Path(__file__)]
    profile={str(p.relative_to(base)):sha(p) for p in sources}
    config=d/'sources.json'
    if config.exists() and json.loads(config.read_text())!=profile:raise ValueError('Use a fresh directory for changed sources.')
    config.write_text(json.dumps(profile,indent=2)+'\n')
    artifacts=[]
    # Compile the alternate fronds against the full camera.
    plants=d/'plants'
    plants.mkdir(exist_ok=True)
    plant=compile_program(plants,fern_code(),'fern',1) if not args.ferns else None
    for i in range(2):
        key='fern'+str(i)
        params=['soil',i,'flag',0,1600,7,2,-1]
        if plant:
            row=render(plant,plants,key,params,96,args.keep)
        else:
            if not args.keep:raise ValueError('Reading checked assets requires --keep.')
            png=args.ferns/(key+'.png')
            file=out/(key+'.jpg')
            if not png.is_file() or not file.is_file():raise ValueError('Supply the existing native renders.')
            check=plants/('check-'+key+'.jpg')
            subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','96',str(png),'--out',str(check)],check=True,stdout=subprocess.DEVNULL)
            if sha(check)!=sha(file):raise ValueError('Installed image is not the checked fern render.')
            row=dict(file=file.name,sha256=sha(file),png=sha(png),params=params,quality=96)
        artifacts.append(row)
    inset=compile_program(d,inset_code(d),'poses',2)
    for i in [4,1,2,3,5,6,7]:
        for module in ['flag','fan']:
            artifacts.append(render(inset,d,module+'-at-'+str(i),['soil',1,module,i,1600,6,2,1],95,args.keep))
    file=(out if args.keep else d)/'poses.json'
    file.write_text(json.dumps(dict(geometry=profile,crop=[1024,0,576,352],images=artifacts),indent=2)+'\n')
    print('Checked',len(artifacts),'illustrative assets.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('--keep',action='store_true')
    p.add_argument('--ferns',type=Path,help='Use the full-camera PNGs already produced during art review.')
    build(p.parse_args())

