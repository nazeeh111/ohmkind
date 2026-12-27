# Rev D engineering package

**Hold for electrical and mechanical review.** These are generated prototype geometries and simulation assets. Leave the device under test (DUT) unpowered and disconnected, the independent permit missing, J2 on the cutoff unpopulated, routes disabled and sources physically absent. No mains, batteries of unknown energy, externally powered circuits or live AD2 connection. The app and test scripts provide no electrical authorization.

## Pick the smallest useful option

The studio can run the entire training loop by itself. A stock 170-point board is a separate practice option. Use A through E on the first twelve strips of one bank. Unused holes and the bottom bank are shown for orientation. This choice changes pitch and the layout search. Practice calculations still use the D receiver model. The mini board has no dock, automatic electrical sensing or lamp link.

![Manual layout on a conventional mini board](../data/mini.png)

The custom **guide** fits twelve independent strips of five sockets and sixty individually addressed indicators on a 76.2 × 57.785 mm PCB. It accepts bare, matching straight round leads at the socket. There are no identity resistors or coded adapters. A fixed camera can watch changes against a registered empty surface. A body can still obscure two leads and the program may need the user to associate visible ends with the part. An occupancy decision cannot establish electrical contact, the component type or the direction of a polarized body.

![The Rev D deck with the next marked socket, lead table and assembly controls](../data/board.png)

| Increment | Quantity in engineering set | Incremental USD | Total USD |
|---|---:|---:|---:|
| Guide, registration stand, baffle, USB cable and mounting | 1 | 39.66 | 39.66 |
| Buffered receiver, control allowance and loom | 1 | 32.14 | 71.80 |
| Alternate cold selectors and fixture allowance | 2 cards | 39.62 | 111.42 |
| Independent timed cutoff design | 1 | 21.01 | 132.43 |
| Split pickup front end | 1 | 24.52 | 156.95 |
| Supply, auxiliary rails, safety provisions, standards | 1 allowance | 160.00 | 316.95 |
| Optional new camera | 1 allowance | 35.00 | 351.95 |

