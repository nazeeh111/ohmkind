# BenchGuide

**Design a circuit, build it one lead at a time, and find out why the signal changed.** BenchGuide connects a virtual device, schematic, 3D PCB, breadboard, controller and scope. Select one component and follow it through the entire project.

**[Open BenchGuide](https://nazeeh111.github.io/ohmkind/)** · [Try a repair](https://nazeeh111.github.io/ohmkind/#try-repair) · [Open a circuit](https://nazeeh111.github.io/ohmkind/#open) · [User guide](studio/README.md) · [Test results](studio/results.json)

[![BenchGuide with a selectable resistor, board layout, planned holes and shared signal scope](studio/preview/workbench.jpg)](https://nazeeh111.github.io/ohmkind/)

## Try it in two minutes

The example plant monitor should raise its flag when the soil is dry and the room is bright.

1. Open **Device** and try **Water plant**. Watch the voltage settle. Switch to **Schematic** and select C2. The **Breadboard** view shows the positive and negative holes for that capacitor.
2. Start the [timing exercise](https://nazeeh111.github.io/ohmkind/#test). The original circuit misses nine of 400 requested samples. Choose **Find a match** to compare two resistor values and a new hold time.
3. Choose **Vary input timing** before accepting the change. The proposal matches the example but only 271 of 425 separate timing trials match exactly. Select a cell to inspect the discrepancy on the scope.
4. Choose **Back** and **Apply & retest**. After a pass, download the draft ZIP to inspect the schematic, PCB, drill and Gerber files, parts list, case models, controller code and test traces.

**To work offline**, open **Save → Save BenchGuide offline** and keep the HTML file. Save your project separately with **Save workspace**. You can also open [docs/index.html](docs/index.html) from a local checkout. The editor runs locally without an account or API key.

## Use your own circuit

| Goal | Start here |
| --- | --- |
| Import a design | Open an [LTspice .asc](examples/passive.asc), [SPICE netlist](examples/multistage.cir), supported KiCad netlist export or simple CircuitJS file. Check the planned nets, models and output before using the result. |
| Plan the assembly | Select the input, then **Breadboard → Guide me**. Each strip connects five holes. Use another free hole on the same strip and check the updated plan. |
| Inspect a real record | Use **Bench & AD2** for independent observations. Check occupancy, electrical contact, connectivity, part identity and signal response separately. An edit expires the affected evidence. |
| Practice a difficult diagnosis | Try the [loose lead](https://nazeeh111.github.io/ohmkind/#try-contact) and [wrong capacitor](https://nazeeh111.github.io/ohmkind/#try-repair) simulations. A full-looking hole can have poor contact. A steady voltage can look right with the wrong capacitance. |
| Explore beyond the breadboard | Choose **New** for eight virtual devices. Search tools with **Ctrl / Command K** for rules, part matching, signal replay, load comparisons, the logic analyzer and advanced labs. |

The device composer models one or two passive sensor filters and a virtual controller. Larger supported linear circuits stay in the bench or advanced simulator. Unknown models are flagged. The PCB export is a **passive input card**. A complete product would also need transducers, power, protection, a processor and output hardware.

## What has been tested

| Check | Evidence |
| --- | --- |
| Current studio | [Run data](studio/results.json) cover the actual bundled script, 510 rendered states across 17 widths, 37 guided steps, saved sessions and the controller compared with 400 exported samples. The [timing exercise](studio/README.md) includes a browser screenshot. |
| Diagnosis | [Locked synthetic cases](revf/study/README.md) cover 96 primary builds and 18 controls. The [current replay](studio/checks/replay.cjs) checks all 114 stored decisions and 84 complete repair histories. This is a regression on known records. |
| Signals | Inspect [model and loading assumptions](revf/receiver/README.md), [numerical checks](revf/RESULTS.md), [recorded SDK examples](reve/examples) and [raw data](revf/data). The example records are simulated. |
| Proposed hardware | See the [costed BOM](revd/hardware/bom.csv), [fabrication drawings](revd/hardware/BUILD.md), [firmware](revd/firmware), [calibration and acquisition tools](revd/DEVELOPER.md) and [receiver draft](revf/receiver/draft). |

**Hardware remains experimental.** Use simulation and keep prototype hardware unpowered and disconnected from mains. The published website cannot qualify interlocks, authorize power or measure an AD2. Physical safety, sensing, accuracy, timing, actual cost and savings for people remain unverified. The [Rev D estimate](revd/hardware/BUILD.md) is $39.66 for the guide and $316.95 for the broader engineering set before the optional camera. Those estimates assume existing equipment and different sensing coverage from the earlier design.

## Run and verify

From the repository root, use Python 3, a recent Node.js and a C++17 compiler. Native CAD checks also require KiCad CLI.

```sh
python3 -B studio/build.py --check
python3 -B studio/verify.py --parent
python3 -B studio/checks/export.py --native
```

Open `docs/index.html` directly or run `python3 -B app.py 8731` and open `http://127.0.0.1:8731/`. See [rebuild instructions](studio/README.md), [design research](studio/RESEARCH.md) and the [full historical regression suite](revf/DEVELOPER.md).

The repository address retains **ohmkind** for existing links. Older Ohmkind project files and shelf identifiers remain supported. The [previous studio](Ohmkind.html), [learning labs](BenchGuide-E.html), [advanced studio](BenchGuide-D.html), [earlier reports](RESULTS.md) and [archived releases](https://github.com/nazeeh111/ohmkind/releases) remain available. The legacy `BenchGuide.html` file is the Rev B archive. The current app is **[BenchGuide](https://nazeeh111.github.io/ohmkind/)**.
