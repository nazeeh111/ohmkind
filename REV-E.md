# BenchGuide E

[Open BenchGuide](BenchGuide-E.html) · [Try a guided lab](reve/README.md) · [See a recorded repair](reve/examples/bench-record.html) · [Check the results](reve/RESULTS.md) · [Build and test](reve/DEVELOPER.md)

Open **BenchGuide-E.html** in a modern browser. The whole app runs locally from that file. Start with a working night light, bring in a circuit, or go straight to the bench.

![BenchGuide E with the interactive lamp, time marker and capacitor choices](reve/preview/night-light.png)

| I want to… | Start here |
| --- | --- |
| Understand what a part does | Play the scene, tap the picture for an explanation, then select a symbol in **Circuit**. |
| Make something from a goal | **New design** previews part choices, a pin plan and the response at four tolerance corners. |
| Use my own file | **Open** accepts supported LTspice, SPICE, KiCad netlist, CircuitJS and BenchGuide files. |
| Use a board | **Build** has a 3D view, alternate holes and probe positions. **Bench & AD2** is the project and evidence view. |
| Find out why a circuit failed | **Bench & AD2 → Observed → AD2 signal repair → Compare signals**. A steady voltage check misses this fault. |
| Save my work | Download a workbook for guided labs. Save a separate Studio project for the bench. |
| Use the advanced instruments | **Full studio** opens the schematic editor, signal tools, controller, logic analyzer, component tester and station monitor. |

## From a design to a repair

A plan is checked for equivalent electrical connections. An independent observation can establish visible holes, lead quality, conductor groups and part values. A board edit expires affected evidence. A recheck needs new readings linked to the earlier failure. In the included WaveForms simulation the input and output are simultaneous within each block. Frequency points are sequential.

[Replay project](reve/examples/receiver-project.json) · [Pin and signal report](reve/examples/bench-record.html) · [Observed SPICE](reve/examples/observed.cir) · [Research and design decisions](reve/RESEARCH.md)

## Engineering package

**No hardware is needed to try the software. Keep the electrical prototype unpowered.** E reuses the Rev D board design. The files remain engineering drafts. Physical interlocks, sensing, measurement accuracy, mechanical fit and human outcomes are unverified.

- [Costed parts list](revd/hardware/bom.csv), [cost assumptions](revd/hardware/cost.json) and [hardware review](revd/hardware/BUILD.md)
- [Guide firmware](revd/firmware/main.py), [matrix state model](revd/firmware/matrix.py) and [fabrication files](revd/hardware/)
- [Receiver and calibration workflow](reve/DEVELOPER.md), [raw simulated records](reve/data/) and [counterbalanced study protocol](revc/STUDY.md)
- [Original Rev D guide](REV-D.md) and [Rev D application](BenchGuide-D.html). The optional local launcher now serves E at the root and D at /rev-d. The previous guide describes its own release.

The app has no remote dependencies. For testing from the project root use `sh reve/check.sh smoke`. See the [developer guide](reve/DEVELOPER.md) for full reproduction, including the firmware and earlier regression suites.
