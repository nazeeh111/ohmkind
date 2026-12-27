# Ohmkind

**Give your idea a circuit.** An offline studio for sketching device behavior, simulating inputs, learning how signals travel, planning an assembly and checking a repair. The original BenchGuide is available inside the studio.

[Try it](Meet-Ohmkind.html) · [Open the studio](Ohmkind.html) · [Watch the 29-second tour](Ohmkind-Tour.html) · [Try five predictions](Ohmkind-Lab.html) · [User guide](revf/README.md) · [Test evidence](revf/RESULTS.md)

![Fern friend in Ohmkind](revf/preview/raised.png)

## Try one change

Open **Ohmkind.html**. Choose **Let soil dry**. Tap **Rule met** under the signal chart, then **See inside**. Tap the filter to follow the signal into the circuit. In **Rule → Teach by example**, choose when the flag should rise and compare an alternative before keeping it.

Choose **Open** for an LTspice drawing, SPICE text, KiCad netlist or a project. In **BenchGuide** try an alternate hole, inspect a practice build, trace a wrong capacitor or compare independent inspection files. For **My projects**, use the project switcher at the top. Save the shelf before closing the tab if you want to keep layouts and replay inputs.

## What is included

| Task | Files |
| --- | --- |
| Build a device | [Eight starter projects and worked files](revf/examples) · [Design notes](revf/RESEARCH.md) |
| Take a project to another computer | [Saved shelf](revf/examples/paused-shelf.json) · [Controller header](revf/examples/fern-controller.hpp) · [Draft KiCad and CAM package](revf/examples/fern-review.zip) |
| Review evidence | [Before](reve/examples/before.json) · [After](reve/examples/after.json) · [Repair record](reve/examples/bench-record.html) · [Raw results](revf/data) |
| Study the proposed hardware | [BOM](revd/hardware/bom.csv) · [Prototype drawings and fabrication files](revd/hardware/BUILD.md) · [Firmware](revd/firmware) · [Calibration and receiver](revd/DEVELOPER.md) |
| Rebuild and test | [Developer guide](revf/DEVELOPER.md) · [Offline verification](revf/verify.py) · [Regression command](revf/check.sh) |
| Revisit earlier versions | [Learning labs](BenchGuide-E.html) · [Advanced Studio](BenchGuide-D.html) · [E notes](REV-E.md) · [D notes](REV-D.md) · [Earlier results](RESULTS.md) |

## Run locally

Open either start page directly. The optional local server uses `python3 -B app.py 8731` and serves the studio at `/`. The other local routes are `/meet`, `/tour`, `/rev-e`, `/rev-d`, `/rev-c`, `/rev-b` and `/records`. The release checks exercise the handler in memory.

On the unmodified download, run `python3 -B revf/verify.py` first. Use `sh revf/check.sh smoke` for a short replay, or `sh revf/check.sh all` to run the full studio and inherited circuit regressions.

**Hardware is experimental.** Work in simulation. Leave experimental boards disconnected and unpowered. No mains. No validated cutoff, protection, contact sensing, calibration, real AD2 operation, hardware performance or participant savings are claimed. The exported card is a passive input stage. The [scope and limitations](revf/RESULTS.md) matter before any engineering use.

