# BenchGuide • Revision B

A guided solderless circuit bench. Open **[BenchGuide.html](BenchGuide.html)** directly. No internet connection or package installation is needed for the replay and placement tool. **Keep all hardware unpowered.** The review found a stale-request hazard and timing and measurement gaps. The logic has changed. Live routing remains inhibited, the hardware link is absent and the external safety chain has yet to be built and tested.

## Try the bench

1. The first inspection shows a capacitor that passes DC. Select Step, Gain and Phase to examine where the measured trace leaves the gray tolerance band. Hover over a trace for sample values. The bundled readings are synthetic.
2. Choose **Guide repair** and **Replay repair**. A higher revision replaces the original measurements. Explore Evidence and repair history to see the rechecks.
3. Choose **Sensor replay · RC** and **Poor contact**. The occupied lead has excess resistance. Compare it with **Missing lead**. The sensor lab uses an independent continuous RC model and four-terminal signals.
4. Choose **Assemble**. Select leads in the components panel to see target coordinates, polarity, lamp pulses and electrically common holes. Probe points marks the logical terminals. The map shows planned geometry with selected discrepancies highlighted. Alternate layout changes the physical assignment in the legacy examples. It is unavailable on fixed sensor records.
5. Import a supported LTspice schematic or linear SPICE file. Start with [passive.asc](examples/passive.asc). The offline reader makes a placement plan. The 12-column carrier has one common conductor per column and five rows. V represents disconnected terminals. E is an ideal controlled source, not a physical op-amp footprint. External records and physical package mapping require the Python tools.

## Full app and acquisition

Run `python3 -B app.py` with Python 3.11+ and open http://127.0.0.1:8731/ on a host allowing loopback. Use /records for the detailed before/after editor, custom replay and original case interface. The new homepage validates records through the same analysis code, including raw sensor or acquisition bundles. The standalone viewer can re-open its own bundled records. For external files use the backend. Keep exported measurements separate from generated results.

```sh
python3 -B cli.py plan examples/passive.asc
python3 -B cli.py fixture examples/multistage.cir --alternate --fault capacitance
python3 -B cli.py check results/before.json
python3 -B cli.py verify results/before.json results/after.json
python3 -B calibrate.py tests/standards.json
python3 -B -m revb.collect --help
```

The [Rev A technical reference](REV-A.md) covers SPICE syntax, observation fields, identity, binding, simulation and calibration. Its hardware instructions and legacy UI apply only to revision A. Use [B electronics](revb/HARDWARE.md) and [B firmware](revb/firmware/) for the revised design. Do not mix firmware revisions.

The [receiver](revb/capture.py) uses the [WaveForms SDK](https://digilent.com/reference/_media/reference/software/waveforms/waveforms-sdk/waveformssdk_reference_manual.pdf) through ctypes. The optional serial client needs pyserial and a provisioned MicroPython controller. It explicitly selects a device by serial and checks both channels from one acquisition block. A pair shares time. Blocks, routes and tones are sequential. No AD2 output APIs are used. Preparing the scope precedes routing. Early cutoff, negative acknowledgments, sample loss, clipping, stale checks and failed calibration abort the operation. Release is attempted in a finally block. An SDK call can stall and software cannot guarantee cutoff.

The collection CLI exposes cue, pair, scan and response modes. It cannot get past an inhibited route. A future response run needs a separately reviewed one-volt reference, a rising step and seven externally witnessed coherent tones. It expects a scan profile with mode, serial, pair, load, check_error, expires_ns and reference_phase_deg keyed by frequency. This profile conveys a checked load and phase reference. The acquisition function does not derive a complete metrology calibration. A raw collection contains case, raw_blocks and analysis. The physical setup is intentionally unavailable in this release. See [the synthetic SDK integration test](tests/test_revb.py) for a full call sequence without devices.

## Reproduce and inspect

`sh revb/check.sh` regenerates the four B PCBs, A carrier, simulated observations, predictions, traces and standalone app in this tree. Use a working copy, a C++17 compiler, Python 3.11+ and Node 22+. Run `python3 revb/pcb/bom.py` to refresh the component allowances. No third-party Python packages are needed for software checks. Runtime-dependent timings change on rerun.

- [B evidence and limitations](revb/REPORT.md) · [Raw B records](revb/data/) · [Legacy results](RESULTS.md)
- [PCB files](revb/pcb/) · [Socket carrier](hardware/carrier-A.zip) · [Costed BOM](revb/pcb/bom.csv)
- [Independent review](reviews/revb.md) · [Disposition](reviews/revb-resolution.md) · [Targets](revb/PLAN.md) · [Study and comparator plan](PROTOCOL.md)

The starting simulators and hardware design services are listed in the Rev A reference. The comparator remains [Toastboard](https://toastboard.com/) for integrated row instrumentation and debugging. [CircuitSense](https://ntuhci.org/portfolio/circuitsense/) informed the separation between physical capture and a design netlist. Neither system was tested. No participant or hardware claims follow from a software run.
