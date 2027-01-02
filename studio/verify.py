#!/usr/bin/env python3
"""Check the published application, its release evidence and portable outputs."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / 'studio'
SITE = ROOT / 'docs/index.html'
PY = [sys.executable, '-B']


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def execute(args):
    env = {**os.environ, 'PYTHONDONTWRITEBYTECODE': '1'}
    result = subprocess.run(args, cwd=ROOT, env=env, check=True, capture_output=True, text=True)
    print(result.stdout.strip()[-480:], flush=True)
    return result.stdout.strip()


def verify(native=False, parent=False, spice=False):
    spice = spice or native
    checks = json.loads((HERE/'results.json').read_text())
    require(checks['sha256'] == digest(SITE), 'Site differs from the checked simulator')
    for name, expected in checks['visual']['files'].items():
        image = HERE/'preview'/name
        require(image.parent == HERE/'preview' and image.suffix == '.jpg' and digest(image) == expected,
                'Browser evidence changed at '+name)
    require(not checks['hardware'] and checks['participants'] == 0, 'No physical results belong in this release')
    require({str(p.relative_to(ROOT)) for p in (ROOT/'docs').rglob('*') if p.is_file()} ==
            {'docs/index.html', 'docs/.nojekyll'}, 'Unexpected public payload')
    require(not any(p.is_symlink() for p in (ROOT/'docs').rglob('*')), 'Unexpected link in public site')
    html = SITE.read_text()
    require('default-src \'none\'' in html and '<title>BenchGuide · Electronics studio</title>' in html,
            'Missing offline policy or title')
    require(not re.search(r'<(?:script|iframe|link|img|audio|video)\s[^>]*(?:src|href)=["\']https?://',html,re.I),
            'Remote dependency in the standalone simulator')
    execute([*PY,'studio/build.py','--check'])
    execute([*PY,'revd/checks/handoff.py'])
    execute([*PY,'reve/checks/sdk_pair.py'])
    stream = json.loads(execute([*PY,'studio/checks/stream.py']))
    require(stream == checks['stream'] and not stream['hardwarePermit'] and not stream['realTime'],
            'Simulated station feedback changed')
    reference = json.loads(execute([*PY,'studio/checks/ngspice.py']))
    report = checks['ngspice']
    def same_study(run):
        for key in ('circuits','stepSamples','frequencyPoints','limits','initial','physical'):
            require(run[key] == reference[key], 'Numerical study changed at '+key)
        for metric, limit in reference['limits'].items():
            require(0 <= run['maximumAbsoluteError'][metric] <= limit, 'Numerical limit exceeded for '+metric)
        require(0 <= run['maxCoilVolts'] < 2e-6, 'Check the inductive transient')
    same_study(reference)
    same_study(report)
    for key, error in reference['maximumAbsoluteError'].items():
        require(math.isclose(error, report['maximumAbsoluteError'][key], abs_tol=1e-8),
                'Replayed discrepancy changed for '+key)
    if spice:
        same_study(json.loads(execute([*PY,'studio/checks/ngspice.py','--native'])))
    guard = json.loads(execute([*PY,'studio/cutoff/review.py',*(['--native'] if native else ['--spice'] if spice else [])]))
    receipt = checks['guard']
    require(guard['hardwarePermit'] is False and guard['physical'] is False, 'Cutoff permit changed')
    for key in ('sha256','copper','faultCases','datasets','guard','rejected','above','estimateCents'):
        require(guard[key] == receipt[key], 'Cutoff review changed at '+key)
    if native:
        require(guard['native']['counts'] == receipt['native']['counts'] == {}, 'Cutoff board DRC changed')
    if spice:
        require(guard['leakageComparison']['samples'] == 240 and
                guard['leakageComparison']['maxDifferenceV'] <= 2e-6, 'Native leakage comparison failed')
    saved = HERE/'cutoff/ngspice.json'
    require(digest(saved)==receipt['readings'], 'Stored leakage comparison changed')
    readings = json.loads(saved.read_text())
    require(len(readings)==240 and {(p['case'],p['ms']) for p in readings} ==
            {(i,t) for i in range(120) for t in (50,405)}, 'Incomplete discharge cases')
    peak = max(abs(p['calculatedV']-p['volts']) for p in readings)
    require(peak <= 2e-6 and peak == receipt['leakageComparison']['maxDifferenceV'],
            'The sampled and calculated discharge voltages disagree')
    isolation = json.loads(execute([*PY,'studio/checks/isolation.py']))
    require(isolation == checks['isolation'] and not isolation['hardwarePermit'],
            'Cutoff alternatives or WaveForms timing audit changed')
    require(execute([*PY,'studio/checks/dispute.py','--check'])==digest(HERE/'preview/reading.svg'),
            'Two-stage illustration does not match its data')
    pads = json.loads(execute(['node','studio/checks/copper-preview.cjs','--check']))
    require(pads['mm']==13.97 and not pads['physical'], 'Copper preview differs from the current card')
    branches = json.loads(execute(['node','studio/checks/branch-preview.cjs','--check']))
    require(branches==dict(holes=['A6','A7'],hz=300,mV=234,physical=False),
            'Recorded waveform and its alternative assignments changed')
    measured = json.loads(execute(['node','studio/checks/action-time.cjs','--check']))
    require(measured == checks['actions'] and measured['program']==checks['sha256']
            and measured['samples']==100 and measured['hardware'] is False,'Action measurements changed')
    require(all(digest(HERE/name)==sha for name,sha in checks['timingFiles'].items()),
            'Original action timings changed')
    examples = json.loads(execute([*PY,'studio/checks/pairs.py','--native' if spice else '--check']))
    require(examples == checks['pairSearch'] and examples['invalid']==0 and examples['controlCalls']==0
            and examples['planted']==16 and examples['participants']==0 and not examples['hardwarePermit'],
            'Two-part study changed')
    adaptive = json.loads(execute([*PY,'studio/checks/adaptive.py','--native' if spice else '--check']))
    require(adaptive == checks['adaptive'] and adaptive['count']==30 and not adaptive['hardwarePermit']
            and adaptive['participants']==0,'Adaptive trial data or choices changed')
    tolerance = json.loads(execute([*PY,'studio/checks/tolerance.py','--native' if spice else '--check']))
    require(tolerance == checks['tolerance'] and tolerance['invalid']==0 and tolerance['participants']==0
            and not tolerance['hardwarePermit'] and tolerance['fresh']['controlsRetained']==6,
            'Independent reading intervals or reference results changed')
    reading = json.loads(execute([*PY,'studio/checks/reading.py','--native' if spice else '--check']))
    require(reading == checks['reading'] and reading['count']==24 and reading['invalid']==0
            and reading['participants']==0 and not reading['hardwarePermit'] and not reading['physical'],
            'Changed observation plans or native checks')
    locations = json.loads(execute([*PY,'studio/checks/locations.py','--native' if spice else '--check']))
    require(locations==checks['locations'] and locations['cases']==80 and locations['participants']==0
            and not locations['physical'] and not locations['hardwarePermit'],
            'Probe assignments or reference voltages changed')
    imitations = json.loads(execute([*PY,'studio/checks/lookalikes.py','--native' if spice else '--check']))
    require(imitations==checks['lookalikes'] and imitations['trials']==32 and imitations['invalid']==0
            and imitations['faultsCovered']==16 and not imitations['hardwarePermit'] and not imitations['physical'],
            'Changed-part alternative examples changed')
    joint = json.loads(execute(['node','studio/checks/joint.cjs',*(['--native'] if spice else [])]))
    require(joint==checks['joint'] and joint['retained']==54 and joint['additionNF']==470
            and joint['reopened']==4 and not joint['hardwarePermit'] and not joint['physical'],
            'Channel assumptions, intervention bounds or repair changed')
    journeys = json.loads(execute([*PY,'studio/checks/route-replay.py']))
    require(journeys==checks['probeJourneys'] and journeys['cases']==112 and journeys['retained']==112 and journeys['assumptionTrials']==207
            and not journeys['hardwarePermit'] and not journeys['physical'],
            'Waveform imports, ambiguity warnings or undo changed')
    timed = json.loads(execute([*PY,'studio/checks/diagnosis-time.py','--check']))
    timed['data'] = digest(HERE/'diagnosis-runtime.json')
    require(timed == checks['diagnosisTime'] and timed['newDiagnoses'] == 0, 'Timing records changed')
    diagnosis = json.loads(execute([*PY,'studio/checks/diagnosis.py','--check']+
                                   (['--native'] if spice else [])))
    historical = diagnosis.pop('ngspice')
    expected = dict(checks['diagnosis'])
    recorded = expected.pop('ngspice')
    require(diagnosis == expected and (spice or recorded == historical) and
            not diagnosis['physical'] and not diagnosis['hardwarePermit'] and
            diagnosis['final']['faults'] == 48 and diagnosis['final']['controls'] == 8,
            'Conditional measurement study changed')
    study = json.loads(execute([*PY,'studio/checks/chain.py','--check']))
    require(study == checks['chain'] and study['program'] == checks['sha256'] and not study['physical'],
            'Two-fault history changed')
    electrical = json.loads(execute([*PY,'studio/checks/electrical.py']))
    require(electrical == checks['electrical'] and not electrical['hardwarePermit'],
            'Switching, receiver or calibration rehearsal changed')
    pair = json.loads(execute([*PY,'studio/checks/recheck.py']))
    reference_pair = checks['offlineRecheck'].copy()
    for key,limit in [('maxGainDifferenceDb',1e-6),('maxPhaseDifferenceDegrees',1e-5)]:
        require(0<=pair.pop(key)<=limit and 0<=reference_pair.pop(key)<=limit,
                'Independent waveform fits differ')
    require(pair==reference_pair and pair['reopened'] and not pair['untouchedAccepted']
            and not pair['hardwarePermit'] and not pair['physical'],'Offline repair replay changed')
    for name in ['copper','pairs','after','handover','tone','sweep','challenge','fault','orbit','mini','pulse','arrange','intake','separation','parallel','integration','capture','strip','decision','logic','as-built','comparison','interaction','startup','watch','cues','indicators','loading','sketch','design','station','meter','regression','cli','imports','chronology','response-analysis',
                 'flow','bench','mesh','mount','frames','replay']:
        print('Running '+name,flush=True)
        output = execute(['node','studio/checks/'+name+'.cjs'])
        if name in ('copper','pairs','after','handover','tone','sweep','challenge','fault','orbit','mini','pulse','arrange','intake','separation','parallel','integration','capture','strip','decision','logic','as-built','comparison','interaction','startup','watch','cues','indicators','loading','sketch','design','frames','flow','station','meter','regression','cli'):
            require(json.loads(output) == checks[name], 'Results changed for '+name)
        if name in ('bench','mesh','imports','chronology','response-analysis'):
            require(output == checks[name], 'Results changed for '+name)
        if name == 'mount':
            require(output.splitlines() == checks['eventTests'], 'Changed keyboard or guided journeys')
        if name == 'flow':
            # flow.cjs compares each row with this independent, frozen table.
            require(checks['holdout'] == dict(source='revf/data/timing.json',checkedAllRows=True,
                    runs=425,exact=271,within10ms=425,disagreedSamples=170), 'Timing claims changed')
        if name == 'replay':
            result = json.loads(output)
            for key, value in checks['replay'].items():
                if key not in ('p50ms','p95ms'):
                    require(result[key] == value, 'Replay changed '+key)
    exported = json.loads(execute([*PY,'studio/checks/export.py',*(['--native'] if native else [])]))
    for key in ('archiveSHA256','entries','cppTicks','badInputsRejected','physical','designer'):
        require(exported[key] == checks['archive'][key], 'Review files changed at '+key)
    if native:
        require(exported['native']['findings'] == checks['archive']['native']['findings'] == {'erc':0,'drc':0},
                'CAD findings changed')
        require(not exported['native']['factoryChecks'] and not checks['archive']['native']['factoryChecks'],
                'No factory checks were performed')
    if parent:
        execute([*PY,'revf/verify.py'])
    print('BenchGuide checked. No board, instrument, interlock or person tested.')


if __name__ == '__main__':
    opt = argparse.ArgumentParser(description=__doc__)
    opt.add_argument('--spice',action='store_true',help='Run native ngspice studies with the stored CAD results')
    opt.add_argument('--native',action='store_true',help='Rerun ngspice and the KiCad electrical, routing and schematic parity checks')
    opt.add_argument('--parent',action='store_true',help='Also check the retained revision history and evidence')
    flags = opt.parse_args()
    try:
        verify(flags.native,flags.parent,flags.spice)
    except subprocess.CalledProcessError as exc:
        print((exc.stdout or '')[-850:],(exc.stderr or '')[-850:],file=sys.stderr)
        raise SystemExit(exc.returncode or 1)
