# Two control paths for cutoff review

**Keep the prototype disconnected and unpowered. No mains. Do not order, populate or energize this board.** This is a separate design study. The issued board still has a shared driver. J2 on that board stays open. The new drawing leaves JA and JB unpopulated. Nothing in the app or firmware can activate either path.

[Review archive](split-review.zip) · [Generator and checker](review.py) · [Numerical samples](ngspice.json) · [Original isolation study](../ISOLATION.md)

## What changed

The [issued pin list](../../revd/hardware/cutoff/pins.csv) connects both optical inputs to one sink. Under a hypothetical control supply, a single stuck sink could close both switches. In this drawing the two optical inputs have separate terminals, returns, limit resistors and open gaps. The only link between the output stages is their series connection. The proposed path contains one 470 Ω resistor on each side of the pair.

The [Panasonic AQY212EH specifications](https://industry.panasonic.com/ap/en/products/control/relay/photomos/number/aqy212eh) list up to 1 µA off leakage and no overcurrent protection. The [manufacturer cautions](https://industry.panasonic.com/global/en/products/control/relay/photomos/cautions_use) apply. The input study uses a hypothetical ideal 3.3 V rail with 5% variation, a maximum modeled LED drop of 1.5 V and two 150 Ω resistors at 1% per path. It tests the arithmetic only. Output droop, package tolerances, dissipation, derating, independent supplies, real dropout and thermal effects are unqualified.

| What the calculation does | What it cannot establish |
| --- | --- |
| With a maximum 2 V source and both resistors at their 1% low limits, the modeled series short draws at most 2.15 mA. One shorted resistor raises this to 4.30 mA. | Two shorted resistors or a path around them have no bound from this model. Stored energy, USB returns and external sources are excluded. |
| A 64-case truth table explores stuck controls, shorted switches, a shared false demand and a parallel feed. | The two control signals are hypothetical. Common causes and a bypass can defeat the series arrangement. Galvanic isolation and independence need direct tests. |
| The card uses 15 nets, 30 pads, no vias and the earlier 76.2 × 57.785 mm outline. The passive coupon estimate is $16.04 based on the [historical allowances](../../revd/hardware/bom.csv). | This is not the cost of a safe cutoff or the entire system. It excludes independent controls, monitoring, cable, assembly, test and compliance. |

The coupon cannot replace the timed cutoff. It has no independent supervisor, controlled discharge, verification of open contacts, latching stop or complete source disconnect. A future review must include these, the full common-cause model and all stimuli and returns. The [AD2 reference manual](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) describes the USB reference and input limitations. No test or model here authorizes any physical activity.

## Why waiting can fail

The archive has 120 idealized resistor–capacitor loads with a constant injected current, including an initially discharged capacitor. An off-state current of 1 µA into 100 kΩ approaches 100 mV. A node that begins at zero can therefore rise again. In 42 of the 120 settings the limiting voltage is at or above the 10 mV comparison reference. Two samples at 50 ms and 405 ms are observation times in a model. Neither is a discharge instruction. Actual component leakage, parasitic paths, floating reservoirs and switch transients are unknown.

The archive pairs each load with a zero-based row number in `ngspice.json`. `volts` is the higher precision ngspice result. `displayed` is the default measurement output. The first run using the latter missed a 2 µV comparison limit by reporting a peak error of 4.958 µV. The [ngspice manual](https://ngspice.sourceforge.io/docs/ngspice-43-manual.pdf#page=463) describes the printed precision setting. Reading the same measurement vectors with 13 digits reduced the largest difference to 0.479 µV without changing that limit. The two output formats differed by up to 5 µV. Both values are retained.

## Reproduce without hardware

From the project root run

```sh
python3 -B studio/cutoff/review.py
python3 -B studio/cutoff/review.py --native
```

The first invocation regenerates the package in a temporary directory and compares every member, including the inner manufacturing layers. Use `--out NEW.zip` to create a separate archive. Existing files are refused. The second additionally uses KiCad CLI and ngspice. Add `--record NEW.json` to that invocation for a new copy of the numerical samples.

The generator reuses the earlier board, legend, export and independent layer reader in temporary files. KiCad initially rejected 199 trace segments below the default minimum. All traces in this study now use 0.25 mm. The review includes a local library of the drawn land patterns. A separate pin-pair description rejects 15 introduced opens and 105 pairwise net merges. Checks include copper connectivity from the exported layers, solder mask, drills, legend clearance, the two control separation bands and KiCad board rules. The land patterns come from this design and have no independent component certification. There is no schematic parity or factory review for this coupon.
