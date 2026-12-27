# BenchGuide Rev A verification

**Synthetic regression only.** This page covers the legacy suite rerun for the C distribution. The study interface withheld the answer file from classification. The simulator, fault templates and decision rules were developed together. Fixtures directly supply independent-looking tag, occupancy and contact fields. The classifier therefore sees information the physical board has yet to acquire. There was no independent blind hardware trial.

| Family | Correct | Determinate | Fault misses | False alarms | Software p95 |
|---|---:|---:|---:|---:|---:|
| Passive RC | 32/32 | 32/32 | 0/28 | 0/4 | 100.2 ms |
| Ideal active buffer | 32/32 | 32/32 | 0/28 | 0/4 | 20.3 ms |
| Two-stage ladder | 32/32 | 32/32 | 0/28 | 0/4 | 157.0 ms |
| All | 96/96 | 96/96 | 0/84 | 0/12 | 96.6 ms |

Seed 21120 generated four variants per class per family, half with relocated strips. Cases have small component variations and simulated measurement noise. Each class occurred twelve times across the families. The seven fault classes were short, wrong wiring, empty socket, poor contact, reversed capacitor, wrong capacitance and gain or attenuation error. No simultaneous faults were scored. All twelve direct supply bridges were recognized. Nominal responses are cached per deck, load and output. The inclusive p95 measures analysis of supplied observations only, excluding generation, capture, transport and human actions. With 32 cases per group, cold cache timing and host scheduling can dominate. Do not rank circuit difficulty by these times.

The software repeated all checks after 84 oracle restores and recorded 84 passing replays. The wrong-capacitor example substituted about 1 µF for 100 nF. DC passed while the step exceeded its band by up to 0.617 V and the frequency response by up to 18.98 dB and 45.31°. The next non-stimulating check was to read the part code. The restored case repeated structure, identity, DC, step, magnitude and phase checks. In the poor-contact example an occupied R1 lead maps to an open endpoint. The structural failure prevents a functional pass. Regression tests also reject a failed repair, stale binding and missing pair evidence.

## Audit trail

* [Pre-run targets](PROTOCOL.md), [full confusion and timing](results/summary.json), [test log](results/tests.txt).
* [Observations and sampled responses](results/observations.json), [predictions with follow-ups](results/predictions.json), [held-out answer file](results/answers.json).
* [Restored records](results/repairs.json), [repair traces](results/traces.json), [illustrative diagnosis](results/diagnosis.json), [example recheck](results/recheck.json).
* [Unexecuted counterbalance schedule](results/allocation.csv) uses three six-person blocks. Each order appears once per block. Family assignment rotates across blocks. Each system receives each family equally often. Skill, exemplar and fault randomization remain to be implemented with actual participants.
* [Hardware budget](results/budget.json), [independent numerical calibration examples](results/calibration.json), [assembly and safety gates](hardware/BUILD.md).

## Release decision

Keep receive routing physically inhibited and firmware locked. Malformed evidence found during the [independent safety review](reviews/first.md) is now rejected. A software timeout could be delayed by USB output. This is mitigated by disabling the route. Independent hardware cutoff remains unproven. The revised review packet verifies file integrity only.

A manufacturing check reconstructed 109 plated holes and 25 centerline nets from the generated carrier files. The design has not undergone vendor CAM review, assembly or physical test. The carrier relies on external sensors and a future protected scan fixture. Live AD2 reads, contact discrimination, model fidelity, switching accuracy, loading, timing, calibration, fault containment and physical repair rates are unverified. The ordinary breadboard and Toastboard comparisons have zero observations. No human time savings, intervention reduction or safety claim is supported.
