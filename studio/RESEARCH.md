# From a question to a working test

A circuit simulator can show a correct waveform while someone has put a lead in the wrong hole. An assembly guide can light the right hole while the lead makes poor contact. The goal in BenchGuide is to help a learner tell which of those problems they have. The second goal is to let them change the design without losing the evidence that explained the first failure.

## What we learned from the product references

I inspected the public visual interfaces on each row, including the [Cuprio robot controller](https://cuprio.dev/app/preview/routing?board=robot). I also checked developer documentation where available. These are design references. There was no head-to-head study, signed-in feature audit or physical comparison.

| Reference | Observation | Decision to try in BenchGuide |
| --- | --- | --- |
| [Robotics Lab](https://robotics-lab-app.vercel.app/) | The opening board is large enough to study, with physical tasks nearby. | Give the plant alarm, socket exercise and contact failure an interactive first screen. Each continues into the working app. |
| [Cuprio](https://cuprio.dev/docs/interface) | The board has distinct stages and a visible place to review or change a proposal. | Keep the drawing visible beside its review. Confirm proposed edits and run the affected checks again before packaging. |
| [Wokwi](https://wokwi.com/) and its [diagram editor](https://docs.wokwi.com/guides/diagram-editor) | Examples provide a short route to a runnable project. The editor exposes connections. | Let people use the sample immediately. Accept either wiring order and validate the resulting connections. Support external viewing with the [logic analyzer format](https://docs.wokwi.com/guides/logic-analyzer). |
| [Tinkercad Circuits](https://www.tinkercad.com/circuits) and [Autodesk](https://www.autodesk.com/solutions/circuit-design-software) | The public page introduces electronics through recognizable parts. | Show the component, both leads and a destination before introducing the network table. |
| [Blueprint](https://www.blueprint.io/faq) | A project description can lead to a parts list, wiring diagram and build instructions. | Accept a short description, show assumed conditions, and keep an editable rule available. The local parser supports a limited set of inputs and outputs. |
| [BuildPCB](https://buildpcb.tech/) | The presentation links electronics, firmware, enclosure and manufacturing deliverables. | Update the case openings with the connector positions. Include controller source, schematic and fabrication data for the supported filter card in one reviewable draft. |
| [BenchTwin](https://benchtwin.com/) | The interactive workbench connects a virtual build with a visible response. | Show the device, current inputs and output at the same selected time. A physical record retains an independent clock and revision. |
| [siliXon](https://docs.silixon.io/designing/editor) | The board, schematic and component details share a workspace. | Select a designator and follow it between schematic, board and placement. On small screens keep the next repair above the long list of readings. |

## When the right answer is a partial diagnosis

[Work on testable components](https://oucsace.cs.ohio.edu/~starzyk/network/Research/Papers/Testable%20Components.pdf) asks which parameters can be recovered from the available observations. [Closed-loop input design](https://web.mit.edu/braatzgroup/Raimondo_Automatica_2016.pdf) exploits bounded sets and successive experiments to separate faults. We apply those ideas to an educational failure pattern. Selecting one apparently good explanation in the interface used to discard another viable connection on the next reading. The new search holds every probe assignment open until the observations exclude it. The [paired-branch experiment](JOINT.md) illustrates both a limit on historical inference and a way to separate prospective outcomes in simulation.

## When a scope recording loses its labels

[Digilent's Network Analyzer manual](https://files.digilent.com/manuals/WaveForms/3.25.1/network.html) describes the common input-on-channel-1 convention and a separate acquisition at each frequency. It also describes using a reference at an intermediate point in a multistage circuit. For a saved [oscilloscope](https://files.digilent.com/manuals/WaveForms/3.25.1/scope.html) file, these conventions alone cannot establish where the probes were.

BenchGuide makes the ordinary gain-note convention explicit. The exploratory search tries both channel orders and assumes one receiver at the circuit input. Two arbitrary intermediate points, unknown probe attenuation or sequentially sampled channels fall outside that search. A second file adds a frequency under the same assumed assignment. It cannot turn two independent captures into a shared timebase.

The [probe study](LOCATIONS.md) separates a missed label from a wrong component. A wrong value can produce a compelling but misplaced match to the schematic. In our [paired-branch test](DIAGNOSIS.md#when-the-circuit-is-wrong), checking for such a component became part of the first result after all 16 constructed faults misled the nominal search. Trying a candidate updates the unverified notes. It does not write to the board or upgrade those notes to measured evidence.

## When the hard part is choosing the next observation

A waveform mismatch is often easy to see. The harder question is which observation would separate multiple plausible causes without disturbing the circuit. Gao and colleagues studied selecting test points using information about groups of faults. [Test point selection for analog circuits](https://onlinelibrary.wiley.com/doi/10.1155/2014/259430). Other work connects test choice with identification of changed values in linear circuits. [Test selection and non-iterative identification](https://www.sciencedirect.com/science/article/pii/S0263224123006255). A real probe can alter the waveform it is meant to observe. [Tektronix on probe loading](https://www.tek.com/en/documents/application-note/how-oscilloscope-probes-affect-your-measurement).

BenchGuide takes a specific approach to this problem. Preserve all candidate intervals that survive the data, include the receiver on every sensed strip, and compare the largest groups that might still agree after a test. A useful second question is whether a different topology would fit even if only one value remains. The app constructs a series or parallel equivalent and tests the same substitution in both models. This is an illustration of an identifiability limit. There is no claim of a new theorem, optimal test sequence, or superiority over another tool.

The [method](DIAGNOSIS.md), [protocol](DIAGNOSIS-PLAN.md) and [individual trials](diagnosis-rows.json) keep inference separate from measurement. A separate native simulator generated observations with known errors. The analyzer saw only the chosen readings. The study used no physical instrument and had no participants.

### How a pair of waveforms becomes one observation

For a known frequency, fit three coefficients on each lane, a sine, a cosine and an offset. Derive amplitude and phase from the first two coefficients. The example uses the same time coordinates on both lanes. The choice of method follows the treatment of sine fitting in [NIST’s sampling system for phase-angle calibration](https://www.nist.gov/sites/default/files/documents/calibrations/92ncsl.pdf). It makes no claim to NIST accuracy. [Digilent’s WaveForms Scope manual](https://files.digilent.com/manuals/WaveForms/3.25.1/scope.html) describes exporting signals. BenchGuide accepts a [bounded subset of paired sample data](DIAGNOSIS.md#given-two-waveforms).

When the frequency is unknown, the browser estimates a period from rising crossings of the input and refines it by a local least-squares search. It honors the actual sample times. The reader rejects large gaps, weak signals, excessive residuals and changes between halves. That screening cannot certify a clock, clip level or absence of aliasing. In particular, the [AD2 scope input](https://files.digilent.com/manuals/WaveForms/3.24.3/start3.html) and the buffered strips are different receivers. The voltage-only CSV view reports the channel ratio without trying to certify the setup.

The [waveform test](checks/tone.cjs) checks 288 synthetic fits, including positive and negative phase, offsets, noninteger cycles and small deterministic perturbations. The errors are below 0.05 dB and 0.5°. Thirty adverse inputs were refused. A separate check uses the two original SDK simulations. It checks standards, routing and timing before calculating 32 single-channel sine fits. It compares the transfer ratios to the earlier independent Fourier reduction. It keeps the two short 10 Hz blocks separate. This is why a short simulated SDK block can pass a calibrated-record path while a CSV of its voltages alone may be refused.

The [recheck test](checks/recheck.py) reopens the generated project with the two surveys. It rejected 16 malformed or inconsistent inputs. A deliberately modified copy of the later simulated record retains the earlier failed response. New acquisition times alone do not let that repair pass.

### A second recording on an unfamiliar circuit

The [follow-up test](checks/after.cjs) computes six transfer functions without calling either network solver in the app. It combines the impedance of a series element with the shunt admittance and both receiver responses. The source peaks span 0.37 to 1.75 V. The cases include low-pass and high-pass RC networks, coil networks and ideal gain stages, including one that inverts the signal. Each circuit uses a different output label. Frequencies range from 67.245 to 5,112.4 Hz.

The test generates sample pairs with different DC offsets. It changes the series value by a factor of four, then submits both an unchanged case and a corrected one for each circuit. The original signal fails in all six. All six repeats of that failure are rejected. All six corrected cases are compatible. The maximum difference between the twelve reconstructed phasors and the independent calculation is 5.31 × 10⁻¹⁰ V in magnitude and 4 × 10⁻⁹ degrees in phase. These differences describe nearly ideal numerical examples. No instrument accuracy can be inferred from them. These are regression checks, outside the locked diagnosis study.

The voltage receiver attenuates the reference by the reciprocal of the magnitude of `1 + Rs/Rin + j 2πf Rs Cin`. In this expression `j` represents a quarter turn in the complex plane, `f` is the frequency, `Rs` is the series resistance and `Rin` and `Cin` are the receiver input resistance and capacitance. Multiplying the measured reference peak by this magnitude estimates the source peak. The comparison uses gain relative to that source and scales the result to the declared design drive. Independent clock verification, gain calibration and the physical receiver are still required to justify this conversion outside simulation.

### From a pad to its signal

I revisited the [Cuprio robot board](https://cuprio.dev/app/preview/routing?board=robot) beside the earlier BenchGuide editor. Cuprio makes layer controls and the current stage visible around the drawing. The old BenchGuide overlay could obscure a label, and the sidebar described an unrelated timing issue while the user examined copper. The new [pad tracer](README.md#trace-two-pads) puts the route, component boundaries and model voltages together. Both pins remain visible in the schematic and 3D views. The [cross-check](checks/copper.cjs) uses all-pairs distances on split drawing segments to check the production grid search, including crossings on opposite layers.

### Choosing a small set of observations

[Gao and coauthors](https://onlinelibrary.wiley.com/doi/10.1155/2014/259430) examine how tolerances and dependencies between test points affect analog fault diagnosis. [Tadeusiewicz and Hałgas](https://link.springer.com/article/10.1007/s10836-017-5650-4) study the choice of sources and measurement nodes for multiple deviations in linear circuits. BenchGuide keeps the source fixed and asks a narrower question. Among the points that pass the receiver model, which one or two distinguish the most pairs of displayed alternatives? Each comparison gets at most one count even when both points separate it. No independence assumption or likelihood is needed.

The [frozen evaluation](READING.md) tested this on six unfamiliar designs. In the extended arm the second suggestion changed or disappeared after seeing the first result in 20 of 24 cases. This supports showing the second check as provisional. [Outcomes and limitations](DIAGNOSIS.md#how-did-it-do-on-new-designs) include the four fixed-sweep abstentions on a single design and the elapsed-time misses.

### When a second explanation fits

[Trial 31](DIAGNOSIS.md#two-changed-values) showed why the interface separates a conditional diagnosis from a proposed counterexample. The first search left one resistor. Keeping the topology fixed and varying two passives produced another set of values explaining the same signals. The entry point for this exercise is [the ninth reading](https://nazeeh111.github.io/ohmkind/#dispute). The [scored case data](pair-rows.json) contain only the original eight readings for this example.

Two later runs tested the effect of allowing another measurement. In the [adaptive run](adaptive-rows.json), new observations eliminated real pairs in two cases. The [follow-up](tolerance-rows.json) tests the overlap of a neighboring part's tolerance with an independent indication. The [analysis](DIAGNOSIS.md#when-the-measured-value-differs-from-the-marking) includes those misses, eligible alternatives on intact controls, the targeted stress cases and the limits of the evidence.

### A negative control for a repair

A passive tied across an ideal input source can change without moving the signal anywhere else. An early version of the practice check credited a replacement whenever the later observations were inside the range. On an unfamiliar input shunt this credited even an unrelated replacement. The [regression test](checks/fault.cjs) now requires a demonstrated earlier inconsistency, screened repeat readings and a complete new response check. The [manual comparison](checks/after.cjs) separately withholds a verdict for a missing functional check or compatible initial readings. Neither can create a verified physical repair.

## Testing a proposed substitution

[Analog Devices describes parameter sweeps in LTspice](https://www.analog.com/en/resources/technical-articles/ltspice-using-the-step-command-to-perform-repeated-analysis.html). A learner often has the inverse question. Which resistor gets closest to a particular voltage at a particular time?

[Try the comparison](https://nazeeh111.github.io/ohmkind/#compare) with a goal of 0.35 V at 1 ms. The [search](design/compare.js) evaluates 25 candidate values for the sample resistor. It compares the four nearest nominal responses and the original across all four tolerance extremes for that filter. On this example, 22 kΩ gives about 0.365 V. A steady reading alone would hardly distinguish the substitution.

The search covers a finite set of values and discrete corners. It can return a closest choice that still misses the goal. The source circuit and proposed substitution use the same load. A new assembly starts with no recorded evidence. The [regression](checks/comparison.cjs) reads earlier ngspice results for 12 circuits and 36 separate signal traces, including electrically similar parallel and wrong-part cases. This tests agreement of the software models.

[SchemaBoard](https://researchprofiles.ku.dk/en/publications/schemaboard-supporting-correct-assembly-of-schematic-circuits-usi/) used integrated lighting to communicate placement and electrical relationships. BenchGuide marks the column and the exact hole on the virtual guide. A visual cue, an occupied site and a measured contact have different meanings. Compare the two ends of R1 in the loose-connection exercise.

### Choosing an informative sample

The [comparison](design/separation.js) uses predictions and, where available, an existing compatible reading. No probe placement or physical stimulus is requested. It is a way to inspect an existing result. Its order reflects how easy a reading is to interpret in a model. There is no claim of safety or minimum physical risk.

Both models use the same recorded input load or the stated default. BenchGuide checks nominal values and the combinations of tolerance extremes for up to five varying parts. The [diagnostic calculation](../revd/app/sim.js) expands both ranges by the existing comparison allowances. These are 20 mV for DC, 5% of input voltage for steps, 0.5 dB for gain and 5° for phase. The order is DC, then step, gain and phase. The first category with a positive gap wins. Within it the widest gap wins, with the earliest sample breaking ties. No comparison mixes units. Phase wraps at one turn. A phase range spanning half a turn is withheld.

The calculation separately solves the circuit without input taps, with taps at the circuit nodes and at the receiver inputs. It excludes a DC, step or frequency check if loading exceeds the stated comparison limits at any tested corner. The step check considers all 60 times. Gain and phase share the same seven frequency eligibility checks. A source impedance above 100 kΩ at DC or any tone rules out the comparison. The model omits unknown parasitics, timing jitter, frequency points between samples and intermediate tolerances.

The [regression](checks/separation.cjs) takes the 72 original and substituted ngspice cases below. For each family it recovers the widest step gap from the independently solved samples without using the app to choose the reference time. Both calculations gave the same best time and count of separate step samples.

| Circuit | Widest usable step gap | Time | Separated step samples |
| --- | ---: | ---: | ---: |
| Passive | 141.4 mV | 1.45 ms | 55 / 60 |
| Ideal active | 160.1 mV | 1.35 ms | 56 / 60 |
| Two stages | 128.5 mV | 2.40 ms | 48 / 60 |
| Coil | 133.2 mV | 50 µs | 4 / 60 |

For a different set of checks, the same 10 kΩ to 22 kΩ substitution leads to a steady reading with a second 10 kΩ resistor, a gain reading with a 1 nF shunt, phase with 330 pF and no separated sample with 100 pF. A reading inside a range is consistent with that modeled value at that sample. It cannot establish identity, isolation or a completed repair.

### A coil exposes a numerical error

[Input generator and checker](checks/ngspice.py) · [Reference values](spice-rows.json) · [Initial failure](spice-initial.json) · [Checked run](results.json)

The checker builds the circuits independently of the browser's importer. [ngspice 47](https://ngspice.sourceforge.io/docs.html) solves the loaded output for a 1 V input. Each non-ground node has a modeled receiver with a 4.7 kΩ series resistor, a 1 GΩ input in parallel with 8 pF, and a further 1.8 pF on the node. The transient stimulus rises in 10 ps. The app uses an ideal step. A [control script](https://ngspice.sourceforge.io/ngspice-control-language-tutorial.html) limits the reference time step to 100 ns and resamples at 50 µs intervals through 3 ms. Gain and phase use seven tones from 10 Hz to 10 kHz.

| Family | Circuits | What varied |
| --- | ---: | --- |
| Passive filter | 10 | R1 at 10 or 22 kΩ, nominal and four tolerance corners |
| Ideal controlled source | 18 | Same resistor change, nominal and eight corners including gain |
| Two-stage filter | 34 | Same resistor change, nominal and all sixteen corners |
| Coil and resistor | 10 | R1 at 100 or 220 Ω, nominal and four corners |
| Ambiguous capacitance | 2 | One 1 µF part or 100 nF and 900 nF in parallel |

The largest first-run difference was **207.53 µV** at the first 50 µs sample with 222.2 Ω and 9.5 mH. The original first-order implicit method missed its 100 µV target. The [correction](integration.js) follows the inductor state with 1,024 and 2,048 internal intervals per displayed sample at the default setting. [Richardson extrapolation](https://personal.math.ubc.ca/~feldman/m256/richard.pdf) uses twice the finer estimate minus the coarser estimate. Both histories stay independent. The correction is applied to the output of an inductive model, including the probe view. The explicit low-resolution teaching schedules are unchanged.

| Compared value | Count | Largest difference after correction | Original limit |
| --- | ---: | ---: | ---: |
| Steady voltage | 74 | <0.001 µV | 1 µV |
| Step voltage | 4,440 | 11.69 µV | 100 µV |
| Gain | 518 | <0.00000001 dB | 0.00001 dB |
| Phase | 518 | <0.00000001° | 0.0001° |

The worst remaining step difference was in the ideal active example. The ten coil cases differed by less than 0.08 µV. A second, fresh native run reproduced these results. A [separate pulse test](checks/integration.cjs) compares 476 time points against the analytic series RL solution. It includes drive reversals and checks both currents, both node voltages and the ratio between voltage and current across the resistor. A finite test set cannot establish convergence for arbitrary circuits or the performance of a physical receiver.

From the repository root, run the stored comparison, fresh simulation or pulse test. For a fresh simulation, use ngspice on the command path or the existing `stack+ native ngspice` tool. The checker only generates the fixed circuits above.

```sh
python3 -B studio/checks/ngspice.py
python3 -B studio/checks/ngspice.py --native
node studio/checks/integration.cjs
```

From a checkout containing the [numerical study revision](https://github.com/nazeeh111/ohmkind/tree/2b5af85377f63e0fa0f72146e3b9dc6eaf163538), `python3 -B studio/checks/ngspice.py --initial` reconstructs the earlier version in memory. It checks that every byte matches the original study fingerprint before comparing results. This command succeeds only if the original discrepancy recurs. It uses the existing local Git history when the interface has changed. A source ZIP without that history needs the linked version for this optional replay. It leaves the site and all stored records untouched.

### Exchange through a recording

[Wokwi documents VCD output](https://docs.wokwi.com/guides/logic-analyzer) and [channel naming](https://docs.wokwi.com/parts/wokwi-logic-analyzer). The [digital viewer](design/logic-trace.js) reuses the project's event parser. It reads a bounded VCD subset and can open the designer’s two twelve-bit ADC buses plus controller signals. The [tests](checks/logic.cjs) use a real simulator export, a pre-existing UART example, malformed inputs, a 1 ns pulse and a dense transition sequence. They do not establish compatibility with every analyzer or version. Device firmware, projects and component models are not interchangeable through a VCD file.

## Claims the interface must keep separate

- A planned circuit, a simulated placement and independent observations can disagree. Component value, lead presence, contact and electrical connection have distinct evidence.
- The logic model's sample interval is 10 ms. The AD2 replay has its own acquisition timestamps. The browser's drawing speed is neither of those clocks.
- A timing fit on one sequence can fail on others. [Independent check](../revf/checks/tune.py) and [per-run rows](../revf/data/timing.json) provide a reference for the 425-case comparison.
- The illustrated bodies and assembly lettering are guides. [Passive-card CAD validation](../revf/checks/kicad.py) and the [receiver study](../revf/receiver/README.md) cover different designs. Inspect every output against the selected hardware and its actual load before considering fabrication.

## When a short change gets through

The [pulse experiment](design/pulse.js) applies one sensor change during a four-second simulation. The other source, if present, is held active for a rule requiring both inputs, and inactive when either will do. Its filter still has to settle. The selected sensor changes after 100 ms. A row at 110 ms specifies its first changed interval. All voltages are normalized model inputs. No output or sensor is connected.

The search asks for the shortest change from 10 through 3000 ms, in 10 ms increments, that produces at least one on command before the recording ends. In the supported input stage the two real poles give a monotone step. Extending the pulse shifts the return step later. During the extended change and its tail the resulting voltage stays at least as far toward the active state. Sampling, quantization, separate trigger and release thresholds, the fixed rule and the on-delay preserve the ordering of the first on event. This justifies binary search on this model. The code checks the adjacent pair at the boundary. The argument does not apply to arbitrary analog circuits or feedback.

For each input in all eight examples, the [test](checks/pulse.cjs) also tries every available width in order. There are 3,600 ordinary cases and 46 additional widths on modified circuits. A separate calculation solves for the two time constants from the loaded circuit equations. It adds the rising and returning step responses directly at each timestamp, rounds the voltage to an ADC code and tracks elapsed time since the rule became true. On 482,800 samples the codes, logical states and holds matched. This compares two calculations of the same model. Physical latency and transfer accuracy remain unknown.

For the plant alarm at 150 ms, the nominal rule holds for 140 ms. Eight of the sixteen combinations of ±1% resistance and ±10% capacitance allow it to hold for 150 ms. The stay-off check takes the goal from the builder. The smallest 10 ms timer setting beyond the longest hold is 160 ms. Replay must pass at the nominal values and at every tested combination before offering this change. Another goal can still fail. The test count has no statistical interpretation and does not cover every point between the tested values.

## Alternate placements

A resistor turned end for end still connects the same two nets. Earlier placement code could accept the insertion and lose that orientation on the next replan. The [planner](placement.js) records the strip groups each seated lead can use in each orientation. If two choices contradict the occupied strips, choosing either one rules out the other. The planner propagates these constraints before it fills empty holes. Source pins, polarized capacitors and controlled sources retain their assigned terminals.

An [independent enumeration](checks/arrange.cjs) tried all allowed directions on each of 512 partial layouts for the four example networks. It and the new planner accepted the same 192. A separate ladder forced all nine resistors to face backwards. This check exercises orientation and fixed columns on circuits without synthesized jumpers. It does not prove the search complete on arbitrary imported networks.

The [layout comparison](design/arrange.js) uses a bounded search over whole strips and holes in one strip. It counts straight-line crossings, projections over occupied holes, sloping leads and the sum of terminal distances. When asked, it filters suggestions by the shortest resistor span. The compact filter preview drops from five columns to three, with a minimum resistor spacing of 10.16 mm still achievable. These distances are geometric predictions from the defined pitches. The drawing can establish neither lead clearance nor electrical performance.

### Selecting a socket in three dimensions

The [3D controls](design/orbit.js) reuse the original perspective camera and project the 60 active socket centers. Selection reverses the display scale, empty margins and close-up translation. A tap too far from a socket or almost equally close to two sockets produces no new choice. Dragging changes only the camera. A preview carries the lead and revision. It expires when the assembly or selection changes. Confirming an available position runs the placement logic again.

The [test](checks/orbit.cjs) recomputes the camera projection from the deck position, yaw and tilt. It exercises the guide and mini board, two viewport sizes, six yaw angles and three elevations. All 4,320 socket centers selected their own addresses. Sixteen close-ups retained the chosen center. This calculation shares the board geometry with the renderer. It cannot establish how often someone will choose a neighboring hole on a phone or on a physical breadboard.

### Room between holes and socket size

A resistor can span the planned holes and still be too thick for the socket. In layout comparison the [dimension check](design/gauge.js) separates the two questions. It uses the projected straight-line distance between the selected resistor’s sockets before rounding. A custom measurement belongs only to that resistor during comparison. No package is inferred from its electrical value.

| Example | Published dimensions used | Scope |
| --- | --- | --- |
| [Samtec SS socket family](https://suddendocs.samtec.com/catalog_english/hss.pdf) | 0.38–0.56 mm round lead range | Proposed guide socket. Confirm the exact [SS-105-T-2](https://www.samtec.com/products/ss-105-t-2) and the individual lead. |
| [BusBoard BB170](https://www.busboard.com/BB170) | 0.4–0.7 mm insertion wire range | Reference for one mini board. A different board can use different contacts. |
| [Vishay MRS16 and MRS25, page 3](https://www.vishay.com/docs/28724/mrs16m25.pdf#page=3) | MRS16 nominal lead 0.5 mm and 5 mm minimum mounting distance. MRS25 nominal lead 0.6 mm and 10 mm minimum distance. | Examples of axial packages. The drawing lists nominal lead diameter and a minimum distance between mounting positions. No substitution or purchase is proposed. |

A nominal diameter inside the interval and enough spacing cannot establish mechanical fit. The simulation lacks each lead’s actual tolerance, coating and shape, insertion depth, body clearance and retention force. We tested equality at both ends of each listed range, points 0.001 mm outside, invalid entries and two different resistors in one design. These are software checks only.

### A probe underneath a resistor

In the compact layout at 10.16 mm spacing the resistor spans B5 to B7. The original suggestion used B6 as the return because it was unoccupied. In the rendered board the resistor covered the probe. The [projection check](placement.js) now excludes sockets closer than 1.45 mm to the interior of a straight span between planned resistor, capacitor, inductor or jumper terminals. This planning margin comes from the drawing overlap heuristic. It is not a verified probe radius. The [regression](checks/mini.cjs) expects C6 in that case and no probe trio when the last free return is covered. Real probe access remains unverified.

## From signal to socket

The question for this review was whether someone could get from a failed requirement to the relevant part and back to a repeatable test. The result is a set of connected checks. No competitor was scored. Access to public pages varied. Blueprint and Tinkercad were useful points of reference for the product category, with no claim about their signed-in workflows.

| Evidence or precedent | BenchGuide decision | Check in this repository |
| --- | --- | --- |
| [Cuprio interface](https://cuprio.dev/docs/interface) and [approval rules](https://cuprio.dev/docs/approvals) | A preview shows the changed values, observed disagreements on the input recording and any remaining failed tests. It cannot be exported as a reviewed design. | [Proposal and project-switch tests](checks/regression.cjs) |
| [Wokwi scenarios](https://docs.wokwi.com/wokwi-ci/automation-scenarios) and [BenchTwin simulator](https://benchtwin.com/arduino-simulator/) | Promote an interesting input to a named requirement. Recheck the same sequence in the browser and on the command line. | [Signal cases](checks/regression.cjs) and [command-line parity](checks/cli.cjs) |
| [siliXon editor](https://docs.silixon.io/designing/editor) and [KiCad schematic editor](https://docs.kicad.org/10.0/en/eeschema/eeschema.html) | Compile from endpoints and explicit junctions. Keep input and output identities separate. Reject unsupported model overrides. | [Grid checks](checks/sketch.cjs) and [import checks](checks/imports.cjs) |
| [CircuitSense](https://www.dgp.toronto.edu/~bryanw/pdf/circuitsense.pdf) and [Toastboard](https://iot.stanford.edu/pubs/drew-toastboard-uist2016.pdf) | Make a lead's location visible independently of its contact quality. Reconstruct conductor groups from the record. Withhold unresolved identities. | [Bench examples and custody checks](checks/station.cjs), [camera and firmware traces](checks/cues.cjs) |
| [Bifröst](https://people.eecs.berkeley.edu/~bjoern/papers/mcgrath-bifrost-uist2017.pdf) and [Pinpoint](https://hci.stanford.edu/publications/2019/pinpoint/Pinpoint_Edited.pdf) | Follow the cursor from behavior to a named net. Separate probe disturbance from receiver error and make disagreement inspectable. | [Analytic divider checks](checks/loading.cjs) and [signal error checks](checks/response-analysis.cjs) |
| [WaveForms SDK](https://digilent.com/reference/_media/reference/software/waveforms/waveforms-sdk/waveformssdk_reference_manual.pdf) | Preserve the channel pair and time boundaries of every converted block. A valid timeline alone cannot prove which strips were measured. | [Injected SDK pair](../reve/checks/sdk_pair.py), [receiver conversion](../revd/receiver.py), [chronology tests](checks/chronology.cjs) |
| [W3C focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) and [character shortcuts](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html) | Keep dialogs and keyboard position predictable across redraws, add arrow navigation and allow single-character shortcuts to be disabled. | [Native interaction code](design/mount.js). Formal accessibility conformance and assisted user trials remain open. |

### Why an early command needs a second check

At the first mismatch, the plant example has a 150 ms wait. [Follow the signal](https://nazeeh111.github.io/ohmkind/#explain) uses the controller’s current sample. At 810 ms the two sensors have changed, while their filtered values still fall on the other side of each threshold. At 820 ms both inputs qualify. After 150 ms the command switches on, 40 ms before the goal.

The [timing calculation](design/decision.js) asks how many mismatches each supported wait would leave with the parts unchanged. It sweeps the accumulated hold times. The on-delay cannot defer a falling edge once the rule becomes false. A wait of 190 ms leaves that single failure at 2,220 ms. The [cross-check](checks/decision.cjs) recomputes the entire four-second signal for each of 201 delays and all eight presets. This is a consistency check using the same simulator.

The [strip close-up](design/strip.js) offers each allowed destination for the current pin. Before offering a move, it checks the entire proposed connection pattern, including leads that will be placed later. Its inspection view uses only the current sensor record. [Tests](checks/strip.cjs) exercise 160 destinations, including 128 alternatives, and check missing or ambiguous evidence. Touch target size and human error rates require separate usability testing.

### A result that changes the next decision

The example plant monitor raises a flag at 970 ms. The desired time is 1,010 ms. A particular resistor pair and delay match the full original recording in the model. When the light event starts or ends at a different time, only nine of 25 timing pairs match at every setting. Choosing an exact requirement for a failing pair blocks the ZIP. A 10 ms rule makes a different requirement explicit. Neither decision changes the earlier observations. Once a designer uses a variation to choose changes, it is part of their development process and should not serve as an unseen evaluation.

The repair example tests a different error. The record for revision 7 reports approximately 98.8 nF for C1. Fitting the *total* capacitance seen in the frequency response gives approximately 988 nF. The estimator uses resistance and receiver loading, then checks the fit against DC and all 60 step samples. A parallel path could produce a similar result. The interface presents both readings and never silently relabels the component. The [estimator](../reve/app/explain.js), [meter](design/meter.js) and [tests](checks/meter.cjs) use different evidence.

The [probe reference](../revf/receiver/README.md) includes a case where compensation makes the reported phase look acceptable while the actual modeled node has shifted by more than 5°. To keep this visible, [the loading panel](design/probe.js) evaluates the unprobed node, the loaded node and the receiver separately. Its circuit calculations are checked against 504 applications of independent complex divider equations. The comparison covers a model. A hardware calibration, powered DUT and live measurement remain outside this result.

### When two circuits produce one trace

The teaching example uses a previously inspected synthetic AD2 record. Revision 7 shows about 0.096 V at 1 ms with six usable contacts and a passing DC check. Four of the seven measured tones contribute to an estimate of about 988 nF. A separate entry for C1 says 98.82 nF. These are two different observables. The example is exploratory and was chosen after inspecting the data.

| Candidate | What the output would show | What would distinguish it |
| --- | --- | --- |
| One larger capacitor | The fitted slow rise | An independently isolated component reading should be near the total. |
| A smaller capacitor and a second parallel path | The same ideal transfer at every frequency | The smaller part value and evidence of a second path are separate requirements. Omitting the second branch in the model predicts a faster rise. |
| A biased reading or inaccurate receiver model | A fit can be misleading | Unresolved calibration, inconsistent clocks or a separate component reading influenced by the same network leave the cause open. |

The [ideal parallel connection rule](https://openstax.org/books/university-physics-volume-2/pages/8-2-capacitors-in-series-and-in-parallel) explains why a second frequency at the same output cannot identify the split. The [Keysight impedance measurement handbook](https://go.keysight.com/us/en/assets/7018-06840/application-notes/5950-3000.pdf#page=39) discusses parallel path errors. These references explain the model and a measurement limitation. Neither validates this hardware.

The [interactive comparison](design/parallel.js) inserts a second simulated capacitor across the same two nodes and solves the network with the recorded receiver load. It holds the resistance fixed. One endpoint uses a single larger part. The other assigns C1 its separate reading. The optional exclusion of the second branch changes the model only. It cannot establish that any conductor or part was physically present.

The [independent check](checks/parallel.cjs) compares the simulated response against a complex voltage divider at all seven frequencies. It covers all 101 slider positions and 100 distinct trials with the extra branch excluded. It checks both ways to reach the same recording, including 2,814 frequency comparisons and 24,120 time points counted across those paths. These are repeated calculations on a single example. Tests also cover stale revisions, changed channel order, a missing calibration flag, invalid settings, export and return to the observed socket. No additional independent diagnosis cases are counted.

### From an acquisition back to a hole

The [capture map](design/capture.js) draws two rows of paired timestamps. Its horizontal scale comes from the differences between recorded completion times. If labels would overlap, the figure switches to evenly spaced sequence positions, announces the change and keeps the individual timings available. The interface uses integer nanoseconds before displaying the relative times. It avoids reconstructing a switch window or physical probe position from reduced results. The [replay test](checks/capture.cjs) checks all 20 blocks against the issued WaveForms simulation records and follows the measured groups to their individual leads.

The [switching review](ISOLATION.md) separately checks the raw route windows and evaluates common failures against simplified off-state models. Current laptop and web interfaces confer no hardware permit.

### Interface and evidence limits

The [import editor](design/intake.js) retains parser errors and selects a source line only for a unique match. Its [tests](checks/intake.cjs) reject unresolved models, unresolved values, a library directive, an unsupported drawing and a missing output. They also delay a file read until a new draft has been typed and switch the output of a separate staged circuit while checking the normalized netlist. A compact signal diagram is shown only when the topology can be represented as a single chain with at most one return branch per node. The other previews list explicit net membership. An incomplete or delayed import cannot be used to accept the previous circuit.

A person can replay a local stream without granting access to any hardware. The [station reader](design/monitor.js) handles an expired update by hiding results. A new revision starts without inherited readings. The [file-picker API](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) and the [Web Serial port picker](https://developer.mozilla.org/en-US/docs/Web/API/Serial/requestPort) depend on browser support and a user selection. Choose the replay where those controls are unavailable. No login or remote design service is needed.

The guide targets straight round leads within the [mechanical study's proposed 0.38–0.56 mm range](../revd/hardware/BUILD.md), using the [socket drawing](https://suddendocs.samtec.com/catalog_english/ss.pdf). An example [22 AWG wire](https://catalog.belden.com/techdata/en/8021_techdata.pdf) is 0.64 mm in diameter and falls outside that screening range. Ordinary components still need a mechanical fit check. An addressable light does not sense contact. The proposed design uses separate optical observations and an independent contact pickup. The [hardware study](../revd/REPORT.md) records what was simulated and what requires a physical prototype.

The [testing protocol](../revf/study/PLAN.md) and the [locked results](../revf/study/README.md) predate the current interface. The replay checks the earlier decisions and repair histories and adds separate negative controls. The fresh study below has its own protocol and denominator.

## When a contact hides a second fault

[Protocol](CHAIN-PLAN.md) · [Frozen seed and files](chain-seal.json) · [First decisions and elapsed times](chain-first.json) · [Per-build scores and repair attempts](chain-results.json)

We kept the software diagnosis deadline below 2 seconds at the 95th percentile. Each circuit family had to reach 90% first-decision accuracy, 95% decisive coverage and at most 5% false alarms on healthy boards. An occupied hole with poor electrical contact had to be located at the correct pin. A two-fault case counted as a correct first diagnosis only when the software prioritized the bad contact. We tested discovery of the second fault separately.

The first classifier process received only randomly ordered observations, design inputs and opaque case IDs. We recorded the decisions and times before generating subsequent revisions or grading. This is a label-separated synthetic test. The developer knew the fault families and wrote the generator. No independent field or classroom study took place.

| Circuit family | Correct first diagnoses | Misses on faults | False alarms | Decisive coverage | First diagnosis, 95th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Passive | 12 / 12 | 0 / 8 | 0 / 4 | 100% | 18.0 ms |
| Ideal active | 12 / 12 | 0 / 8 | 0 / 4 | 100% | 408.4 ms |
| Two stages | 12 / 12 | 0 / 8 | 0 / 4 | 100% | 451.7 ms |
| Overall | 36 / 36 | 0 / 24 | 0 / 12 | 100% | 408.4 ms |

The classifier localized all 24 poor contacts. These records had no functional capture. After a simulated reseat, 12 circuits recovered. The other 12 exposed wrong capacitors that passed DC and failed the step and gain checks. A second wrong value was rejected in each case. All 24 final restorations passed new structure, identity, DC, step, gain and phase checks. The study includes 48 simulated interventions. No repair was accepted early. The timings exclude capture, transport, the interface and work by a person.

The [generator and grader](checks/chain.py) reuse the earlier independent waveform generator. The [classifier](checks/chain.cjs) loads the exact single-file app. Reproduce the check from the repository root. The second command emits the complete regenerated inputs on standard output after checking their digests. Pipe that output to an analysis tool if needed.

```sh
python3 -B studio/checks/chain.py --check
python3 -B studio/checks/chain.py --raw
```

This small test does not establish field accuracy or a general failure rate. The [counterbalanced protocol](../revc/STUDY.md) for BenchGuide, a standard breadboard with AD2 and the prior-system condition has [zero participant observations](../revc/data/human-status.json). Hardware safety, setup time, ease of use, intervention counts by people and comparative savings remain unverified.
