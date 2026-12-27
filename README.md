# Ohmkind

**Give your idea a circuit.** Design a device, change its world, and trace the result from sensor to signal to code. BenchGuide, the breadboard and repair workspace, is part of the studio.

**[Download the starter kit](https://github.com/nazeeh111/ohmkind/blob/downloads/Ohmkind-Starter.zip?raw=true)** · [Full engineering release](https://github.com/nazeeh111/ohmkind/releases/latest) · [First circuits PDF](First-circuits.pdf) · [User guide](revf/README.md) · [Test evidence](revf/RESULTS.md)

Unzip the kit, then open **Ohmkind.html** on your computer. Choose **Learn** and try **A brief shadow**. You can follow the signal with the slider or step through it with the arrow keys. Everything runs offline. Leave hardware disconnected.

![A simulated moisture probe and flag on the same timeline as the voltage, decision and output](revf/preview/desk-flag.png)

## Choose a starting point

| I want to… | After extracting the files |
| --- | --- |
| Try it without installing tools | Open [Ohmkind.html](Ohmkind.html). Choose **Let soil dry** and follow the flag. |
| Learn by making predictions | Open [Ohmkind-Lab.html](Ohmkind-Lab.html). Each question leads into the simulator. |
| Find out why a repair failed | Choose **BenchGuide → Compare bench records → Two faults**. Open [Ohmkind-Trace.html](Ohmkind-Trace.html) to compare the two simulated captures. |
| Start from a design | Choose **Open** and select an LTspice, SPICE or KiCad example. Review the parts and model warnings before assembly. |
| Inspect the source or run tests | Clone the repository or [download the complete studio](https://github.com/nazeeh111/ohmkind/archive/refs/tags/v2026.12.27.zip). Start with the [developer guide](revf/DEVELOPER.md). |

Links to HTML files show source on GitHub. Open them from the extracted folder to run them. The full download also includes [Meet Ohmkind](Meet-Ohmkind.html) and the [29-second tour](Ohmkind-Tour.html).

## Start with a question

From **Learn** on a wide display or **Tools → Guided experiments**, open a guide in a new tab. On a phone, open the menu at the top left. The orange button repeats the action outlined in the workspace. Take another action to explore on your own. Your original workspace stays in its tab.

| Try it in the studio | What to notice |
| --- | --- |
| [Can a brief shadow delay the flag?](Ohmkind.html#try-shadow) | A 100 ms shadow can delay a request by 120 ms. The two versions share their history until the change. |
| [Can I place a resistor in a different hole?](Ohmkind.html#try-placement) | The guide accepts C5 in place of B5 and finds three free probe sites. |
| [Why did a repair fail?](Ohmkind.html#try-repair) | A steady voltage can look right even with the wrong capacitor. See why a fresh recheck matters. |

[All seven predictions](Ohmkind-Lab.html) · [Nine guided simulations](revf/README.md#learn-by-doing)

## Try one change

Open **Ohmkind.html**. Choose **Let soil dry**. Tap **Rule met**. Try **What if? → 100 ms** with the light set to dark. The 100 ms shadow delays the flag request by 120 ms. Choose **Back**, then **See inside**. Tap the filter to follow the signal into the circuit. In **Rule → Teach by example**, choose when the flag should rise and compare an alternative before keeping it.

Choose **Open** for an LTspice drawing, SPICE text, KiCad netlist or a project. In **BenchGuide** try an alternate hole, inspect a practice build, trace a wrong capacitor or compare independent inspection files. For **My projects**, use the project switcher at the top. Save the shelf before closing the tab if you want to keep layouts and replay inputs.

## Can a different resistor fix a timing error?

Open **Examples/fern-timing.json** from the starter kit, then choose **Open all 3 projects**. Compare the devices at 2.22 s. A timer change leaves one wrong sample. Changing the two input resistors as well matches that file. See [how often the change worked with different signal timing](revf/README.md#catch-an-early-switch-off).

## When one repair uncovers another

A resistor is in the right hole, yet the connection is poor. Replay reseating it. The steady voltage now looks right, but the signal still rises too slowly. Compare the two latest inspections on one scale, then select the first to see why there was no waveform. The [three-inspection example](Ohmkind.html#case-01) runs entirely in simulation.

Try [the same challenge on three circuits](revf/README.md#try-the-same-challenge-on-three-circuits) using the included filter, ideal buffer and two-stage projects.

![Revision 7 misses three signal checks while revision 8 passes on the same simulated board](revf/preview/sequence-review.png)

## What is included

| Task | Files |
| --- | --- |
| Explore timing | [Both versions of the same moment](revf/examples/fern-shadow.json) · [Keep an experiment](revf/README.md) |
| Build a device | [Eight starter projects and worked files](revf/examples) · [Design notes](revf/RESEARCH.md) |
| Take a project to another computer | [Saved shelf](revf/examples/paused-shelf.json) · [Controller header](revf/examples/fern-controller.hpp) · [Draft KiCad and CAM package](revf/examples/fern-review.zip) |
| Review evidence | [Poor contact](revf/examples/inspection-6.json) · [Before](reve/examples/before.json) · [After](reve/examples/after.json) · [Repair record](reve/examples/bench-record.html) · [Raw results](revf/data) |
| Study the proposed hardware | [BOM](revd/hardware/bom.csv) · [Prototype drawings and fabrication files](revd/hardware/BUILD.md) · [Firmware](revd/firmware) · [Calibration and receiver](revd/DEVELOPER.md) |
| Inspect the new receiver | [Schematic and PCB](revf/receiver/README.md) · [Calculations](revf/receiver/summary.json) · [Follow-up study](revf/study/README.md) |
| Rebuild and test | [Developer guide](revf/DEVELOPER.md) · [Offline verification](revf/verify.py) · [Regression command](revf/check.sh) |
| Revisit earlier versions | [Learning labs](BenchGuide-E.html) · [Advanced Studio](BenchGuide-D.html) · [E notes](REV-E.md) · [D notes](REV-D.md) · [Earlier results](RESULTS.md) · [Original B–E downloads](https://github.com/nazeeh111/ohmkind/releases/tag/benchguide-archive) |

## Run locally

Open either start page directly. The optional local server uses `python3 -B app.py 8731` and serves the studio at `/`. The other local routes are `/meet`, `/lab`, `/trace`, `/tour`, `/rev-e`, `/rev-d`, `/rev-c`, `/rev-b` and `/records`. The release checks exercise the handler in memory.

On the unmodified download, run `python3 -B revf/verify.py` first. Use `sh revf/check.sh smoke` for a short replay, or `sh revf/check.sh all` to run the full studio and inherited circuit regressions.

**Hardware is experimental.** Work in simulation. Leave experimental boards disconnected and unpowered. No mains. No validated cutoff, protection, contact sensing, calibration, real AD2 operation, hardware performance or participant savings are claimed. The exported card is a passive input stage. The [scope and limitations](revf/RESULTS.md) matter before any engineering use.

