"""Offline layout experiment. No device I/O, manufacturing order or power permit."""
from pathlib import Path
import argparse
from collections import Counter,defaultdict
import re
import csv
import hashlib
import itertools
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

base=Path(__file__).resolve().parent
root=base.parents[1]
legacy=root/'revd'/'hardware'
sys.path.insert(0,str(legacy))
import boards,route,export,inspect_cam
sys.path.insert(0,str(root/'revf/checks'))
from kicad import get_cli
import xml.etree.ElementTree as ET
from schematic import add_sheet

# Same connector and passive locations as D. Each symbol reference must
# include a numerical suffix so a native reload never requires annotation.
aliases={'RJA':'RJ1','RJB':'RJ2','JC':'JC1','JS':'JS1','RE':'RE1','CB':'CB1'}
import inspect_lead
if not __debug__:raise RuntimeError('Use normal Python mode for the layer checks.')


def need(value,reason):
    if not value:raise ValueError(reason)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def candidate():
    b=boards.receiver()
    b.name='lead'
    for part in b.pads+b.parts:part['ref']=aliases.get(part['ref'],part['ref'])
    # Each package has two inverting nodes in each row (SOIC pins 2, 6, 9 and 13).
    for j in range(3):
        group=[p for p in b.pads if p['ref']=='U'+str(j+1)]
        for pin in (2,6,9,13):
            p=group[pin-1]
            k=int(p['net'][3:])
            need(p['net']=='BUF'+str(k),'Unknown feedback net')
            p['net']='FB'+str(k)
            sx=-1 if pin in (2,13) else 1
            sy=1 if pin in (2,6) else -1
            mid=48+64*j
            for u,label,value,outer,inner in [
                    (18,'RF','100R 1%','BUF','FB'),(23,'RG','3.30k 1%','LC','FB'),
                    (28,'CF','3.3n C0G 5%','LC','G')]:
                nets=[outer+str(k),inner+str(k) if inner!='G' else inner]
                if sy>0:nets.reverse()
                b.chip(label+str(k),mid+sx*u,65+sy*8,nets,value,True)
    return b


def topology(data):
    cells={(p['ref'],p['pin']):p['net'] for p in data['pads']}
    need(len(cells)==len(data['pads']),'Duplicate pad')
    prior=json.loads((legacy/'scope/design.json').read_text())
    changed=[]
    for p in prior['pads']:
        net=cells[aliases.get(p['ref'],p['ref']),p['pin']]
        if net!=p['net']:
            need(p['ref'] in ['U1','U2','U3'] and p['pin'] in (2,6,9,13),'Changed protection, selector or interface')
            changed.append(p['net'])
    need(len(changed)==len(set(changed))==12,'Expected one change on each channel')
    need(len(cells)==len(prior['pads'])+72,'Different pad count')
    need(data['w']==240 and data['h']==182 and data['holes']==prior['holes'],'Mechanical interface')
    for j in range(3):
        u='U'+str(j+1)
        for channel,(out,minus,plus) in enumerate([(14,13,12),(1,2,3),(7,6,5),(8,9,10)]):
            k=str(4*j+channel+1)
            need([cells[u,p] for p in [out,minus,plus]]==['BUF'+k,'FB'+k,'IN'+k],'Amplifier polarity')
            for ref,nets in [('RF',{'BUF'+k,'FB'+k}),('RG',{'LC'+k,'FB'+k}),('CF',{'LC'+k,'G'}),
                             ('RI',{'T'+k,'IN'+k}),('RO',{'BUF'+k,'P'+k})]:
                need({cells[ref+k,p] for p in (1,2)}==nets,'Feedback or protection '+ref+k)
            need([cells['D'+k,p] for p in (1,2,3)]==['G','V','IN'+k],'Steering pair')
    # A guard and selector see only the intended terminals.
    expected=Counter({('FB'+str(i)):3 for i in range(1,13)})
    need(Counter(k for k in cells.values() if k.startswith('FB'))==expected,'Coupled feedback')
    return len(cells)


