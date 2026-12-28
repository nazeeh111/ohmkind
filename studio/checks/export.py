"""Validate the actual archive emitted by the UI after a proposed repair."""
from pathlib import Path
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load_case():
    # Use the same action sequence as the UI. Verify that the included working
    # file can be opened again without carrying an inspection or test result.
    source = """
const a=require('./studio/api.cjs'),s=a.start(),A=require('node:assert/strict')
for(const key of ['bg:target','bg:fit','bg:stress','bg:stress-close','bg:keep'])a.action(s,key)
A(a.checkedF(s.e.product))
const file=a.action(s,'bg:grab:zip')
A.equal(file.filename,'benchguide-r2.zip')
process.stdout.write(file.body)
"""
    return subprocess.check_output(['node', '-e', source], cwd=ROOT)


def load_designer():
    source = """
const a=require('./studio/api.cjs'),x=a.DockBG,u=x.fresh(a.start()),A=require('node:assert/strict')
for(const k of ['fit','shifts','close','accept','review'])x.action(u,k)
A(x.currentReview(u).pass)
process.stdout.write(x.action(u,'download:packet').file.body)
"""
    return subprocess.check_output(['node', '-e', source], cwd=ROOT)


def compare_designer(baseline):
    # Reuse the compiled C++ and native CAD checks only for identical files.
    raw = load_designer()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(z.testzip() is None and len(z.namelist()) == len(set(z.namelist())), 'Invalid designer ZIP')
        extra = {'design.json', 'design-review.json', 'virtual-wiring.json', 'parts-budget.csv'}
        require(set(z.namelist()) == set(baseline.namelist()) | extra, 'Different design archive contents')
        review = json.loads(z.read('design-review.json'))
        require(review['simulation'] and not review['physical'] and len(review['checks']) == 6 and
                all(row['passed'] is True for row in review['checks']), 'Incomplete simulation review')
        study = review['timingStudy']
        require([study[k] for k in ('exact','total','within10ms','missedSamples','allSettings','pairs','worstEdgeMs')]
                == [271,425,425,170,9,25,10], 'Shifted timing findings missing from review')
        require(review['savedTests'] == [] and len(review['practice']) == 2 and
                all(v['status']=='No current practice scan' for v in review['practice']), 'Unexpected external evidence')
        require(len(json.loads(z.read('virtual-wiring.json'))['patch']) == 8, 'Missing virtual harness')
        expect = {'READ-ME-FIRST.txt', 'reopen-workspace.json', 'review-context.json'}
        changed = {name for name in baseline.namelist() if z.read(name) != baseline.read(name)}
        require(changed <= expect, 'A tested export changed '+repr(sorted(changed-expect)))
        check = """
const a=require('./studio/api.cjs'),q=a.DockBG.restore(JSON.parse(require('node:fs').readFileSync(0,'utf8')))
const f=q.f
if(f.rev!==2||a.checkedF(f)||f.d.wait!==180||a.recordResultF(f).errors.length)throw Error('Stale review')
if(!a.DockBG.inspect(f,q.build.wires).complete)throw Error('Check the reopened virtual connections')
"""
        subprocess.run(['node', '-e', check], input=z.read('design.json'), cwd=ROOT, check=True)
        return {'archiveSHA256': hashlib.sha256(raw).hexdigest(), 'entries': len(z.namelist()),
                'identicalToTestedFiles': len(baseline.namelist())-len(changed), 'physical': False}


def controller(z, work):
    for name in ['controller.hpp', 'controller-test.cpp']:
        (work/name).write_bytes(z.read(name))
    subprocess.run(['c++', '-std=c++17', '-Wall', '-Wextra', '-Werror',
                    'controller-test.cpp', '-o', 'controller'], cwd=work, check=True)
    text = z.read('logic.vcd').decode()
    signals = {name: symbol for symbol, name in re.findall(r'\$var wire \d+ ([A-Z]) (\w+) ', text)}
    state = {}
    stimulus, oracle = [], []
    frames = re.split(r'^#(\d+)$', text, flags=re.M)
    for i, (at, data) in enumerate(zip(frames[1::2], frames[2::2])):
        require(int(at) == 10*(i+1), 'Unexpected simulation time')
        for bits, bit, ident in re.findall(r'^(?:b([01]+) |([01]))([A-Z])$', data, re.M):
            state[ident] = int(bit or bits, 2)
        def code(key):
            return str(state[signals[key]])
        require(code('req') == code('want'), 'Proposal failed in VCD')
        stimulus.append(' '.join(map(code, ('adc_A', 'adc_B'))))
        oracle.append(' '.join(map(code, ('gate_A', 'gate_B', 'req'))))
    out = subprocess.check_output([str(work/'controller')], input='\n'.join(stimulus)+'\n',
                                  cwd=work, text=True)
    require(len(oracle) == 400 and out.splitlines() == oracle, 'C++ and the exported logic disagree')
    for bad in ['4096 0', '-1 1', '0 1 2', '77', 'x 2000']:
        process = subprocess.run([str(work/'controller')], input=bad+'\n', text=True, cwd=work, capture_output=True)
        require(process.returncode == 2, 'Invalid controller input accepted')
    return len(oracle)


