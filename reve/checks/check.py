"""BenchGuide E offline regression entrypoint. No device enumeration, physical I/O or server."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

here=Path(__file__).resolve().parents[1]
root=here.parent
app=root/'BenchGuide-E.html'
python=sys.executable
data=here/'data'


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def verify(args):
    logs=[]
    passed=[]
    with tempfile.TemporaryDirectory(prefix='benchguide-e-check-') as folder:
        work=Path(folder)
        views=args.views.resolve() if args.views else work/'views'
        if views.exists() and any(views.iterdir()):
            raise ValueError('Choose a new views directory for the layout checks.')
        env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1')
        def run(name,cmd,code=0):
            print(name,flush=True)
            proc=subprocess.run([str(x) for x in cmd],cwd=root,env=env,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
            message=proc.stdout.replace(str(work),'<scratch>').replace(str(root),'<project>')
            logs.append(name+'\n'+message.strip())
            if proc.returncode!=code:
                print(message[-2300:],file=sys.stderr)
                raise SystemExit(proc.returncode or 1)
            print(message.replace('\n',' ')[:148],flush=True)
            passed.append(name)
            return proc.stdout

        if args.record:
            run('reproduce SDK pair',[python,'-B','reve/checks/sdk_pair.py','--record'])
        if args.suite!='smoke':
            run('build E',[python,'-B','reve/build.py'])
        start=sha(app)
        extra=['--record'] if args.record else []
        run('serve current and previous apps in memory',[python,'-B','revd/checks/handoff.py'])
        for name in ['bench','edits','continuity','pins','runner']:
            run('check '+name,['node','reve/checks/'+name+'.cjs',*extra])
        for option in ['', '--reduce','--bench','--files']:
            run('packaged controls '+(option or 'core'),['node','reve/checks/mount.cjs',*([option] if option else [])])
        if args.suite!='smoke':
            if not args.record:run('verify SDK replay',[python,'-B','reve/checks/sdk_pair.py'])
            output=work/'paired.json'
            cmd=[python,'-B','-m','reve.receive']
            for tag in ['before','after']:
                cmd+=['--pair','reve/data/'+tag+'-inspection.json','reve/data/'+tag+'-sdk.json']
            cmd+=['--out',output]
            run('merge two SDK records',cmd)
            assert json.loads(output.read_text())==json.loads((here/'examples/receiver-project.json').read_text())
            old=sha(output)
            run('refuse output reuse',cmd,2)
            assert sha(output)==old
            for name in ['guided','labs']:
                run('check '+name,['node','reve/checks/'+name+'.cjs',*extra])
            run('check screen geometry',['node','reve/checks/screens.cjs',views,*extra])
            contrast=json.loads(run('check flat text contrast',[python,'-B','revd/checks/contrast.py',views]))
            assert not contrast['flagged']
            if args.record:(data/'contrast.json').write_text(json.dumps(contrast,indent=2)+'\n')
        if args.suite=='all':
            for mode in ['base','studio']:
                run('inherited '+mode,[python,'-B','reve/checks/inherited.py',mode,*extra])
        assert sha(app)==start,'The bundle changed during testing. Repeat with stable inputs.'
    if args.record:
        (data/(args.suite+'.log')).write_text('\n\n'.join(logs)+'\n')
        (data/(args.suite+'.json')).write_text(json.dumps(dict(html=start,suite=args.suite,passed=passed,
            physical=False,realBrowser=False,humanTrials=0),indent=2)+'\n')
    print(len(passed),'groups complete.',start,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('suite',nargs='?',choices=['smoke','app','all'],default='app')
    parser.add_argument('--record',action='store_true',help='Refresh generated E evidence in a working copy.')
    parser.add_argument('--views',type=Path,help='Retain desktop and mobile application SVGs in an empty directory.')
    verify(parser.parse_args())