def distances(data):
    lengths=defaultdict(float)
    vias=Counter(n for n,_,_ in data['vias'])
    for n,f,x,y,a,b in data['tracks']:lengths[n]+=data['pitch']*math.hypot(x-a,y-b)
    return [{'strip':i,'input_mm':round(lengths['IN'+str(i)]+lengths['T'+str(i)],4),
             'feedback_mm':round(lengths['FB'+str(i)],4),'feedback_vias':vias['FB'+str(i)],
             'buffer_output_mm':round(lengths['BUF'+str(i)],4)} for i in range(1,13)]


def compile_router(dest):
    # Keep the older D source reproducible. Use 0.20 mm clearance when
    # placing both tracks and vias. The old D router used 0.15 and 0.16.
    source=(legacy/'router.cpp').read_text()
    for a,b in [('.08+.150','.10+.200'),('.325+.15-','.325+.20-'),('.16,.16,true','.20,.20,true')]:
        need(source.count(a)==1,'D router changed')
        source=source.replace(a,b)
    path=dest/'receiver.cpp'
    path.write_text(source)
    exe=dest/'router'
    subprocess.run(['c++','-std=c++17','-O2',str(path),'-o',str(exe)],check=True)
    return exe


def libraries(out):
    """Reference-independent library variants for each distinct land pattern."""
    pcb=out/'lead.kicad_pcb'
    blocks=pcb.read_text().split('\n (footprint "BenchGuide:')
    need(len(blocks)==113,'Changed component or bracket count')
    results=[blocks[0]]
    variants={}
    subdir=out/'Ohmkind.pretty'
    subdir.mkdir()
    for block in blocks[1:]:
        footprint=block.split('"',1)[0]
        if footprint=='Mount':
            body=block.partition('\n')[0].rstrip()[:-1]
        else:body=block.split('\n )',1)[0]
        basis=body.split('"',1)[1]
        basis=re.sub(r' \(uuid [a-f0-9-]+\)','',basis)
        basis=re.sub(r' \(net \d+ "[^"]+"\)','',basis)
        basis=re.sub(r' \(at [\d.]+ [\d.]+\)','',basis,count=1)
        basis=re.sub(r'property "Reference" "[^"]+"','property "Reference" "REF**"',basis)
        basis=re.sub(r'property "Value" "[^"]+"','property "Value" "LAND"',basis)
        key=(footprint,basis)
        if key not in variants:
            variants[key]=footprint+'_'+str(1+sum(k[0]==footprint for k in variants))
            label=variants[key]
            package='(footprint "'+label+'" (version 20240108) (generator "Ohmkind")'+basis.replace('"LAND"','"'+label+'"')+'\n)\n'
            (subdir/(label+'.kicad_mod')).write_text(package)
        results.append(' (footprint "Ohmkind:'+variants[key]+block[len(footprint):])
    pcb.write_text('\n'.join(results))
    table='(fp_lib_table\n (version 7)\n (lib (name "Ohmkind")(type "KiCad")(uri "$'+'{KIPRJMOD}/Ohmkind.pretty")(options "")(descr "Receiver prototype land patterns"))\n)\n'
    (out/'fp-lib-table').write_text(table)
    project={'meta':{'filename':'lead.kicad_pro','version':1},'net_settings':{'classes':[{'name':'Default','clearance':.2,'track_width':.2}],'meta':{'version':3}}}
    (out/'lead.kicad_pro').write_text(json.dumps(project,indent=2)+'\n')
    return len(variants)


