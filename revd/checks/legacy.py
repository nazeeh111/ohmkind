"""Run inherited A–C suites in a copy. Preserve original label hashes, benchmark timings and generated results."""
import os,sys,shutil,tempfile,subprocess,json
from pathlib import Path
src=Path(__file__).resolve().parents[2]
out=src/'revd'/'data'
with tempfile.TemporaryDirectory(prefix='bg-control-') as tmp:
    temp=Path(tmp)/'BenchGuide'
    shutil.copytree(src,temp,ignore=shutil.ignore_patterns('revd','.DS_Store','.stackplus-review','BenchGuide-D.html','__pycache__','*.pyc','.env*'))
    shutil.copyfile(src/'revd/checks/legacy-clock.cjs',temp/'legacy-clock.cjs')
    env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',NODE_OPTIONS='--require=./legacy-clock.cjs')
    res=subprocess.run(['sh','revc/check.sh','--legacy'],cwd=temp,text=True,capture_output=True,env=env)
    if res.returncode:
        print(res.stdout[-1800:],res.stderr[-1800:])
        for file in ['legacy-run.txt','physical.txt','receiver.txt','cold.txt']:
            q=temp/'revc/data'/file
            if q.exists():print(q.read_text()[-560:])
        sys.exit(res.returncode)
    for name in ['revb','revc']:
        shutil.copyfile(temp/name/'data/summary.json',out/(name+'-controls.json'))
    (out/'legacy-run.txt').write_text('A through C in a temporary copy. The C queued serial mock alone uses a controlled 50 ms clock.\n'+(temp/'revc/data/legacy-run.txt').read_text()+res.stdout+res.stderr)
    print('Earlier checks completed. Isolated A, B and C control logs stored.')
