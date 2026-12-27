# Ohmkind · release evidence

[Studio](../Ohmkind.html) · [Guide](README.md) · [Plan](PLAN.md) · [Probe targets](PROBE-PLAN.md) · [Reproduction](DEVELOPER.md) · [Run log](data/all.log) · [Checks and application hashes](data/all.json)

**Scope.** Local software, synthetic observations, native CAD readback and rendered application screens. No physical instrument, energized DUT, validated interlock or participant. All hardware stays disconnected. A repaired simulation does not establish electrical safety.

The complete run passed 38 groups, including one group of 37 [inherited checks](data/inherited/all.log). The diagnostic inputs and cutoffs were reused. This is a repeatable regression on known synthetic families. It is not a new prospective blind diagnosis.

## Device and learning tools

- All 448 reference cases passed across [eight starter designs](data/projects.json). Two-input devices each have 102 cases. Single-input devices each have 10. They cover nonempty trigger masks, sustained and short changes and the nominal and sampled R/C tolerance combinations. [Rule examples](data/examples.json) exercise 90 partial and complete answer sheets, all 10 representable input rules and 4,800 linked readings. Eight changes needed new tests.
- [Independent analog and controller replay](data/engineering.json) checked 17,160 voltage samples. The largest difference from the separate two-state matrix reference was 4.44e-16 V against the 0.25 mV target. The C++17 host controller agreed on 78,416 rows with 0 mismatched decisions. Very small numerical differences describe agreement between equations only.
- [Individual test replay](data/replayed-cases.json) checked 85,050 CSV rows including 34 deliberately exposed failures across three additional edits. A zero wait can let a short disturbance through. A changed design must be rechecked even after a promising preview.
- [Personal trace](examples/fern-sensors.csv) · [fit results](data/journeys.json). A 150 → 190 ms change reduced disagreements from 9 to 1 of 400 samples. One mismatch remains at sample 222, counting from one. The design still passed the separate reference goals. This uses the same example for fitting and scoring.
- [Parts comparison](data/stock.json) checked 332 ranked rows with 420 independent numerical half-power calculations over 84 distinct R/C pairs. The largest normalized discrepancy was 1.11e-15. Ranking uses the worst relative deviation at nominal and four sampled combinations, with 1% R and 10% C tolerance and a fixed receiver. The analog response can extend above the 100 Hz controller's Nyquist frequency of 50 Hz.
- The separate [lab book](../Ohmkind-Lab.html) offers five illustrated predictions. Its [structure check](data/labbook.json) covers 12 choices and their feedback, five labeled figures and the local links. Browser rendering remains unverified.
- [Local proposal and CLI tests](data/tools.json) recorded 21 CLI cases, 21 stdio cases and 12 refused operations. Zero hosted model calls. [Shelf tests](data/session.json) compared two complete traces, two practice surfaces, a nonstandard C5 placement, reopening nine projects and 15 invalid variants. Checks are retired on import.

## Board and files

![A selected capacitor, its leads and pads](preview/pcb.png)

The 30.48 × 27.94 mm two-input example covers connectors, resistors and capacitors. Its parts estimate is $1.32. In the constrained routing example the path length went from 84.455 mm to 78.105 mm while J1 and C2 remained locked. The router is a bounded search. [Travel and routing cases](data/journeys.json) · [Sample ZIP](examples/fern-review.zip).

KiCad 10.0.8 processed eight saved devices and three layout variations. The independent release audit matched 99 native source files byte for byte, checked 144 terminal assignments and found 234 visible schematic segments in the corresponding native exports. The saved reports show zero ERC, DRC, parity or unconnected findings. Three damaged designs were rejected by the native tools. A deliberately invisible wire plot was caught by the separate visibility test. [Native results](data/kicad.json) · [Raw reports](data/kicad) · [Geometry and CAM checks](data/engineering.json) with 13 negative controls.

