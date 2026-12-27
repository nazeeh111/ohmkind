# BenchGuide · Revision C

**Start with [BenchGuide-C.html](BenchGuide-C.html).** Open this one file in a modern browser. The practice workbench runs locally without a server, an account, a board, or any installed packages. The HTML file contains all examples and application code.

**Keep the physical circuit disconnected.** This is an engineering prototype with synthetic training data and a receive-only measurement path. Keep the independent cutoff link absent and all cold-test switches disabled. No mains. No part of a replay, uploaded record or successful software check authorizes power, continuity drive or an impedance stimulus.

![BenchGuide workbench with R1 highlighted on B5 and B7](revc/data/assembly.png)

## Try the loop

1. **Watch a fault develop.** Choose **Sensor replay** or **Faults → Watch the sensor replay** on a phone. Use **Next event** or **Play automatically**. Six tags arrive, a contact fails at B5, the lead comes out and a fresh test checks the repair. Event 6 shows why a full set of tags is insufficient. Event 7 shows the resistance reading.
2. **Build the filter.** Return to **Workbench**. Select **How the board works** for a short lesson. In the practice view place the two ends of the 10 kΩ resistor at B5 and B7, then the capacitor at D7 and D9 with its marked negative end at D9. The input and return symbols at A5 and A9 represent disconnected terminals. The six placement prompts in the guide walk through the same steps. Select another free hole to try a different layout. Follow the updated positions. The A–E holes on one numbered strip share copper.
3. **Check my build** compares the recorded topology and simulated signals. Select **As built** to see the observed strip groups. Question marks mean a contact is unconfirmed. **Probe points** marks candidate input, output and return holes on the model. The real AD2 would use the protected scan path with a separately reviewed return.
4. **Find the hidden fault.** Choose **Try a fault → Slow response**. DC passes with the 1 µF capacitor. The time trace and magnitude reveal the difference. Select **Test C1 in place** to simulate a sweep on this exact pair of sockets with the source removed. Review the combined impedance and the estimate after other branches are accounted for.
5. **Repair it.** Choose **Back to build → Guide repair → 100 nF → Fit selected capacitor → Repeat all checks**. Try 1 µF first to see a failed repair. The old results immediately become stale. **History** preserves the attempts and revisions.
6. **Improve the design.** Select **Tune**, leave the goal at 330 Hz, and compare the original filter with a 47 nF replacement. Review the predicted range before opening a new practice variant. Its actual build still needs checking. Choose **Beginner** or **Technical** for different levels of explanation.
7. **Keep the evidence.** **Save** exports a local JSON file. Use **Import** to reopen it. Save before changing designs, trying another fault or reloading. On the tester, **Save sweep** saves the current practice impedance record. In a sensor session, Save keeps the last three stable frames and their associated optical and contact records. Reopening the file rechecks the evidence. No file is written to a connected instrument.

## Bring your own circuit or measurements

