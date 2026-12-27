# Three experiments that are easy to misread

[Open BenchGuide](../BenchGuide-D.html) and keep the physical circuit disconnected. The files here are synthetic practice projects. These exercises need no serial link, controller, AD2 or camera.

## 1. The fan works. Is the capacitor right?

**Before looking at the graph**, decide whether a working cooling fan and the correct settled voltage prove the right filter is installed.

1. Use **Import** to open [slow-loop.json](examples/slow-loop.json). Select **Lab notebook** at the bottom of the studio. The saved reference is **Specified · 100 nF**. The current simulation uses **1 µF**. Both use the same controller.
2. Pick **System**. The two traces coincide. Peak temperature, fan duty and the number of gate changes are identical. The DC outputs also agree.
3. Choose **Step**. The space between the curves is largest early in the transition. On the 1 V step a separate prediction sampled every 50 µs gives **632.1 mV vs 95.2 mV after 1 ms**. Drag the cursor to explore this region, or read the exact sample in [the test data](data/transfer.json).
4. Switch to **Gain**. The output corner has moved from about 159 Hz to 15.9 Hz. At 100 Hz the responses differ by about 14.6 dB.

![Saved 100 nF circuit and current 1 µF design on a common step axis](data/slow-step.png)

**What happened?** With 10 kΩ the two nominal RC time constants are 1 ms and 10 ms. This teaching controller samples every 250 ms. Both filters have effectively settled by the next reading. The controller cannot expose that change here. The electrical time response is a more informative test. The [standalone comparison](examples/slow-loop.html) contains the model curves and no inspection claim.

To try the actual verification workflow in simulation, open **First lab**. Introduce the wrong capacitor, inspect the separate contact and continuity evidence, then repeat the failed and functional checks. The [repair example](examples/feedback-report.html) uses noisy, loaded readings. Its values therefore differ slightly from a pure nominal prediction.

## 2. Does a better rule survive a harder day?

Import [feedback-project.json](examples/feedback-project.json), open **Lab notebook → System** and choose **Original thresholds**. The current rule switches on at 0.71 V and off at 0.63 V. The original uses 0.85 V and 0.65 V. The revised rule also changes averaging from four samples to three. Both require two qualifying samples. Record the peak and how often the gate requests airflow.

The [cross-check](checks/transfer.cjs) freezes both rules from the project. It changes demand without rerunning the threshold search. Each row includes the nominal RC pair and all four combinations of ±1% resistance and ±5% capacitance. The ceiling is 40 °C. The table shows the largest predicted peak and largest gate duty across each set of five.

| Demand | Original peak | Revised peak | Revised duty | Revised cases under ceiling |
|---|---:|---:|---:|---:|
| 75% | 44.12 °C | 38.61 °C | 19.58% | 5/5 |
| 100% | 44.36 °C | 38.85 °C | 35.14% | 5/5 |
| 125% | 44.52 °C | 39.04 °C | 49.03% | 5/5 |

Try **Systems → Heavy** and select **Stuck**. Both rules reach approximately 66.25 °C in this model. An open sensor has the same peak but produces a different gate trace. Inspect the gate and the sensed input before recommending a replacement. Across all three loads, the proposed rule misses the ceiling in all 45 stuck, open and biased fault cases with the nominal or in-tolerance parts. A controller that meets the healthy cases is insufficient evidence of fault protection.

The [144 model runs](data/transfer.json) cross two rules, three loads, four equipment states and six RC configurations, including the tenfold capacitor held outside the tolerance summary. These use an invented teaching plant, a fixed sampling period and virtual sensor perturbations. They do not validate a real fan, real energy use or a safety controller.

## 3. Can a short lead invalidate a reading?

Find **Probe loading** with Ctrl K or ⌘K. Select 100 kΩ, one strip and 10 kHz. The Rev D trace has a local buffer before switching. The earlier switched path in amber is the fixed reference. The dash across the graph marks the signal limit when it falls inside the plotted range.

Select **1** under **Extra per strip · pF**. The added capacitance applies at the Rev D tap, before the 4.747 kΩ edge-case guard. The graph, readout and highest passing tone update together. Select **Curve CSV** for 121 frequencies. **Reset model** restores the original case.

![Adding 1 pF at 100 kΩ causes the Rev D model to cross the five-degree limit](data/probe-margin.png)

| Added tap capacitance | Magnitude of phase error at 10 kHz | Frequency at 5° |
|---|---:|---:|
| 0 pF | 4.659° | 10.735 kHz |
| 0.25 pF | 4.748° | 10.532 kHz |
| 0.50 pF | 4.838° | 10.336 kHz |
| 0.75 pF | 4.927° | 10.148 kHz |
| 1.00 pF | 5.017° | 9.966 kHz |

The edge-point model starts with 2.2 pF on the tap and 8.5 pF at the protected input. The single-factor crossover is **+0.953 pF at the tap** or **+0.910 pF at the protected input**. Those two allowances cannot be added together. The actual PCB, lead, socket, protection and dielectric capacitances are unknown. A 1 pF deviation is a stress input. It is not an estimate for a specific wire.

**Two decisions are separate.** “Meets signal targets” concerns modeled gain and phase at the cursor. “Inside reference model” also checks the modeled resistance, one tap, no extra capacitance and a sampled calibration tone. A different setup needs its own qualification. A lower frequency alone cannot validate that setup. The plotted upper limit stops at 10 kHz. The calculated crossings above 10 kHz are extrapolations for sensitivity analysis only. The highest passing sampled tone with 1 pF added is 3 kHz.

The [dense sweep](checks/margins.py) samples 101 source resistances from 1 to 100 kΩ at 301 logarithmic frequencies from 10 Hz to 10 kHz. All 30,401 base-path points meet the gain and phase criteria in this model. It also cross-checks 341 of them with the separate nodal solver. The [output](data/margins.json) contains row maxima, stress cases, crossings and a bundle hash. The [browser and CLI checks](checks/budget.cjs) exercise 72 control combinations, three strip counts and source and frequency changes.

## Reproduce locally

Run from a working copy of the extracted project. The tests write generated examples and results. The CLI reads the local app, with no connected equipment.

```sh
node revd/cli.cjs loading 100000 --hz 10000 --extra-pf 1
node revd/cli.cjs loading 100000 --taps 2 --csv
python3 -B revd/checks/margins.py
node revd/checks/budget.cjs
node revd/checks/notebook.cjs
node revd/checks/transfer.cjs
```

[Full evaluation](REPORT.md) · [Calibration boundaries](hardware/BUILD.md) · [Developer guide](DEVELOPER.md)