def cad(z, work):
    # Use the same CLI selection as the parent suite and test today's tuned card.
    sys.path.insert(0, str(ROOT/'revf/checks'))
    from kicad import get_cli
    program = get_cli()
    version = subprocess.check_output([*program, 'version'], cwd=work, text=True).strip()
    for name in z.namelist():
        if ('.kicad_' in name or name in ['sym-lib-table', 'fp-lib-table']):
            dest = work/name
            require(work in dest.resolve().parents, 'Unexpected path in the generated archive')
            dest.parent.mkdir(exist_ok=True, parents=True)
            dest.write_bytes(z.read(name))
    reports = {}
    for command, filename in [(['sch', 'erc'], 'input-card.kicad_sch'),
                              (['pcb', 'drc', '--schematic-parity', '--all-track-errors'], 'input-card.kicad_pcb')]:
        out = work / (command[1] + '.json')
        subprocess.run([*program, *command, '--format', 'json', '-o', out.name, filename],
                       cwd=work, check=True, capture_output=True, text=True, timeout=1200)
        report = json.loads(out.read_text())
        findings = []
        def collect(node):
            if isinstance(node, list):
                for x in node:
                    collect(x)
            elif isinstance(node, dict):
                if node.get('severity') in ('error', 'warning'):
                    findings.append(node)
                for value in node.values():
                    collect(value)
        collect(report)
        require(not findings, command[1]+' reported issues in the tuned card')
        reports[command[1]] = len(findings)
    return {'version': version, 'findings': reports, 'factoryChecks': False}


def check(native=False):
    raw = load_case()
    with zipfile.ZipFile(io.BytesIO(raw)) as z, tempfile.TemporaryDirectory(prefix='benchguide-export-') as tmp:
        work = Path(tmp).resolve()
        require(z.testzip() is None and len(z.namelist()) == len(set(z.namelist())), 'Invalid review archive')
        require({'reopen-workspace.json', 'review-context.json', 'controller.hpp', 'parts.csv',
                 'input-card.kicad_pcb', 'input-card.kicad_sch', 'Plated.xnc', 'input-A.cir', 'input-B.cir',
                 'F-Cu.gbr', 'B-Cu.gbr', 'logic.vcd', 'session.csv', 'timing-check.csv',
                 'tray-mm.stl', 'cover-mm.stl'} <= set(z.namelist()), 'Required file missing')
        saved = json.loads(z.read('reopen-workspace.json'))
        context = json.loads(z.read('review-context.json'))
        review = json.loads(z.read('review.json'))
        require(saved['format'] == 'BenchGuide-workspace-1' and not context['hardware'] and not review['hardware'],
                'Wrong evidence status')
        require(not context['targetErrors'] and context['revision'] == 2 and review['logic']['total'] == 102,
                'Unexpected target or revision')
        require(review['device']['wait'] == 180 and [l['r'] for l in review['device']['lanes']] == [13000, 15000],
                'Parts or hold time changed')
        require(len(z.read('session.csv').splitlines()) == 401, 'Unexpected trace duration')
        table = list(csv.DictReader(io.StringIO(z.read('timing-check.csv').decode())))
        require(len(table) == 425 and sum(int(q['wrongSamples']) == 0 for q in table) == 271,
                'Holdout grid mismatch')
        reopen = """
const a=require('./studio/api.cjs'),input=require('node:fs').readFileSync(0,'utf8'),f=a.openDeskBG(JSON.parse(input))
if(f.rev!==2||a.checkedF(f)||f.d.wait!==180||a.recordResultF(f).errors.length)throw Error('Workspace readback')
"""
        subprocess.run(['node', '-e', reopen], input=z.read('reopen-workspace.json'), cwd=ROOT, check=True)
        answer = {'archiveSHA256': hashlib.sha256(raw).hexdigest(), 'entries': len(z.namelist()),
                  'cppTicks': controller(z, work), 'badInputsRejected': 5, 'physical': False,
                  'designer': compare_designer(z)}
        if native:
            answer['native'] = cad(z, work)
    return answer


if __name__ == '__main__':
    print(json.dumps(check('--native' in sys.argv)))
