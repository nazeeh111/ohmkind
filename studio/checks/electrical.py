#!/usr/bin/env python3
"""Check simulated Rev D instruments and switching without replacing issued data."""
import contextlib
import csv
import itertools
import io
import json
from pathlib import Path
import runpy
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / 'revd'
CASES = D / 'checks'
DATA = {
    'matrix.json', 'margins.json', 'sensitivity.json', 'standards-check.json',
    'sdk-raw.json', 'sdk-inspection.json', 'sdk-check.json', 'survey.json',
    'scan-blocks.json', 'route-faults.json', 'split-clip.json',
}
EXPECTED = {D / 'data' / name for name in DATA} | {D / 'examples/ad2.json'}


def cutoff_counterexamples():
    """Topology-only counterexamples for a requested off state, no physical drive."""
    folder = D / 'hardware/cutoff'
    with (folder / 'pins.csv').open() as handle:
        nets = {(q['ref'], q['pad']): q['net'] for q in csv.DictReader(handle)}
    with (folder / 'parts.csv').open() as handle:
        parts = {q['ref']: q['value'] for q in csv.DictReader(handle)}
    def pins(ref):
        return [nets[ref, str(i+1)] for i in range(sum(name == ref for name, _ in nets))]

    # The declared board has an OPEN link. The closed state below is
    # hypothetical and used only to evaluate the shared-drive assumption.
    assert pins('J2') == ['V','LINK'] and parts['J2'] == 'Open interlock gap DNP'
    assert pins('Q1') == ['G','BASE','SINK'] and pins('R8') == ['BASE','RUN']
    assert pins('R6') == ['LINK','LA'] and pins('R7') == ['LINK','LB']
    assert pins('K1') == ['LA','SINK','MID','SRC']
    assert pins('K2') == ['LB','SINK','OUT','MID']
    assert parts['K1'] == parts['K2'] == 'AQY212EH'
    assert pins('R10') == ['OUT','LIMITED'] and pins('J3') == ['SRC','LIMITED']
    failures = ['shared sink conducts','K1 shorted','K2 shorted']
    minimal = []
    for link in (False, True):
        cuts = []
        for n in range(len(failures)+1):
            for indices in itertools.combinations(range(len(failures)), n):
                drive = link and 0 in indices
                path = (drive or 1 in indices) and (drive or 2 in indices)
                if path and not any(set(c).issubset(indices) for c in cuts):
                    cuts.append(indices)
        minimal.append([[failures[i] for i in c] for c in cuts])
    assert minimal == [[[failures[1], failures[2]]], [[failures[0]], [failures[1], failures[2]]]]
    return dict(assumption='Command off. Binary path model only. No external return or bypass.',
                openLink=minimal[0], hypotheticalClosedLink=minimal[1])


def checked_replay():
    if not __debug__:
        raise RuntimeError('The historical checks rely on Python assertions. Run without -O.')
    summaries = {}
    checked = set()
    # These legacy generators use Path.write_text for their JSON outputs.
    # Compare the proposed records in memory. Never touch the original files.
    def compare(path, text, *args, **kwargs):
        if path not in EXPECTED or path in checked:
            raise ValueError('Unexpected output ' + path.name)
        received = json.loads(text)
        if received != json.loads(path.read_text()):
            raise ValueError('Replay differs from retained ' + path.name)
        checked.add(path)
        if path.name in ('matrix.json','margins.json','sdk-check.json','standards-check.json'):
            summaries[path.name] = received
        return len(text)

    def execute(name):
        return runpy.run_path(str(CASES / (name + '.py')), run_name='bg_' + name)

    def suite(name):
        mod = execute(name)
        tests = unittest.TestSuite()
        for obj in mod.values():
            if isinstance(obj, type) and issubclass(obj, unittest.TestCase) and obj.__module__ == 'bg_' + name:
                tests.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(obj))
        result = unittest.TextTestRunner(verbosity=1).run(tests)
        if not result.wasSuccessful() or result.skipped or result.testsRun == 0:
            raise RuntimeError('Incomplete simulation in ' + name)
        return result.testsRun

    with patch.object(Path, 'write_text', compare), contextlib.redirect_stdout(io.StringIO()):
        counts = {name: suite(name) for name in ('hardware', 'review', 'receiver')}
        execute('matrix')['test']()
        execute('calibration')['run']()
        execute('margins')
    if checked != EXPECTED:
        raise ValueError('Missing retained records ' + str([p.name for p in EXPECTED - checked]))
    matrix = summaries['matrix.json']
    margins = summaries['margins.json']
    sdk = summaries['sdk-check.json']
    standards = summaries['standards-check.json']
    if matrix['hardware_permit_implemented'] or matrix['production_request'] != 'always low' or standards['physical_calibration']:
        raise ValueError('Retain the hardware lockout.')
    return dict(physical=False, tests=counts, matchedRecords=len(checked), modeledRoutes=matrix['routes'],
                injectedFaults=matrix['mutations'], cutoffLogicRows=matrix['independent_network_truth_rows'],
                offStateFaults=cutoff_counterexamples(), sweepPoints=margins['sweep_points'],
                independentComparisons=margins['comparison_points'], sdkBlocks=sdk['blocks'],
                refusedReplays=len(sdk['refused']), qualifiedModelPoints=standards['qualified_D_points'],
                rejectedModelPoints=standards['refused_D_points'], hardwarePermit=False)


if __name__ == '__main__':
    print(json.dumps(checked_replay(), sort_keys=True))
