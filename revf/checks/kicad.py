"""Run a local KiCad CLI on every passive card, with deliberate faults in private copies."""
import argparse
import collections
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
from card import children, coords, one, parse_cad, require, unpack, values

here=Path(__file__).resolve().parent.parent
cases={'fern','path','door','desk','pool','box','hush','dusk','moved','optimized','wide'}


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def get_cli():
    if shutil.which('kicad-cli'):return ['kicad-cli']
    if shutil.which('stack+'):return ['stack+','media','kicad-cli']
    raise RuntimeError('Install kicad-cli to run the native CAD suite. The separate geometric readback needs only Python.')


def visible_wires(raw,sch):
    def edge(a,b):return tuple(sorted((a,b)))
    circuit=parse_cad(sch)
    expected=collections.Counter(edge(*map(coords,children(one(w,'pts'),'xy'))) for w in children(circuit,'wire'))
    actual=collections.Counter()
    shape=re.compile(r'M\s*([\d.]+)[ ,]+([\d.]+)\s*L\s*([\d.]+)[ ,]+([\d.]+)\s*')
    def visit(item,style):
        attrs=dict(style)
        attrs.update(item.attrib)
        for s in item.get('style','').split(';'):
            if ':' in s:
                k,v=s.split(':',1);attrs[k.strip()]=v.strip()
        if item.tag.endswith('}path') and (m:=shape.fullmatch(item.get('d',''))):
            x,y,u,v=[round(float(v)*1e6) for v in m.groups()]
            line=edge((x,y),(u,v))
            if line in expected and attrs.get('stroke','none')!='none' and float(attrs.get('stroke-width','0'))>=.15 and float(attrs.get('stroke-opacity',1))>0:
                actual[line]+=1
        for child in item:visit(child,attrs)
    visit(ET.fromstring(raw),{})
    require(actual==expected and len(actual)>=13,'KiCad plot is missing visible wires '+str(list((expected-actual).items())[:2]))
    return len(actual)


def net_check(raw,expected):
    obj=ET.fromstring(raw)
    found={}
    for net in obj.findall('nets/net'):
        for pin in net.findall('node'):
            key=pin.get('ref')+'.'+pin.get('pin')
            require(key not in found,'Repeated pin '+key)
            found[key]=net.get('name')
    require(found=={k:'/'+v for k,v in expected.items()},'KiCad pin list disagrees with intended circuit')
    return dict(sorted(found.items()))


def report(raw,kind):
    obj=json.loads(raw)
    if kind=='erc':
        require(len(obj['sheets'])==1,'Missing schematic sheet')
        entries=obj['sheets'][0]['violations']
    else:
        entries=obj['violations']+obj['unconnected_items']+obj['schematic_parity']
    require('warning' in obj['included_severities'] and 'error' in obj['included_severities'],'Incomplete severity coverage')
    return entries


def load_case(suite,case,dest):
    files=unpack((suite/(case+'.zip')).read_bytes())
    folder=dest/case
    folder.mkdir()
    keep={}
    for name,contents in files.items():
        if 'kicad_' not in name and name not in ['sym-lib-table','fp-lib-table']:continue
        p=folder/name
        require(p.resolve().is_relative_to(folder) and not p.exists(),'Bad archive path')
        p.parent.mkdir(exist_ok=True,parents=True)
        p.write_text(contents)
        keep[name]=digest(p.read_bytes())
    require(len(keep)==9,'Incomplete native design')
    return folder,keep,values(json.loads(files['device.json'])['device'])


