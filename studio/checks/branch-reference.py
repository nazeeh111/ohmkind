#!/usr/bin/env python3
"""Simulated two-branch challenge, with an optional independent AC solve.

The original observation is a receiver peak in volts, corrected to a 1 V
drive. Check magnitude compatibility only. The selected tolerance corners
are probes of a prediction interval, not a proof over its whole domain.
"""
import argparse
import cmath
from itertools import product
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess

FREQ = 300
READING = 0.234413
ALLOWANCE = READING * abs(10**(.5/20) - cmath.exp(1j * math.pi/36)) + .0001
SCENARIOS = {'gold': (10000, 220e-9), 'R1': (21998.821227484717, 100e-9),
             'C1': (10000, 220e-9)}


def receiver(r, c):
    s = 2j * math.pi * FREQ
    tap_impedance = 1 / (1e-9 + s * 8e-12)
    shunt = s * (c + 1.8e-12) + 1 / (4700 + tap_impedance)
    return tap_impedance / ((4700 + tap_impedance) * (1 + r * shunt))


def samples():
    # A second passive branch cannot load an ideal source. Vary the
    # observed branch and the extra capacitor independently. The added
    # capacitor always goes on blue, even when the observation is gold.
    corners = [(1, 1, 1), *product((.99, 1.01), (.95, 1.05), (.95, 1.05))]
    for name, (r, c) in SCENARIOS.items():
        for nf in (100, 470):
            for dr, dc, extra in corners:
                yield name, nf, r * dr, c * dc, nf * 1e-9 * extra


def native(cases):
    # Solve separate before/after copies, keeping both branches and the
    # three strip receivers. Only the fixed numbers above enter the deck.
    deck = ['BenchGuide loaded RC branch reference', 'Vs tap 0 AC 1']
    targets = []

    def load(node):
        deck.extend([f'Rs{node} {node} y{node} 4700', f'Ri{node} y{node} 0 1G',
                     f'Ci{node} y{node} 0 8p', f'Cs{node} {node} 0 1.8p'])

    load('tap')
    for i, (name, _, r, c, extra) in enumerate(cases):
        for after in (0, 1):
            for gold in (False, True):
                node = ('g' if gold else 'b') + str(2*i + after)
                if gold == (name == 'gold'):
                    resistor, capacitor = r, c
                    targets.append('y' + node)
                else:
                    resistor, capacitor = 10000, 220e-9 if gold else 100e-9
                deck.extend([f'R{node} tap {node} {resistor:.17g}',
                             f'C{node} {node} 0 {capacitor:.17g}'])
                if after and not gold:
                    deck.append(f'Cx{node} {node} 0 {extra:.17g}')
                load(node)
    deck.extend(['.options reltol=1e-10 abstol=1e-14 vntol=1e-11',
                 '.control', 'set noaskquit', 'set numdgt=15', 'set nobreakpage',
                 f'ac lin 1 {FREQ} {FREQ}', *(f'print v({n})' for n in targets),
                 'quit', '.endc', '.end', ''])
    cmd = ['ngspice'] if shutil.which('ngspice') else ['stack+', 'native', 'ngspice']
    # This deck needs no scripts, libraries, per-user settings or output files.
    folder = str(Path(__file__).resolve().parent)
    env = dict(os.environ, HOME=folder, SPICE_SCRIPTS=folder, SPICE_LIB_DIR=folder,
               SPICE_USERHOME=folder, OMP_NUM_THREADS='1')
    proc = subprocess.run([*cmd, '-n', '-D', 'nospinit', '-b'], input='\n'.join(deck),
                          cwd=folder, env=env, text=True, capture_output=True, check=True, timeout=180)
    if re.search('error:|fatal:|aborted', proc.stdout + proc.stderr, re.I):
        raise ValueError('Failed AC analysis')
    values = re.findall(r'^v\((y[bg]\d+)\)\s+=\s*([-+.\deE]+),\s*([-+.\deE]+)\s*$',
                        proc.stdout, re.M)
    if [node for node, _, _ in values] != targets:
        raise ValueError('Missing or reordered ngspice voltages')
    return [complex(float(a), float(b)) for _, a, b in values]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native', action='store_true')
    args = parser.parse_args()
    cases = list(samples())
    solved = native(cases) if args.native else None
    rows, errors = [], []
    for i, (name, nf, r, c, extra) in enumerate(cases):
        before = receiver(r, c)
        after = receiver(r, c if name == 'gold' else c + extra)
        if solved is not None:
            errors.extend((abs(before - solved[2*i]), abs(after - solved[2*i+1])))
        if abs(abs(before) - READING) <= ALLOWANCE:
            rows.append(dict(scenario=name, addedNF=nf, before=abs(before), after=abs(after)))
    if any(not math.isfinite(e) or e > 1e-9 for e in errors):
        raise ValueError('Complex receiver voltage differs from ngspice')
    if {(r['scenario'], r['addedNF']) for r in rows} != set(product(SCENARIOS, (100, 470))):
        raise ValueError('Incomplete stimulus coverage')
    print(json.dumps(dict(rows=rows, maxErrorV=max(errors, default=None), physical=False,
                          hardwarePermit=False), allow_nan=False, separators=(',', ':')))


if __name__ == '__main__':
    main()
