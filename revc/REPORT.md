# BenchGuide C · Verification record

**Decision — ready for offline practice and engineering review. Keep physical outputs inhibited.** The evidence below comes from software, generated inputs and a simulated instrument. There were zero energized builds, physical scans, real AD2 captures, safety qualifications, participants or head-to-head human sessions.

## What the simulated bench found

In a 10 kΩ filter, replacing 100 nF with 1 µF makes charging slower while leaving the final voltage essentially unchanged. All 15 injected decade errors passed the DC check and failed frequency magnitude. In the default exercise, the step is about 0.63 V beyond the expected band near 2.7 ms. The next low-risk check is to inspect the part marking. A fresh revision must repeat the original failures and the full functional set.

![Wrong capacitor passing DC and failing dynamic checks](data/capacitance.png)

The sensor replay detects six adapters before receiving any contact proof. The independent measurement then shows roughly 12.4 Ω at an occupied B5. Removing the lead clears the old contact evidence. Reinsertion establishes only a new location until another reading arrives. The [separate saved snapshot](examples/saved-station.json) uses a different simulated Kelvin fixture near 12 Ω. Its remaining contacts and network are unresolved. Compare the [station view](data/station.png) with the [practice sweep](data/in-place.png).

## Primary label-separated trials

The [acceptance plan](PLAN.md) sets at least 90% correct overall and per family, at least 95% determinate coverage, no missed direct supply bridges, at most 5% false alarms on healthy cases and p95 software time below 2 s. The grader counts abstentions as incorrect. Each row contains five healthy builds and five examples of each single fault. Seven classes cover absence, contact, wiring, supply short, polarity, wrong capacitance and excess attenuation. There were 15 occupied poor contacts, 15 direct shorts and 15 healthy negatives overall.

| Model family | Correct | Determinate | Misses | False alarms | Software p95 |
|---|---:|---:|---:|---:|---:|
| Passive RC | 40/40 | 40/40 | 0/35 | 0/5 | 39.5 ms |
| Ideal active buffer | 40/40 | 40/40 | 0/35 | 0/5 | 340.3 ms |
| Two-stage ladder | 40/40 | 40/40 | 0/35 | 0/5 | 189.1 ms |
| All C trials | 120/120 | 120/120 | 0/105 | 0/15 | 199.8 ms |

All 105 interventions were simulated restores supplied by the generator. All 105 later revisions passed the repeated structural, identity, DC, step, magnitude and phase checks. No operator performed these repairs. No missed direct shorts were observed. The p95 uses the nearest rank over whole-record analysis in Node. It excludes case generation, sensor latency, transport, plotting, rework and human interpretation. It is sensitive to host scheduling.

The [generator](checks/challenge.py) randomized positions, resistor codes, load, passive variation, pickup noise and offsets using seed 912603. It uses closed-form AC transfer functions and an independently evaluated state matrix exponential for the step. The app uses modified nodal analysis, a backward-Euler step, 60 samples at 50 µs and seven tones from 10 Hz to 10 kHz. It includes two input loads, per-net strays and up to six device tolerance corners varied in all combinations. The acceptance margin adds 20 mV DC, 5% of source amplitude, 0.5 dB and 5°. Actual parasitics and nonlinearities have yet to be measured. The corner envelope is a numerical approximation.

Classification and grading ran in separate processes. The [classifier](checks/evaluate.cjs) writes [predictions](data/calls.json) and [sweep estimates](data/estimates.json) before reading answers. The [build hashes](data/build.json) bind the HTML, inputs and predictions. The authors knew the templates and classes. The generator supplies part readings, and structural faults commonly have no capture. The task is correspondingly easier than open-ended diagnosis. The accuracy table describes this controlled distribution. It does not estimate performance on novel devices, combined faults or physical users.

[Raw challenges](data/challenge.json.gz) · [Held labels](data/ground-truth.json) · [Replacement records](data/repairs.json.gz) · [Exact repair traces](data/repair-log.json) · [Full metrics](data/summary.json) · [Run log](data/combined-run.txt)