| What you have | How to use it |
|---|---|
| LTspice | Open [passive.asc](examples/passive.asc) or a small text schematic with standard res, res2, cap, polcap, ind, ind2 or voltage symbols in mirrored or unmirrored right-angle rotations. Use explicit terminal names and a ground flag. [Mirror test](revc/examples/mirror.asc) uses a nonpolar capacitor and an AC-only practice drive. |
| SPICE | Try the [two-stage example](examples/multistage.cir) or [RLC filter](revc/examples/inductor.cir). Use positive numeric R, L, C and DC V, or a linear E source. Use 0 or GND for return. Asterisk comments and .title, .op, .ac, .tran and .end are recognized. Simulation settings are BenchGuide's. In SPICE, m means milli and meg means mega. |
| KiCad | Use an exported [S-expression netlist](revc/examples/filter.net) or [XML netlist](revc/examples/filter.xml) with explicit pin numbers. See the [KiCad netlist export options](https://docs.kicad.org/master/en/cli/cli.html) and [Schematic Editor manual](https://docs.kicad.org/master/en/eeschema/eeschema.html). Raw .kicad_sch drawings require export. |
| Independent readings | Import [a poor contact record](revc/examples/contact-record.json) then [a newer contact record](revc/examples/contact-repaired.json), or the [SDK simulator record](revc/data/sdk-import.json). Try the [three-frame station snapshot](revc/examples/saved-station.json) to see how raw tags, camera labels and one poor contact are joined without asserting full connectivity. These files are synthetic. Imported evidence is read-only. |
| An unknown passive part | In **Part tester**, compare five examples, including a capacitor with a 35 kΩ alternate path, an unknown parallel branch and a masked measurement. Import a single impedance record or use **Check in place** after inspecting a practice build. |

Choose a distinct output node when needed. Use one grounded positive DC input up to 3 V in the model. AC-only inputs up to 3 V with zero phase are for practice only. BenchGuide uses the supplied amplitude for separate DC and step exercises and explicitly labels this assumption. E is an ideal controlled source for simulation. There is no physical op-amp package mapping. LTspice cap is nonpolar and polcap uses ordered pins. Bare SPICE C and KiCad capacitor references default to ordered pins in practice. Append the comment `; nonpolar` to a SPICE C line to allow reversal. Confirm polarity on actual parts independently. Unresolved subcircuits, diodes, transistors, model libraries, unsupported symbols and expressions are blocked. Try [unknown.cir](revc/examples/unknown.cir). No untrusted netlist is sent to an external simulator.

The layout planner allocates five sites per common strip, introduces jumpers for fan-out and scores span, lead distance, crowding, crossings and proximity of input and output. It keeps placed leads fixed and checks the complete electrical partition after adaptation. It uses a bounded local search. Actual parasitic coupling, lead reach, package fit and thermal performance need a separate physical review. The workbench has 12 strips and 60 sites. The prototype has 20 unique tag codes. Signal tolerance checks enumerate at most six variable devices.

## Build and reproduce

Use a working copy of this folder with Python 3.11+, Node.js 22+ and a C++17 compiler. The offline suite uses standard libraries. Test and build scripts regenerate the sample files, results, CAD and HTML. Keep your own observations elsewhere.

```sh
python3 -B revc/build.py
sh revc/check.sh
sh revc/check.sh --legacy
```

The second command rebuilds and checks C. The third also reruns A and B. For just the rendered scenes use `node revc/checks/screens.cjs ./scene-exports`. These SVGs use the packaged renderer, with drawn placeholders for native form values. They are simulation artifacts. **Optional** local server with `python3 -B app.py` serves C at the root of [localhost](http://127.0.0.1:8731/), B at /rev-b and the older records editor at /records, on hosts allowing a loopback listener.

For the file-based receiver path, choose new output names. The first command uses previously recorded paired AD2 simulator samples. The second reduces an already recorded Kelvin example. The third replays a changing sensor file for one minute. Select it through **Connect board → Follow station file** where the browser supports a local file picker. The in-app replay works without any file integration.

```sh
python3 -B -m revc.receiver revc/data/sdk-inspection.json revc/data/sdk-raw.json converted.json
python3 -B -m revc.kelvin revc/data/kelvin-raw.json
python3 -B -m revc.station practice-stream.json --replay
python3 -B calibrate.py tests/standards.json
```

## Inside the project

- [C test record](revc/REPORT.md), [targets](revc/PLAN.md), [raw trials](revc/data/), [prior protocol](PROTOCOL.md) and [review findings and dispositions](revc/reviews/).
- [Hardware and calibration guide](revc/hardware/BUILD.md), [interface contract](revc/hardware/CONTRACT.md), [B scan and cutoff](revb/HARDWARE.md), [costed materials](revc/hardware/bom.csv), [user-side controller](revc/firmware/) and [fabrication exports](revc/hardware/).
- [Application source](revc/app/), [WaveForms adapter](revc/receiver.py), [serial and analog acquisition](revb/capture.py), [file bridge](revc/station.py), [Kelvin reducer](revc/kelvin.py) and [test sources](revc/checks/).
- [Revision B guide](REV-B.md) and [Revision A reference](REV-A.md) preserve earlier work. Use BenchGuide-C.html for the new flow. Earlier home page instructions apply to the previous distributions. Firmware and harnesses are revision-specific.
