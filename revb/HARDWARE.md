# BenchGuide B • electrical design review

**Unpowered engineering samples only. No mains. Do not connect a DUT, a power source or the AD2. Do not populate the cutoff link.** The files implement candidate circuits. A protective device, a PCB check or an SDK return code cannot certify the assembled system. The external safety chain, physical ground review, fixtures, calibration and witnessed fault tests remain outstanding.

## What changed

The existing 12 × 5 [carrier](../hardware/carrier-A.zip) retains strip spacing, sockets and lights. The Rev B boards add the following evaluation circuits. Use the matching [pin maps and placement drawings](pcb/). Pin 1 is marked on top silk, in gold in the drawings. CSV coordinates start at bottom left. The drawings show the top side. Every schematic connection is also in [boards.py](pcb/boards.py). The bundles contain two-layer Gerber copper, solder mask, top marks, profile and Excellon drill. They are generated directly, with no KiCad source or vendor DFM approval.

| Assembly | Design intent | Review pair |
|---|---|---|
| Dual scan | 113.03 × 93.98 mm | [Top](pcb/scan/placement.svg) · [Pins](pcb/scan/pins.csv) |
| Inhibit and source cutoff | 113.03 × 70.485 mm | [Top](pcb/cutoff/placement.svg) · [Pins](pcb/cutoff/pins.csv) |
| Contact amplifier | 104.14 × 71.12 mm | [Top](pcb/kelvin/placement.svg) · [Pins](pcb/kelvin/pins.csv) |
| Four-terminal breakout | 40.64 × 31.75 mm | [Top](pcb/breakout/placement.svg) · [Pins](pcb/breakout/pins.csv) |

Board intent is 1.6 mm FR4, 1 oz copper, 0.25 mm tracks, 1.0 mm plated component drills, 0.35 mm plated vias. Before manufacturing confirm package variants, body clearances, lead spacing, drill tolerances, annular rings, solder mask and pin orientation against actual parts. The router has no length matching, guard traces, controlled impedance or ground plane. Use these samples to assess noise and coupling before committing a layout. The [BOM](pcb/bom.csv) is an allowance, not a quote. It includes the $30.21 Rev A carrier and guidance harness as one line. See [its detail](../hardware/bom.csv). It excludes taxes, shipping, labor, comparator equipment and human studies.

## Signal paths and grounding

```
Carrier strip Tn ─ 10 kΩ ─ Pn ─┬─ selector A ─ unity A ─ 1 kΩ ─ CH1
                     │         └─ selector B ─ unity B ─ 1 kΩ ─ CH2
              1N4148 to G,V
ARM edge → sample !REQ → ARMED ───┐
PERMIT low → clear latch          ├─ AND with REQ → RUN → switched LED pair
REQ rising → one-shot WINDOW ─────┘                  └─ inverse → DIS
Source → NO K1 → NO K2 → 470 Ω → LIMITED
```