def run(suite,dest,record):
    suite=suite.resolve()
    dest=dest.resolve()
    dest.mkdir(exist_ok=False,parents=True)
    require({p.stem for p in suite.glob('*.zip')}==cases,'Require the full geometric suite')
    cli=get_cli()
    env={**os.environ,'KICAD_CONFIG_HOME':str(dest/'config'),'XDG_CACHE_HOME':str(dest/'cache')}
    # Standalone macOS app bundles on a machine with no global fontconfig.
    if Path('/System/Library/Fonts').is_dir():
        fontfile=dest/'fonts.conf'
        fontfile.write_text('<fontconfig><dir>/System/Library/Fonts</dir><cachedir>'+escape(str(dest/'cache'))+'</cachedir></fontconfig>')
        env['FONTCONFIG_FILE']=str(fontfile)
    def execute(folder,*args):
        p=subprocess.run([*cli,*args],cwd=folder,env=env,text=True,capture_output=True,timeout=240)
        require(p.returncode==0,'KiCad failed '+str(args)+'\n'+p.stderr[-1200:]+'\n'+p.stdout[-400:])
        return p.stdout.strip()
    version=execute(dest,'version')
    evidence={'cli':version,'hardware':False,'customCAMVerifiedByKiCad':False,'checked':{},'controls':{}}
    schema={'erc':['sch','erc','--format','json','-o','erc.json','input-card.kicad_sch'],
            'drc':['pcb','drc','--schematic-parity','--all-track-errors','--format','json','-o','drc.json','input-card.kicad_pcb'],
            'xml':['sch','export','netlist','--format','kicadxml','-o','cross.xml','input-card.kicad_sch'],
            'svg':['sch','export','svg','--exclude-drawing-sheet','-o','plot','input-card.kicad_sch']}
    evidence['commands']=schema
    def raw(folder,filename):
        txt=(folder/filename).read_text()
        # Keep checks reproducible without recording a person's home directory.
        for old in [escape(str(folder)),str(folder),escape(str(dest)),str(dest)]:
            txt=txt.replace(old,'.')
        require('/Users/' not in txt and '/private/var/' not in txt,'Private path in CAD report')
        if record:
            saved=here/'data'/'kicad'/folder.name/Path(filename).name
            saved.parent.mkdir(parents=True,exist_ok=True)
            saved.write_text(txt)
        return txt
    for key in ['fern']+sorted(cases-{'fern'}):
        folder,hashes,pins=load_case(suite,key,dest)
        print('Read',key,flush=True)
        for k in ['erc','drc','xml','svg']:
            execute(folder,*schema[k])
            if k in ['erc','drc']:
                findings=report(raw(folder,k+'.json'),k)
                require(not findings,'Native '+key+' '+k+' violations '+str(findings[:3]))
        cross=net_check(raw(folder,'cross.xml'),pins)
        plot=raw(folder,'plot/input-card.svg')
        sch=(folder/'input-card.kicad_sch').read_text()
        count=visible_wires(plot,sch)
        evidence['checked'][key]=dict(files=hashes,schematic=cross,visibleSegments=count,erc=0,drc=0,unconnected=0,parity=0)
        print('Verified',key,len(cross),'terminals,',count,'visible wires',flush=True)
        if key=='fern':
            try:visible_wires(re.sub(r'stroke:#[0-9a-fA-F]+','stroke:none',plot),sch)
            except ValueError:evidence['controls']['invisible']='Missing visible lines rejected'
            else:raise AssertionError('Invisible lines accepted')
    for name,kind in [('open','drc'),('mismatch','drc'),('floating','erc')]:
        folder=dest/name
        shutil.copytree(dest/'fern',folder)
        if name=='open':
            file=folder/'input-card.kicad_pcb'
            damaged=re.sub(r'^  \(segment .*\n','',file.read_text(),count=1,flags=re.MULTILINE)
        else:
            file=folder/'input-card.kicad_sch'
            if name=='mismatch':damaged=file.read_text().replace('(label "A_IN"','(label "SHIFTED"')
            else:damaged=re.sub(r'^  \(wire .*\n','',file.read_text(),count=1,flags=re.MULTILINE)
        require(damaged!=file.read_text(),'No damage injected')
        file.write_text(damaged)
        (folder/(kind+'.json')).rename(folder/('baseline-'+kind+'.json'))
        execute(folder,*schema[kind])
        faults=report(raw(folder,kind+'.json'),kind)
        require(faults,'Native missed negative control '+name)
        evidence['controls'][name]=sorted(set(q['type'] for q in faults))
        print('Rejected',name,evidence['controls'][name],flush=True)
    require(len(evidence['checked'])==11 and len(evidence['controls'])==4,'Missing native cases')
    text=json.dumps(evidence,indent=2)+'\n'
    (dest/'results.json').write_text(text)
    if record:(here/'data'/'kicad.json').write_text(text)
    print('Native KiCad',version,'passed 11 passive designs and rejected 4 deliberate changes.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('suite',type=Path)
    p.add_argument('dest',type=Path)
    p.add_argument('--record',action='store_true')
    args=p.parse_args()
    run(args.suite,args.dest,args.record)