The $3.50 stock board is a separate option. [Bill of materials](bom.csv) quantities already include both cold cards. [Calculated totals](cost.json) include the earlier $735.76 comparison. Fewer cards per use, a smaller working area, an existing camera, manual lead association and a movable contact pickup account for much of the difference. The two systems do not provide identical sensing. Estimates assume an existing laptop and AD2, exclude the circuit parts, labor, shipping, taxes, failed builds, tooling and compliance costs, and contain engineering allowances. The safety provision is an open development item. No supplier has quoted a complete working kit. The [$1.12 socket reference](https://www.digikey.com/en/products/detail/samtec-inc/SS-105-T-2/1105650), [Pico reference](https://www.adafruit.com/pico) and [amplifier family listing](https://www.digikey.com/en/product-highlight/t/texas-instruments/tlv906x-10-mhz-rrio-cmos-operational-amplifiers) are price anchors. Confirm each exact package, stock and quantity before any future order.

## What the files specify

Each link in the first column opens a two-layer CAM ZIP. The source of truth for connections is [boards.py](boards.py). Check the top-view pin numbers against the exact device drawings. The generated KiCad files are board views. A schematic project, KiCad library assignment, vendor sign-off and assembly release are outstanding.

| Board | Placement | Audit files | Intended use |
|---|---|---|---|
| [Guide](guide-cam.zip) | [Drawing](guide/placement.svg) | [Pins](guide/pins.csv) · [Parts](guide/parts.csv) · [PCB](guide/guide.kicad_pcb) | Common strips, Pico and 60 red lamps |
| [Scope](scope-cam.zip) | [Drawing](scope/placement.svg) | [Pins](scope/pins.csv) · [Parts](scope/parts.csv) · [PCB](scope/scope.kicad_pcb) | Two read-only high-impedance channels |
| [Cold](cold-cam.zip) | [Drawing](cold/placement.svg) | [Pins](cold/pins.csv) · [Parts](cold/parts.csv) · [PCB](cold/cold.kicad_pcb) | High and low force/sense pairs, one board per pair |
| [Cutoff](cutoff-cam.zip) | [Drawing](cutoff/placement.svg) | [Pins](cutoff/pins.csv) · [Parts](cutoff/parts.csv) · [PCB](cutoff/cutoff.kicad_pcb) | Independent logic, series switches, missing link and current-limiting resistor |
| [Kelvin](kelvin-cam.zip) | [Drawing](kelvin/placement.svg) | [Pins](kelvin/pins.csv) · [Parts](kelvin/parts.csv) · [PCB](kelvin/kelvin.kicad_pcb) | Two differential amplifiers for independent contact evidence |

The outputs include top and bottom copper GTL/GBL, mask GTS/GBS, top paste GTP, top overlay GTO, outline GKO and separate PTH/NPTH drill files. The 1.6 mm FR4 estimate assumes top-side surface mounting. [Readback](../data/cam.json) counts 785 pads, 252 vias and 244 nets summed over the five different boards, with a 0.1575 mm smallest computed copper separation. This readback compares exported geometry against intended pads, isolation and connectivity. [Overlay checks](../data/silk.json) cover the generated marks. Neither check establishes plating, etch tolerance, mask slivers, component orientation, current capacity, EMI, controlled parasitics or production yield.

## Mechanical registration

- Top view uses millimetres from the upper left. The column n socket center has x = 7.620 + 5.080 × (n − 1). Row A has y = 10.795, increasing 2.540 mm per letter. Its lamp sits 2.540 mm to the right. Four common mounting centers are x = 3.175 or 73.025, y = 3.175 or 54.610.
- The [Samtec socket drawing](https://suddendocs.samtec.com/catalog_english/hss.pdf) is the starting point for the SS-105-T-2 fit assumption. Screen for 0.38–0.56 mm round leads, straight ends, correct body spacing and sufficient insertion depth. Thick jumper posts, large leads, flat tabs, short legs and unsupported packages may not fit. The app can flag simple span problems. It does not check every body collision or allowable bend radius. Do not force a part.
- [Light shroud STL](mechanical/light-shroud.stl), [face cut DXF](mechanical/face-cut.dxf), [printed face SVG](mechanical/face-print.svg) and [registration table](mechanical/registration.csv) use the same positions. The nominal 70.45 × 15.95 × 4.28 mm shroud sits at x = 2.85, y = 7.90. Twelve slots clear the strips. Sixty light wells have a common underside relief. The proposed 0.20 mm dielectric face has 120 openings. Use the full-scale dimensions to check print scale.
- [Nominal geometry checks](../data/mechanics.json) count 4,124 triangles in the closed mesh, a 0.42 mm limiting wall and 0.15 mm nominal socket-body clearance. A fit coupon, opaque dielectric material, measured socket height, LED package polarity, print shrinkage, light bleed and support for insertion force still need testing.
- Every PCB has the same outline. This is the card footprint. There is no validated total enclosure height or mounted system envelope. Allow extra space for the lateral USB connector, supports, cable bends, camera, external interlocks and separate instrument. Only one measurement dock may occupy the common headers at a time. The exchange is manual and cold. Inter-card stack heights and keying remain unresolved.

## Pin and isolation review

**Guide.** Looking at the component face with USB to the left, Pico pin 1 is at lower left. Columns 1–12 use GPIO 0–9, 11 and 12 through 1 kΩ each. Row cathodes A–E use GPIO 13–17. Each 0603 lamp has pin 1 on its column anode. The circuit strips have no intended connection to these signals. GP10 stays low. [MicroPython entry](../firmware/main.py) and [lamp parser](../firmware/lamps.py) are the only guide firmware. The [firmware loop test](../checks/firmware-loop.cjs) crosses the app and Python boundary with pin and clock services mocked. Resolve power-up pin state, USB path, current, diode brightness and reset behavior on an isolated guide coupon before any future hardware integration.

**Dock.** Guide J1–J12 each duplicate a strip on pins 1 and 2. The receiver uses pin 1 only. The cold cards separate F and S until they reach the strip. They never attach alongside the receiver. A short between these cards, or leaving a stimulus attached, invalidates loading assumptions and can create a hazardous return.

**Receiver.** Each of twelve strips has a 4.7 kΩ input resistor, a [BAV199](https://assets.nexperia.com/documents/data-sheet/BAV199.pdf) rail-steering pair and a local [TLV9064](https://www.ti.com/lit/ds/symlink/tlv9064.pdf) follower. Feedback closes before 330 Ω output isolation. Two [CD74HC4067](https://www.ti.com/lit/ds/symlink/cd74hc4067.pdf) multiplexers select separate buffered outputs, each with 470 Ω before the instrument. A strip stays loaded even when deselected. JC pins 1–11 are V, G, DIS, A0–A3 and B0–B3. JS is CH1, G, CH2, G. Address 0 selects strip 1. DIS is active high. The other four channels remain unused. A steering diode alone cannot handle rail backfeed, overload or lost auxiliary power. Clamping, rail absorption, stability and input protection require separate validation.

**Cold dock.** Two identical cards each select a force/sense pair. JC is V, G, DIS, Y0–Y3. JP is FCOM, SCOM. Network tests use two distinct strips. For an individual contact the high-side selector is disconnected from the acquisition path and an independent split pickup would sample exposed lead metal. The low side reaches that socket's strip. Kelvin J1 is POS, G, NEG, FEED. J2 is FH, SH, SL, G. J3 is CH1, G, CH2, G. The two amplifier channels compare shunt current and contact drop in simultaneous pairs, then subtract a separate off reading. A two-terminal measurement of a whole part cannot localize an individual bad socket. Inaccessible or coupled metal, missing pickup proof, nonlinear devices, inadequate current or excessive uncertainty all require withholding the result.

**Cutoff.** J1 is V, G, PERMIT, ARM, REQ, ARMED, DIS, WINDOW. J2 stays open. J3 is SRC, LIMITED. J4 is DIS, G, V, RUN. The [one-shot](https://www.ti.com/lit/ds/symlink/cd74hc221.pdf), latch and gating are intended to bound a request independently of software. Two series PhotoMOS switches share a drive stage. A common driver fault, parallel feed, two welded switches or unintended return can defeat the intended opening. A fail-low permit, independent voltage and current monitors, active discharge supervision, a physically exclusive transfer mechanism and feedback of actual open contacts are missing. The design is incomplete even if its truth table passes.

## Safety boundary for the simulator and future review

1. The electrical model assumes an independently isolated, hardware-current-limited 0–2 V DUT with a 5 mA maximum. The 470 Ω ±1% series resistor alone gives a worst ideal 2 V short of 4.30 mA along that path. It cannot limit a parallel source or energy held in a capacitor. The model numbers are project constraints, never an equipment rating.
2. Treat every G, AD2 ground lead, shield, USB connection, scope return, negative lead and possible external path as a shared-ground risk. Model the complete return map. Differential channels do not isolate the host. Verify rails, absolute terminal voltages, differential and common-mode ranges and protection with independent instrumentation. Consult the [AD2 reference manual](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf). No real AD2 supply, digital drive or waveform output is requested by Rev D.
3. Before any future continuity, contact or impedance drive, independently establish isolation, removal of every source, discharge of all energy stores and absence of rebound. The [simulation policy](../../safety.py) requires all twelve residuals below 10 mV in magnitude and evidence at most 50 ms old. Real floating parts and disconnected reservoirs need additional independent checks. Prove polarity, identity, wiring, contact, model and absence of shorts before any power.
4. Disconnect inactive stimuli. Disable all selectors before address changes, confirm open, set distinct valid addresses, check readback, then allow settling. The [transaction model](../firmware/matrix.py) requires an open interval and at least 3 ms before confirmation, 5 ms settle, a request shorter than 185 ms and at least 405 ms from one enable to the next opening check. The simulated transport schedules requests 409 ms apart. The assumed independent timeout spans 210–352 ms. Reject stale feedback, unexpected address changes, timeouts and any missing proof. Drop the request, latch the fault, physically isolate and reassess from the beginning. No automatic retry.
5. The software tests inject proof fields into a model. They cannot construct or attest a safety chain. The active firmware offers no measurement route request. Do not substitute the model for hardware or energize the prototype.

## Build and calibration rehearsal

Run from the project root in a disposable working copy. These commands read or regenerate files and use synthetic standards. They do not contact a device.

```sh
sh revd/check.sh
python3 -B revd/hardware/inspect_cam.py
python3 -B revd/hi_z.py
python3 -B revd/checks/calibration.py
python3 -B revd/checks/receiver.py
python3 -B revd/checks/matrix.py
```

**High impedance.** Calibrate the exact route, channel, ADC range, serial number, fixture build and frequency with direct and 220 kΩ references. Keep the 68 kΩ reference separate for validation. Independent span and direct anchors constrain common errors. Recheck after cable, mount, time, temperature or board changes. The single-load correction needs an independent known source impedance. Hold it for multiple taps, unknown coupling, expired or inconsistent standards, 1 MΩ sources and excessive capacitance. The receiver still sees a loaded circuit. See the [test envelope](../data/scan-summary.json) and [results](../REPORT.md).

**Capacitance acceptance.** The [lead sensitivity check](../EXPERIMENTS.md) finds a 5° crossover at approximately 0.953 pF added to the 2.2 pF tap assumption at 100 kΩ and 10 kHz. A 1 pF extra tap crosses the limit. Test a populated coupon, including the connector, probe, actual lead, socket and neighboring conductors, against independent references before relying on that band. Measuring one bare input is insufficient. The simulation cannot certify the finished assembly.

**Impedance.** Use a separate open, short, known load and withheld validation impedance for each cold path and frequency. Bound the drive independently. Establish which terminals remain connected, remove the source, and account for known passive branches and their tolerance corners. If a second unknown, short, active path, ambiguous fit or inconsistent record could explain the response, keep only the combined observation. A successful scan calibration never certifies this mode.

**Contact.** Require a separate route-specific fixture reference, independent pickup checks and matched off/on sample pairs. The [contact reducer](../../revc/kelvin.py) requires 8–256 cycles, paired channels after the settling interval and no more than 5 µV residual offset. The [estimator](../../revb/contact.py) classifies a conservative upper bound ≤1 Ω as good and a lower bound ≥2 Ω as poor. The gap is unresolved. No actual junction has been measured.

**Optical registration.** In the simulator, watch the insertion replay. For a future camera-only test use an isolated, empty passive specimen. Register A1, A12, E12, E1 in order. Use diffuse lighting and rigid geometry. Any obstruction, movement, flicker or part change requires fresh evidence. Images and inferred locations cannot qualify contact. [More interface details](INTERFACE.md) · [Review findings and dispositions](../reviews/electrical-response.md).
