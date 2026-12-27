# BenchGuide

A solderless carrier and laptop workbench for checking a circuit from schematic through repair. **Rev A is a software and passive-board prototype. Keep the physical board unpowered.** No interlock, automatic sensing, instrument timing, manufactured board or participant result has been validated.

## Start here

Open [Replay.html](Replay.html) directly in a browser. This self-contained viewer uses saved synthetic cases. Choose a design and fault, run the replay, select a pin and change the chart. Replay repair uses the corresponding saved healthy fixture. The viewer includes 48 combinations of family, fault and layout. For import and user records use the Python app or CLI.

From this directory, with Python 3.11+ and no third-party packages, run the following commands.

```sh
python3 -B app.py
# Open http://127.0.0.1:8731/
```

The loopback server keeps state in the current page. Save a case before leaving. The same operations work without a socket.

```sh
python3 -B cli.py plan examples/passive.asc
python3 -B cli.py fixture examples/active.cir --alternate --fault contact
python3 -B cli.py check results/before.json
python3 -B cli.py verify results/before.json results/after.json
python3 -B firmware/cues.py results/before.json
```

Run `./check.sh` on a working copy to rebuild the board files, synthetic data, calibration examples, performance summary and offline viewer. It overwrites the included generated outputs. Keep independent observations elsewhere. Node is optional for JavaScript syntax checks. The suite uses in-memory HTTP requests and mocked hardware. The test host denied loopback binding even on retry and browser policy blocked file previews. No visual sign-off or live browser interaction test was obtained.

## Import and layout

