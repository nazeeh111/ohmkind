"""Camera-matched sensor detents and smooth lathed glass, rendered from geometry."""
from pathlib import Path
import argparse
import json
from produce import base, out, here, sha, replace, render, compile_program, fern_code

# Crop in the full 1600 by 760 camera. The integer offset is also used in
# the ray seed, keeping unmoving geometry stable between adjacent poses.
tiles={
    'soil':(0,0,736,504,8),'level':(48,8,624,628,10),'heat':(104,24,472,596,10),
    'motion':(160,32,608,632,6),'door':(24,40,712,684,8),
    'push':(48,140,620,504,4),'sound':(144,356,384,188,6),
    'lamp':(800,0,800,760,1),'bell':(800,0,800,760,1)
}


def source(d):
    studio=(base/'studio.hpp').read_text()
    studio=replace(studio,'void render(string name,','int nx, ny, sx, sy; float pos;\nvoid render(string name,')
    studio=replace(studio,'const int minX=crop>0?width/2:0,w=crop?width/2:width;','const int minX=nx,w=sx; height=sy;')
    studio=replace(studio,'(H*.5f-y-.5f)','((380.f-ny)*aa-y-.5f)')
    studio=replace(studio,'realx+uint32_t(y)*uint32_t(width*aa)','realx+uint32_t(y+ny*aa)*uint32_t(width*aa)')
    (d/'studio.hpp').write_text(studio)
    modules=(base/'modules.hpp').read_text()
    for before,after in [
        ('high?3.34f:1.895f','1.148f+2.401f*pos'),
        ('full?3.245f:1.28f','.376f+2.97f*pos'),
        ('down?1.73f:2.278f','2.278f-.548f*pos'),
        ('i<(loud?6:2)','i<int(pos*6+.5f)'),
        ('open?-.837f:0','-.837f*pos'),
        ('active?.052f:.764f','(.764f-.712f*pos)'),
        ('active?-.177f:.066f','(.066f-.243f*pos)'),
        ('revolve({},Z,{{.27f,.96f}', 'profiled({},Z,{{.27f,.96f}'),
        ('revolve({.725f,0,2.804f}', 'profiled({.725f,0,2.804f}')
    ]: modules=replace(modules,before,after)
    # Increase axial tessellation using the local tangent of the lathe profile.
    helper="""
void profiled(V center,V axis,vector<std::pair<float,float>> curve,int material,int count){
 vector<std::pair<float,float>> points;
 auto coord=[&](int k,int a){
    auto pair=curve[std::clamp(k,0,int(curve.size())-1)];
    return a?pair.second:pair.first;
 };
 for(int i=0;i+1<int(curve.size());i++){
    for(int j=0;j<8;j++){
        float t=j/8.f;
        auto interpolate=[&](int a){
           float m=coord(i-1,a),p=coord(i,a),q=coord(i+1,a),r=coord(i+2,a);
           return p+.5f*t*((q-m)+t*((2*m-5*p+4*q-r)+t*(3*p-m-3*q+r)));
        };
        points.emplace_back(interpolate(0),interpolate(1));
    }
 }
 points.push_back(curve.back());
 revolve(center,axis,points,material,count);
}
"""
    (d/'modules.hpp').write_text(helper+modules)
    program=fern_code()
    program=replace(program,'height-=dry?(k<7?.10f:.27f):0;','height-=(1-pos)*(k<7?.10f:.27f);')
    choose=['const string tile=crop>0?output:sensor;']
    for name,(x,y,w,h,n) in tiles.items():
        choose.append('if(tile=="'+name+'"){nx='+str(x)+';ny='+str(y)+';sx='+str(w)+';sy='+str(h)+';pos=high/'+str(n)+'.f;}')
    choose.extend(['if(crop>0)pos=1;','high=pos>=.5f;','instrument(output,on);'])
    return replace(program,'instrument(output,on);','\n '.join(choose))


def build(args):
    d=args.work.resolve()
    d.mkdir(parents=True,exist_ok=True)
    sources=[base/'studio.hpp',base/'modules.hpp',base/'model.cpp',here/'fern.inc',here/'produce.py',Path(__file__)]
    profile={str(p.relative_to(base)):sha(p) for p in sources}
    log=d/'config.json'
    if log.exists() and json.loads(log.read_text())!=profile:raise ValueError('Use a fresh work directory for new geometry.')
    log.write_text(json.dumps(profile,indent=2)+'\n')
    program=compile_program(d,source(d),'positions',2)
    receipt=[]
    for name in ['heat','level','soil','lamp','bell','door','motion','push','sound']:
        x,y,w,h,count=tiles[name]
        for i in range(count+1):
            output=name in ['lamp','bell']
            # The end poses of switches and the plant already exist in the base atlas.
            if name in ['soil','door','motion','push'] and i in [0,count]:continue
            key=name+'-point-'+str(i)
            params=['soil' if output else name,i,name if output else 'flag',i if output else 0,1600,7 if name=='soil' else 6,2,1 if output else -1]
            row=render(program,d,key,params,96 if name=='soil' else 95,args.keep)
            receipt.append(row)
    (out if args.keep else d).joinpath('positions.json').write_text(json.dumps(dict(geometry=profile,tiles=tiles,images=receipt),indent=2)+'\n')
    print('Completed',len(receipt),'3D poses.',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('--keep',action='store_true')
    build(p.parse_args())
