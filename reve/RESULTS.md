# BenchGuide E · Verification record

[Try the app](../BenchGuide-E.html) · [Read a repair](examples/bench-record.html) · [Raw run](data/all.log) · [Run it yourself](DEVELOPER.md) · [Open limitations](../revd/hardware/BUILD.md)

**Software and simulation only.** The [full run](data/all.json) completed 20 groups against `d030e22ff8b8e8a8d9602712b5a7611a35957c259e026cadf9b7eff3aa7eea99`. The electrical prototype remains unpowered. There were no physical acquisitions, live browser sessions or participants in this evaluation. No hardware operation is authorized by a result here.

## A fault invisible at steady voltage

Open **Bench & AD2 → Observed → AD2 signal repair → Compare signals**. The expected part is 100 nF. Revision 7 reports a part near that value. Its dynamic response is much slower than expected. A failed performance check can justify inspecting the part and the surrounding load, even when the reported marking and DC both look right.

| Revision | Steady output | Output at 1 ms | Effective shunt | Range from R | Peak step mismatch to fit | First to last block completion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 7 | 0.999899 V | 0.09624 V | 988.13 nF | 978.31–998.32 nF | 0.177 mV | 3.66452 s |
| 8 | 0.999899 V | 0.63685 V | 98.82 nF | 97.83–99.83 nF | 0.219 mV | 3.66452 s |

The earlier acquisition fails the step, gain and phase checks. A board edit retires it. The next revision repeats structure, part identity, DC, step, gain and phase and passes in this simulation. The two captures together contain 20 sequential blocks, with the input and output sampled as a simultaneous pair **within each block**. The reported spans exclude startup and any time before the first block completes. The [WaveForms double](checks/sdk_pair.py) exercises the input calls with synthetic buffers. The vendor library, USB grounding and real channel skew remain untested.

The [estimator](app/explain.js) fits a single loaded RC topology. For angular frequency ω, it uses `Y = 1/Rin + jωCin` and `1/H = (1 + Rs·Y)(1 + jωR(C + Cstray)) + R·Y`. It combines estimates from useful tones by median. It requires at least two, rejects excessive loss or disagreement, then checks all available gain and phase points, DC and 60 separate step samples. The range varies the reported R by ±1%. It is not a statistical confidence interval. Parallel capacitance can produce the same output. This result cannot identify an individual component.

[Revision 7 inspection](data/before-inspection.json) · [Raw paired buffers](data/before-sdk.json) · [Revision 8 inspection](data/after-inspection.json) · [Raw paired buffers](data/after-sdk.json) · [Reopen the project](examples/receiver-project.json) · [Observed netlist](examples/observed.cir) · [Fit by frequency](data/bench.json)

## Evidence and repair integrity

- In **Loose lead**, 6 holes are occupied. Only 5 report good contact. The other lead has poor contact. The app withholds a complete netlist and signal verdict. Occupancy, contact, conductor groups and component identities are separate.
- The [bench run](data/bench.json) covers 10 imports and 55 refusal cases. The [edit suite](data/edits.json) checks 7 paths and rejects 24 changed or expired records. The [chronology suite](data/continuity.json) records 19 refusals and 15 successful retries with fresh valid inputs. Cases can overlap between suites.
- The [placement run](data/pin-map.json) exercises 2,640 assignments of three distinct strips with both terminal orders, checking free probe holes, labels, exports and contact failure. The [guided run](data/guided.json) exercises 8 builds, 28 repair histories and 18 imported-resistance cases. Practice repairs leave the learner's board separate.
- A session remembers edits, same-revision conflicts and reused acquisitions across project switches. Historical files have no authenticated source. A closed session cannot track a later physical change. The earlier [review](reviews/bench-return.md), [response](reviews/bench-response.md), [second review](reviews/second-return.md) and [new regressions](reviews/second-response.md) document failures, corrections and remaining limits. Both reviews raised blocking issues on earlier builds. The final fixes were regression-tested by the author.

## Previously defined diagnostic test

The [original targets](../revd/PLAN.md) were at least 90% accuracy per family, at least 95% determinate coverage, at most 5% false alarms, zero missed direct shorts and host p95 under 2 s. The [E acceptance plan](PLAN.md) preserves those checks. The original synthetic inputs were reused. Classification reads the observations separately from the labels and freezes the first calls before grading. This is a repeated regression test on known fixtures. A fresh independent physical holdout is still needed.

| Circuit | Correct | Accuracy | Coverage | Misses | False alarms | Missed shorts | Median | p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Passive | 48/48 | 100.0% | 100.0% | 0/42 | 0/6 | 0/6 | 1.26 ms | 436.18 ms |
| Ideal active | 48/48 | 100.0% | 100.0% | 0/42 | 0/6 | 0/6 | 3.65 ms | 505.98 ms |
| Two stages | 48/48 | 100.0% | 100.0% | 0/42 | 0/6 | 0/6 | 6.89 ms | 869.24 ms |
| All cases | 144/144 | 100.0% | 100.0% | 0/126 | 0/18 | 0/18 | 3.18 ms | 718.96 ms |