The card omits processor, sensor, ADC, actuator, drivers, power and protection. The separate CAM readback is a consistency test for the generated subset. Physical fit, assembly, vendor rules, insulation, stability, crosstalk, thermal behavior and manufacture are unverified. No hardware was ordered.

## Independent observations and repair

The [pre-existing diagnosis plan](../revd/PLAN.md) sets at least 90% accuracy per family, at least 95% determinate coverage, at most 5% false alarms, zero missed direct supply shorts and software p95 below 2 s. The classifier reads the [unlabeled fixtures](../revd/data/challenge.json.gz) and freezes [first calls](data/inherited/calls.json) before the separate grading command reads the [labels](../revd/data/ground-truth.json). The labels, designs and generation methods have been seen in prior development.

| Family | Correct | Coverage | Misses | False alarms / healthy | p50 ms | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Passive | 48/48 | 100% | 0 | 0/6 | 3.732 | 439.822 | 711.604 |
| Ideal active | 48/48 | 100% | 0 | 0/6 | 5.616 | 531.907 | 857.634 |
| Two stages | 48/48 | 100% | 0 | 0/6 | 14.307 | 812.421 | 1011.945 |
| Combined | 144/144 | 100% | 0 | 0/18 | 5.105 | 643.000 | 1011.945 |

[Full breakdown](data/inherited/summary.json) · [Input digests](data/inherited/build.json) · [Repair traces](data/inherited/repair-log.json). No missed direct supply shorts. The test includes 18 wrong-capacitor cases that passed DC and 18 contact faults. All 126 fault fixtures used one oracle restoration each. Independent synthetic follow-ups verified 126 repairs by repeating structure, identity, DC, step, gain and phase checks. The timings cover software analysis on this host. They exclude physical acquisition, human decisions, repair work and mechanical delay. They can vary substantially with machine load.

A second [guided practice run](data/physical-practice.json) used seven failure types on each of two layouts. Fourteen were rechecked, with signals initially withheld in ten. An incorrect replacement was tried before the correct one. [Wrong capacitor](examples/repair-capacitance.json) · [Occupied with poor contact](examples/repair-contact.json). The software distinguishes visible positions, electrical contacts, conductor equivalence and supported identities. A position alone never proves a value.

| Independently generated impedance cases | Correct | Maximum relative error |
| --- | ---: | ---: |
| Resistance | 28/28 | 0.0245% |
| Capacitance | 28/28 | 0.0291% |
| Inductance | 28/28 | 0.0045% |
| No unique part | 28/28 | Withheld |

[Sweeps](../revd/data/sweeps.json.gz) · [Estimates](data/inherited/estimates.json). These are separate synthetic impedance cases. The refusal group covers ambiguous observations. A unique in-circuit identity generally requires enough independent information about other branches. No automatic all-hole Kelvin measurement or unambiguous identification of every inserted part was demonstrated.

## AD2 and the high-impedance limit

![The raw response misses the five-degree target in a controlled example](preview/probe.png)

The [SDK replay](../reve/checks/sdk_pair.py) exercised finite input blocks through a test double. There were 20 sequential blocks across two captures with two simultaneous channels in each block. The [two records](../reve/examples/receiver-project.json) have nearly identical 1 V DC readings. At 1 ms the step values are 0.09624 V before and 0.63685 V after. [View the comparison](../reve/examples/bench-record.html). A one-pole fit near 988 nF is a circuit equivalent. Its agreement with separate step samples cannot identify which parallel component caused it. [Record states and six refusals](data/bench-records.json).

The [earlier D receiver study](../revd/REPORT.md) predicts −0.02746 dB and −4.04995° at nominal 100 kΩ and 10 kHz. Its stressed phase loss is 4.659°. An additional 1 pF changes that to 5.0168°. **The raw 5° target is still missed.** D still rejects this calibration. The application keeps this decision visible.

The new [Probe lab](app/probe.js) separates the absolute receiver response from the perturbation at the circuit node. At the same stressed edge the node changes by about 4.203°. Adding 0.25° of provisional residual error gives a 4.453° bound for a proposed relative comparison. A simulated paired through recording produced 4.1986° error in that example. The through ratio cancels common receiver effects and leaves the loading in place.

