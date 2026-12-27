"""Verify an unmodified BenchGuide D release, offline, before rebuilding.
Run from the project root with python3 -B revd/verify.py. Does not execute a design.
"""
from pathlib import Path
import hashlib,json,zipfile,re,sys

here=Path(__file__).resolve().parent
root=here.parent
def ensure(test,why):
    if not test:raise ValueError(why)
def digest(x):return hashlib.sha256(x.read_bytes()).hexdigest()
def data(name):return json.loads((here/'data'/name).read_text(encoding='utf-8'))
def manifest():
    lines=(root/'SHA256SUMS.txt').read_text(encoding='utf8').splitlines()
    known=set()
    for line in lines:
        sha,path=line.split('  ',1)
        file=root/path
        ensure(not Path(path).is_absolute() and root in file.resolve().parents and path not in known,'Unexpected path '+path)
        ensure(file.is_file() and not file.is_symlink() and digest(file)==sha,'Missing or modified file '+path)
        known.add(path)
    ensure('BenchGuide-D.html' in known and 'revd/REPORT.md' in known and 'revd/verify.py' in known,'Incomplete release')
    return len(known)
def release():
    for x in root.rglob('*.md'):
        text=x.read_text(encoding='utf-8')
        ensure('@@' not in text,'Review unresolved markers in '+str(x.relative_to(root)))
        for ref in re.findall(r'\]\(([^)]+)\)',text):
            if not ref.startswith(('http:','https:','#')):
                ensure((x.parent/ref.split('#')[0]).exists(),'Broken link '+ref+' in '+str(x.relative_to(root)))
    for x in root.rglob('*.zip'):
        with zipfile.ZipFile(x) as z:ensure(z.testzip() is None,'Damaged archive '+str(x.relative_to(root)))
    for file,base in [(root/'revc/data/build.json',root),(here/'data/build.json',here/'data')]:
        for ref,h in json.loads(file.read_text()).items():
            item=(base/ref).resolve()
            ensure(root in item.parents and digest(item)==h,'Rerun grading after changing '+ref)
    for kind in ('software','hardware'):
        ref=(here/'reviews'/(kind+'-final.txt')).read_text().strip()
        ensure(re.fullmatch('[a-f0-9]{64}',ref),kind+' snapshot ID')
        with zipfile.ZipFile(root/'.stackplus-review'/(ref+'.zip')) as packet:
            files=json.loads(packet.read('manifest.json'))['files']
            for doc in files:
                q=(root/doc['path']).resolve()
                ensure(root in q.parents and digest(q)==doc['sha256'],'Review file drift '+doc['path'])
    transfer=data('transfer.json')
    demo=transfer['counterexample']
    ensure(len(transfer['rows'])==72 and demo['max_system_delta_c']<1e-9 and abs(demo['one_ms_v'][0]-demo['one_ms_v'][1])>.5,'Control and capacitor exercise')
    summary=data('summary.json')
    ensure(summary['all']['n']==144 and summary['verified']==126 and summary['dc_blind']==18,'Evaluation count')
    ensure(summary['all']['missed_shorts']==0 and summary['all']['p95_ms']<2000,'Synthetic safety and latency gates')
    ensure(data('standards-check.json')['physical_calibration'] is False,'Hardware calibration status')
    ensure(data('matrix.json')['hardware_permit_implemented'] is False,'Physical interlock status')
    ensure(data('firmware-loop.json')['inhibited'] and len(data('firmware-loop.json')['sites'])==60,'Guide simulation status')
    ensure(data('station-live.json')['redraws'][-1]['state']=='expired','Station did not drop stale data')
    ensure(data('screen-check.json')['smallTargets']==0 and not data('contrast.json')['flagged'],'Display checks')
    margins=data('margins.json')
    ensure(margins['bundle_sha']==digest(root/'BenchGuide-D.html') and margins['sweep_points']==30401,'Loading sweep and app do not match')
    ensure(.95<margins['limits']['extra_tap_pf']<.96 and margins['lead_stress'][4]['phase_deg']>5,'Lead stress crossover')
    ensure(data('scan-summary.json')['1000000']['accepted']==0,'Out-of-profile readings')
    ensure(len(data('sdk-check.json')['refused'])==33 and len(data('route-faults.json'))==7,'Receiver and routing checks')
    ensure(json.loads((root/'revc/data/human-status.json').read_text())['participants']==0,'Participant status')
    html=(root/'BenchGuide-D.html').read_text(encoding='utf-8')
    ensure('Content-Security-Policy' in html and '/*BUNDLE*/' not in html and 'mountD()' in html,'App bundle')
    ensure(not re.search(r'<(?:script|iframe|link|img|audio|video)\s[^>]*(?:src|href)=["\']https?://',html,re.I),'External application dependency')
    report=(here/'examples/feedback-report.html').read_text(encoding='utf-8')
    ensure('Repair comparison' in report and '<script' not in report.lower() and 'Verified in record' in report,'Notebook export')
    print('Review packets, grade inputs, nested ZIPs, documentation, nominal results and offline files match.')
if __name__=='__main__':
    if sys.argv[1:]:raise SystemExit('Usage: python3 -B revd/verify.py')
    if not (root/'SHA256SUMS.txt').is_file():raise SystemExit('Run this check from an unmodified extraction of the release ZIP.')
    print(manifest(),'files match the release manifest.')
    release()