Peak host analysis time was 1942.90 ms. Timing excludes the user, acquisition, physical settling, file transfer and display. Elapsed times vary with host load. Each family includes six examples of each class. Healthy cases establish the false-alarm denominator. A wrong or withheld fault counts as a miss. Accuracy here concerns the first fault class. Many inputs supply part associations and values, so this score cannot establish visual recognition or the ability to locate an exact pin in a symmetric circuit.

All 18 wrong-capacitor cases passed DC in this set. The 126 interventions used the scripted ground truth. 126 fresh simulated revisions passed the repeated failure and functional checks. These are tests of the verifier. No autonomous or human repair rate follows from them.

[Generator](../revd/checks/challenge.py) · [Observations](../revd/data/challenge.json.gz) · [Labels](../revd/data/ground-truth.json) · [First decisions](data/studio/calls.json) · [Input hashes](data/studio/build.json) · [Timing and confusion counts](data/studio/summary.json) · [Fresh records](../revd/data/repairs.json.gz) · [Repair traces](data/studio/repair-log.json)

### Unknown components

| Synthetic case | Correct | Maximum relative value error |
| --- | ---: | ---: |
| Resistance | 28/28 | 0.0245% |
| Capacitance | 28/28 | 0.0291% |
| Inductance | 28/28 | 0.0045% |
| Withhold identification | 28/28 | — |

The [RLC set](../revd/data/sweeps.json.gz) includes masked values and unknown surrounding branches. [Estimates and abstentions](data/studio/estimates.json) are separate from diagnosis. The target was ≥95% correct well-conditioned types, ≤5% value error and refusal of all deliberately ambiguous cases. The high-impedance path has its own [reference checks](../revd/checks/calibration.py). No physical standard or component was measured.

## Experiments, interface and files

The [model runs](data/labs.json) include 160 combinations of settings, inputs and sampled tolerance corners, plus custom patterns. Of 110,192 voltage comparisons the largest absolute difference was 47.624 µV. The lamp and score button use an independent continuous two-pole reference and input generator. 0 sampled gate states disagreed. Cooling and tank use a 1,024-substep integration of the same network with a separate controller computation. These checks cover numerical consistency of the teaching models. They cannot establish how a physical pump, fan, sensor or controller will behave.

- [Model test](checks/labs.cjs) · [Regression thresholds](checks/limits.json) · [Starter scenarios](examples/night-light.json) · [Actions and expected outcomes](examples/night-light-events.json)
- [Interface geometry](data/screens.json) covered 111 states, 1,941 layouts and 40,104 control occurrences. The tested guided views had 0 geometry errors and 0 target types below 44 px. [Flat-color text checks](data/contrast.json) and [rendered previews](preview/) complement geometry checks. Studio uses a separate [legacy test](data/studio/screen-check.json) of 1,186 layouts with a 24 px minimum.
- [Mounted handler tests](checks/mount.cjs) exercised pointer and keyboard operation, file intake, download contents, edits, reduced motion, 3D and text mode with a simulated DOM. SVGs were rasterized with AppKit. Actual browser fonts, viewport behavior, screen readers, assistive input and usability still require direct testing.
- [Full Studio replay](data/studio/run.log) and [A through D rerun](data/base/run.log) run in separate temporary copies. The inherited Studio tests [select the E bundle and navigate to Studio](checks/inherited.py). The scoring criteria and earlier input files stay unchanged.

## Scope and cost

The [earlier margin study](../revd/REPORT.md) still applies. For 100 kΩ at 10 kHz the sampled buffered path stays just inside the 5° phase target. Adding 1 pF can break that limit. The 1 MΩ stress profile stays excluded. [Scan model](../revd/hi_z.py) · [Switch and leakage study](../revd/data/margins.json) · [Receiver simulation](data/base/sdk-check.json) · [Inhibited matrix](data/base/matrix.json)

The [cost estimates](../revd/hardware/cost.json) in USD assume an existing computer, camera and AD2. The offline lab needs no board. The ordinary practice surface is estimated at $3.50, the guide at $39.66, and the guide plus receiver at $71.80. The engineering set, including allowances for unfinished protection, is $316.95. These are budgets. Sourcing, physical fit, isolation, cutoff, contact reliability, accuracy, timing, cost and safe operation remain unverified. Keep J2 absent, power disconnected and all electrical drive inhibited. No mains.

The [study protocol](../revc/STUDY.md) allocates six system orders across 54 planned sessions for BenchGuide, an ordinary breadboard with AD2 and Toastboard. [Human observations](../revc/data/human-status.json) are empty. There is no measured advantage in speed, learning, accuracy or interventions.
