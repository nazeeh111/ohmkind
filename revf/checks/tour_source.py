"""Replay all launch scenes and compare them with the sources of the rendered film.
For a new release, use --rasters only after brand/raster.swift verifies the film.
"""
import argparse
import json
import sys
from pathlib import Path

base=Path(__file__).resolve().parents[1]
brand=base/'brand'
sys.path.insert(0,str(brand))
from animate import need, take, sha, frame
from package_tour import compose


def audit(fresh,rasters=None):
    movie=brand/'Ohmkind.png'
    payload=movie.read_bytes()
    captions=(brand/'Ohmkind.srt').read_text()
    index=json.loads((brand/'film-index.json').read_text())
    need(index['sha256']==sha(payload) and index['bytes']==len(payload),'Animation bytes changed')
    need(len(index['frames'])==251 and index['seconds']==29 and not index['audio'],'Expected the complete silent film')
    need((fresh/'ohmkind.srt').read_text()==captions,'Captions changed')
    scenes=take(fresh)
    data={}
    for plan,item in zip(scenes,index['frames'],strict=True):
        name=plan['file']
        need(plan['ticks']==item['ticks'],'Frame duration changed')
        signature=sha((fresh/name).read_bytes())
        data[name]=dict(svg=signature,rgba=item['rgba'],ticks=item['ticks'])
        if rasters:
            need(sha((rasters/name).read_bytes())==signature,'Rendering must be refreshed for '+name)
            need(sha(frame(rasters,plan))==item['rgba'],'Source pixel mismatch for '+name)
    path=brand/'scene-index.json'
    need(len(data)==251 and sum(v['ticks'] for v in data.values())==696,'Missing source frames')
    need((base.parent/'Ohmkind-Tour.html').read_bytes()==compose(payload,captions),'The packaged player differs from the verified animation and source')
    if rasters:
        if path.is_file():need(json.loads(path.read_text())==data,'A previous film uses different sources.')
        else:
            with path.open('x') as f:f.write(json.dumps(data,indent=2)+'\n')
    need(data==json.loads(path.read_text()),'Rebuild the film to match the current product')
    print('All 251 story images, captions, ticks, lossless frames and the standalone player match.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('fresh',type=Path)
    p.add_argument('--rasters',type=Path)
    args=p.parse_args()
    audit(args.fresh,args.rasters)
