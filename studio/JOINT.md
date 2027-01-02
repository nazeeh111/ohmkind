# A known fault and an unknown probe

[Run the two-branch experiment](https://nazeeh111.github.io/ohmkind/#lookalike) → **Test both branches** → **Run virtual test** → **Simulate the repair**. For a repeatable check from a checkout, run `node studio/checks/joint.cjs` with Node and Python 3. Append `--native` to include ngspice. Everything here runs in simulation.

[![The same 300 Hz signal at A6 on gold or at A7 on blue with a 220 nF capacitor.](preview/branches.svg)](https://nazeeh111.github.io/ohmkind/#lookalike)

## The trap

One channel sampled the buffered source. The other sampled an unknown branch. The 300 Hz and 1 kHz recordings are separate acquisitions. Each has two simultaneous channels. The drawing shows two 10 kΩ resistors, each feeding a capacitor to ground. C1 on blue is marked 100 nF and C2 on gold is 220 nF. The ideal source feeds both branches. The two receivers are identical.

At 300 Hz the corrected output is 234.41 mV for a 1 V input. Assuming the drawing is correct points to gold. With C1 at 220 nF, blue gives the same signal. A different resistance on blue could also fit within the error allowance.

When both branches have identical resistors, capacitors and receivers, **exchanging the two branches preserves the response at every frequency**. This example defeats any promise that a longer sweep will recover the old probe label. Tolerances allow other builds where the responses differ.

## Recheck every assignment

The [joint search](design/joint-probes.js) tries every signal point in both channel orders. It does this again after each independent reading. For each assignment it considers ordinary tolerance and each possible single passive change from one tenth to ten times nominal. Component values must be shared across all recordings. The [exclusion checks](design/fault-study.js) give outer bounds. A surviving range need not contain an exact fit. Any unchecked assignment blocks a decisive result.

A part can be implicated only if it is the sole candidate across **all** surviving assignments and the unchanged design has been excluded. Locating the recording requires a single surviving assignment. An unobserved branch matters. A change there may leave every measurement on the other branch untouched.

Choose **Reveal C1** to apply a separate simulated part record with a ±5% allowance. The other entries are what-if tests.

| C1 record | What survives | What to conclude |
| --- | --- | --- |
| None | Both locations and an unchanged design | The trace alone cannot establish a fault. |
| 100 nF | R1 if blue, a healthy circuit or several possible single changes if gold | Calling R1 the fault would assume the probe location. The interval touches the ordinary tolerance boundaries. |
| 220 nF | Only C1, on either probe assignment | The part record spans 209–231 nF. The drawing allows 95–105 nF. The old channel label remains unknown. |
| 150 nF | C1 with the signal on gold | Blue no longer fits. C1 on the unobserved branch can still be wrong. |
| 2,000 nF | No modeled case | Stop. This exceeds the search limit. Recheck units, circuit and model. |

The [regression](checks/joint.cjs) checks all four supplied values before and after reopening. The app recalculates from the ratios and notes. It ignores saved verdicts and rejects inconsistent assigned rows. Keep the original CSVs separately. No file verifies its own provenance.

## A new experiment breaks the symmetry

Choose **No record**. In a fresh simulated run, the probes remain fixed through the model change. The planner tries extra capacitances of 47, 100, 220, 470 and 1,000 nF in parallel on one independent branch, with ±5% on the added value. It compares the recorded frequencies, preferring the smallest separating capacitance and then the widest minimum gap. At 300 Hz, 100 and 220 nF still leave overlap. The first separating option is 470 nF on blue.

| What produced the initial signal | Predicted peak after the virtual change |
| --- | ---: |
| Blue, changed R1 | 31.0–57.5 mV |
| Blue, changed C1 | 63.9–92.8 mV |
| Gold, including a possible hidden fault on blue | 188.6–291.2 mV |

Bounds are rounded outward. The closest unrounded intervals are 6.46 mV apart. The simulated result of 76.66 mV falls only in the changed-C1 interval. This conclusion applies to the new experiment. It cannot tell us which connection was used in an older file.

The simulator removes the test capacitor and restores C1 to 100 nF. DC stays close to 1 V. The 300 Hz output goes from 234.41 to 468.61 mV and the 1 kHz output from 72.15 to 157.16 mV. Both changing signals return to their modeled limits. No real repair or physical safety was tested.

## Derivation and audit

The optional planner covers a directly driven resistor with a single shunt capacitor and one receiver on the node. It declines coupled nodes, controlled sources, multiple taps on the branch, incompatible channel orders and unusable bounds. Failure to find a separating option in this library does not establish impossibility.

Let ω be angular frequency, `Y = 1/Rin + jωCin` the receiver admittance and `D = 1 + Rs Y` the divider denominator. The imaginary unit j represents a quarter turn. Let G be the real part of `Y/D`. Let Cp be the strip stray capacitance plus the imaginary part of `Y/D` divided by ω. With `K = input peak / abs(D)` the loaded peak is

```text
V = K / sqrt((1 + R G)² + ω² (RC + R Cp)²).
```

The model assumes 4.7 kΩ in series with a 1 GΩ, 8 pF receiver and 1.8 pF stray capacitance on each strip. The complex error allowance bounds the magnitude error at a reported peak m by `e(m) = ρ m + 0.0001 V`, where `ρ = abs(10^(0.5/20) − exp(jπ/36))`.

1. Bound V by `m ± e(m)`. Invert for RC as `sqrt((K/V)² − (1 + R G)²) / ω − R Cp`. This decreases with V and R. Use the widest allowed R endpoints. Clip the lower bound to zero if needed.
2. For a changed R divide the product bounds by the opposite endpoints of C’s ordinary interval. Intersect with the permitted R range. Otherwise use the ordinary R interval.
3. Add `R ΔC` to the product and use monotonicity of the forward equation. Ignoring correlations can enlarge the output range. Reported peaks are bounded by `(Vlow − 0.0001)/(1 + ρ)` and `(Vhigh + 0.0001)/(1 − ρ)`. The unchanged branch uses the original interval with the second reading allowance.
4. Compare all retained groups. A result outside all intervals stops this inference. A match to the unchanged signal does not identify a change elsewhere.

The [independent Python check](checks/branch-reference.py) solves the loaded voltage directly. Its native option compares 108 complex voltages against an explicit ngspice deck. The 54 cases use nominal values and selected ±1% resistor and ±5% capacitor corners around three concrete examples at two added capacitances. The corner checks test the implementation. Coverage of intermediate values rests on the monotonic bounds. The arithmetic uses floating point without a machine-checked rounding proof. A renamed design with a different source, tones and channel order is also exercised.

## What generalizes

The [112-case replay](checks/route-replay.py) uses 80 in-tolerance scenarios and 32 constructed lookalikes. **All 112 retained the true assignment and cause. All 112 remained ambiguous about the part from waveform evidence alone.** This is a retrospective regression without independent part data. The [72 of 80 result](DIAGNOSIS.md#how-reliable-is-the-probe-map) concerns a narrower task of locating a signal assuming the drawing is correct. No general diagnostic accuracy follows from the worked case.

[Fedi and colleagues](https://oucsace.cs.ohio.edu/~starzyk/network/Research/Papers/Testable%20Components.pdf) study when analog component faults can be uniquely determined. [Raimondo and colleagues](https://web.mit.edu/braatzgroup/Raimondo_Automatica_2016.pdf) use bounded sets and new inputs to distinguish faults. In this exercise the channel assignment itself is unknown and the prospective perturbation is a simulated component change. The derivation and implementation are specific to BenchGuide.
