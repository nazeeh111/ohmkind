"""Run offline Ohmkind regressions without opening a port or device."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

base=Path(__file__).resolve().parents[1]
root=base.parent
data=base/'data'
py=[sys.executable,'-B']
bundles=['Ohmkind.html','Meet-Ohmkind.html','Ohmkind-Tour.html','Ohmkind-Lab.html','Ohmkind-Trace.html','BenchGuide-E.html','BenchGuide-D.html']


def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def need(ok,why):
    if not ok:raise ValueError(why)


def bundle():
    return {name:digest(root/name) for name in bundles}


def execute(args):
    receipts=[]
    logs=[]
    env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'}
    keep=['--record'] if args.record else []
    full=args.suite!='smoke'
    with tempfile.TemporaryDirectory(prefix='ohmkind-') as tmp:
        work=Path(tmp).resolve()
        target=args.views.resolve() if args.views else work/'checks'
        if target.exists():
            need(target.is_dir() and not any(target.iterdir()),'Use a new or empty folder for test files')
        target.mkdir(parents=True,exist_ok=True)

        def run(label,command,expected=0):
            print(label,flush=True)
            result=subprocess.run([str(x) for x in command],cwd=root,env=env,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
            message=result.stdout.strip()
            for original,alias in [(str(work),'<scratch>'),(tmp,'<scratch>'),(str(target),'<checks>'),(str(root),'<project>'),(sys.executable,'python3')]:
                message=message.replace(original,alias)
            message=re.sub(r'data:image/jpeg;base64,[A-Za-z0-9/+=]+','<embedded image>',message)
            logs.append(label+'\n'+message)
            if result.returncode!=expected:
                print(message[:1100],message[-350:] if len(message)>1100 else '',file=sys.stderr)
                raise SystemExit(result.returncode or 1)
            receipts.append(label)
            print(message[-142:],flush=True)
            return message

        def node(name,*args):return ['node','revf/checks/'+name+'.cjs',*args]
        if full:run('Build both pages from pinned inputs',[*py,'revf/build.py'])
        snapshot=bundle()
        run('Local routes and empty study',[*py,'revd/checks/handoff.py'])
        if full:
            run('Recreate the eight projects and three board variations',node('produce',target/'suite',*keep))
            run('Independent calculation, compiled C++ and board readback',[*py,'revf/checks/verify_engine.py',target/'suite',*keep])
            if args.native:
                run('Run local KiCad against newly generated files', [*py,'revf/checks/kicad.py',target/'suite',target/'native',*keep])
            run('Bind issued KiCad reports to 99 source files', [*py,'revf/checks/geometry.py',target/'suite'])
            run('Synthetic AD2 SDK capture and review', [*py,'reve/checks/sdk_pair.py'])
            paired=target/'paired.json'
            cmd=[*py,'-m','reve.receive']
            for state in ['before','after']:
                cmd+=['--pair','reve/data/'+state+'-inspection.json','reve/data/'+state+'-sdk.json']
            cmd+=['--out',paired]
            run('Convert two independently supplied AD2 examples',cmd)
            need(json.loads(paired.read_text())==json.loads((root/'reve/examples/receiver-project.json').read_text()),'Unexpected conversion')
            hold=digest(paired)
            run('Block receiver file reuse',cmd,2)
            need(digest(paired)==hold,'Receiver overwrote an old file')
        for name,description in [
            ('decisions','Threshold, timer and file checks'),('journeys','Device journeys and revisions'),
            ('records','Separate bench observations and repair reports'),('history','Three inspections, two edits and saved rechecks'),
            ('flow','Alternate placement, localization and recheck'),
            ('session','Reload a full shelf with two exact traces'),('teach','Enumerate example rules and check linked samples'),('cases','Recalculate each individual test'),('tools','CLI and stdio tools')]:
            if full or name not in ['cases','tools']:
                run(description,node(name,*keep))
        run('Filter shelf and independent half-power roots', [*py,'revf/checks/stock.py',*keep])
        run('Nodal probe audit and synthetic paired-reference trials', [*py,'revf/checks/probe.py',*keep])
        if full:
            run('Regenerate frequency and step study', [*py,'revf/receiver/lead.py',*keep])
            run('Linear SPICE circuit readback', [*py,'revf/receiver/netlist.py',*keep])
            run('Read back the receiver draft and reject a missing path', [*py,'revf/receiver/boards_lead.py','revf/receiver/draft','--check'])
        run('Compare receiver readings and copper against the app', [*py,'revf/receiver/ui_check.py',*keep])
        run('Short screen key controls',node('viewport',*keep))
        run('Reproduce the independent comparison worksheet',['node','revf/receiver/trace.cjs'])
        run('Comparison gestures, points and CSV',node('trace',*keep))
        if full:run('Read back raw ngspice outputs and repeat loaded checks',[*py,'revf/receiver/readback.py'])
        run('Workbook and live exercise routes', [*py,'revf/checks/labbook.py'])
        run('Guided simulation entry and exit',node('guide-mount'))
        if full:
            run('Independent exercise and control comparisons',node('guides',*keep))
            run('Compare diagnostic decisions before and after guides',[*py,'revf/study/replay.py',*keep])
        run('Original and changed sequences with independent replay', [*py,'revf/checks/experiment.py',*keep])
        if full:
            run('Two-dimensional layout coverage',node('short',target/'windows',*keep))
        modes=['experiment','general','welcome','controls','probe','records','stock','cases','design','drop','shelf','discovery','reduce'] if full else ['general','welcome','controls','experiment']
        for mode in modes:
            run('Simulated controls · '+mode,node('mount',*(['--'+mode] if mode!='general' else []),*(['--cache'] if mode!='general' else [])))
        if full:
            run('Frame positions, motion, timing and reversals',node('frames',target/'movement',*keep))
            run('Generate four motion contact sheets', [*py,'revf/checks/strip.py',target/'movement'])
            run('Layout and projected type',node('screens',target/'views',*keep))
            screen=json.loads((target/'views/screen-check.json').read_text())
            need(not screen['issues'] and not screen['ellipses'] and screen['count']>=107,'Screen quality regression')
            colors=json.loads(run('Sample flat text contrast', [*py,'revf/checks/colors.py',target/'views']))
            need(colors['sampled_labels']>0 and not colors['flagged'],'Text contrast changed')
            if args.record:(data/'contrast.json').write_text(json.dumps(colors,indent=2)+'\n')
            run('Rebuild the product tour from current simulation',['node','revf/brand/film.cjs',target/'film'])
            run('Compare launch sources, captions and player', [*py,'revf/checks/tour_source.py',target/'film'])
            run('Play, pause, step and compare every tour frame',node('tour'))
        if args.suite=='all':
            run('Inherited circuit checks, lessons and label-separated evaluation', [*py,'revf/checks/inherited.py','all',*keep])
        need(bundle()==snapshot,'A tested bundle changed. Repeat with stable files.')
        if args.record:
            summary=dict(bundles=snapshot,suite=args.suite,groups=len(receipts),passed=receipts,hardware=False,browser=False,
                         nativeRun=args.native,participants=0)
            (data/(args.suite+'.log')).write_text('\n\n'.join(logs)+'\n')
            (data/(args.suite+'.json')).write_text(json.dumps(summary,indent=2)+'\n')
        print(len(receipts),'groups complete.',snapshot['Ohmkind.html'],flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('suite',nargs='?',choices=['smoke','app','all'],default='app')
    p.add_argument('--record',action='store_true',help='Refresh generated examples and evidence in a working copy')
    p.add_argument('--native',action='store_true',help='Additionally rerun local KiCad before checking stored source hashes')
    p.add_argument('--views',type=Path,help='Keep generated files and UI SVGs in a new or empty folder')
    args=p.parse_args()
    if args.suite=='smoke' and (args.record or args.native):p.error('Use app or all for recording or native tests.')
    execute(args)
