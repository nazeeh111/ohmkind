"""Render release metrics only when the test run points at the installed bundle."""
from pathlib import Path
import argparse
import hashlib
import json

base=Path(__file__).resolve().parents[1]
root=base.parent


def data(name):
    return json.loads((base/'data'/(name+'.json')).read_text())


def ensure(ok,reason):
    if not ok:raise ValueError(reason)


def report():
    active=data('all')
    for name,key in active['bundles'].items():
        ensure(hashlib.sha256((root/name).read_bytes()).hexdigest()==key,'Run all --record against the current bundle first')
    stamp=active['bundles']['Ohmkind.html']
    inherited=data('inherited/all')
    ensure(inherited['source']['Ohmkind.html']==stamp,'Diagnostic run belongs to a different release')
    m=data('inherited/summary')
    table=[]
    for k,name in [('passive','Passive'),('active','Ideal active'),('multistage','Two stages'),('all','Combined')]:
        r=m[k]
        table.append(f"| {name} | {r['correct']}/{r['n']} | {100*r['coverage']:.0f}% | {r['misses']} | {r['false_alarms']}/{r['healthy']} | {r['p50_ms']:.3f} | {r['p95_ms']:.3f} | {r['max_ms']:.3f} |")
    rlc=[]
    for k,name in [('R','Resistance'),('C','Capacitance'),('L','Inductance'),('ambiguous','No unique part')]:
        r=m['rlc'][k]
        err='Withheld' if r['max_relative_error'] is None else f"{100*r['max_relative_error']:.4f}%"
        rlc.append(f"| {name} | {r['correct']}/{r['n']} | {err} |")
    rows='\n'.join(table)
    parts='\n'.join(rlc)
    s=data('screens')
    colors=data('contrast')
    fonts=data('previews')['typography']
    engine=data('engineering')
    study=data('probe')
    q=study['edgeCase']
    cross=data('stock')['independent']
    regression=data('replayed-cases')
    ui=data('frames')
    code=data('tools')
    notes=data('inherited/screen-check')
    stage=data('journeys')
    route=stage['route']
    version=data('kicad')['cli']
    return f"""# Ohmkind · release evidence

[Studio](../Ohmkind.html) · [Guide](README.md) · [Plan](PLAN.md) · [Probe targets](PROBE-PLAN.md) · [Reproduction](DEVELOPER.md) · [Run log](data/all.log) · [Checks and application hashes](data/all.json)

**Scope.** Local software, synthetic observations, native CAD readback and rendered application screens. No physical instrument, energized DUT, validated interlock or participant. All hardware stays disconnected. A repaired simulation does not establish electrical safety.

The complete run passed {active['groups']} groups, including one group of {len(inherited['passed'])} [inherited checks](data/inherited/all.log). The diagnostic inputs and cutoffs were reused. This is a repeatable regression on known synthetic families. It is not a new prospective blind diagnosis.

## Device and learning tools

- All {engine['goals']} reference cases passed across [eight starter designs](data/projects.json). Two-input devices each have 102 cases. Single-input devices each have 10. They cover nonempty trigger masks, sustained and short changes and the nominal and sampled R/C tolerance combinations. [Rule examples](data/examples.json) exercise 90 partial and complete answer sheets, all 10 representable input rules and 4,800 linked readings. Eight changes needed new tests.
- [Independent analog and controller replay](data/engineering.json) checked {engine['voltageSamples']:,} voltage samples. The largest difference from the separate two-state matrix reference was {engine['peakVoltError']:.3g} V against the 0.25 mV target. The C++17 host controller agreed on {engine['controllerRows']:,} rows with {engine['decisionMismatches']} mismatched decisions. Very small numerical differences describe agreement between equations only.
- [Individual test replay](data/replayed-cases.json) checked {regression['exportRows']:,} CSV rows including {regression['failures']} deliberately exposed failures across three additional edits. A zero wait can let a short disturbance through. A changed design must be rechecked even after a promising preview.
- [Personal trace](examples/fern-sensors.csv) · [fit results](data/journeys.json). A 150 → 190 ms change reduced disagreements from 9 to 1 of 400 samples. One mismatch remains at sample 222, counting from one. The design still passed the separate reference goals. This uses the same example for fitting and scoring.
- [Parts comparison](data/stock.json) checked {cross['rankedRows']} ranked rows with {cross['halfPowerRoots']} independent numerical half-power calculations over {cross['uniquePairs']} distinct R/C pairs. The largest normalized discrepancy was {cross['maxRelativeError']:.3g}. Ranking uses the worst relative deviation at nominal and four sampled combinations, with 1% R and 10% C tolerance and a fixed receiver. The analog response can extend above the 100 Hz controller's Nyquist frequency of 50 Hz.
- The separate [lab book](../Ohmkind-Lab.html) offers five illustrated predictions. Its [structure check](data/labbook.json) covers 12 choices and their feedback, five labeled figures and the local links. Browser rendering remains unverified.
- [Local proposal and CLI tests](data/tools.json) recorded {len(code['cli'])} CLI cases, {len(code['stdio'])} stdio cases and {len(code['denied'])} refused operations. Zero hosted model calls. [Shelf tests](data/session.json) compared two complete traces, two practice surfaces, a nonstandard C5 placement, reopening nine projects and 15 invalid variants. Checks are retired on import.

## Board and files

![A selected capacitor, its leads and pads](preview/pcb.png)

The 30.48 × 27.94 mm two-input example covers connectors, resistors and capacitors. Its parts estimate is $1.32. In the constrained routing example the path length went from {route['length']} mm to {route['shorter']} mm while J1 and C2 remained locked. The router is a bounded search. [Travel and routing cases](data/journeys.json) · [Sample ZIP](examples/fern-review.zip).

KiCad {version} processed eight saved devices and three layout variations. The independent release audit matched 99 native source files byte for byte, checked 144 terminal assignments and found 234 visible schematic segments in the corresponding native exports. The saved reports show zero ERC, DRC, parity or unconnected findings. Three damaged designs were rejected by the native tools. A deliberately invisible wire plot was caught by the separate visibility test. [Native results](data/kicad.json) · [Raw reports](data/kicad) · [Geometry and CAM checks](data/engineering.json) with {len(engine['refused'])} negative controls.

The card omits processor, sensor, ADC, actuator, drivers, power and protection. The separate CAM readback is a consistency test for the generated subset. Physical fit, assembly, vendor rules, insulation, stability, crosstalk, thermal behavior and manufacture are unverified. No hardware was ordered.

## Independent observations and repair

The [pre-existing diagnosis plan](../revd/PLAN.md) sets at least 90% accuracy per family, at least 95% determinate coverage, at most 5% false alarms, zero missed direct supply shorts and software p95 below 2 s. The classifier reads the [unlabeled fixtures](../revd/data/challenge.json.gz) and freezes [first calls](data/inherited/calls.json) before the separate grading command reads the [labels](../revd/data/ground-truth.json). The labels, designs and generation methods have been seen in prior development.

| Family | Correct | Coverage | Misses | False alarms / healthy | p50 ms | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
{rows}

[Full breakdown](data/inherited/summary.json) · [Input digests](data/inherited/build.json) · [Repair traces](data/inherited/repair-log.json). No missed direct supply shorts. The test includes 18 wrong-capacitor cases that passed DC and 18 contact faults. All {m['interventions']} fault fixtures used one oracle restoration each. Independent synthetic follow-ups verified {m['verified']} repairs by repeating structure, identity, DC, step, gain and phase checks. The timings cover software analysis on this host. They exclude physical acquisition, human decisions, repair work and mechanical delay. They can vary substantially with machine load.

A second [guided practice run](data/physical-practice.json) used seven failure types on each of two layouts. Fourteen were rechecked, with signals initially withheld in ten. An incorrect replacement was tried before the correct one. [Wrong capacitor](examples/repair-capacitance.json) · [Occupied with poor contact](examples/repair-contact.json). The software distinguishes visible positions, electrical contacts, conductor equivalence and supported identities. A position alone never proves a value.

| Independently generated impedance cases | Correct | Maximum relative error |
| --- | ---: | ---: |
{parts}

[Sweeps](../revd/data/sweeps.json.gz) · [Estimates](data/inherited/estimates.json). These are separate synthetic impedance cases. The refusal group covers ambiguous observations. A unique in-circuit identity generally requires enough independent information about other branches. No automatic all-hole Kelvin measurement or unambiguous identification of every inserted part was demonstrated.

## AD2 and the high-impedance limit

![The raw response misses the five-degree target in a controlled example](preview/probe.png)

The [SDK replay](../reve/checks/sdk_pair.py) exercised finite input blocks through a test double. There were 20 sequential blocks across two captures with two simultaneous channels in each block. The [two records](../reve/examples/receiver-project.json) have nearly identical 1 V DC readings. At 1 ms the step values are 0.09624 V before and 0.63685 V after. [View the comparison](../reve/examples/bench-record.html). A one-pole fit near 988 nF is a circuit equivalent. Its agreement with separate step samples cannot identify which parallel component caused it. [Record states and six refusals](data/bench-records.json).

The [earlier D receiver study](../revd/REPORT.md) predicts −0.02746 dB and −4.04995° at nominal 100 kΩ and 10 kHz. Its stressed phase loss is 4.659°. An additional 1 pF changes that to {q['absolute_deg']:.4f}°. **The raw 5° target is still missed.** D still rejects this calibration. The application keeps this decision visible.

The new [Probe lab](app/probe.js) separates the absolute receiver response from the perturbation at the circuit node. At the same stressed edge the node changes by about 4.203°. Adding 0.25° of provisional residual error gives a 4.453° bound for a proposed relative comparison. A simulated paired through recording produced {q['relative_deg']:.4f}° error in that example. The through ratio cancels common receiver effects and leaves the loading in place.

- [Independent nodal comparison](data/probe.json) covered {study['grid']['points']} modeled conditions. Maximum discrepancy was {study['grid']['worst']:.3g} across numerical outputs.
- [Raw phasors and model data](data/probe-raw.json.gz) cover {study['series']} synthetic series over 12 routes, two channel orders, seven frequencies and four added tap loads. Each series uses separate through, check and test blocks, each with simultaneous channel values. {study['decisions']['admitted']} were inside the modeled comparison criteria. {study['decisions']['refused']} were rejected for excess loading. The largest admitted phase error was {study['maximum']['relative_deg']:.4f}° and gain error was {study['maximum']['relative_db']:.4f} dB. Seventeen further damaged records were refused.
- The 50 mV signal floor per 1 V input, 0.10 dB and 0.25° residual allowances and perturbations are study assumptions. Actual noise, drift, calibration, timing alignment, phase skew, probe loading and common-mode behavior require measurement. This study cannot override D or authorize a measurement.
- [Earlier sequential scan and switching evidence](../revd/REPORT.md) includes a 4.17313 s virtual 12-strip survey, 0.144° from 40 ns skew at 10 kHz, ±5 µs nearest-sample timing at 100 kS/s and modeled charge injection. The impedance and high-impedance response calibrations remain distinct.

## Visual and interaction checks

- [Studio layout run](data/screens.json) covered {s['total']:,} layouts, {s['count']} states and {s['items']:,} control instances, including widths from 320 to 1640 px and specific breakpoint neighbors. There were {len(s['issues'])} reported geometry issues and {len(s['ellipses'])} shortened labels in this set. The geometry check includes 44 px targets and projects transformed markings into the frame.
- [Native preview records](data/previews.json) cover {fonts['files']} SVGs, {fonts['labels']:,} directly placed labels measured using Core Text, {len(fonts['messages'])} findings and 24 retained previews. [Flat contrast check](data/contrast.json) sampled {colors['sampled_labels']:,} labels with {colors['flagged']} flags. Neither test covers every pixel, device or font.
- [Motion series](data/frames.json) covers {len(ui['adjacent'])} consecutive rendered views and {ui['ticks']} simulated playback updates. The [tour](../Ohmkind-Tour.html) uses 251 distinct full or delta images over 696 ticks at 24 fps, lasting 29 seconds. The native and independent PNG readers checked the source pixels. The player fixture checked every image, six chapter jumps, reverse seeks, visibility pause and keyboard stepping. [Timeline](brand/scene-index.json) · [Frame hashes](brand/film-index.json).
- [Earlier Studio checks](data/inherited/screen-check.json) exercised {notes['total']} layouts. [Learning lab](data/inherited/labs-palette.json) and [Studio](data/inherited/studio-palette.json) contrast checks remain separate. [Review responses](reviews/visual-response.md) record the corrections.
- These views came from the application renderer, with navigation, input, keyboard, drop, export and replay events run against the bundled handlers in a simulated document. Native SVG rasterization was used for visual review. Live browser behavior, touch hardware, screen readers and user comprehension remain unverified.

## Hardware and human evaluation remain open

[Rev D drawings, parts and CAM](../revd/hardware/BUILD.md) · [BOM](../revd/hardware/bom.csv) · [Estimated totals](../revd/hardware/cost.json) · [Firmware](../revd/firmware). The 60-position, ordinary-lead guide estimate is $39.66, or $71.80 with receiver. The engineering set including separate cold selectors, cutoff, split pickup and safety allowance is $316.95 before optional camera. AD2 and laptop are assumed available. Actual pricing has not been verified.

No physical cutoff, isolation, discharge verification, current limit, optical detection, contact pickup, live AD2 operation or high-impedance accuracy has been demonstrated. Use only offline simulation for this release. Keep sources disconnected, no mains. Firmware, drawings and tools do not authorize power.

[Counterbalance plan](../revc/human.py) · [Protocol](../revd/PLAN.md). The handler check generated all six orderings and 54 planned sessions. There are zero participants. Human accuracy, false alarms, interventions, task time, comparative advantage and savings are unmeasured. The oracle repair count cannot be interpreted as human effort.
"""


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--record',action='store_true')
    dest=base/'RESULTS.md'
    text=report()
    if p.parse_args().record:dest.write_text(text)
    ensure(dest.read_text()==text,'Reconcile the current evidence with RESULTS.md')
    print('Report matches release evidence.')

