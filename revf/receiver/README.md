# Phase lead receiver

**Engineering draft. Keep it disconnected and unpowered.** This is an alternative to the twelve-channel scope card. It has no hardware permit, no calibration transfer and no measured performance. No mains. The [original interlocks and unresolved hazards](../../revd/hardware/BUILD.md) still apply.

[Study plan](PLAN.md) · [Editable schematic](draft/lead/lead.kicad_sch) · [KiCad project](draft/lead/lead.kicad_pro) · [Native plot](draft/schematic.svg) · [Board](draft/lead/lead.kicad_pcb) · [CAM for inspection](draft/lead-cam.zip) · [Estimated BOM](draft/receiver-bom.csv)

![Interactive receiver layout in Ohmkind](../preview/receiver-board.png)

In the studio use **Tools → Compare receivers**, or go through **Circuit → See how a probe affects it → Compare two receivers**. Step by frequency. Choose **Hidden error**. Select **At the circuit** in the graph. Then switch to **Inspect board** and choose strip 1 through 12. The gold routing follows the selected strip. All strips share one illustrative electrical model. There is no per-strip hardware calibration.

## Where the error occurs

The original model uses a 100 kΩ resistive source at 10 kHz and an extra 1 pF at the tap. Loading alone changes the phase by −4.203°. The receiver and sample timing shift it further, to −5.017°. D correctly rejects that case.

The proposed board changes only the local feedback around each buffer. RF is 100 Ω from the output to the inverting input. The path to return goes through RG of 3.3 kΩ and CF of 3.3 nF. The output is sensed before the existing 330 Ω isolating resistor. The ideal DC gain remains one, and the high-frequency noise gain tends to 1.0303. The feedback factor as a function of complex frequency s is

    beta = (1 + s RG CF) / (1 + s (RF + RG) CF)
    A_buffer = gain / (beta + s / (2 pi GBW))