- [Independent nodal comparison](data/probe.json) covered 896 modeled conditions. Maximum discrepancy was 1.13e-13 across numerical outputs.
- [Raw phasors and model data](data/probe-raw.json.gz) cover 672 synthetic series over 12 routes, two channel orders, seven frequencies and four added tap loads. Each series uses separate through, check and test blocks, each with simultaneous channel values. 648 were inside the modeled comparison criteria. 24 were rejected for excess loading. The largest admitted phase error was 4.5387° and gain error was 0.0423 dB. Seventeen further damaged records were refused.
- The 50 mV signal floor per 1 V input, 0.10 dB and 0.25° residual allowances and perturbations are study assumptions. Actual noise, drift, calibration, timing alignment, phase skew, probe loading and common-mode behavior require measurement. This study cannot override D or authorize a measurement.
- [Earlier sequential scan and switching evidence](../revd/REPORT.md) includes a 4.17313 s virtual 12-strip survey, 0.144° from 40 ns skew at 10 kHz, ±5 µs nearest-sample timing at 100 kS/s and modeled charge injection. The impedance and high-impedance response calibrations remain distinct.

## Visual and interaction checks

- [Studio layout run](data/screens.json) covered 5,208 layouts, 121 states and 160,001 control instances, including widths from 320 to 1640 px and specific breakpoint neighbors. There were 0 reported geometry issues and 0 shortened labels in this set. The geometry check includes 44 px targets and projects transformed markings into the frame.
- [Native preview records](data/previews.json) cover 242 SVGs, 14,186 directly placed labels measured using Core Text, 0 findings and 24 retained previews. [Flat contrast check](data/contrast.json) sampled 14,200 labels with 0 flags. Neither test covers every pixel, device or font.
- [Motion series](data/frames.json) covers 137 consecutive rendered views and 219 simulated playback updates. The [tour](../Ohmkind-Tour.html) uses 251 distinct full or delta images over 696 ticks at 24 fps, lasting 29 seconds. The native and independent PNG readers checked the source pixels. The player fixture checked every image, six chapter jumps, reverse seeks, visibility pause and keyboard stepping. [Timeline](brand/scene-index.json) · [Frame hashes](brand/film-index.json).
- [Earlier Studio checks](data/inherited/screen-check.json) exercised 1186 layouts. [Learning lab](data/inherited/labs-palette.json) and [Studio](data/inherited/studio-palette.json) contrast checks remain separate. [Review responses](reviews/visual-response.md) record the corrections.
- These views came from the application renderer, with navigation, input, keyboard, drop, export and replay events run against the bundled handlers in a simulated document. Native SVG rasterization was used for visual review. Live browser behavior, touch hardware, screen readers and user comprehension remain unverified.

## Hardware and human evaluation remain open

[Rev D drawings, parts and CAM](../revd/hardware/BUILD.md) · [BOM](../revd/hardware/bom.csv) · [Estimated totals](../revd/hardware/cost.json) · [Firmware](../revd/firmware). The 60-position, ordinary-lead guide estimate is $39.66, or $71.80 with receiver. The engineering set including separate cold selectors, cutoff, split pickup and safety allowance is $316.95 before optional camera. AD2 and laptop are assumed available. Actual pricing has not been verified.

No physical cutoff, isolation, discharge verification, current limit, optical detection, contact pickup, live AD2 operation or high-impedance accuracy has been demonstrated. Use only offline simulation for this release. Keep sources disconnected, no mains. Firmware, drawings and tools do not authorize power.

[Counterbalance plan](../revc/human.py) · [Protocol](../revd/PLAN.md). The handler check generated all six orderings and 54 planned sessions. There are zero participants. Human accuracy, false alarms, interventions, task time, comparative advantage and savings are unmeasured. The oracle repair count cannot be interpreted as human effort.
