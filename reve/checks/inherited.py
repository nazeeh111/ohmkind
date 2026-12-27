"""Repeat inherited suites in a disposable copy. No baseline publication files are rebuilt in place."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[2]
checks = ('workflow onboarding adversarial match station notebook transfer optics io firmware-loop '
          'mount systems spec probes logic markings cli mini sketch convergence').split()


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def run(mode, record):
    with tempfile.TemporaryDirectory(prefix='benchguide-e-') as tmp:
        work = Path(tmp) / 'BenchGuide'
        shutil.copytree(root, work, ignore=shutil.ignore_patterns(
            'reve', 'SHA256SUMS.txt', '.DS_Store', '.env*', '.git', '.stackplus-review', '__pycache__', '*.pyc', 'node_modules'))
        d = work / 'revd'
        captured = []
        def do(*cmd):
            args = [str(v) for v in cmd]
            print('Running', ' '.join(args).replace(tmp,'<scratch>'), flush=True)
            proc = subprocess.run(args,cwd=work,env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'),text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
            captured.append(proc.stdout.replace(tmp,'<scratch>').replace(str(root),'<project>'))
            if proc.returncode:
                print(captured[-1][-3000:],file=sys.stderr)
                raise SystemExit(proc.returncode)
            print(captured[-1].strip().split('\n')[-1][:170],flush=True)

        def patch(file, before, after):
            p=d/file
            txt=p.read_text()
            assert txt.count(before)==1,(file,before)
            p.write_text(txt.replace(before,after))

        if mode=='base':
            # Includes the original A through C controls and the D copper/receiver/firmware rebuild.
            do('sh','revd/check.sh','--legacy')
            assert digest(work/'BenchGuide-D.html')==digest(root/'BenchGuide-D.html')
        else:
            # The inherited readers take their source from a filename. Change the filename,
            # never the bundled algorithm, match conditions, generated observations or pass limits.
            for p in ['index.cjs','checks/mount.cjs','checks/evaluate.cjs']:
                patch(p,'BenchGuide-D.html','BenchGuide-E.html')
            patch('checks/mount.cjs','async function test(){',"""async function test(){
 await click('e-menu:bench','e-menu:studio','e-studio:resume')""")
            do('node','revd/checks/evaluate.cjs','classify')
            do('node','revd/checks/evaluate.cjs','grade')
            if mode=='studio':
                for test in checks:
                    do('node','revd/checks/'+test+'.cjs')
                do('node','revd/checks/screens.cjs',Path(tmp)/'views')
                do(sys.executable,'-B','revd/checks/contrast.py',Path(tmp)/'views')
        data=d/'data'
        summary=json.loads((data/'summary.json').read_text())
        print('Classification and verified simulated repairs',summary['all']['correct'],summary['verified'])
        if record:
            dest=root/'reve'/'data'/mode
            dest.mkdir(exist_ok=True)
            files=['summary.json','repair-log.json','calls.json','estimates.json','build.json']
            if mode!='grade':
                files+=['screen-check.json']
            if mode=='base':
                files+=['legacy-run.txt','sdk-check.json','matrix.json','revc-controls.json','revb-controls.json']
            for file in files:
                if (data/file).is_file():shutil.copyfile(data/file,dest/file)
            (dest/'run.log').write_text('\n'.join(captured))
            (dest/'inputs.json').write_text(json.dumps({f:digest(work/f) for f in ['BenchGuide-E.html','BenchGuide-D.html','revd/data/challenge.json.gz','revd/data/sweeps.json.gz']},indent=2)+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('mode',choices=['base','studio','grade'])
    parser.add_argument('--record',action='store_true')
    args=parser.parse_args()
    run(args.mode,args.record)