This is a one-pole approximation. Gate capacitance, package inductance, clamping nonlinearity, bias, op-amp output impedance and loop dynamics are only partly represented or omitted. The [amplifier](https://www.ti.com/lit/ds/symlink/tlv9064.pdf), [steering pair](https://assets.nexperia.com/documents/data-sheet/BAV199.pdf) and [multiplexer](https://www.ti.com/lit/ds/symlink/cd74hc4067.pdf) data sheets informed the design. No data sheet certifies this layout. Positive and negative skew refer to which channel leads in the model.

| Single tap, 100 kΩ, 10 kHz | Shift at node | Original path | Phase lead path | Outcome |
| --- | ---: | ---: | ---: | --- |
| +1 pF, +40 ns | −4.203° | −5.017° | −4.216° | Candidate meets the simulated phase limit |
| +3.5 pF, −40 ns | −5.097° | −5.623° | −4.822° | Reject. The node itself moved too far |
| +5 pF, +40 ns | −5.632° | −6.446° | −5.645° | Reject. Excess loading |

The original +40 ns sweep with whole-pF increments did not produce a case where an apparently good reading masked an excessive node shift. I added an out-of-envelope 3.5 pF example at the opposite skew sign to exercise that refusal. This was a deliberately constructed control. It did not change the preselected performance domain. The [21 plotted readings](study.csv) and [independent verification](display.json) include all three cases at seven tones. Instrument error and node disturbance must be assessed independently.

## What was checked

- The [frequency and transient study](summary.json) covers 24,576 modeled conditions. These include nominal and edge receiver profiles, both skew signs, two tap allowances, six source resistances, 64 frequencies and eight passive corners. The worst modeled output shift was 4.244° and the largest gain error was 0.0822 dB. The DC error budget reached 11.41 mV at 1.75 V. The model includes a hypothetical extra 10 nA inverting bias current through RF. The input capacitance assumption has not been validated.
- [Full numerical records](responses.json.gz) include 2,688 frequency conditions checked against an independent nodal formulation. Thirty-two transient cases used a normalized unit step, a single additional pF and the 1 and 100 kΩ endpoints. Largest overshoot was 2.823% before the aligned observation window. From 50 to 250 µs the largest aligned error was 0.328% of full scale. Reducing the step size from 10 to 5 ns changed these metrics by less than 0.003 mV per volt. No saturation, rail loss or stability margin was tested.
- [Linear AC deck](lead-ac.cir) and [transient deck](lead-step.cir) describe the stressed receiver on one strip with nominal feedback parts. The AC circuit is solved from the exported R, C, V, G and E statements. The skew is applied afterward. [Readback results](netlist.json) include a deliberate 33 pF substitution, which misses the phase target. The simplified syntax follows the [ngspice manual](https://ngspice.sourceforge.io/docs/ngspice-46-manual.pdf). This first check uses the local solver. The transient calculation uses the state equations in [lead.py](lead.py). The external engine comparison below is separate. The decks are for separate analysis and exceed the studio's import subset.
- The [draft board](draft/lead/placement.svg) retains the D interface and 76.2 × 57.785 mm outline. The new layout uses 0.20 mm traces and a 0.20 mm clearance target. The minimum reconstructed copper clearance is 0.20323 mm. Paths to each inverting input have no feedback vias on the FB nets. The measured input track lengths in [the design record](draft/record.json) are geometric lengths only. They do not establish the assumed tap capacitance.
- The first export produced 199 track-width errors, 15 clearance errors and 112 missing-library warnings. The updated router reserves space for wider traces and vias. The project ships local land patterns. Initial schematic endpoint warnings were corrected by bringing the labels to the wire ends. The six legacy labels RJA, RJB, JC, RE, CB and JS now appear as RJ1, RJ2, JC1, RE1, CB1 and JS1 for numeric annotation.
- KiCad 10.0.8 returned no findings in [ERC](draft/erc.json), [DRC or schematic parity](draft/drc.json). The [independent comparison](draft/nets.xml) matched 108 component values, 319 pad assignments across 107 nets, 20 intentionally unused terminals and 297 visible schematic segments. [The negative control](draft/negative.json) caught a 0.08 mm width and a guard value mismatch. A second reader objected when the entire FB1 feedback path was removed in a temporary CAM copy. The native reports retain the default ignored checks, including missing courtyards. Real footprint and package fit, return paths, hot plugging, insulation and supplier rules require engineering review.

## External simulator check

[Interactive comparison](../../Ohmkind-Trace.html) · [Scope and criteria](SPICE-PLAN.md) · [Numbers](native/readback.json) · [Raw AC and operating points](native/measurements.json.gz) · [Raw time traces](native/waveforms.f64le.gz)

The [ngspice shared library](https://ngspice.sourceforge.io/shared.html) supplied with the local KiCad installation reported version 45.2. The [adapter](spicehost.py) runs in a separate Python process with an empty startup directory. The [model driver](spice.py) accepts only the fixed primitive circuits used by this study. The library is not bundled with Ohmkind. The [ngspice manual](https://ngspice.sourceforge.io/docs/ngspice-manual.pdf) describes the shared interface, vectors and analysis types.

- The as-issued AC deck produced 301 points at 100 points per decade. Opposite skew signs share one electrical result. Each of 192 network settings contributed 61 points at 20 per decade and three exact additional tones. The readback applied the time offset afterward and compared both node and receiver voltages with all 24,576 stored cases. The largest complex difference was 3.66 × 10⁻¹² V/V or less. The separate DC check is linear transfer only. It excludes the offset, bias and leakage budget.
- The output from the 33 pF substitution reached −5.00492°. The masked example moved the circuit by −5.09672° but the receiver by only −4.82199°. These are rejected controls. A model that improves the readout cannot undo loading at the node.
- The original transient deck and 32 corner runs use a 1 ns edge. The reference integrator uses an ideal step. The largest difference at the aligned 50–250 µs samples was 1.96 × 10⁻⁸ V/V. The earlier sample differences reached 3.034 mV/V. Overshoot reached 2.823% of a unit step. Do not extrapolate these idealized dynamics to overload recovery or device stability.
- Eight more transients cover the two simulated SDK cases, an equivalent parallel capacitor, the nominal filter and four tolerance corners. The largest step residual across both captures was below 0.198 mV. Gain and phase residuals were below 0.027 dB and 0.176°. A part ten times the marked capacitance and nine extra marked capacitances in parallel are electrically indistinguishable in this network. This is a control using known simulation values, with no inference from a photograph.

The waveform archive stores 2,130,720 pairs as little-endian 64-bit floating-point seconds and volts. Use the entries and sample counts in `measurements.json.gz`, first `pulse` in list order and then `filters` in file order. The [reader](readback.py) checks file hashes, recomputes every comparison, detects truncated or non-monotonic traces and checks both failure cases. The normal archive audit requires only Python.

From the BenchGuide folder, run `python3 -B revf/receiver/readback.py`. To rerun ngspice, set `NGSPICE_LIBRARY` to an absolute path to a trusted local ngspice shared library and choose a new destination. Do not supply an imported project or a downloaded executable.

```sh
python3 -B revf/receiver/spice.py --library "$NGSPICE_LIBRARY" --out independent-run
python3 -B revf/receiver/readback.py independent-run --record
python3 -B revf/receiver/readback.py independent-run
```

## Two repairs on one board

The second ngspice experiment exercises the file viewer and the current repair decision. It builds models directly from simulated body terminals on the observed strips. The 12 fixtures each have three electrical states. A larger C1 and a parallel capacitor predict nearly identical signals. Both fail the dynamic checks while passing steady voltage. The healthy solve is shared between a one-repair control and both final repairs.

[Plan](SEQUENCE-PLAN.md) · [Scope correction](SEQUENCE-NOTES.md) · [Initial run](sequence/first/report.json) · [Corrected replay](sequence/report.json) · [36 decks and AC/DC values](sequence/measurements.json) · [Inputs](sequence/inputs.json.gz) · [Raw samples](sequence/adaptive.f64le.gz)

The raw file contains little-endian pairs of 64-bit time and voltage values in [generator order](sequence.py). The readback checks the digest, grid and endpoints for each trace, interpolates 60 step samples, converts the seven complex gains and supplies the files to the studio. Receiver eligibility and electrical agreement have separate checks. This replay supplements the main regression suite.

```sh
python3 -B revf/receiver/sequence.py
node revf/receiver/projects.cjs
```

Use `python3 -B revf/receiver/sequence.py --library "$NGSPICE_LIBRARY" --out new-run --record` with the same trusted library and compatible numerical environment to repeat the full native run. It requires a fresh folder and compares generated inputs against the first submission exactly. Results from another solver version may differ at floating-point precision. The program never passes a user file to ngspice.

## Cost and boundaries

The change adds 24 resistors at $0.04 each and 12 capacitors at $0.12 each in planning allowances. The $2.40 increment brings the receiver estimate to $34.54, or $74.20 with the guide. The larger engineering set would be $319.35 before the optional camera, AD2, laptop, shipping, labor, tooling and testing. The estimates are unquoted. The [earlier $39.66 guide](../../revd/hardware/BUILD.md) is a separate option for guidance.

Do not use the new geometry with an earlier calibration. There is no authorization for live AD2, scanning or power. Electrical protection, current limiting, leakage and failure containment remain open. A future review needs to address the return path, diode and amplifier behavior, trace coupling, overshoot and a populated worst-case coupon with independent references and held-out checks for each route. The cold impedance instrument must keep its own calibration.

## Reproduction

From the BenchGuide folder, run these checks on the unpacked files. Use an empty output path for a separate native build.

```sh
python3 -B revf/receiver/lead.py
python3 -B revf/receiver/netlist.py
python3 -B revf/receiver/ui_check.py
python3 -B revf/receiver/boards_lead.py revf/receiver/draft --check
python3 -B revf/receiver/boards_lead.py receiver-review
```

The final command needs C++17 and the KiCad CLI. It runs the complete receiver layout generation, native schematic and board checks, and negative tests in local files. The other commands are offline checks without instrument access.
