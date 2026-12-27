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
    history=data('inspection-history')
    failed,_,repaired=history['inspections']
    timing_cases=data('timing')
    ranked=data('timing-search')
    seq=json.loads((base/'receiver/sequence/report.json').read_text())
    ensure(seq['program']==stamp and seq['passed'],'Recheck electrical integration')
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
    pairs=data('experiments')
    short=data('short-screens')
    before,after=data('viewport-before'),data('viewport-after')
    lead=json.loads((base/'receiver/summary.json').read_text())
    cad=json.loads((base/'receiver/draft/record.json').read_text())['cad']
    spice=json.loads((base/'receiver/native/readback.json').read_text())
    native=spice['frequency']
    trace=data('trace')
    pulse=spice['transient']
    cap=spice['bench']['matches']
    ensure(trace['sha256']==active['bundles']['Ohmkind-Trace.html'] and not trace['issues'],'Different native worksheet')
    second=json.loads((base/'study/first-run/results.json').read_text())
    followup=second['families']['all']
    repeated=json.loads((base/'study/replay.json').read_text())
    tested=repeated['result']
    timing=tested['families']['all']
    lessons=data('guides')
    ensure(repeated['original']==second['bundle'] and repeated['current']==tested['bundle']==lessons['sha']==stamp and after['sha']==stamp,'Stale comparison or diagnosis')
    ensure(second['passed'] and second['first_program'] and not short['issues'],'Review follow-up findings')
    return f"""# Ohmkind · release evidence

[Studio](../Ohmkind.html) · [Guide](README.md) · [Plan](PLAN.md) · [Probe targets](PROBE-PLAN.md) · [Reproduction](DEVELOPER.md) · [Run log](data/all.log) · [Checks and application hashes](data/all.json)

**Scope.** Local software, synthetic observations, native CAD readback and rendered application screens. No physical instrument, energized DUT, validated interlock or participant. All hardware stays disconnected. A repaired simulation does not establish electrical safety.

The complete run passed {active['groups']} groups, including one group of {len(inherited['passed'])} [inherited checks](data/inherited/all.log). The diagnostic inputs and cutoffs were reused. This is a repeatable regression on known synthetic families. It is not a new prospective blind diagnosis.

## Learn in the working studio

![The integrated learning page showing the plant, the breadboard and voltage step](preview/guides.png)

Open [the exercise book](../Ohmkind-Lab.html) or choose **Learn** on a large display. On a phone choose **Guided experiments** at the top of the tools menu. Each guide opens in its own tab. The orange shortcut and the outlined control use the same simulation command.

The [exercise checks](data/guides.json) verified {lessons['checks']} steps over {len(lessons['runs'])} runs at five widths, including the actual B5 to C5 placement, the delayed flag, a wrong replacement and its recheck. Another fixture activated all 37 steps through the [mounted controls](checks/guide-mount.cjs), tried keyboard exit, switched to the text view, changed screen size and dropped a circuit file. The fixtures emulate events. They do not measure a real browser, screen reader, or participant.

[Change the input](../Ohmkind.html#try-shadow) · [Place R1](../Ohmkind.html#try-placement) · [Check the repair](../Ohmkind.html#try-repair)

## A shadow interrupts the timer

![A laptop layout with the device, the two inputs and the timing marks visible together](preview/desk-flag.png)

Use **Let soil dry**, **Rule met** and **What if?**, then choose 100 ms of darkness. The [sample runs](examples/fern-shadow.json) start with the same sensor history. Light drops below the active range at 540 ms. The rule becomes true again at 640 ms. The 150 ms wait starts again and the flag request moves from 670 to 790 ms. The shortest shadow that changes the request in this example is 20 ms.

![The 100 ms interruption shifts the flag request by 120 ms](preview/what-if.png)

The [experiment checks](data/experiments.json) exercised {len(pairs['cases'])} pairs. A separate state-transition calculation reproduced {pairs['samples']:,} voltage samples and {pairs['controllerTicks']:,} controller ticks. The largest voltage difference was {pairs['peak_V']:.3g} V. The independent duration search checked {pairs['holdsChecked']:,} possible holds across {pairs['shortest']} searches. {pairs['restored']} complete runs were reconstructed. [Compressed samples](data/experiments.json.gz) · [Procedure](checks/experiment.py). No prior test score or measurement can be issued by a comparison.

## Device and learning tools

- All {engine['goals']} reference cases passed across [eight starter designs](data/projects.json). Two-input devices each have 102 cases. Single-input devices each have 10. They cover nonempty trigger masks, sustained and short changes and the nominal and sampled R/C tolerance combinations. [Rule examples](data/examples.json) exercise 90 partial and complete answer sheets, all 10 representable input rules and 4,800 linked readings. Eight changes needed new tests.
- [Independent analog and controller replay](data/engineering.json) checked {engine['voltageSamples']:,} voltage samples. The largest difference from the separate two-state matrix reference was {engine['peakVoltError']:.3g} V against the 0.25 mV target. The C++17 host controller agreed on {engine['controllerRows']:,} rows with {engine['decisionMismatches']} mismatched decisions. Very small numerical differences describe agreement between equations only.
- [Individual test replay](data/replayed-cases.json) checked {regression['exportRows']:,} CSV rows including {regression['failures']} deliberately exposed failures across three additional edits. A zero wait can let a short disturbance through. A changed design must be rechecked even after a promising preview.
- [Personal trace](examples/fern-sensors.csv) · [fit results](data/journeys.json). A 150 → 190 ms change reduced disagreements from 9 to 1 of 400 samples. One mismatch remains at sample 222, counting from one. The design still passed the separate reference goals. This uses the same example for fitting and scoring.
- [Parts comparison](data/stock.json) checked {cross['rankedRows']} ranked rows with {cross['halfPowerRoots']} independent numerical half-power calculations over {cross['uniquePairs']} distinct R/C pairs. The largest normalized discrepancy was {cross['maxRelativeError']:.3g}. Ranking uses the worst relative deviation at nominal and four sampled combinations, with 1% R and 10% C tolerance and a fixed receiver. The analog response can extend above the 100 Hz controller's Nyquist frequency of 50 Hz.
- The separate [lab book](../Ohmkind-Lab.html) offers seven illustrated predictions. Its [structure check](data/labbook.json) covers 17 choices and their feedback, seven labeled figures and the local links. Browser rendering remains unverified.
- [Local proposal and CLI tests](data/tools.json) recorded {len(code['cli'])} CLI cases, {len(code['stdio'])} stdio cases and {len(code['denied'])} refused operations. Zero hosted model calls. [Shelf tests](data/session.json) compared two complete traces, two practice surfaces, a nonstandard C5 placement, reopening nine projects and 15 invalid variants. Checks are retired on import.

### Why did one sample still disagree?

After changing only the timer, the flag request drops at 2.22 s while the CSV still requests a high output. The on-delay cannot hold a gate open once it releases. The [additional design search](TUNING-PLAN.md) left the source file, thresholds and capacitors alone. Of {ranked['designs']:,} resistor and timer settings, {ranked['matching']} matched the CSV at nominal values and all 16 tolerance combinations. The selected 13 kΩ and 15 kΩ resistors with a 180 ms timer produced 400 of 400 requested outputs on that file and passed the 102 ordinary behavior tests. The worst response in those tests increased from 170 ms to 210 ms.

| Simulation | Exact runs out of 425 | Both edges within 10 ms | Worst edge error | Sample disagreements |
| --- | ---: | ---: | ---: | ---: |
| Original | {timing_cases['original']['exact']} | {timing_cases['original']['withinOneTick']} | {timing_cases['original']['worstEdgeMs']} ms | {timing_cases['original']['wrongSamples']:,} |
| Timer only | {timing_cases['delay']['exact']} | {timing_cases['delay']['withinOneTick']} | {timing_cases['delay']['worstEdgeMs']} ms | {timing_cases['delay']['wrongSamples']:,} |
| Resistors and timer | {timing_cases['selected']['exact']} | {timing_cases['selected']['withinOneTick']} | {timing_cases['selected']['worstEdgeMs']} ms | {timing_cases['selected']['wrongSamples']:,} |

These are 25 separate signal sequences with staggered sensor changes at 17 settings each, after selection. The compiled C++ controllers matched an independent solver over {sum(timing_cases[k]['compiledRows'] for k in ['original','delay','selected']):,} rows, including the original input. These checks supplement the main suite. They do not establish accuracy between the component corners, response to arbitrary noise or physical performance. No CSV input counts as a bench inspection.

[Try the comparison](examples/fern-timing.json) · [Review the change](examples/fern-timing-change.json) · [Search](data/timing-search.json) · [Independent checks](data/timing.json) · [Raw training traces](data/timing-inputs.json.gz) · [Generated controller](examples/fern-timing.hpp)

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

### Two faults on the same simulated board

The [case](../Ohmkind.html#case-01) starts with {failed['contact']}. The lead is present. No signal is credited on that inspection. On revision 7 all six contacts look good and DC passes, but the step, gain and phase fail. The step at 1 ms changes from {history['inspections'][1]['point']} to {repaired['point']} on revision 8. All four checks now pass. The slower response alone cannot identify a particular capacitor.

The [file replay](data/inspection-history.json) kept the first failure at revision {history['firstFailure']} and compared only revisions {history['compared'][0]} and {history['compared'][1]}. It covered {len(history['states'])} states, {len(history['files'])} file opens including both pending edits, {len(history['refused'])} refusals and {len(history['noncomparable'])} deliberate differences that blocked a paired comparison. Reviewing an older inspection left the current project and report unchanged. This is a regression example outside the blind trials.

[Complete history](preview/sequence.png) · [Earlier step on a phone](preview/sequence-review-phone.png)

### Fresh draw with new design values

The [follow-up protocol](study/PLAN.md) fixed the program and targets before generation. The [new study](study/README.md) changed nominal values and affected lead positions within the same three synthetic families. [First decisions](study/first-run/blind/first.json) were frozen before grading. The classifier returned {followup['correct']}/{followup['count']} correct, {100*followup['coverage']:.0f}% coverage, {followup['misses']} misses, {followup['false_alarms']} false alarms and a p95 of {followup['p95_ms']:.2f} ms. All 18 separate incomplete or stale controls were withheld. All 12 deliberately wrong replacements were rejected. The 84 simulated restorations each passed a fresh recheck. [Scoring](study/first-run/results.json) · [Attempt traces](study/first-run/scoring/rechecks.json). This exercise does not establish performance with real instruments or people.

### Was the diagnosis preserved after adding guides?

The study above used the original frozen program. The [new build replay](study/replay.json) reran the existing records. All {repeated['sameVerdicts']} first decisions, including the 18 controls, matched in every field except elapsed time. All {repeated['sameRepairHistories']} repair histories matched in full. P95 for the 96 main cases on replay was {timing['p95_ms']:.2f} ms. The combined targets on replay were {'met' if tested['passed'] else 'not met, see the recorded breakdown'}. The replay reuses the original cases and does not increase the sample size.

## Independent simulator and the loaded repair

[Scrub the two captures](../Ohmkind-Trace.html) · [Comparison plan](receiver/SPICE-PLAN.md) · [Results](receiver/native/readback.json) · [Raw AC points](receiver/native/measurements.json.gz) · [Raw waveforms](receiver/native/waveforms.f64le.gz)

ngspice {spice['release']} solved {native['networks']} receiver networks at {native['native_points']:,} electrical frequency points. Applying the two skew signs separately gives {native['with_skew']:,} comparisons with the original grid. Maximum complex error was {native['max_complex_difference']:.3g} V/V and maximum DC transfer difference was {native['max_dc_difference']:.3g} V/V. Both solvers use the same linear component assumptions.

The {spice['waveforms']} waveforms contain {spice['samples']:,} time and voltage pairs. Over {pulse['corners']} receiver cases the largest aligned sample difference was {pulse['aligned_difference']:.3g} V per volt from 50 to 250 µs. The earlier samples differed by as much as {pulse['early_difference']*1000:.3f} mV per volt. Maximum overshoot reached {100*pulse['overshoot']:.3f}%. A wrong 33 pF part missed 5°. Opposite skew put the apparent reading below 5° while the circuit itself exceeded the limit.

| Simulated acquisition | DC | Step at 1 ms | ngspice at 1 ms | Step, gain and phase |
| --- | ---: | ---: | ---: | --- |
| Before | {cap['before']['sdk_dc']:.5f} V | {cap['before']['sdk_1ms']:.6f} V | {cap['before']['simulated_1ms']:.6f} V | Failed all three |
| After | {cap['after']['sdk_dc']:.5f} V | {cap['after']['sdk_1ms']:.6f} V | {cap['after']['simulated_1ms']:.6f} V | Passed all three |

The loaded filter used separate virtual input and output probes. The acceptance band uses the design, part tolerances and check allowances. The solver residual uses the known simulated part values instead. A separate capacitor in parallel reproduced the faulty curve. It is unsafe to infer a unique part identity from that curve. [Worksheet checks](data/trace.json) compared {trace['plotted']:,} cursor states and all {trace['csvRows']} CSV rows. This was a simulated document, without a browser or hardware.

### Can a signal identify the faulty part?

The [second simulator test](receiver/SEQUENCE-PLAN.md) used ngspice {seq['ngspice']} to solve 36 loaded circuits from the simulated lead positions. Across {seq['points']:,} raw time samples, the electrical models cover four passive filters, four ideal buffers and four two-stage ladders. Increasing C1 to 3.3 times its stated value gave essentially the same response as an extra 2.3 times that capacitance in parallel. The largest difference on the 60-point step grids was {seq['maxDifference']['step']:.3g} V. These observations do not distinguish the two causes.

The [initial receiver-style run](receiver/sequence/first/report.json) failed its goal. All twelve amplifier branches were correctly withheld by the passive receiver restriction. On the [corrected simulation replay](receiver/sequence/report.json) the active cases used model-only data. The 12 receiver refusals remain mandatory. [What changed](receiver/SEQUENCE-NOTES.md).

- Located {seq['contact']} poor contacts, kept {seq['blocked']} incomplete repairs open even though DC passed, and verified {seq['repaired']} subsequent repairs in simulation.
- Accepted {seq['controls']} one-repair controls and refused {seq['refused']} attempts to reapply expired observations.
- [Raw samples](receiver/sequence/adaptive.f64le.gz) · [Decks, DC and AC](receiver/sequence/measurements.json) · [Input files](receiver/sequence/inputs.json.gz) · [File replay](receiver/sequence.cjs).

The electrical states are shared between branches. These counts describe known-answer software tests outside the blind cohorts. In a fresh session, open a [filter](examples/repair-filter.json), [buffer](examples/repair-buffer.json) or [ladder](examples/repair-ladder.json) project and choose **History** to inspect all three records.

## AD2 and the high-impedance limit

![The raw response misses the five-degree target in a controlled example](preview/probe.png)

The [SDK replay](../reve/checks/sdk_pair.py) exercised finite input blocks through a test double. There were 20 sequential blocks across two captures with two simultaneous channels in each block. The [two records](../reve/examples/receiver-project.json) have nearly identical 1 V DC readings. At 1 ms the step values are 0.09624 V before and 0.63685 V after. [View the comparison](../reve/examples/bench-record.html). A one-pole fit near 988 nF is a circuit equivalent. Its agreement with separate step samples cannot identify which parallel component caused it. [Record states and six refusals](data/bench-records.json).

The [earlier D receiver study](../revd/REPORT.md) predicts −0.02746 dB and −4.04995° at nominal 100 kΩ and 10 kHz. Its stressed phase loss is 4.659°. An additional 1 pF changes that to {q['absolute_deg']:.4f}°. **The raw 5° target is still missed.** D still rejects this calibration. The application keeps this decision visible.

The new [Probe lab](app/probe.js) separates the absolute receiver response from the perturbation at the circuit node. At the same stressed edge the node changes by about 4.203°. Adding 0.25° of provisional residual error gives a 4.453° bound for a proposed relative comparison. A simulated paired through recording produced {q['relative_deg']:.4f}° error in that example. The through ratio cancels common receiver effects and leaves the loading in place.

- [Independent nodal comparison](data/probe.json) covered {study['grid']['points']} modeled conditions. Maximum discrepancy was {study['grid']['worst']:.3g} across numerical outputs.
- [Raw phasors and model data](data/probe-raw.json.gz) cover {study['series']} synthetic series over 12 routes, two channel orders, seven frequencies and four added tap loads. Each series uses separate through, check and test blocks, each with simultaneous channel values. {study['decisions']['admitted']} were inside the modeled comparison criteria. {study['decisions']['refused']} were rejected for excess loading. The largest admitted phase error was {study['maximum']['relative_deg']:.4f}° and gain error was {study['maximum']['relative_db']:.4f} dB. Seventeen further damaged records were refused.
- The 50 mV signal floor per 1 V input, 0.10 dB and 0.25° residual allowances and perturbations are study assumptions. Actual noise, drift, calibration, timing alignment, phase skew, probe loading and common-mode behavior require measurement. This study cannot override D or authorize a measurement.
- [Earlier sequential scan and switching evidence](../revd/REPORT.md) includes a 4.17313 s virtual 12-strip survey, 0.144° from 40 ns skew at 10 kHz, ±5 µs nearest-sample timing at 100 kS/s and modeled charge injection. The impedance and high-impedance response calibrations remain distinct.

## A separate phase lead design

![The receiver study catches a shift at the node that is masked by the readout](preview/tap.png)

The [receiver proposal](receiver/README.md) adds two resistors and a capacitor in local feedback per channel. In the same stressed +1 pF example its modeled raw shift is {abs(lead['comparison'][1]['with_lead']):.4f}° instead of {q['absolute_deg']:.4f}°. The circuit still sees {abs(lead['comparison'][1]['node']):.4f}° of disturbance. With +3.5 pF and −40 ns skew the reading appears inside 5° while the disturbance is {abs(lead['witness']['node_deg']):.4f}°. The app rejects that example.

The [model](receiver/summary.json) covers {lead['ac']:,} frequency conditions and {lead['stepCases']} transient cases. The worst modeled phase shift was {lead['worst']['raw_deg']:.4f}°, gain error {lead['worst']['raw_db']:.4f} dB and DC error {lead['worst']['dc_mv']:.3f} mV. Maximum aligned step error was {100*lead['max_aligned']:.3f}% and early overshoot reached {100*lead['early_overshoot']:.3f}%. [Raw records](receiver/responses.json.gz) · [SPICE AC readback](receiver/netlist.json) · [Illustration and model cross-check](receiver/display.json). Agreement between numerical formulations cannot verify amplifier stability, settling, actual loads, protection or the physical amplifier.

The [board audit](receiver/draft/record.json) compared {cad['terminals']} terminals, {cad['values']} values and {cad['plotted_segments']} plotted wire segments. The native ERC, DRC and schematic parity checks found no issues with the active rules. Deliberately damaging a track width, component value and feedback path exercised the rejection paths. The board is for review only. The [BOM](receiver/draft/receiver-bom.csv) estimates a $2.40 increment, or $74.20 with the guide. The candidate cannot grant power, override a previous calibration refusal or reuse measurements.

## Visual and interaction checks

- [Earlier geometry](data/viewport-before.json) and [revised geometry](data/viewport-after.json) cover the same 13 laptop sizes. The complete set of chosen device, timing, sensor and signal controls fit before scrolling on {after['above']}/{len(after['cases'])} revised views and {before['above']}/{len(before['cases'])} earlier views. The page can still scroll for secondary controls. The comparison bounds the app's drawing area. Window chrome, scrollbars and zoom vary in a real browser.
- [Additional height checks](data/short-screens.json) cover {short['layouts']:,} combinations and {short['targets']:,} control instances. All {short['aboveFold']:,} targeted device cases kept the signal, time jumps and experiment button visible.

- [Studio layout run](data/screens.json) covered {s['total']:,} layouts, {s['count']} states and {s['items']:,} control instances, including widths from 320 to 1640 px and specific breakpoint neighbors. There were {len(s['issues'])} reported geometry issues and {len(s['ellipses'])} shortened labels in this set. The geometry check includes 44 px targets and projects transformed markings into the frame.
- [Native preview records](data/previews.json) cover {fonts['files']} SVGs, {fonts['labels']:,} directly placed labels measured using Core Text, {len(fonts['messages'])} findings and {len(data('previews')['previews'])} retained previews. [Flat contrast check](data/contrast.json) sampled {colors['sampled_labels']:,} labels with {colors['flagged']} flags. Neither test covers every pixel, device or font.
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