def widen(target):
    # All tracks are already routed at the new width using compile_router().
    # Update the path apertures, board exchange and placement drawing together.
    out=target/'lead'
    for suffix in ['GTL','GBL']:
        p=out/('lead.'+suffix)
        text=p.read_text()
        need(text.count('C,0.16*%')==1,'Trace aperture missing')
        p.write_text(text.replace('C,0.16*%','C,0.2*%'))
    pcb=out/'lead.kicad_pcb'
    pcb.write_text(pcb.read_text().replace('(width 0.16)','(width 0.2)'))
    art=out/'placement.svg'
    art.write_text(art.read_text().replace('stroke-width=".51"','stroke-width=".63"'))
    archive=target/'lead-cam.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for path in sorted(out.iterdir()):
            if path.suffix.startswith('.G') or path.suffix=='.drl':
                info=zipfile.ZipInfo(path.name,(2026,12,26,0,0,0))
                z.writestr(info,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
    return libraries(out)


def cost(out):
    with (legacy/'bom.csv').open(newline='') as f:
        prior=list(csv.reader(f))
    old=[line for line in prior[1:] if line[0]=='scope']
    for line in old:line[1]=' '.join(aliases.get(n,n) for n in line[1].split())
    new=[]
    for prefix,label,cents in [('RF','100R 1%',4),('RG','3.30k 1%',4),('CF','3.3n C0G 5%',12)]:
        new.append(['lead',' '.join(prefix+str(i) for i in range(1,13)),label,12,f'{cents/100:.2f}',f'{12*cents/100:.2f}','engineering allowance'])
    with (out/'receiver-bom.csv').open('w',newline='') as f:
        csv.writer(f).writerows([prior[0]]+[['lead']+line[1:] for line in old]+new)
    extra=round(sum(float(r[5]) for r in new),2)
    existing=round(sum(float(r[5]) for r in old),2)
    need(extra<=4 and existing==32.14,(extra,existing))
    return {'increment_usd':extra,'receiver_usd':round(existing+extra,2),'with_guide_usd':round(39.66+existing+extra,2),
            'engineering_set_usd':round(316.95+extra,2),'quote':False}


def verify_xml(xml,design):
    # Compare the physical pad partition, not the order of KiCad's net codes.
    expected={(p['ref'],str(p['pin'])):p['net'] for p in design['pads']}
    schema=ET.fromstring(xml)
    values={p['ref']:p['value'] for p in design['components']}
    actual={row.attrib['ref']:row.findtext('value') for row in schema.findall('components/comp')}
    need(values==actual,'Receiver BOM and native schematic values disagree.')
    found={}
    pins={}
    free=0
    for net in schema.findall('nets/net'):
        label=net.attrib['name']
        rows=net.findall('node')
        for node in rows:
            key=node.attrib['ref'],node.attrib['pin']
            name=expected[key]
            need(key not in pins,key)
            pins[key]=label
            if name.startswith('NC'):
                need(len(rows)==1 and label.startswith('unconnected-(') and 'no_connect' in node.attrib['pintype'],'Unexpected spare '+name)
                free+=1
            else:need(label=='/'+name,('Pin mismatch',key,name,label))
            need(found.setdefault(name,label)==label,'Split net '+name)
    need(set(pins)==set(expected) and free==20 and len(set(found.values()))==len(found)==107,'Missing pads or merged nets')
    return {'terminals':len(pins),'unused':free,'nets':len(found),'values':len(values)}


def native_ready(target):
    from kicad import visible_wires
    pcbname='lead.kicad_pcb';schname='lead.kicad_sch'
    retained=target
    with tempfile.TemporaryDirectory(prefix='ohm-receiver-cad-') as work:
        tmp=Path(work).resolve()
        folder=tmp/'lead'
        shutil.copytree(target/'lead',folder)
        cli=get_cli()
        env={**os.environ,'KICAD_CONFIG_HOME':str(tmp/'config'),'XDG_CACHE_HOME':str(tmp/'cache')}
        if Path('/System/Library/Fonts').exists():
            fontfile=tmp/'fonts.conf'
            fontfile.write_text('<fontconfig><dir>/System/Library/Fonts</dir><cachedir>'+str(tmp/'cache')+'</cachedir></fontconfig>')
            env['FONTCONFIG_FILE']=str(fontfile)
        def command(*args):
            res=subprocess.run(cli+list(args),cwd=folder,env=env,capture_output=True,text=True,timeout=420)
            need(res.returncode==0,(args,res.stderr[-390:],res.stdout[-390:]))
            need('warning' not in (res.stdout+res.stderr).lower() and not res.stderr.strip(),(args,res.stderr[-450:],res.stdout[-450:]))
            return res.stdout.strip()
        def read(name):
            file=folder/name
            data=file.read_text()
            for old in [str(folder),str(tmp)]:data=data.replace(old,'.')
            need('/Users/' not in data and '/private/var/' not in data,'Path in native result')
            return data
        def record(kind,name):
            if kind=='erc':command('sch','erc','--format','json','-o',name,schname)
            else:command('pcb','drc','--schematic-parity','--all-track-errors','--format','json','-o',name,pcbname)
            report=json.loads(read(name))
            need({'warning','error'}<=set(report['included_severities']),'Incomplete correction check')
            issues=report['sheets'][0]['violations'] if kind=='erc' else report['violations']+report['unconnected_items']+report['schematic_parity']
            print(kind,name,len(issues),Counter(q['type'] for q in issues),flush=True)
            report.pop('date',None)
            (retained/name).write_text(json.dumps(report,indent=2)+'\n')
            return issues
        version=command('version')
        for k in ['erc','drc']:
            issues=record(k,k+'.json')
            need(not issues,issues[:3])
        command('sch','export','netlist','--format','kicadxml','-o','nets.xml',schname)
        xml=read('nets.xml')
        mapping=verify_xml(xml,json.loads(read('design.json')))
        (retained/'nets.xml').write_text(xml)
        command('sch','export','svg','--exclude-drawing-sheet','-o','plot',schname)
        graph=read('plot/lead.svg')
        wires=visible_wires(graph,read(schname))
        (retained/'schematic.svg').write_text(graph)
        print('Verified against netlist and plot.',mapping,wires,flush=True)
        board=folder/pcbname
        original=board.read_text()
        damaged=original.replace('(width 0.2)','(width 0.08)',1)
        damaged=damaged.replace('(property "Value" "4.7k 1%"','(property "Value" "470k 1%"',1)
        need('470k 1%' in damaged and '(width 0.08)' in damaged,'No width and value controls')
        board.write_text(damaged)
        caught=record('drc','negative.json')
        need(any(q['type']=='track_width' for q in caught),'Narrow trace missed')
        need(any('470k' in str(q) for q in caught),'Changed guard resistor missed')
        return dict(version=version,erc=0,violations=0,unconnected=0,parity=0,schematic_parity=True,
                    board_sha256=digest(target/'lead'/pcbname),sheet_sha256=digest(target/'lead'/schname),
                    injected_width_error_found=True,value_mismatch_found=True,plotted_segments=wires,**mapping)


def run(target,solver):
    target=target.resolve()
    target.mkdir(exist_ok=False,parents=True)
    route.here=export.root=inspect_lead.ROOT=target
    if (base/'lead.order').exists():shutil.copyfile(base/'lead.order',target/'lead.order')
    route.build(candidate(),solver)
    export.run('lead')
    out=target/'lead'
    data=json.loads((out/'design.json').read_text())
    topology(data)
    n=widen(target)
    add_sheet(out)
    status=inspect_lead.inspect('lead')
    status.update(library_land_patterns=n,budget=cost(target))
    status['strips']=distances(data)
    print('CAM and pin readback',status,flush=True)
    return status



def validate_exchange(target):
    # Reopen the actual manufacturing layers and prove the pad partition.
    # Corrupt all emitted traces of FB1 and ensure the reader catches the gap.
    inspect_lead.ROOT=target
    result=inspect_lead.inspect('lead')
    data=json.loads((target/'lead/design.json').read_text())
    topology(data)
    parts={x['ref']:x['value'] for x in data['components']}
    need(len(parts)==108,(len(parts),'unexpected component count'))
    for k in range(1,13):
        for pre,v in [('RI','4.7k 1%'),('D','BAV199'),('RF','100R 1%'),('RG','3.30k 1%'),('CF','3.3n C0G 5%'),('RO','330R')]:
            need(parts[pre+str(k)]==v,pre+str(k))
    with zipfile.ZipFile(target/'lead-cam.zip') as z:
        members={n:z.read(n) for n in z.namelist()}
    need(len(members)==9 and all((target/'lead'/n).read_bytes()==b for n,b in members.items()),'Package differs from staged manufacturing layers')
    with tempfile.TemporaryDirectory(prefix='receiver-open-') as tmp:
        variant=Path(tmp)
        shutil.copytree(target/'lead',variant/'lead')
        bad=members.copy()
        paths=[p for p in data['tracks'] if p[0]=='FB1']
        need(paths,'No feedback copper')
        def point(x,y):return 'X%09dY%09d'%(round(x*.3175e6),round((182-y)*.3175e6))
        for _,layer,x,y,u,v in paths:
            code='lead.GBL' if layer else 'lead.GTL'
            path=(point(x,y)+'D02*\n'+point(u,v)+'D01*\n').encode()
            need(bad[code].count(path)==1,'Cannot isolate feedback segment')
            bad[code]=bad[code].replace(path,b'')
        with zipfile.ZipFile(variant/'lead-cam.zip','x') as z:
            for n,b in bad.items():z.writestr(n,b)
        inspect_lead.ROOT=variant
        try:inspect_lead.inspect('lead')
        except AssertionError as error:
            need('open' in str(error) and 'FB1' in str(error),('Unexpected failure',str(error)))
        else:raise ValueError('Missed a feedback open')
        finally:inspect_lead.ROOT=target
    return {'broken_feedback_refused':True,'severed_tracks':len(paths),'readback':result}


def check_saved(folder):
    status=json.loads((folder/'record.json').read_text())
    report=json.loads((folder/'drc.json').read_text())
    need('error' in report['included_severities'] and 'warning' in report['included_severities'],'Coverage missing')
    need(not report['violations'] and not report['unconnected_items'],'Stored board report has findings')
    need(digest(folder/'lead/lead.kicad_pcb')==status['cad']['board_sha256'],'Board changed since the KiCad run')
    need(status['cad']['injected_width_error_found'] and status['cad']['value_mismatch_found'] and status['cad']['schematic_parity'],'Check scope')
    need(status['files']=={p.relative_to(folder).as_posix():digest(p) for p in files(folder)},'Release files drifted')
    need(digest(folder/'lead/lead.kicad_sch')==status['cad']['sheet_sha256'],'Schematic changed since the KiCad run')
    native=verify_xml((folder/'nets.xml').read_text(),json.loads((folder/'lead/design.json').read_text()))
    need(all(status['cad'][k]==v for k,v in native.items()),'Netlist and report disagree')
    need(not json.loads((folder/'erc.json').read_text())['sheets'][0]['violations'] and not report['schematic_parity'],'Unresolved findings')
    check=validate_exchange(folder)
    need(json.loads(json.dumps(check))==status['exchange'],'Earlier board exchange disagrees')
    print('Receiver draft read back. Protected paths, local parts, CAM geometry, broken feedback refusal and KiCad bindings agree.')


def files(root):
    return sorted(p for p in root.rglob('*') if p.is_file() and p.name!='record.json' and p.name!='.DS_Store' and not p.name.startswith('.env'))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('--router',type=Path)
    p.add_argument('--check',action='store_true',help='Read an existing candidate without changing it.')
    opt=p.parse_args()
    if opt.check:
        check_saved(opt.folder.resolve())
        raise SystemExit(0)
    with tempfile.TemporaryDirectory(prefix='lead-model-') as scratch:
        exe=opt.router.resolve() if opt.router else compile_router(Path(scratch))
        result=run(opt.folder,exe)
        result["exchange"]=validate_exchange(opt.folder.resolve())
        result["cad"]=native_ready(opt.folder.resolve())
        result["files"]={p.relative_to(opt.folder).as_posix():digest(p) for p in files(opt.folder)}
        (opt.folder/'record.json').write_text(json.dumps(result,indent=2)+'\n')
        check_saved(opt.folder.resolve())