## Identifying a passive part

The objective was ≥95% correct type, ≤5% relative error for each well-conditioned class and no definite answers for deliberately ambiguous cases. The independent synthetic generator supplies complex open, short, known load, withheld reference and sample ratios. Half the identifiable examples in each class have a known two-resistor bypass. A sweep covers 100, 300, 1,000 and 3,000 Hz. The [sweep data](data/sweeps.json.gz) and [key](data/sweep-key.json) are separate.

| Input | Correct result | Largest absolute relative value error |
|---|---:|---:|
| Resistance | 20/20 | 0.01481% |
| Capacitance | 20/20 | 0.03863% |
| Inductance | 20/20 | 0.00345% |
| Unknown or masking parallel path | 20/20 withheld | No unique estimate |

Small errors reflect the matched idealized fixture and deliberately light noise. On a checked practice circuit the app can instead simulate a sweep across a chosen pair in the observed graph, with the source disconnected in the model. The estimator sees ratios and other branches, without the target value. It rejects corrupted paths, poorly conditioned subtraction and unknown active off-state behavior. The two-stage example recovers C1 and withholds R2 and C2. A calibrated physical impedance source, range switching and fixtures still need to be developed and validated. See the [separate impedance and scan calibration procedures](hardware/BUILD.md).

## Stress tests and defects found

**ID contacts can fail independently.** Extra resistance on the ID pin can look exactly like another resistor. The [supplementary plan](ROBUSTNESS.md) and [raw tag runs](data/tag-inputs.json.gz) cover three frames per trial, all 20 codes and 20 repeats at seven extra-resistance levels. This was a follow-up sensitivity exercise after the primary trial. No per-trial labels from this test are mixed into the primary score.

| Extra series resistance | Correct ADC assignments | ADC rejected | Wrong ADC assignments | Wrong after printed-code match |
|---:|---:|---:|---:|---:|
| 0 Ω | 400 | 0 | 0 | 0 |
| 50 Ω | 400 | 0 | 0 | 0 |
| 150 Ω | 358 | 42 | 0 | 0 |
| 330 Ω | 218 | 182 | 0 | 0 |
| 510 Ω | 160 | 180 | 60 | 0 |
| 1 kΩ | 100 | 180 | 120 | 0 |
| 2.2 kΩ | 40 | 220 | 140 | 0 |

The cross-check refused the 320 wrong assignments when given correct independent labels. It did not recover the missing IDs. Across all seven artificial stress levels there were 1,676 correct assignments, 804 ADC refusals and 320 wrong ADC assignments before the check. The mix is a sensitivity sweep, with no assumed field prevalence. The [results](data/tag-sensitivity.json) do not bound camera or label error. In a separate [optical test](checks/markers.py), synthetic cropped images exercised every site, 20 patterns and 160 rotation or reflection variants. Four damaged or unstable input cases were refused. Tag-only serial IDs are provisional. The station requires matched optical evidence before displaying a contact measurement.

- [40 further incomplete or edited records](data/refusals.json) all lost the healthy verdict. Reusing old calibration, duplicate acquisitions, conflicting revisions, unknown contact or missing evidence cannot verify a repair.
- A floating-point timestamp error caused an intermittent missing contact check. The fix preserves exact time for the newest frame. A second regression concerned missing capture IDs. Such readings now remain stale. The [station test](checks/station.cjs) exercises 298 snapshots from the actual Python writer, four fractional clocks, all ten stages, a stalled file, reconnection, disagreement with the optical code and a saved snapshot.
- [Submitted review findings](reviews/evidence.md) and [hardware findings](reviews/hardware.md) led to [evidence changes](reviews/evidence-response.md), [circuit changes](reviews/hardware-response.md) and [additional tests](reviews/qualification-followup.md). Pinned-file integrity checks do not confer independent approval of later revisions.

## App and acquisition