* Supported input is a bounded SPICE subset. Use a leading * for titles and one component per line. Accepted devices are positive R, L, C, a positive DC voltage source up to 3 V for simulation and an ideal four-terminal E controlled source. Use 0 for return. For response runs use one ground-referenced source, an output distinct from the input and up to six variable components. E has no physical pin mapping to an op-amp. It represents an ideal active stage. All capacitors are treated conservatively as ordered pins. Use pin 1 as positive on polarized C and V. R and L can reverse.
* LTspice Version 4 text accepts res, ind, cap, polcap and voltage at cardinal rotations. Flags and wire endpoints establish junctions. Export complex schematics to a reviewed linear netlist. See [Analog Devices symbol geometry](https://github.com/analogdevicesinc/ltspice-reference/blob/main/ai_ref/SCHEMATIC-REFERENCE.md). Mirroring, subcircuits, nonlinear devices, arbitrary parameters, library directives and unknown models block import. No supplied text is executed. The reader ignores .op, .ac and .tran settings and uses the documented fixed sweeps.
* The planner assigns one connected strip per net. It checks unique holes, capacity, component pin count and a one-to-one electrical partition, allowing net renaming, strip relocation and symmetric passive reversal. It does not route arbitrary packages, prove lead reach or fit more than five terminals per strip. The map displays the plan. When an observed pin moves, its actual hole is outlined. For custom alternatives edit plan in a case and run Check record.
* The pilot lamp flashes the selected column once through five times for A through E. Pin labels, terminal signs, wiring peers and probe coordinates appear on the laptop. Commands require a fresh sequence number. See [hardware assembly and gates](hardware/BUILD.md) and the [cost assumptions](hardware/bom.csv). Estimated carrier and indicator harness total $30.21. The wider research allowance totals $188.59 assuming AD2 and laptop on hand. These are engineering allowances in USD, without vendor quotes, freight, labor, tax, participant or comparator costs.

## Evidence and repair

Use [a complete example](results/before.json) for the case format. `src`, `out`, `plan`, `obs` and optional `capture` are separate. Under obs, part keys are independently assigned tags corresponding to reference designators. Their ordered pins have hole, optical occupancy and a contact assessment. Kind and reading are separately supplied identity and SI value evidence. Links contain independently established conducting strip pairs. Set complete_scan true only when the negative evidence is complete. `circuit.reconstruct` takes no intended circuit. It maps strips, measured links and lead contacts to nodes and preserves disconnected pins as open endpoints. A complete row scan alone can never supply pin occupancy or part identity.

`python3 observations.py inspection.json > case.json` converts an external inspection with src, out, revision, load, occupied (hole list), tags (each has kind, ordered holes and optional reading), contact_ohm by hole, and pairs_ohm with 66 keys such as 1-2. The proposed compensated thresholds are ≤1 Ω good, ≥100 Ω open, otherwise ambiguous. Use only independently classified conductor paths where components cannot confound continuity. Missing pairs, ambiguous links and untagged occupancy preclude acceptance. These input conventions are an interface for external evidence. Rev A cannot acquire these data automatically.

The case binding covers the design, output, revision, actual observations and load. Any such change invalidates all response results. This intentionally over-invalidates unrelated measurements. The binding detects stale associations and does not authenticate provenance. For a repair preserve the earlier case, increment revision, reacquire evidence and check the new case. The verifier requires the same design and output, an established original failure and passing structure, identity and all four response comparisons. A pass describes only the supplied evidence. The selector ranks non-stimulating follow-ups by the number of hypothesis pairs they separate under a small explicit rule table. No automatic stimulus is allowed.

## Measurement and modeling

* `instrument.py` discovers devices through the [WaveForms SDK](https://digilent.com/reference/_media/reference/software/waveforms/waveforms-sdk/waveformssdk_reference_manual.pdf). The separate isolated bench input function selects an AD2 by serial and requests both analog inputs in one block. Use only with the DUT disconnected and all drive cables physically removed. The SDK was absent here. A future router must confirm each route before and after capture. One reference plus one target are simultaneous within a block. A series of blocks is sequential. The integration ships with no live router, drive, relay or power path.
* `reduce.py case.json blocks.json` emits a case with externally supplied samples. Supply binding, dc and step blocks and seven tones. Blocks use simultaneous true, hz for sample rate and volts as two arrays [reference, target]. Tones also require frequency and reference_phase_deg from calibration. The reducer assumes 1 V source amplitude, coherent records, a rising step through 0.5 V, prequalified ranges and calibration, and extracts target dBV and phase referred to the source. Use a separate qualified acquisition for each frequency. Single default SDK captures cannot cover all sweeps or trigger the step. See tests/test_system.py for a reproducible two-channel example.
* The Python modified nodal solver models both probe branches with lumped resistance and capacitance plus per-node stray capacitance. Replace illustrative load parameters with independently measured values. Model external bias and source impedance explicitly in the deck. Compare DC, 60 step samples spaced 50 µs and seven tones from 10 Hz to 10 kHz. The example is a linear zero-state step and small-signal analysis. No nonlinear bias solving, saturation, clipping model or model-library substitution. Backward Euler has numerical damping. The fixture uses four substeps while the comparison uses one. Corner enumeration uses R ±1%, L and C ±5%, E ±2%, then 20 mV, 50 mV, 0.5 dB and 5° additional margins. These are sampled corners and a fixed 1 V step scale, without a guarantee of extrema. The independent component mismatch threshold is 10%.
* `python3 calibrate.py tests/standards.json` runs separate impedance and high-impedance transforms with withheld numerical checks. [Budget](results/budget.json) and [calibration output](results/calibration.json) are calculations. Open/short/load, timing, switching, leakage and high-impedance accuracy remain physical test items.

## Evidence index

[Prospective targets and study](PROTOCOL.md) · [Results](RESULTS.md) · [Independent review](reviews/first.md) · [Resolution](reviews/resolution.md). The revised packet identifier is in reviews/packet.txt. Verify from this directory with `stack+ review verify "$(cat reviews/packet.txt)" --current` where Stack+ is available.

Starting points reviewed were [Robotics Lab](https://robotics-lab-app.vercel.app/), [Wokwi](https://wokwi.com/), [Tinkercad Circuits](https://www.tinkercad.com/circuits), [Blueprint](https://www.blueprint.io/), [BuildPCB](https://buildpcb.tech/) and [BenchTwin](https://benchtwin.com/). Tinkercad and Blueprint returned no readable body in this session. For the physical comparison I selected [Toastboard](https://toastboard.com/) for its instrumented rows and integrated circuit checking. [CircuitSense](https://www.dgp.toronto.edu/~bryanw/pdf/circuitsense.pdf) is a related reference for independent circuit capture. No comparative performance is inferred from these references. I found no prior breadboard implementation or checks in the provided project or targeted searches. Broader filesystem searches did not complete. All included fixtures are new.
