"""Offline readback for an unmodified BenchGuide E package. No device access."""
import json
import re
import sys
import zipfile
from pathlib import Path

here=Path(__file__).resolve().parent
root=here.parent
sys.path.insert(0,str(root))
from revd.verify import release as verify_d, digest, manifest, ensure


def data(path):
    return json.loads((here/'data'/path).read_text())


def verify_review(receipt):
    key=(here/'reviews'/receipt).read_text().strip()
    checked=set()
    while key:
        ensure(re.fullmatch('[a-f0-9]{64}',key) and key not in checked,'Review ID or ancestry invalid')
        checked.add(key)
        file=root/'.stackplus-review'/(key+'.zip')
        with zipfile.ZipFile(file) as z:
            files=json.loads(z.read('manifest.json'))
            if len(checked)==1:
                for item in files['files']:
                    p=(root/item['path']).resolve()
                    ensure(root in p.parents and digest(p)==item['sha256'],'Review input changed '+item['path'])
        key=files.get('parent')
    return len(checked)


def release():
    verify_d()
    app=root/'BenchGuide-E.html'
    stamp=digest(app)
    result=data('all.json')
    ensure(result['html']==stamp and result['physical'] is False and result['realBrowser'] is False and not result['humanTrials'],'Check status or app differs')
    ensure({'inherited base','inherited studio','check pins','check edits','check continuity','verify SDK replay' if 'verify SDK replay' in result['passed'] else 'reproduce SDK pair'}<=set(result['passed']),'Missing suites')
    for mode in ['base','studio']:
        for rel,key in data(mode+'/inputs.json').items():
            ensure(digest(root/rel)==key,'Generated run has different inputs '+rel)
        for rel,key in data(mode+'/build.json').items():
            if rel.startswith('../../'):
                path=root/Path(rel).name
            elif rel.endswith('.gz'):
                path=root/'revd/data'/rel
            else:
                path=here/'data'/mode/rel
            ensure(digest(path)==key,'Classification inputs changed '+rel)
        stats=data(mode+'/summary.json')
        ensure(stats['all']['correct']==144 and stats['all']['n']==144 and stats['verified']==126 and stats['dc_blind']==18,'Diagnosis or recheck count differs')
        ensure(stats['all']['missed_shorts']==stats['all']['false_alarms']==0,'Safety regression')
        ensure(stats['all']['p95_ms']<2000 and stats['rlc']['ambiguous']['correct']==28,'Timing or refusal regression')
    ensure(data('screens.json')['issues']==0 and not data('screens.json')['under44'] and not data('contrast.json')['flagged'],'Screen test failed')
    ensure(len(data('continuity.json')['recovered'])==15,'Input rejection must preserve the next valid recheck')
    ensure(data('pin-map.json')['n']==2640 and len(data('guided.json')['faults'])==28,'Lab coverage changed')
    ensure(len(data('labs.json')['runs'])==160 and data('labs.json')['rows']==110192,'Model regression')
    ensure(data('bench.json')['stalePass']==0 and len(data('edits.json')['paths'])>=7,'Stale capture or missed route')
    for file in ['bench-record.html','night-light-report.html','score-button-report.html']:
        text=(here/'examples'/file).read_text()
        ensure(text.lower().startswith('<!doctype html>') and '<script' not in text.lower() and 'Content-Security-Policy' in text and 'default-src &#39;none&#39;' in text,'Check document type, scripts and policy in '+file)
    pair=json.loads((here/'examples/receiver-project.json').read_text())
    ensure(pair['readOnly'] and pair['recordVersionE']==1 and [v['revision'] for v in pair['surveys']]==[7,8],'Receiver history drift')
    html=app.read_text()
    ensure('Content-Security-Policy' in html and 'mountD()' in html and 'createE()' in html,'Application shell')
    ensure(not re.search(r'<(?:script|iframe|link|img|audio|video)\s[^>]*(?:src|href)=["\']https?://',html,re.I),'Remote asset')
    ensure(verify_review('bench-final.txt')>=2,'Missing review history')
    print('BenchGuide E app, reviews, offline reports, simulated surveys and release evidence verified.')
    print('HTML SHA-256',stamp)


if __name__=='__main__':
    if len(sys.argv)>1:
        raise SystemExit('Usage: python3 -B reve/verify.py')
    if not (root/'SHA256SUMS.txt').is_file():
        raise SystemExit('Run verify.py in a fresh extraction of BenchGuide-RevE.zip.')
    print(manifest(),'files match the release manifest.')
    release()
