"""Replay the earlier studio and learning tests against the installed Ohmkind release.

Only a scratch copy of test entrypoints is adapted. All circuit inputs, decision
thresholds, reference labels and the candidate application remain unchanged.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from reve.checks.inherited import checks
from revd.verify import ensure,digest


def check_inherited(mode,record):
    active='Ohmkind.html'
    logs=[]
    passed=[]
    with tempfile.TemporaryDirectory(prefix='ohmkind-inherited-') as temp:
        scratch=Path(temp)
        work=scratch/'BenchGuide'
        shutil.copytree(root,work,ignore=shutil.ignore_patterns('.git','.stackplus-review','.env*','.DS_Store','node_modules','revf','Meet-Ohmkind.html','SHA256SUMS.txt','__pycache__','*.pyc'))
        def patch(name,match,after):
            p=work/name
            text=p.read_text()
            ensure(text.count(match)==1,'Test entrypoint changed '+str(name))
            p.write_text(text.replace(match,after))
        def run(*cmd):
            args=[str(v) for v in cmd]
            name=' '.join(args).replace(temp,'<scratch>')
            print(name,flush=True)
            p=subprocess.run(args,cwd=work,env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1'),capture_output=True,text=True)
            result=(p.stdout+'\n'+p.stderr).strip().replace(temp,'<scratch>').replace(str(root),'<source>')
            logs.append(name+'\n'+result)
            if p.returncode:
                print(result[-2100:],file=sys.stderr)
                raise SystemExit(p.returncode)
            passed.append(name)
            print(result[-130:],flush=True)
            return p.stdout
        for name in ['revd/index.cjs','revd/checks/mount.cjs','revd/checks/evaluate.cjs','reve/index.cjs','reve/checks/mount.cjs']:
            patch(name,'BenchGuide-'+('D' if name.startswith('revd') else 'E')+'.html',active)
        patch('revd/checks/mount.cjs','async function test(){',"""async function test(){
 await click('f-walk:labs','e-menu:bench','e-menu:studio','e-studio:resume')""")
        patch('reve/checks/mount.cjs','async function test(){',"async function test(){\n await click('f-walk:labs')")
        ensure(digest(work/active)==digest(root/active),'Bundle changed during copy')
        results={}
        if mode in ['all','labs','smoke']:
            for name in ['bench','edits','continuity','pins','runner']+([] if mode=='smoke' else ['guided','labs']):
                run('node','reve/checks/'+name+'.cjs')
            for option in [[],['--reduce'],['--bench'],['--files']]:
                run('node','reve/checks/mount.cjs',*option)
            if mode!='smoke':
                run('node','reve/checks/screens.cjs',scratch/'labs')
                colors=json.loads(run(sys.executable,'-B','revd/checks/contrast.py',scratch/'labs'))
                ensure(colors['sampled_labels']>0 and not colors['flagged'],'Lab palette')
                results['labs']=colors
        if mode in ['all','studio','smoke']:
            for name in (checks if mode!='smoke' else ['mount','workflow']):
                run('node','revd/checks/'+name+'.cjs')
            if mode!='smoke':
                run('node','revd/checks/screens.cjs',scratch/'studio')
                colors=json.loads(run(sys.executable,'-B','revd/checks/contrast.py',scratch/'studio'))
                ensure(colors['sampled_labels']>0 and not colors['flagged'],'Studio palette')
                results['studio']=colors
        if mode in ['all','grade']:
            for name in ['classify','grade']:
                run('node','revd/checks/evaluate.cjs',name)
            data=work/'revd'/'data'
            result=json.loads((data/'summary.json').read_text())
            ensure(result['all']['n']==result['all']['correct']==144 and result['verified']==126,'Diagnosis regression')
            ensure(not result['all']['false_alarms'] and not result['all']['missed_shorts'] and result['dc_blind']==18,'Missed a structural or capacitor fixture')
            ensure(result['rlc']['ambiguous']['correct']==28,'Impedance refusal regression')
            print('Recognition time p95 in ms',result['all']['p95_ms'],flush=True)
        ensure(digest(work/active)==digest(root/active),'The application changed during the run')
        if record:
            dest=root/'revf'/'data'/'inherited'
            dest.mkdir(exist_ok=True)
            files=[active,'revd/data/challenge.json.gz','revd/data/sweeps.json.gz']
            if mode in ['grade','all']:
                for file in ['summary.json','repair-log.json','build.json','calls.json','estimates.json']:
                    shutil.copyfile(data/file,dest/file)
            for key,info in results.items():
                (dest/(key+'-palette.json')).write_text(json.dumps(info,indent=2)+'\n')
                if key=='studio':shutil.copyfile(work/'revd/data/screen-check.json',dest/'screen-check.json')
            (dest/(mode+'.log')).write_text('\n\n'.join(logs)+'\n')
            (dest/(mode+'.json')).write_text(json.dumps(dict(passed=passed,source={f:digest(work/f) for f in files}),indent=2)+'\n')
        print(len(passed),'inherited check groups passed.',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['smoke','grade','studio','labs','all'])
    p.add_argument('--record',action='store_true')
    options=p.parse_args()
    check_inherited(options.mode,options.record)