- **60 states × 15 widths**, 320 to 1,520 pixels. All 900 rendered scenes passed the hit-target bounds and overlap assertions with the 2 px tolerance in [screens.cjs](checks/screens.cjs). Both phone and desktop vector views were visually inspected. The [mount test](checks/shell.cjs) exercises the bundled event handlers in a simulated DOM. Native Chrome, OS file permissions, Web Serial, the accessibility tree, real browser font layout and live serial equipment were not tested. The local server tests used in-memory HTTP requests.
- **292 workbench control actions**, 360 alternate starts, 21 practice repairs and an additional 57 in-place actions passed. The [LTspice reference example](https://github.com/analogdevicesinc/ltspice-reference/blob/main/ai_ref/SCHEMATIC-REFERENCE.md) exposed an AC-only source issue. The [reference and mirrored exercises](data/imports.txt) subsequently passed. The [provided mirrored example](examples/mirror.asc) also checks polarity handling. KiCad S-expression and XML exports resolve to the same filter as the standard schematic. Unsupported devices and unresolved models stop import.
- **23 legacy integration tests**, five indicator and hardware tests, three contact tests and two receiver tests passed. The SDK simulator produced 18 channel reads over nine sequential captures. Two channels share each block. [Inspection](data/sdk-inspection.json), [raw ADC blocks](data/sdk-raw.json), [converted evidence](data/sdk-import.json) and [zero-corrected contact input](data/kelvin-raw.json) are synthetic. A deliberate 240 ms overrun invoked OFF. Timing of the simulated I/O uses a controlled clock. No physical protection or bandwidth follows from this test.
- Earlier sets remain separate. A scored 96/96 with 84/84 simulated restores and a 96.6 ms p95. B scored 60/62 including two deliberate optical-dropout abstentions, 96.77% coverage, 48/48 simulated restores and a 684.6 ms p95. See [the rerun](data/legacy-run.txt), [A](../RESULTS.md) and [B](../revb/REPORT.md).

## Engineering limits

The [four C CAD readbacks](data/copper.json) covered 519 component holes, 90 vias and 206 distinct per-board nets across the four unique designs. Minimum modeled inter-net clearance was 0.345 mm. The [guard model](data/guard.json) accepted 20 aligned poses and blocked 420 wrong poses under the stated rigid model. Logical tests covered 780 lamp and column selections, 4,096 selector combinations, faults in each of 26 SPI transfers and 480 B cutoff truth cases. None demonstrates real switch behavior or safety.

The [B error model](../revb/data/budget.json) assumes 10.1 kΩ series, 100 MΩ input and 95 pF. At 100 kΩ source impedance it predicts 0.11% DC loss, another 1.56 dB loss and −33.28° phase at 10 kHz. The raw path **misses** the voltage scan accuracy targets at high source impedance. A 1 µs skew adds 3.6° at 10 kHz. A 1 pC switching transient into 95 pF initially produces 10.53 mV. The 405 ms inter-request policy leaves only about 0.95 s beyond eleven start times for the 5 s survey goal. Separate calibration, actual loaded simulation, settling checks and direct timing are essential.

The [USD 735.76 engineering estimate](hardware/cost.json) assumes an existing laptop and AD2. The [build guide](hardware/BUILD.md) identifies unresolved physical work. Keep the DUT unpowered and both test and source paths locked. There are zero human results. The [study plan and scorer](STUDY.md) check all six counterbalanced orders. The [empty study status](data/human-status.json) deliberately reports no time savings.

## Design references

The workbench and lesson flow took cues from [Robotics Lab](https://robotics-lab-app.vercel.app/) and the local practice path from [Wokwi](https://wokwi.com/). [BuildPCB](https://buildpcb.tech/) and [BenchTwin](https://benchtwin.com/) informed the decision to keep design changes close to the engineering files. [Tinkercad Circuits](https://www.tinkercad.com/circuits) and [Blueprint](https://www.blueprint.io/) returned no readable body in the reference check. No product benchmark was inferred from a landing page. See [the study rationale](STUDY.md) for instrumentation and sensing comparators.
