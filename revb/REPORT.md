# BenchGuide B qualification record

**Decision: continue unpowered engineering evaluation.** Physical protection, interlocks, sensing and human benefits remain unverified. The two suites below have different evidence sources. Never pool them into a physical success rate.

| Check | Result in the packaged run |
|---|---|
| Python integration and regression | 23 passed |
| Legacy passive, ideal active and two-stage examples | 96/96 diagnoses, 84/84 oracle repairs, 96.6 ms p95 |
| Sensor-domain RC replay | 60/62 correct including two deliberate abstentions, 96.77% coverage, 684.6 ms p95 |
| RC known faults | 0 misses in 48 complete faults |
| RC healthy negatives | 0 false alarms in 12 |
| RC repair | 48 oracle interventions and 48 full rechecks passed |
| UI component exercise | 53 configurations, every pin, three plots, 46 saved repairs and import errors |
| PCB readback | Four new boards, 348 component drills, 64 vias and 101 nets. Minimum calculated inter-net gap 0.345 mm |
| Timer truth exercise | 480 digital scenarios including held requests, permit loss and assumed pulse widths |
| Physical bench and comparator trials | 0 |

The [pre-run plan](PLAN.md) and [original study](../PROTOCOL.md) set the targets. Timings are inclusive p95 for software analysis with cached predictions, excluding collection, USB, relay movement, optical processing, presentation, repair and people. Results vary with host load. No blind physical diagnosis was conducted. The original human allocation schedule assigns 18 slots across six system permutations and three families. Use a separate fault setter and blinded scorer. Comparator availability, recruitment, fault exemplar assignment, timing, intervention logging and participant-level inference remain outstanding.

## What each test establishes

The RC challenge generates ideal continuous two-pole responses from an analytical transfer function separately from the modified nodal solver. With seed 48904 it varies impedances, placement, contact resistance, amplifier offset and noise. It supplies normalized optical scores, tags, 66 pair observations and paired on/off Kelvin voltages. It does not simulate camera optics, switch glitches, actual pickup mechanics, cable pickup or semiconductor nonlinearity. Synthetic tags include the measured part value, making wrong-value classification easier. The adjacent evidence is important. All twelve tenfold-capacitance errors passed DC and failed frequency magnitude. Occupied poor contacts are distinguished from missing leads. Two optical dropouts yielded unknown. Their unknowns count against all-input accuracy. Post-repair records are generated healthy examples, never inferred repairs.

Predictions were made in a separate process without opening the label or repair files. The authors knew the generator and fault families. This is label-separated regression, with no independent physical sample. [Inputs](data/inputs.json.gz) · [Predictions](data/calls.json) · [Answer key](data/labels.json) · [Post-repair inputs](data/returns.json.gz) · [Traces](data/traces.json) · [Summary](data/summary.json) · [C distribution rerun](../revc/data/legacy-run.txt) · [Original B run](data/run.txt).

The SDK substitute tests enumeration, explicit serial selection, configuration, simultaneous channel reads, sequential frequency and strip changes, sample reduction, diagnosis, cleanup and a partial capture. The link tests stale replies. These checks use synthetic I/O. The WaveForms framework was absent. Live SDK behavior, GPIO, flash/boot, trigger timing and AD2 accuracy require bench tests.

The [loading model](data/budget.json) assumes a buffered equivalent input of 100 MΩ, 95 pF and 10.1 kΩ series impedance. A 100 kΩ source loses 0.11% at DC but an additional 1.56 dB and 33.28° at 10 kHz. This misses the raw high-impedance target. Calibrate and include the actual network in simulation. Reject unvalidated corrections. Even a 1 µs skew contributes 3.6° at 10 kHz. A hypothetical 1 pC injection initially shifts 95 pF by 10.53 mV. Eleven sequential pair requests require at least 4.05 s from first to last start under the host spacing policy. The 5 s physical scan target has little margin.

The [logic cases](data/logic.csv) and [copper reconstruction](data/copper.json) establish internal design consistency within their models. They do not validate propagation delay, dynamic edge hazards, hardware safety, package fit or manufacturability. The [independent review](../reviews/revb.md) led to the arming change and timing interlock. The [resolution](../reviews/revb-resolution.md) lists remaining gates. The child packet integrity check does not imply reviewer sign-off on the changes.

The Mac refused loopback binding even on retry. Local browser previews were unavailable. HTTP handler tests used in-memory requests. UI checks used an event harness and inspected SVG markup. Appearance, OS-specific behavior and accessibility still require a real browser pass.
