# What informed Rev D

These links document design decisions. No competitor was timed or scored. The studio is a local implementation. The six starting sites were used as references, and no account, paid workspace or external project upload was required.

## From a bench to an experiment

| Reference | Question applied to BenchGuide | How to try the result |
|---|---|---|
| [Robotics Lab](https://robotics-lab-app.vercel.app/) | Can a beginner take a guided step and then explore the same object freely? | Start **First lab**, rotate the same assembly, place an alternate lead and return to the guide. |
| [Wokwi](https://wokwi.com/) and its [logic analyzer guide](https://docs.wokwi.com/guides/logic-analyzer) | Can the learner follow a command beyond the code editor? | Change the controller thresholds, inspect the virtual gate, then read [a VCD file](examples/greeting.vcd) in **Logic analyzer**. A bounded trace exchange is supported. MCU emulation and Wokwi project import are outside D. |
| [Tinkercad Circuits](https://www.tinkercad.com/circuits) | Can a first drawing become an experiment without buying hardware? | Use **Blank drawing**, mark two terminals and simulate. Move to a mini-board plan when ready. |
| [Blueprint](https://www.blueprint.io/) | Can a design intention stay visible during edits? | Create a design from a target. Change a part and revisit the goal, nominal result and tolerance range. |
| [BuildPCB](https://buildpcb.tech/) | How can plain-language intent produce reviewable engineering artifacts? | Enter “filter noise at 330 Hz”, review the chosen values, and export a netlist. The five PCBs in this project implement the fixed BenchGuide hardware proposal. They are independent of user drawings. |
| [BenchTwin](https://benchtwin.com/) | Does the circuit affect the object being controlled and the next sensor reading? | Open **Systems**, compare control rules, then inject a stuck actuator. The selected circuit sits in the feedback path. |

The accessible text from Tinkercad and Blueprint was too limited to confirm their detailed behavior. The questions above describe BenchGuide decisions. They imply no feature parity or superiority.

## Physical capture and comparison

[Toastboard, UIST 2016](https://iot.stanford.edu/pubs/drew-toastboard-uist2016.pdf) is the preselected comparison for integrated circuit observation and debugging. [CircuitSense](https://ntuhci.org/portfolio/circuitsense/) informs the distinction between automatically capturing an evolving build and checking it electrically. A detected lead can still be open. D records optical position, association with a body, electrical contact, conductor groups, component evidence and functional capture separately. See the [counterbalancing plan](../revc/STUDY.md). Zero participant sessions have been observed.

## File interpretation

- The [Analog Devices LTspice schematic reference](https://github.com/analogdevicesinc/ltspice-reference/blob/main/ai_ref/SCHEMATIC-REFERENCE.md) guided symbol orientation and the separately exercised AC filter example. The external test used the reference drawing as an input, including its 1 kΩ resistor. It is separate from the seven bundled fixtures. [Import log](data/external-import.txt).
- [CircuitJS voltage source implementation](https://github.com/sharpie7/circuitjs1/blob/master/src/com/lushprojects/circuitjs1/client/VoltageElm.java) informs the supported DC conversion. The positive terminal is the second endpoint and the DC value includes bias. Check [the local example](examples/basic-circuitjs.txt).
- [IEEE 1800-2017](https://rfsoc.mit.edu/6S965/_static/F24/documentation/1800-2017.pdf#page=658) and the Wokwi guide inform the limited scalar and vector VCD reader. BenchGuide intentionally rejects unknown directives or ambiguous mappings outside this subset.
- [Vishay resistor color reference](https://www.vishay.com/docs/49411/resistor_color_code_calculator.pdf) and [marking conventions](https://www.matsusada.com/column/read_rc-code.html) informed the part reader. A marking is a proposed nominal value. It cannot prove the actual installed value, tolerance, identity, voltage rating or contact.
- [File picker support](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) varies by browser. The station and camera are optional. No project requires network access for practice.

## Receiver and construction

Review the [Digilent AD2 manual](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) for the physical reference, analog front end and input limits. The [WaveForms SDK reference](https://digilent.com/reference/_media/reference/software/waveforms/waveforms-sdk/waveformssdk_reference_manual.pdf) informs the input adapter. Real hardware, calibration, driver timing, USB ground and protection remain open tests.

The [socket drawing](https://suddendocs.samtec.com/catalog_english/hss.pdf), [steering diode](https://assets.nexperia.com/documents/data-sheet/BAV199.pdf), [buffer amplifier](https://www.ti.com/lit/ds/symlink/tlv9064.pdf), [analog selector](https://www.ti.com/lit/ds/symlink/cd74hc4067.pdf) and [timed cutoff component](https://www.ti.com/lit/ds/symlink/cd74hc221.pdf) constrain the proposed design. Calculated values, fixture assumptions, cable parameters and sampled scenarios are in the [model](hi_z.py), [loading table](data/scan-summary.json) and [hardware guide](hardware/BUILD.md). None of these links is a qualification of the assembled circuit.

## Reading and keyboard controls

[W3C text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [minimum pointer target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and the [ARIA slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) informed the palette, hit-target checks and Home, End, Page Up, Page Down and arrow behavior. These are implementation checks. A real browser, assistive technology, zoom, high contrast and human navigation trials remain necessary.
