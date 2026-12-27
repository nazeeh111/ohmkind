"""Replay every locked observation and follow-up with the current studio."""
import argparse
from pathlib import Path
import json
import shutil
import subprocess
import tempfile

from grade import here, root, sha, need, read, score


def normalized(decisions):
    return {k:{key:val for key,val in r.items() if key!='ms'} for k,r in decisions.items()}


def replay(fresh):
    initial=here/'first-run'
    before=score(initial)
    need(before['first_program'] and before==read(initial/'results.json'),'Initial grade changed')
    (fresh/'blind').mkdir()
    (fresh/'scoring').mkdir()
    for rel in ('blind/observations.json.gz','scoring/followups.json.gz','scoring/key.json'):
        shutil.copyfile(initial/rel,fresh/rel)
    for script,where in [('classify.cjs',fresh/'blind'),('repairs.cjs',fresh)]:
        subprocess.run(['node',str(here/script),str(where)],cwd=root,check=True)
    now=score(fresh)
    first=read(initial/'blind/first.json')
    current=read(fresh/'blind/first.json')
    need(normalized(first)==normalized(current),'Decision, pin, node, evidence or reason changed')
    need(read(initial/'scoring/rechecks.json')==read(fresh/'scoring/rechecks.json'),'A complete recheck or intermediate failure changed')
    need(now['bundle']==sha(root/'Ohmkind.html') and not now['first_program'],'Expected the current guided version')
    return {'scope':'Replay of existing synthetic records, not a new cohort. Analysis time only.',
            'original':before['bundle'],'current':now['bundle'],'sameVerdicts':len(current),
            'sameRepairHistories':len(read(fresh/'scoring/rechecks.json')),
            'comparison':'every field except elapsed milliseconds in first decisions, every repair field',
            'times_ms':{k:r['ms'] for k,r in current.items()},'result':now}


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--record',action='store_true')
    with tempfile.TemporaryDirectory(prefix='ohmkind-replay-') as tmp:
        outcome=replay(Path(tmp))
    if parser.parse_args().record:
        (here/'replay.json').write_text(json.dumps(outcome,indent=2)+'\n')
    print(outcome['sameVerdicts'],'decisions,',outcome['sameRepairHistories'],'complete repair histories agree. Replay p95',
          outcome['result']['families']['all']['p95_ms'],'ms. Timing and other targets passed?',outcome['result']['passed'])