J1 on scan takes T1–12 in order. Scan J2 follows V, G, DIS, A0–3, B0–3. V is 3.3 V and G is logic common. Selector inputs 12–15 are reserved at ground. Each [CD74HC4067](https://www.ti.com/lit/ds/symlink/cd74hc4067.pdf) has its own common and enable defaults disabled via pull-up. [MCP6002](https://www.microchip.com/en-us/product/mcp6002) buffers isolate scope loading from the selected common. Tap resistors limit current in a transient cross-connection. The opposed diode network is secondary protection only. It does not guarantee compliance with absolute maximum voltages or avoid back-power. Verify rail absorption, unpowered exposure, diode leakage, input headroom, range, overshoot and settling. Do not assume rail-to-rail operation is distortion-free.

J3 records CH1/G and CH2/G. Intended signal range 0–2 V on both legs relative to the single reviewed common. USB connects ground paths through the laptop. Differential AD2 inputs do not provide galvanic isolation. Audit shields, chargers, Pico, other peripherals and all return bonds independently. Use only a verified isolated, current-limited supply and a deliberate return topology. The source cutoff interrupts one conductor. It cannot isolate USB, negative returns, alternate sources, or stored energy. All inactive stimulus, W1, W2, supplies and DIO require physical disconnection. See [AD2 manual](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) and [grounding discussion](https://forum.digilent.com/topic/34275-scope-input-connections-are-not-not-grounded/).

## Independent cutoff

Cutoff J1 is V, G, PERMIT, ARM, REQ, ARMED, DIS, WINDOW. J4 supplies DIS, G, V, RUN. J2 is the **absent hardware link** to the two PhotoMOS LEDs. J3 is SRC and LIMITED. Both [AQY212EH](https://na.industrial.panasonic.com/products/relays-contactors/semiconductor-relays/lineup/photomos-relays/series/12428/model/12441) contacts are normally open and in series. At 2 V maximum, the 470 Ω 1% resistor alone bounds the nominal single-source bolted-short scenario to 4.30 mA. Require a separate ≤5 mA current limiter. Two contacts share a transistor and control path, so common-mode failure remains possible. Independent e-stop and all-pole upstream removal are required. Never connect a power loom and contact excitation together. Neither loom is supplied.

The external fail-low chain must supervise power-good, brownout, current, ground, missing source isolation, permit loss and fault latch with manual reset. It is deliberately absent. U1 asynchronously clears on PERMIT loss. U4 inverts REQ into D and conditions the arm edge. Held-high REQ at ARM leaves the latch off. With a fresh rise, U2 starts a non-retriggerable pulse, and U3 requires ARMED, REQ and WINDOW concurrently. A stalled processor cannot intentionally extend the analog timing capacitor charge. A 390 kΩ and 1 µF network gives a **nominal estimate of 273 ms at 4.5 V** using the [TI CD74HC221 data sheet](https://www.ti.com/lit/ds/symlink/cd74hc221.pdf). The proposed board runs at 3.3 V. The 257–290 ms RC-only interval omits IC, supply, leakage, temperature and propagation variations. No maximum cutoff time is established.

Pico GP2–5 and GP6–9 address selectors A and B. GP10 is active-high REQ in B. GP11 reads ARMED, GP28 reads DIS, GP0 reads WINDOW. The [B controller](firmware/main.py) never asserts REQ. Use only B firmware for this harness. A GPIO polarity differs. Indicator pins stay GP12–21,26,27 via individual resistors. A receive transaction first releases REQ, waits 3 ms, checks DIS high, WINDOW low and ARMED high, changes addresses, waits another 3 ms, rechecks, then reaches the inhibited request. The receive logic requires DIS low and WINDOW high during capture. No proof of actual switch isolation follows from a logic readback.

## Contact fixture

[Four-terminal methods](https://download.tek.com/document/LowLevelHandbook_7Ed.pdf) separate force current from voltage sensing. The adapter terminates a split pair on the exposed lead above the socket and two independent pickups on the conductive strip below. Breakout J1 is FH, SH, SL, FL. J2 goes to the split lead pickup and J3 to two separate strip taps. FL returns to the isolated Kelvin common. These pickups are a fixture requirement. The carrier itself does not have an embedded Kelvin contact in every hole. This is a single-position contact head. It requires relocation between socket tests. Fixed-loom voltage scanning alone is multiplexed.

Only for an independently isolated, de-energized contact specimen. Kelvin J1 is isolated +5 V, G, −5 V and gated FEED. The 33 kΩ / 150 Ω divider behind the cutoff and the 100 Ω shunt give approximately 8.92 mV open and 35.79 µA short under the stated conditions. [INA126P](https://www.ti.com/lit/ds/symlink/ina126.pdf) gain is about 102.56 with 820 Ω. CH1 measures the shunt, CH2 the contact. Require validated zero conditions and pickup checks. For each channel subtract the paired zero-drive baseline. Compute R = 100 × ΔCH2 / ΔCH1. Twelve repeats in the trial model separate offset from variability. An uncorrected offset as small as 36 µV matters at 1 Ω. Reject low current, clipping, inadequate pickup evidence, residual error above 5 µV and intervals overlapping the 1–2 Ω guard band. The adapter cannot distinguish a broken pickup from an open specimen without independent checks. Leave open-loop evidence unknown.

For optical evidence use registered 8-bit P5 PGM images from a fixed camera jig. Supply empty and fully occupied reference images, a JSON mapping such as {"A1":[x,y]} with all 60 centers, and at least three frames. Run `python3 -m revb.optical centers.json blank.pgm full.pgm one.pgm two.pgm three.pgm`. Low contrast or conflicting frames yield unknown. The trial files supply normalized samples, not photographs. Reflectance, shadows and lead occlusion remain to be characterized. Identity and lead order still require independent tags or human inspection. Continuity pairs require independently compensated measurements free of ambiguous parallel component paths.

## Bench gates still open

1. Verify package fit and ground isolation with bare coupons. Prove all-pole disconnect, independent current limiting and actual monitor coverage on sacrificial fixtures. Qualify open feedback for stuck switch, grounded return, partial power, clamp backfeed and welded contacts.
2. Before any cold measurement prove every source isolated, zero energy, bleed and rebound on every strip and floating capacitor pair using independent instruments. Require verified polarity, wiring, contacts, model, identity and no shorts before any future power test. Never infer these from the simulation or a checkbox.
3. Sweep slow supply ramps, lost permit, held requests at arm, setup and hold boundaries, USB stalls, repeated requests near expiry, brownout and fault recovery. Capture physical switch current and cutoff timing across temperature and tolerances. Require a valid capture window and worst-case cutoff below 400 ms. Block any inconsistent outcome.
4. Measure per-route leakage, capacitance, crosstalk, switching transients, clipping, scan delay, channel skew, reference impedance and timing. Validate Kelvin residual with withheld standards across resistance, direction, position and temperature. Maintain the independent [calibration procedures](../hardware/BUILD.md). No automatic physical release follows passing software tests.
