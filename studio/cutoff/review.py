"""Two independent, normally unpopulated optical paths for engineering review.

This program only generates and checks files. There is no firmware, supply,
drive command or device API in this design. Do not assemble or energize it.
"""
from pathlib import Path
import argparse
import csv
import hashlib
import io
import itertools
import json
import math
import os
import subprocess
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
D = ROOT / 'revd' / 'hardware'
ARCHIVE = HERE / 'split-review.zip'
sys.path.insert(0, str(D))
from boards import Board, P
import inspect_cam
import silk

NAME = 'split'
WARNING = """BenchGuide · split cutoff review · disconnected
Engineering draft only. No mains. Do not fabricate, populate or energize.
Both control gaps JA and JB remain unfitted. The issued cutoff J2 stays open.
No guide, instrument, source or supervised permit chain is connected.
Only the two switch paths and two series resistors are modeled. No active
discharge, verification of opening, safety timer or independent monitor is
part of this coupon. Read studio/cutoff/README.md before reviewing the files.
"""
def need(condition, message):
    if not condition:
        raise ValueError(message)


def write_csv(path, records):
    with path.open('x', newline='', encoding='utf-8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(records[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)


def layout():
    # Same outline and plated socket grid as the historical Rev D card.
    # An independent dry gap breaks each input loop. No shared supply,
    # return, driver or reference copper connects the two control domains.
    b = Board(NAME)
    b.line('PA', 22, 62, 'A_DRIVE A_RETURN', 'Captive solder pads', dx=0, dy=8)
    b.line('JA', 36, 62, 'A_DRIVE A_LINK', 'Open interlock gap DNP')
    b.chip('RA1', 57, 62, 'A_LINK A_HALF', '150R 1%')
    b.chip('RA2', 74, 62, 'A_HALF A_LED', '150R 1%')
    b.add('K1', 'AQY212EH', 'DIP-4', 'A_LED A_RETURN MID TOP',
          [(92,62), (92,70), (116,70), (116,62)], (1.65,1.65), .9)
    b.line('PB', 218, 120, 'B_DRIVE B_RETURN', 'Captive solder pads', dx=0, dy=-8)
    b.line('JB', 204, 120, 'B_DRIVE B_LINK', 'Open interlock gap DNP', dx=-8)
    b.chip('RB1', 183, 120, 'B_HALF B_LINK', '150R 1%')
    b.chip('RB2', 166, 120, 'B_LED B_HALF', '150R 1%')
    b.add('K2', 'AQY212EH', 'DIP-4', 'B_LED B_RETURN MID LOW',
          [(148,120), (148,112), (124,112), (124,120)], (1.65,1.65), .9, 180)
    b.line('P1', 116, 26, 'SRC', 'Captive solder pads')
    b.chip('R10', 116, 43, 'SRC TOP', '470R 1%', True)
    b.chip('R11', 124, 139, 'LOW LIMITED', '470R 1%', True)
    b.line('P2', 124, 156, 'LIMITED', 'Captive solder pads')
    # Explicit Manhattan routing keeps the three regions separate on both
    # faces. All tracks are on the component side. Via count should stay zero.
    tracks = []
    groups = {}
    for p in b.pads:
        groups.setdefault(p['net'], []).append((p['x'],p['y']))
    for net, terminals in sorted(groups.items()):
        need(len(terminals)==2, 'Branch in '+net)
        a, z = terminals
        steps = [a, (116,91), (124,91), z] if net=='MID' else [a,z]
        for p, q in zip(steps,steps[1:]):
            x,y = p
            dx,dy = q[0]-x,q[1]-y
            need((dx==0) != (dy==0), 'Route geometry')
            dx,dy = (dx>0)-(dx<0), (dy>0)-(dy<0)
            while (x,y) != q:
                tracks.append([net,0,x,y,x+dx,y+dy])
                x,y = x+dx,y+dy
    return dict(name=NAME,pitch=P,w=b.w,h=b.h,components=b.parts,
                pads=b.pads,holes=b.mounts,vias=[],tracks=tracks)


def marks(board, aperture):
    items = [(t,xy) for t,xy in silk.make(board,aperture) if len(xy)==2]
    for text,x,y in [('BG   SPLIT   PROTO',66,7),('DO NOT FIT',32,47),
                     ('DO NOT FIT',149,133),('A',11,62),('B',226,114),
                     ('SRC',125,23),('DUT',93,153),('KEEP OPEN',88,168)]:
        items.extend((aperture(.18),p) for p in silk.lettering(text,x,y))
    return items


def costs(parts):
    with (D/'bom.csv').open(newline='') as f:
        prices = {row['part']:round(float(row['unit_USD'])*100)
                  for row in csv.DictReader(f) if row['stage']=='cutoff'}
    parts = [*parts, {'ref':'PCB','value':'FR4 2-layer 1.6 mm, 76.2 × 57.785 mm'}]
    rows=[]
    for part in sorted({p['value'] for p in parts}):
        refs = [p['ref'] for p in parts if p['value']==part]
        price = prices['470R 1%' if part=='150R 1%' else part]
        basis = 'Rev D 0603 1% allowance' if part=='150R 1%' else 'Rev D cutoff estimate'
        rows.append(dict(refs=' '.join(refs),part=part,qty=len(refs),
                         unit_cents=price,subtotal_cents=price*len(refs),basis=basis))
    return rows


def template(directory, name, replacements):
    import importlib.util
    source=(D/(name+'.py')).read_text()
    for before,after in replacements:
        need(source.count(before)==1,'Recheck inherited CAM contract')
        source=source.replace(before,after)
    temporary=directory/(name+'.py')
    with temporary.open('x') as fp:
        fp.write(source)
    spec=importlib.util.spec_from_file_location('bg_'+name,temporary)
    out=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(out)
    return out


def library(folder):
    """Bundle each drawn footprint locally. These are review land patterns."""
    import re
    name=NAME+'.kicad_pcb'
    pcb=folder/name
    original=pcb.read_text()
    need(original.count('(width 0.25)')==original.count('(segment '),'Unexpected track width')
    chunks=original.split(' (footprint "BenchGuide:')
    pieces=[chunks[0]]
    footprints=folder/'BenchGuide.pretty'
    footprints.mkdir()
    for i,chunk in enumerate(chunks[1:],1):
        # The legacy exchange board has no installed footprint library.
        # Each deterministic part-specific entry keeps its drawn orientation.
        label='Review_'+str(i)
        item=' (footprint "BenchGuide:'+label+'"'+chunk.split('"',1)[1]
        pieces.append(item)
        depth=0
        for j,s in enumerate(item):
            if s=='(':depth+=1
            if s==')':
                depth-=1
                if depth==0:break
        block=item[:j+1].strip()
        pads=re.findall(r'\(pad "[^"]*" (?:np_thru_hole|smd|thru_hole) [^\\\n]*',block)
        need(len(pads)>0,'Missing pattern '+label)
        # Use the board pads minus the net and per-placement identifiers.
        pp=[]
        for row in pads:
            end=row.find(' (uuid ')
            need(end>0,'Unexpected pad representation')
            val=re.sub(r' \(net \d+ "[^"]+"\)','',row[:end])
            pp.append(val+')')
        pattern='(footprint "'+label+'" (version 20240108) (generator "BenchGuide") (layer "F.Cu")\n ' + '\n '.join(pp)+'\n)\n'
        (footprints/(label+'.kicad_mod')).write_text(pattern)
    need(len(pieces)==19,'Unexpected footprint count')
    pcb.write_text(''.join(pieces))
    (folder/'fp-lib-table').write_text('(fp_lib_table (version 7)\n (lib (name "BenchGuide")(type "KiCad")(uri "$'+'{KIPRJMOD}/BenchGuide.pretty")(options "")(descr "BenchGuide review patterns")))\n')
    (folder/(NAME+'.kicad_pro')).write_text('{}\n')


def build(path):
    board = layout()
    folder = path/NAME
    folder.mkdir()
    (path/'HOLD.txt').write_text(WARNING, encoding='utf-8')
    (folder/'design.json').write_text(json.dumps(board,separators=(',',':'))+'\n')
    write_csv(folder/'parts.csv',board['components'])
    write_csv(folder/'pins.csv',[
        dict(ref=p['ref'],pad=p['pin'],net=p['net'],x_mm=round(p['x']*P,5),
             y_mm=round(p['y']*P,5),width=p['w'],height=p['h'],drill_mm=p['drill'])
        for p in board['pads']])
    write_csv(path/'estimate-usd.csv',costs(board['components']))
    # Only the dated exporter and CAM reader are input templates. Build
    # private copies under this temporary directory. Their original 0.16
    # mm setting is below the native CAD default. Use the same wider rule for both the geometry and the reader.
    emitter = template(path,'export',[
        ('ap(.16),(x,y,a,b)','ap(.25),(x,y,a,b)'),
        ('(width 0.16)','(width 0.25)'),
        ('stroke-width=".51"','stroke-width=".79"')])
    reader = template(path,'inspect_cam',[
        ("tool==('C',.16,.16)","tool==('C',.25,.25)")])
    emitter.make=marks
    emitter.run(NAME)
    readback=reader.inspect(NAME)
    library(folder)
    return board, readback

# The reader starts with connector and package pin numbers. This is a
# second description of the circuit, independent of the generator's nets.
WIRING = [
    'PA.1 JA.1', 'JA.2 RA1.1', 'RA1.2 RA2.1', 'RA2.2 K1.1', 'K1.2 PA.2',
    'PB.1 JB.1', 'JB.2 RB1.2', 'RB1.1 RB2.2', 'RB2.1 K2.1', 'K2.2 PB.2',
    'P1.1 R10.1', 'R10.2 K1.4', 'K1.3 K2.3', 'K2.4 R11.1', 'R11.2 P2.1'
]


def electrical(assign):
    expected = {p for pair in WIRING for p in pair.split()}
    need(set(assign)==expected, 'Terminal set changed')
    used = set()
    for pair in WIRING:
        a,b = pair.split()
        need(assign[a]==assign[b], 'Incorrect terminal pair '+pair)
        need(assign[a] not in used, 'Merged nets')
        used.add(assign[a])
    return len(used)


def screen(path):
    pins = list(csv.DictReader((path/NAME/'pins.csv').read_text().splitlines()))
    assign = {p['ref']+'.'+p['pad']:p['net'] for p in pins}
    nets = electrical(assign)
    # Break every two-terminal connection in turn. Also bridge every pair
    # of distinct connections. Neither type may satisfy the pin oracle.
    rejected = 0
    for pair in WIRING:
        damaged = {**assign,pair.split()[0]:'open'}
        try:
            electrical(damaged)
        except ValueError:
            rejected += 1
    for a,b in itertools.combinations(sorted(set(assign.values())),2):
        try:
            electrical({k:a if v==b else v for k,v in assign.items()})
        except ValueError:
            rejected += 1
    need(rejected==nets+nets*(nets-1)//2, 'Undetected net mutation')
    with zipfile.ZipFile(path/(NAME+'-cam.zip')) as z:
        layer=lambda s:list(inspect_cam.layer(z.read(NAME+'.'+s).decode()))
        legend=layer('GTO')
        pads=layer('GTS')
        marks=sum(len(pos)==2 for _,pos in legend)
        need(marks==2,'Missing switch marks')
        gap=100
        for pen,pos in legend:
            x,y=pos[:2]
            a,b=pos[-2:]
            for shape,(u,v) in pads:
                for k in range(11):
                    dx=abs(x+(a-x)*k/10-u)*P
                    dy=abs(y+(b-y)*k/10-v)*P
                    distance=(math.hypot(dx,dy)-shape[1]/2 if shape[0]=='C'
                              else math.hypot(max(0,dx-shape[1]/2),max(0,dy-shape[2]/2)))
                    gap=min(gap,distance-pen[1]/2)
        need(gap>=.17,'Marks overlap mask')
        # Verify top and bottom copper never cross the two guard bands.
        # X coordinates are in 0.3175 mm steps from the left edge.
        # Control pins end at x=92 and start again at x=148.
        guard=100.
        for face in ['GTL','GBL']:
            for tool,pts in layer(face):
                a,b=sorted([pts[0],pts[-2]])
                for line in [104,136]:
                    guard=min(guard,max(a-line,line-b,0)*P-tool[1]/2)
        need(guard>2.9,'Copper entered a separation band')
    return dict(mutationRejections=rejected, gaps=['JA','JB'], marks=marks,
                sampledMaskMarginMm=round(gap,4),centerlineMarginMm=round(guard,4))


def single_path(conditions):
    # Ignore leakage only for this ideal, Boolean cut-set calculation.
    # The fault envelope below explicitly reintroduces finite leakage.
    faults=set(conditions)
    def closed(i):
        return ('weld'+i in faults or 'demand'+i in faults or 'bothDemand' in faults)
    return 'bypass' in faults or (closed('A') and closed('B'))


def study():
    names=['weldA','demandA','weldB','demandB','bothDemand','bypass']
    rows=[]
    for flags in itertools.product((False,True),repeat=len(names)):
        faults=[n for n,f in zip(names,flags) if f]
        path=single_path(faults)
        minimal=path and not any(single_path([k for k in faults if k!=n]) for n in faults)
        rows.append(dict(faults=' '.join(faults),conducts=int(path),minimal=int(minimal)))
    cuts=sorted(r['faults'] for r in rows if r['minimal'])
    need(cuts==sorted(['weldA weldB','weldA demandB','demandA weldB','demandA demandB',
                        'bothDemand','bypass']), 'Cut sets changed')
    # A fault involving a conductor between endpoints defeats this graph.
    # No single resistor may be the only limiting element in the modeled
    # series branch. A double short leaves current unbounded by the model.
    branches=[]
    for a,b in itertools.product(('present','short','open'),repeat=2):
        n=(a=='present')+(b=='present')
        ma=0. if 'open' in (a,b) else round(2000/(470*.99*n),6) if n else None
        if [a,b].count('present')>0:
            need(ma<5,'Excess modeled series current')
        branches.append(dict(R10=a,R11=b,shortCircuitMa=ma))
    # Two 150 ohm resistors per optical input. Deliberately optimistic:
    # no output droop. A single shorted member also needs a power check.
    vmax,vmin=3.3*1.05,3.3*.95
    driver=dict(assumedSupplyV=3.3,minimumLedMa=round((vmin-1.5)*1000/(300*1.01),5),
                maximumLedMaAtZeroVf=round(vmax*1000/(300*.99),5),
                singleShortMaAtZeroVf=round(vmax*1000/(150*.99),5),
                singleShortResistorMwAtZeroVf=round(1000*vmax**2/(150*.99),5))
    need(driver['minimumLedMa']>5 and driver['singleShortMaAtZeroVf']<30,'Revisit input range')
    return rows,dict(minimalPaths=cuts,resistorCases=branches,driver=driver)


def envelope():
    # Leakage injection after the cutoff. A conservative 1 uA scenario
    # never divides the component limit by the number of series parts.
    # These independent RC loads are illustrative, not measured circuits.
    cases=[]
    for r,nf,na,initial in itertools.product([4700,10000,68000,100000,1_000_000],
                                            [100,1000,10000],[0,10,100,1000],[0,2]):
        final=r*na*1e-9
        decay=r*nf*1e-9
        def volts(ms):
            return final+(initial-final)*math.exp(-ms*.001/decay)
        safe_floor=na*r<10_000_000
        cross=(0 if initial==0 else 1000*decay*math.log((initial-final)/(.01-final))) if safe_floor else None
        row=dict(ohms=r,nF=nf,nA=na,initialV=initial,asymptoteMv=round(1000*final,6),
                 at50msMv=round(1000*volts(50),6),at405msMv=round(1000*volts(405),6),
                 boundaryMs=None if cross is None else round(cross,6),strictFloorPossible=int(safe_floor))
        cases.append(row)
    return cases

def leakage_deck(cases):
    # Each node is independent. An ideal current source models a sustained
    # fault or leakage scenario, not a manufacturer's leakage waveform.
    lines=['BenchGuide disconnected review. Mathematical loads only.']
    for i,c in enumerate(cases):
        lines.extend([f"I{i} 0 n{i} {c['nA']}n",
                      f"R{i} n{i} 0 {c['ohms']}",
                      f"C{i} n{i} 0 {c['nF']}n ic={c['initialV']}"])
    lines.extend(['.options reltol=1e-7 abstol=1e-14 vntol=1e-9',
                  '.control','set noaskquit','set numdgt=13','set nobreakpage',
                  'tran 50u 410m 0 50u uic'])
    for i in range(len(cases)):
        for ms in [50,405]:
            lines.append(f'meas tran r{i}t{ms} find v(n{i}) at={ms}m')
    lines.append('echo BEGINPRECISION')
    for i in range(len(cases)):
        for ms in [50,405]:
            lines.append(f'print r{i}t{ms}')
    lines.extend(['quit','.endc','.end'])
    return '\n'.join(lines)+'\n'


def check_leakage(path):
    import re
    import shutil
    folder=str(path)
    command=['ngspice'] if shutil.which('ngspice') else ['stack+','native','ngspice']
    for name in ('.spiceinit','spinit'):
        (path/name).touch(exist_ok=False)
    env=dict(os.environ,HOME=folder,SPICE_SCRIPTS=folder,SPICE_LIB_DIR=folder,
             SPICE_USERHOME=folder,OMP_NUM_THREADS='1')
    run=subprocess.run([*command,'-n','-D','nospinit','-b',str(path/'leakage.cir')],
                       cwd=folder,stdin=subprocess.DEVNULL,env=env,capture_output=True,
                       text=True,timeout=900)
    need(run.returncode==0 and not re.search(r'error:|fatal:|aborted|failed!',run.stdout+run.stderr,re.I),
         'ngspice failed '+run.stderr[-280:])
    ordinary,split,precise=run.stdout.partition('BEGINPRECISION')
    need(split,'Missing measurement output')
    pattern=r'^\s*r(\d+)t(50|405)\s*=\s*([0-9.eE+-]+)'
    hits=re.findall(pattern,precise,re.M)
    displayed={(int(i),int(j)):float(v) for i,j,v in re.findall(pattern,ordinary,re.M)}
    values={(int(case),int(ms)):float(v) for case,ms,v in hits}
    cases=envelope()
    need(len(hits)==len(values)==2*len(cases),'Missing check points '+str(len(values)))
    errors=[abs(values[i,t]-c[f'at{t}msMv']*1e-3) for i,c in enumerate(cases) for t in (50,405)]
    need(all(math.isfinite(x) and x<=2e-6 for x in errors),'Transient disagreement '+str(max(errors)))
    need(values.keys()==displayed.keys(),'Missing ordinary measurement rows')
    records=[]
    for (i,t),v in sorted(values.items()):
        records.append(dict(case=i,ms=t,volts=v,displayed=displayed[i,t],
                            calculatedV=cases[i][f'at{t}msMv']*1e-3))
    with (path/'ngspice.json').open('x') as stream:
        json.dump(records,stream,separators=(',',':'))
    return dict(samples=len(errors),maxDifferenceV=max(errors),limitV=2e-6,
                maxDisplayRoundingV=max(abs(values[k]-displayed[k]) for k in values))


def native_cad(path):
    sys.path.insert(0,str(ROOT/'revf'/'checks'))
    from kicad import get_cli
    cli=get_cli()
    version=subprocess.check_output([*cli,'version'],cwd=path,text=True).strip()
    f=NAME+'/'+NAME+'.kicad_pcb'
    subprocess.run([*cli,'pcb','drc','--all-track-errors','--format','json','-o','report.json',f],
                   cwd=path,check=True,capture_output=True,text=True,timeout=1200)
    results=json.loads((path/'report.json').read_text())
    issues=results.get('violations',[])+results.get('unconnected_items',[])
    kinds={}
    for item in issues:
        key=(item['severity']+' '+item['type'])
        kinds[key]=kinds.get(key,0)+1
    errors=[e for e in issues if e['severity']=='error']
    need('unconnected_items' in results and 'violations' in results,'Unknown CAD report')
    need(not issues and not results['unconnected_items'],str(kinds)+' '+str(errors[:1])[:270])
    return dict(kicad=version,counts=kinds,errors=len(errors),schematicParity=False,factoryChecks=False)


def files(path):
    b,copper=build(path)
    eyes=screen(path)
    truth,plan=study()
    leakage=envelope()
    write_csv(path/'cut-sets.csv',truth)
    write_csv(path/'leakage.csv',leakage)
    (path/'leakage.cir').write_text(leakage_deck(leakage))
    plan.update(copper=copper,checks=eyes,faultCases=len(truth),leakageExamples=len(leakage),
                blockedFloors=sum(1-r['strictFloorPossible'] for r in leakage),
                estimateCents=sum(p['subtotal_cents'] for p in costs(b['components'])),
                hardwarePermit=False,physical=False,review='Unpopulated geometry only')
    (path/'results.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
    # Include one copy of the review layers. No external paths or timestamps.
    members=['HOLD.txt','results.json','leakage.cir','cut-sets.csv','leakage.csv','estimate-usd.csv',NAME+'-cam.zip']
    members.extend(NAME+'/'+f for f in ['parts.csv','pins.csv',NAME+'.kicad_pcb','placement.svg'])
    members.extend([NAME+'/fp-lib-table',NAME+'/'+NAME+'.kicad_pro'])
    members.extend(n.relative_to(path).as_posix() for n in sorted((path/NAME/'BenchGuide.pretty').glob('*.kicad_mod')))
    result={n:(path/n).read_bytes() for n in members}
    return result,plan


def payload(items):
    # File identity is over uncompressed members. Deflate can vary by
    # host. Expand the inner CAM package before comparing its contents.
    out=dict(items)
    name=NAME+'-cam.zip'
    with zipfile.ZipFile(io.BytesIO(out.pop(name))) as z:
        need(len(z.namelist())==len(set(z.namelist()))==9,'Unexpected CAM members')
        out.update({'cam/'+f:z.read(f) for f in z.namelist()})
    return out


def run(target=None,native=False,record=None,spice=False):
    need(__debug__,'Reference CAM checks require Python without -O')
    with tempfile.TemporaryDirectory(prefix='bg-guard-') as tmp:
        path=Path(tmp)
        members,plan=files(path)
        native_check=native_cad(path) if native else None
        comparison=check_leakage(path) if native or spice else None
        if record:
            need(native,'Recording needs a native comparison')
            with record.open('xb') as f:
                f.write((path/'ngspice.json').read_bytes()+b'\n')
        dest=target or ARCHIVE
        if target:
            with zipfile.ZipFile(dest,'x',zipfile.ZIP_DEFLATED) as z:
                for member,content in members.items():
                    zi=zipfile.ZipInfo(member,(2026,12,29,0,0,0))
                    z.writestr(zi,content,compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(dest) as check:
            need(len(check.namelist())==len(members) and set(check.namelist())==set(members),'Review files changed')
            saved=payload({n:check.read(n) for n in members})
        need(saved==payload(members),'Regenerated guard files differ from the archive')
        result=dict(faultCases=plan['faultCases'],rejected=plan['checks']['mutationRejections'],
                    copper=plan['copper'],guard=plan['checks']['centerlineMarginMm'],
                    datasets=plan['leakageExamples'],above=plan['blockedFloors'],
                    estimateCents=plan['estimateCents'],physical=False,hardwarePermit=False,
                    sha256=hashlib.sha256(dest.read_bytes()).hexdigest())
        if native_check:
            result['native']=native_check
        if comparison is not None:
            result['leakageComparison']=comparison
        return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,help='Create a new review-only ZIP. Existing files are refused.')
    parser.add_argument('--spice',action='store_true',help='Run the leakage simulation without the KiCad checks.')
    parser.add_argument('--native',action='store_true',help='Also check the generated PCB in KiCad CLI.')
    parser.add_argument('--record',type=Path,help='With --native, create a new JSON of all simulated measurements.')
    args=parser.parse_args()
    print(json.dumps(run(args.out,args.native,args.record,args.spice),separators=(',',':')))
