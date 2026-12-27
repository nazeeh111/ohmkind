"""Optional native Mac raster pass for a fresh --views directory. No browser."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile

base=Path(__file__).resolve().parents[1]
subjects={'sequence':'case-history','sequence-review':'case-review','studio':'fern','raised':'finish','inside':'inside','examples':'new','teach':'teach-offer',
          'compare':'teach-diff','pcb':'angle','circuit':'circuit','assembly':'practice-probes','repair':'repair-success',
          'probe':'probe','parts':'stock','scope':'ad2-fit','contact':'contact-fixed','review':'from-asc',
          'receiver':'receiver','tap':'receiver-masked','receiver-board':'receiver-board',
          'desk':'fit-home','desk-flag':'fit-arrived','desk-path':'fit-inside','what-if':'experiment-shadow',
          'threshold':'experiment-hold','timing':'comparison','shelf':'shelf-preview','intro':'hello','guides':'help','guided-shadow':'lesson-shadow-1','guided-assembly':'lesson-placement-1',
          'guided-repair':'lesson-repair-4','guided-finish':'lesson-repair-6'}
mobile={'sequence-review','guided-assembly','guided-shadow','guides','what-if','threshold','studio','intro','inside','assembly','teach','contact'}


def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def need(ok,why):
    if not ok:raise ValueError(why)


def native(args):
    views=args.views.resolve()
    expected=json.loads((views/'screen-check.json').read_text())
    need(not expected['issues'] and not expected['ellipses'] and expected['count']>=121,'Resolve the UI findings first')
    dest=(base/'preview') if args.record else args.destination.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    need(not any(dest.iterdir()),'Choose a fresh preview folder')
    data={'method':'Application SVG via AppKit. No browser or hardware.','sources':{},'previews':{}}
    with tempfile.TemporaryDirectory(prefix='ohmkind-vectors-') as path:
        out=Path(path).resolve()
        def executable(given,script):
            if given:return given.resolve()
            command=out/script.stem
            subprocess.run(['swiftc','-module-cache-path',out/'swift',script,'-o',command],check=True)
            return command
        render=executable(args.renderer,base.parent/'reve/checks/render.swift')
        glyph=executable(args.glyphs,base/'checks/glyphs.swift')
        measured=json.loads(subprocess.check_output([glyph,views]))
        need(measured['files']==expected['count']*2 and measured['labels']>12000 and not measured['messages'],'Missing native text samples')
        data['typography']=measured
        originals={}
        for title,key in subjects.items():
            for width in ([1440,390] if title in mobile else [1440]):
                src=views/f'{key}-{width}.svg'
                originals[title+('-phone' if width==390 else '')]=src
        for name,src in originals.items():
            source=out/(name+'.svg')
            shutil.copyfile(src,source)
            data['sources'][src.name]=sha(source)
        for k in range(0,len(originals),4):
            group=[out/(n+'.svg') for n in list(originals)[k:k+4]]
            subprocess.run([render,*group],check=True)
            for p in group:
                rendered=Path(str(p)+'.png')
                raw=rendered.read_bytes()
                w,h=struct.unpack('>II',raw[16:24])
                expected_w,expected_h=map(int,re.search(r'width="(\d+)" height="(\d+)"',p.read_text()[:300]).groups())
                need((w,h)==(expected_w,expected_h) and len(raw)>25000,'Unexpected bitmap '+p.name)
                target=dest/(p.stem+'.png')
                shutil.copyfile(rendered,target)
                src=originals[p.stem]
                data['previews'][target.name]={'svg':src.name,'pixels':[w,h],'sha256':sha(target)}
                print(target.name,w,h,flush=True)
        data['desktopSHA256']=sha(base.parent/'Ohmkind.html')
        data['welcomeSHA256']=sha(base.parent/'Meet-Ohmkind.html')
        info=(base/'data/previews.json') if args.record else dest/'previews.json'
        info.write_text(json.dumps(data,indent=2)+'\n')
        print('Saved',len(data['previews']),'views. Checked',measured['labels'],'labels.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('views',type=Path,help='The views subfolder from check.sh --views')
    d=p.add_mutually_exclusive_group(required=True)
    d.add_argument('--record',action='store_true')
    d.add_argument('--destination',type=Path)
    p.add_argument('--renderer',type=Path)
    p.add_argument('--glyphs',type=Path)
    native(p.parse_args())
