# What belongs in a first electronics lab

Research pass on 26 December 2026. These are readings of public product material and research papers. I did not open vendor accounts, submit designs, buy boards, test competitors’ products or commission hardware. Feature descriptions below are attributed to the publishers. No comparative win, cost saving, novelty priority or human time saving is inferred.

## Decisions that changed the software

| Source | Useful observation | Decision in BenchGuide E |
| --- | --- | --- |
| [Cuprio’s design process](https://cuprio.dev/how-it-works) and [its simulation guide](https://cuprio.dev/docs/simulate) | Its documentation separates specifying requirements, reviewing design changes, testing temporary values and committing edits. | New design previews a circuit, computes its range and proves its pin plan before the learner keeps it. Comparing spares leaves the earlier board and its readings intact. The new copy starts without observations. |
| [Cuprio Connect](https://cuprio.dev/docs/connect) and [KiCad interchange](https://cuprio.dev/kicad) | Cuprio describes an editable handoff to engineering tools. | A local CLI, explicit machine-readable steps, inspectable SPICE and KiCad netlist intake make the lab reproducible without sending the project elsewhere. A Cuprio KiCad export would still require an appropriate, reviewed equivalent netlist. Direct project compatibility has not been tested. |
| [BuildPCB](https://buildpcb.tech/) and [Blueprint](https://www.blueprint.io/) | The public material starts with what a device should do. Both describe parts selection. | Work from a single target, surface the assumptions and let someone try the parts already in their drawer. Inventory, live prices, shipping and arbitrary device synthesis are outside the model. |
| [Robotics Lab](https://robotics-lab-app.vercel.app/) and [BenchTwin](https://benchtwin.com/) | The hardware has a visible physical role and can be explored from different viewpoints. | The learner sees a lamp, a bouncing switch, airflow or a moving water level. A single time marker drives the scene, circuit and signal. The rotating board can be opened when useful. |
| [Autodesk’s overview of Tinkercad Circuits](https://www.autodesk.com/solutions/circuit-design-software) and [Wokwi](https://wokwi.com/) | A learner can explore a system before committing to hardware. | All four opening experiments work offline without a device or account. The control rules and actuator models are educational abstractions. They do not emulate a full microcontroller. |
| [Wokwi scenarios](https://docs.wokwi.com/wokwi-ci/automation-scenarios) | A scripted input sequence can be checked against expected behavior. | Reference tests and editable stress inputs are separate. An easier custom input cannot grant a passing grade. The local test runner exercises the packaged application. |

## Why observation needs a separate workflow

The [Toastboard paper](https://iot.stanford.edu/pubs/drew-toastboard-uist2016.pdf) combines breadboard instrumentation and automatic debugging. Keep it as the instrumented comparator already named in the [study protocol](../revc/STUDY.md). [CircuitSense](https://ntuhci.org/portfolio/circuitsense/) investigates how to infer a circuit while someone constructs it. [BoardLab](https://www.media.mit.edu/publications/boardlab-pcb-as-an-interface-to-eda-software/) connects interactions on hardware with design information. [Bifröst](https://people.eecs.berkeley.edu/~bjoern/papers/mcgrath-bifrost-uist2017.pdf) relates electrical observations to events in a program.

The design inference is to give every fact a source and a time. A hole can be occupied without a good contact. Good contact is insufficient to establish the expected conductor group. A measured value can be ambiguous even with known wiring. A correct DC output can hide a wrong time response. A repaired board needs a newer set of observations from the same fixture. These distinctions drive the four evidence rows, the as-built export gate and the edit/recheck workflow.

[KiCad’s schematic editor manual](https://docs.kicad.org/9.0/en/eeschema/eeschema.html) describes cross-probing and the Export Netlist dialog. Its [command-line reference](https://docs.kicad.org/9.0/en/cli/cli.html) documents the KiCad and XML netlist formats. BenchGuide links selected leads to their plan and observed holes. It reads a small supported subset of those exports. It does not infer a package or polarity from a drawing.

## Why “probe it” is conditional

Digilent describes two differential scope inputs with input resistance and capacitance to ground in [Getting started with the AD2](https://files.digilent.com/manuals/WaveForms/3.25.1/start3.html). The [AD2 reference manual, pp. 7 and 18–21](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) discusses PC grounding, common mode and input constraints. A USB connection may share a reference with other equipment. Differential inputs provide no assurance of isolation.

The [WaveForms SDK manual, Analog In](https://digilent.com/reference/_media/reference/software/waveforms/waveforms-sdk/waveformssdk_reference_manual.pdf) distinguishes configuration, acquisition state, valid sample count and reading channel buffers. The retained input adapter enables both lanes for one finite acquisition and checks completion and count before reading both buffers. Other frequencies and route blocks have different timestamps. E shows the elapsed span. The test double checks the software interface. Physical timing, channel skew, command latency and calibration still require measurement.

[Tektronix on probe loading](https://www.tek.com/en/documents/application-note/how-oscilloscope-probes-affect-your-measurement) explains why a probe can change the edge being measured. The E replay uses the buffered model and the supplied load for each record. It tests a capacitance estimate from complex frequency data against a separate transient. Parallel capacitance cannot be assigned uniquely to a component. The [Rev D margin study](../revd/REPORT.md) remains a design constraint. A raw AD2 connection cannot inherit the modeled buffer performance.

## Limits on the comparison

The next useful experiment is the existing counterbalanced human protocol with a qualified physical build and independent ground truth. Include the ordinary breadboard plus AD2 and the instrumented comparator. Freeze task scripts and acceptance thresholds before trials. Record help, attempts, false alarms, missed faults and first correct independent recheck. Keep participant outcomes empty until collected. None of the product pages supplies those data for BenchGuide.
