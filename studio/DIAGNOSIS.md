# Finding a changed value from a few readings

[Open a mystery](https://nazeeh111.github.io/ohmkind/#diagnose) · [Try a recording](https://nazeeh111.github.io/ohmkind/#ad2) · [Run the comparison yourself](CLI.md)

A circuit can pass a steady voltage check and still respond too slowly. A larger resistor and a larger capacitor can cause a similar delay. The hard part is deciding which observation would tell them apart. The first search keeps candidate ranges for a single changed part. You can also ask for concrete examples where two values changed.

## Try a repair before opening a file

[Open the capacitor repair](https://nazeeh111.github.io/ohmkind/#recheck). A filter that should use 100 nF contains 1 µF, ten times as much capacitance. Each of the three simulated capacitor values produces almost exactly 1 V at DC. Try both replacements in either order.

| C1 | Output peak at 100 Hz | What the repeat shows |
| --- | ---: | --- |
| 1 µF | 157 mV | Original failure |
| 220 nF | 586 mV | A larger swing, still late and too small |
| 100 nF | 847 mV | Back inside the modeled limits |

**Steady only** deliberately omits the new tone. It must stay incomplete. **Why C1?** shows the independent R1 value that helped distinguish two possible causes. The chart reconstructs two cycles from the recorded gains and phases on one scale. The three traces represent separate conditions. No simultaneous acquisition across repairs is implied.

## Make a diagnosis

1. **Reveal reading** adds just the requested observation. The first mystery starts with a two-stage filter. R1, C1 and C2 can all explain the output at 100 Hz. The next point is the connection between the stages, called **mid**. A simulated reading there at 1 kHz leaves two possibilities.
2. **Reveal C1 value** adds information from a separate simulated test. It leaves R1. The highlighted interval is a range of possible values. A real reading needs its own validation.
3. Choose **What else could cause this?** to construct a second circuit. A 22 kΩ resistor and a 10 kΩ resistor with an extra 12 kΩ in series can produce the same signal between the accessible terminals. Replace R1 in both models. Only the first repair removes the extra resistance.
4. Return to the readings. **Try replacing R1** runs a new simulation with the marked value. It repeats every earlier reading, then checks the steady voltage, the step response, gain and phase. Open **Try a replacement first** in any unfinished mystery to see what an unsuccessful guess looks like.
5. Choose another mystery or open your own file. Try **Point unavailable** or **No part reading** when you cannot get the suggested data. These controls remove a whole point from future suggestions. Existing readings remain part of the calculation. **Restore points** makes skipped points available again.

### When a change is invisible

A resistor directly across an ideal voltage source changes the current drawn from it. It cannot change that voltage. An output-only check may therefore look normal even if the resistor is wrong. **No failure to verify** means the original checks were already in range. The simulation refuses to call a replacement a repair in this situation. Two regression cases cover an extra resistor and an extra capacitor across the source.

## Use an unfamiliar circuit

Open a supported circuit, check its parts and choose the output. On **Plan**, choose **Find the fault**. You can try a hidden change on this design or use saved readings. Start with any known signal point. Choose the point by name and enter amplitude and phase, gain and phase, DC voltage, or an independent component value. When a recommendation is available, the next form starts at that point. The pin icon locates the part on the board.

For multiple readings, use **Paste readings**. Here is a deliberately ambiguous observation of the [example low-pass filter](../examples/passive.asc).

```text
ac,out,100,-6,-58
```

The gain is −6 dB relative to the fixed input at 100 Hz. The output lags by 58 degrees. Add `part,R1,10k` on a new line to try the effect of an independent reading. It now points to C1. The data can also fit an extra capacitor in parallel. If you add `part,C1,100nF`, the three observations conflict with a single changed part. Review the indicated lines, instrument setup, model and wiring. Nothing is deleted automatically.

| Row | What it means |
| --- | --- |
| `dc,out,0.62` | 0.62 V at the output with respect to the return |
| `ac,out,100,-6,-58` | 100 Hz, −6 dB gain, −58 degrees |
| `volts,out,440,0.3,-72` | 440 Hz, 0.3 V amplitude, −72 degrees, using the same amplitude convention as the source |
| `part,R1,10k` | Independent 10 kΩ indication, modeled with ±5% allowance |

Use one entry per signal point and frequency, or per part. Use up to 32 entries, including up to eight custom frequencies between 1 Hz and 10 kHz. Use the point names and part identifiers displayed in the editor. The plan supports one ideal grounded input above 0 V and up to 2 V, with up to six R, L, C or ideal controlled voltage source elements. The search changes a single passive value. Gain-stage tolerance is included. Nonlinear elements, model substitutions and unknown active behavior need separate analysis.

## Choosing across many explanations

[Try the planner](https://nazeeh111.github.io/ohmkind/#choose) · [Read the test plan](READING.md) · [Inspect all decisions and samples](reading-rows.json)

Start with the 100 Hz output of the two-stage filter from trial 31. This is the second line of [the eight saved observations](examples/recheck/ladder.txt). One voltage leaves nine explanations. Three describe a single altered part and six are examples with two changes.

1. Compare the bands for the point between the two stages, named **link**. No more than four of the nine displayed bands overlap at any value. Drag the marker to find out which ones. The marker never adds a reading.
2. The 3 kHz point separates 22 of the 36 possible pairings. Pair it with the proposed independent R17 check and 31 pairings have separate ranges in at least one check. This is a count of distinctions in the displayed model, not a probability of being right.
3. Choose **Reveal saved reading**. The recorded 505.9 mV amplitude and −54.66° phase leave four explanations. All include R17. The remaining alternatives imply different values for R17. The second check was only a proposal and gets recalculated.
4. Choose **Use all 8 saved signals**. The exercise now has two explanations. Compare the 92 nF and 220 nF outcomes with **Back to 8 readings** between them. These two extra teaching values are outside the scored data.

For your own saved notes, select **Plan next readings**. The app considers both searches together. The two selectors switch between the proposed first check and a possible follow-up. **Point unavailable** excludes a whole signal node at every frequency. **No part reading** excludes that component. **Restore points** brings those options back. Choose **Save plan** to keep your unverified input and reopen it later. The reader recomputes the comparisons from the circuit and observations. It ignores any saved claims about fit or permission to power.

Each row covers one complete single-change family or one concrete two-part example. For AC signals, the map shows amplitude only. The actual search also uses phase. A value outside a two-part band can still be explained by a different combination of values for the same parts. A result inside a range is a reason to keep looking. The planner makes no electrical measurements.

### How did it do on new designs?

We fixed the [protocol](READING.md), [generator and search identities](reading-freeze.json) before scoring. The reader received intended netlists and only the observations so far. Each of six new circuit designs had two double changes, one single change and one control. Each strategy started with the same output at 100 Hz and had room for two more observations. Every row refers to the same 24 simulated cases.

| Strategy | Changed cases retained / 18 | Correct and unique / 18 | Ordinary control retained / 6 | Ambiguous / 24 | No answer | Total observations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed 1 kHz and 3 kHz output | 15 | 3 | 5 | 17 | 4 | 72 |
| Adaptive voltage only | 18 | 5 | 6 | 19 | 0 | 56 |
| Adaptive with at most one part value | 18 | 9 | 6 | 15 | 0 | 68 |

No strategy made a wrong unique call. All four fixed-schedule abstentions came from the same twin-T circuit. The reference range at 1 kHz reaches below the 1 mV signal threshold. The planner could use another node. This one circuit accounts for the entire retention difference. In the interface, **Review this line** selects a questionable observation and leaves the text intact.

The last strategy used 12 independent part values. Its nine unique answers included eight of 12 double changes and one of six single changes. All six controls also admitted changed-value explanations. Across 24 initial two-check plans, the second suggestion changed after the first result in 16 cases and disappeared in four. It stayed the same in four. An independent ngspice replay checked all 139 final two-part examples against their notes. None exceeded the protocol limits. Counts are across strategies and include repeat examples.

The two elapsed-time targets were missed on the shared host. At the 95th percentile, the extended search took 6,836.8 ms elapsed and 212.7 ms of process CPU for the first call. Subsequent calls took 4,354.8 ms elapsed and 167.2 ms of process CPU. The test process rebuilt the model for each decision. App sessions can reuse it while the design, receiver and frequency set stay unchanged. No hardware response time or participant benefit was measured.

## Two changed values

[Try a cancellation](https://nazeeh111.github.io/ohmkind/#balance) · [Open an eight-reading case](https://nazeeh111.github.io/ohmkind/#dispute) · [Get the raw cases](pair-rows.json) · [Run it locally](CLI.md#look-for-a-second-changed-value)

If the only suspect is R17 under a one-change assumption, it is tempting to replace R17. A second component can change how much resistance would explain the data. In [trial 31](examples/recheck/ladder.txt), one concrete alternative uses about 914 Ω for R17 and 92.6 nF for C47. The two explanations predict different independent readings for C47.

[![Trial 31. The two-part example predicts about 88 to 98 nF while the single-change explanation predicts about 199 to 243 nF.](preview/reading.svg)](https://nazeeh111.github.io/ohmkind/#dispute)

The candidate ranges include the independent reading allowance. **Try 92 nF for C47** adds an illustrative ninth observation. The reader recomputes both searches and shows what that observation rules out. This extra observation is outside the 40-case evaluation. The pair search can find a different fitting value after the addition. Select the holes beside a part to locate it on the plan. **Back to comparison** restores the same signal and replacement preview while the circuit revision is unchanged.

On another circuit, choose **Could two parts explain it?** after entering measurements. Compare the proposed values and their planned holes. **Previous pair** and **Next pair** cycle through examples when several are available. **Restore marked values in the model** changes only the preview. The signal count describes the predictions for the existing points. A matching signal alone cannot establish that a repair was made.

**Enter a saved reading** prepares the proposed signal point, frequency or part. If the two example predictions overlap or the point is unavailable, no comparison is offered at that point. **No part reading** or **Point unavailable** asks for another comparison. A signal choice considers DC first, then changing signals, then a separate component value. Each accepted separation is between the displayed alternatives. Other values, including other fits of the same pair, might still fit. Open **Why one changed part falls short** when the original set was inconsistent. It highlights a conflicting subset under the one-change exclusion test. More than one subset may be possible.

### What the extra search tests

* For each pair of passive parts, start with the remaining values at their markings. If an independent reading excludes a neighbor’s marking but allows an in-tolerance value, the current search can use that value instead. Try values between 0.1 and 0.8 or between 1.25 and 10 times nominal, outside tolerance. Respect independent readings. A local search tries to minimize the worst normalized discrepancy across all observations. It interpolates the determinants, never the voltage ratio.
* Recalculate a proposed pair with a separate real-valued linear solver. Check the same set of parts at every point. Require DC error no greater than 20 mV. For a changing signal require both gain error within 0.5 dB and phase error within 5°. Check for weak signals, high impedance or excessive modeled disturbance. Return at most one example for a given pair.
* When comparing one of those examples to the surviving one-change families, retain the full one-change ranges. The two-part side describes a single concrete example. The projection for a voltage comparison includes uncertainty in the new observation. Separate part readings use ±5% of the indicated value. No comparison implies a physical test is safe or possible.

### What happened in the study

The [predeclared protocol](PAIRS.md), [frozen inputs](pair-freeze.json), [scored code](https://github.com/nazeeh111/ohmkind/commit/f02fa4018c655dc99847442c2ffe33f5e585970a), [reader](checks/pair-reader.cjs), [grader](checks/pairs.py) and [raw rows](pair-rows.json) are available. A separate process provided the intended circuit and notes without the answers. The networks and distributions were known to the developers. The observations came from ngspice. A second ngspice run evaluated each returned example.

| Cases | Included planted pair | Other outcome |
| --- | ---: | --- |
| Eight changes to two parts, signals alone | 8 / 8 | One or more examples per circuit |
| Eight changes to two parts, one separate part value | 8 / 8 | One or more examples per circuit |
| Sixteen ordinary or single-change controls | — | No examples, all passives independently constrained |
| Eight contradictory controls | — | No examples, signals only |

All 16 planted pairs appeared. There were no missed pairs and no invalid examples among the 27 returned. Eleven additional examples also matched. Six of 16 two-change cases were ambiguous. In 13 of the 16, one change could not explain the readings. The original search had multiple candidates in two and a single suspect in one. That last case is the one shown above.

These are inclusion results. There is no claim of exact value recovery or unique diagnosis. In particular, a voltage-only measurement on an ordinary board can have valid two-part explanations even when neither part has changed. Other topologies, varying neighbors, sensor errors, active device changes, intervening edits, unknown loads and more than two faults can defeat the search. Only a small fixed set of ideal linear networks was tested.

### When the measured value differs from the marking

The [adaptive protocol](ADAPTIVE.md) used six new fixed circuits and varied the unchanged components within tolerance. The reader only saw the plan and the data delivered up to each decision. It started with 100 Hz and 1 kHz at the output. It could request three more observations, including at most one independent part value. The [complete trace](adaptive-rows.json) includes 109 observations and 49 follow-up requests, of which 40 came from the two-part comparison. The total includes 26 independent part checks. No one operated a physical circuit.

| Result of the initial procedure | Two readings | After follow-up |
| --- | ---: | ---: |
| Planted pair included among the 18 pair cases | 18 | 16 |
| Concrete examples across those cases | 109 | 48 |
| Pair cases still compatible with at most one change | 14 | 7 |
| Only the planted pair found and no single-change family retained | 0 | 10 |
| Single-change cases retaining the true suspect | 6 of 6 | 6 of 6 |
| Ordinary controls retaining the nominal family | 6 of 6 | 6 of 6 |
| Ordinary controls with possible two-part explanations | 6 of 6 | 5 of 6 |

All 88 final examples across all 30 cases passed the independent check. The search missed the planted pairs in trials **8** and **11**. Trial 8 still allowed a change in R25 alone. Trial 11 had no remaining example. An absence of additional fits cannot prove that a single part is responsible.

In trial 8, L73 was marked 22 mH and the independent indication was about 20.82 mH. With a 5% reading allowance the indication excludes exactly 22 mH. Its range still overlaps the component’s 5% tolerance between 20.90 and 21.87 mH. Holding L73 at precisely 22 mH discarded a valid pair of resistor changes. In trial 11, an independent C17 reading produced the same problem on the other side of the marking.

The [original search and results](https://github.com/nazeeh111/ohmkind/commit/93361a9206c9bd95f6e29cc9bcc3bd048a946ee9) are preserved. The [revised rule](design/pair-tolerance.js) tests the midpoint and endpoints of an allowed intersection. If several nearby parts have readings, it tries the same relative position in each interval. Every frequency uses the same values. The simulation shows which neighboring value it used. When both a possible pair and an ordinary interpretation remain, the comparison states **No fault is required**.

The [new comparison](TOLERANCE.md) has two parts. Replaying the same final notes recovered both misses, increasing coverage to 18 of 18 and the example count from 88 to 91. Separately, 30 fresh cases put a capacitor or inductor near the edge of tolerance. A reading just beyond nominal deliberately stressed the original assumption. The initial rule missed all 18 planted pairs in this particular stress set. The new rule included all 18. **All six intact controls also admitted alternative pairs.** Their ordinary interpretation was retained. The result is evidence that the new rule handles this particular mismatch. It is not an estimate of how prevalent the mismatch is.

The [raw comparison](tolerance-rows.json) contains 91 replayed examples and 123 fresh examples. All 214 passed independent ngspice checks. The count includes repeated observations and alternatives for the same trials. The fresh cases use the same six circuit families as the adaptive study. Nothing here verifies physical sensing, measured accuracy or time saved by a user.

## How reliable is the probe map?

**[Try the joint diagnosis](JOINT.md)** when a component could be wrong as well as the channel label. The nominal map below answers a narrower question. A single surviving connection can become several once component faults are allowed.

A measurement contains both gain and phase. The search compares the voltage ratio of the two channels with every modeled signal point, trying both choices of reference. It assumes that one channel saw the input through the same type of receiver as the signal. For each assignment it corrects the reference receiver, checks the signal against the bounds of the circuit and tries to rule out a single common set of component values across all frequencies. A surviving assignment is a possibility. Excluding every other choice still depends on the model.

The prediction plot uses the ratio of channel 2 to channel 1. Each circle includes the range of both magnitude and timing errors allowed by the model, in addition to part tolerance. When channel 2 saw the source, the plotted ratio is the reciprocal of the corrected signal ratio expressed at the receivers. A complex disk with center `c` and radius `r` that excludes zero maps to a disk with center `conjugate(c) / (abs(c)² − r²)` and radius `r / (abs(c)² − r²)`. A disk touching zero cannot support a bounded reciprocal. The planner rejects such a prediction. It prefers frequencies with the most separated pairs and breaks ties on the smallest relative gap. Overlap does not prove equivalence.

### Eight simulated designs

We selected every signal point other than source and return in two realizations of each of eight circuits. We reversed the channel order on each set and provided the reader only the nominal circuit and selected recordings. All components were within tolerance in this study. The reader starts at 100 Hz and can use up to two more frequencies. See the [protocol](LOCATIONS.md), [frozen inputs](location-freeze.json), [raw voltages and decision traces](location-rows.json) and [reader](checks/location-reader.cjs).

| Method | Correct single assignment | Wrong single assignment | Left open | Files used |
| --- | ---: | ---: | ---: | ---: |
| First recording | 41 / 80 | 0 | 39 | 80 |
| Add 300 Hz and 30 Hz if needed | 68 / 80 | 0 | 12 | 131 |
| Choose the next frequency | 72 / 80 | 0 | 8 | 111 |

The true connection remained possible in every case. The adaptive search resolved four more cases on the series network using 20 fewer files overall. All eight unresolved cases involved matched branches. The controlled repetitions share circuit designs, so these are dependent cases. File counts measure observations requested, with no evidence of time saved by a person.

The reader missed both elapsed targets. The 95th percentile was 2,207.0 ms for the first recording and 2,242.3 ms on updates, against 1,000 and 250 ms. Process CPU times at the same percentiles were 65.7 and 74.0 ms. The reader rebuilds the model for each distinct request. Shared requests are counted once in these timings. They exclude screen layout, instrument delays and file transfer.

### When the circuit is wrong

In a [separate challenge](checks/lookalikes.py), we deliberately designed four paired branches where a changed resistor, capacitor or inductor could mimic a different point. We held the channel positions fixed within a pair of recordings at 300 Hz and 1 kHz. The nominal model alone pointed to **the wrong branch in all 16 faulty cases**. It kept the true assignment in all 16 controls.

BenchGuide checks for these alternatives automatically before presenting a single assignment. It searches other positions and orders while varying one passive part between one tenth and ten times the marked value. Every other part stays nominal for the concrete example. The true location and changed component were among the alternatives in all 16 faulty cases. All 16 healthy controls also had alternatives. A warning means the signal admits another explanation. Treating every warning as a diagnosis would wrongly flag every control.

We re-solved all 64 returned examples in ngspice. All reproduced the observed ratios within the error allowance. See the [fixed targets](lookalike-freeze.json), [cases, fits and independent residuals](lookalike-rows.json) and [interactive example](https://nazeeh111.github.io/ohmkind/#lookalike). These cases test a known failure mode. They cannot estimate how common a fault is, prove the right branch or establish that all alternatives were found. The studies use simulated voltages, idealized receivers and no human participants.

### From waveform to repair search

The [interface replay](checks/route-replay.py) regenerated the selected CSV files for all 112 scenarios from the saved reference voltages. It used the app's actions for fitting, circuit import, comparing locations, trying an assignment and undoing. It tried and undid 207 assignments. In each trial it required the same joint decision regardless of the chosen display row. All 112 cases retained the true combination. Every one left more than one possible component explanation from the waveforms alone. Across all 112 cases, the projected board and earlier recordings stayed intact and a revision change invalidated the old analysis. The script exercises the logic and markup. It cannot verify browser paint, physical probes or the effort a person needs.

## Given two waveforms

Open [Read two waveforms](https://nazeeh111.github.io/ohmkind/#scope) or start in **Plan → Find the fault → Read two waveforms**. Choose **Try an example**. At 100 Hz, 800 mV in gives 400 mV out. The second channel lags the first by 58°. The default plot removes the two DC offsets and uses one voltage scale. Drag the slider or use the arrow keys to inspect the same instant on both channels. The cursor reports the centered voltages even when the displayed heights have been matched. The plot includes at most 281 actual pairs from the beginning of the record. The fit uses all accepted samples. **Match heights for timing** changes only the drawing. The phase corresponds to a time difference within one cycle. Phase alone cannot identify how many whole cycles have elapsed.

**Try this on a sample filter** starts a separate example. For your own data, open or drop one saved file with headers or paste the rows. Both paths accept up to 1.8 MB of UTF-8. To replace an active fit, choose **Change samples** first. An input needs a continuous time column in seconds, then two columns in volts. A standard gain note takes channel 1 as the reference and channel 2 as the response. If you are unsure, use [Check probe locations](README.md#recover-a-recording-with-missing-labels) before adding notes. An example of the header is `Time (s),Channel 1 (V),Channel 2 (V)`. Tab separators are also accepted. Use decimal points. Lines beginning with `#` are ignored.

* Choose one steady single-frequency block, 48 to 16,384 pairs, at least three cycles, at least eight samples per cycle and a frequency between 1 Hz and 10 kHz. You can supply the frequency or have BenchGuide estimate it. Open **Check the fit** for residual errors and drift.
* When starting in the standalone reader, choose **Choose a circuit**. A supported text circuit can take the current fit into its own review. If both samples came from the same time block behind the modeled strip receivers, choose the output point and **Use as a buffered pair**. Review the model before adding the ratio. The two strip receivers both affect the result. The calculator corrects the reference side to express the response relative to the ideal source. If the estimated source peak differs from the planned drive by more than 0.5 dB, the action names the level to which it will scale the result. Only use this option when the gain applies at both levels. A ratio cannot establish the original drive amplitude. The ratio is an **unverified note**. Direct oscilloscope inputs have different loading. You can still inspect the file and save its fit independently.
* A shared time column cannot establish that the two channels were sampled at the same instant. There is no instrument check, power permission or calibration record in a CSV. A neat-looking sine can be aliased, clipped or miscalibrated. Leave prototype hardware disconnected.
* For the separate, short, calibrated blocks in the simulated SDK recordings, use the [offline recheck command](CLI.md#replay-a-before-and-after-sdk-pair). Do not concatenate acquisitions or relabel a CSV as a survey.

## Compare your repair notes

When manual readings are open, choose **Compare a repair**. Each field is tied to an earlier observation or a functional check. Enter the new values in any order. A blank field means you do not have that reading. The old value is a reminder, never a default.

* For a new two-channel file, clear both fields of the matching AC row and choose **Read CSV**. Open or drop the recording. BenchGuide estimates the reference frequency independently. To compare at the original frequency, their discrepancy must accumulate to at most 0.05° over the record. This conservative rule can decline a noisy or slightly detuned file. Check the point and receiver before applying the ratio.
* Choose **Paste a list** for an instrument log converted to rows or to add more checks. **Use guided fields** carries the additional readings back into the checklist. It keeps AC amplitudes in volts distinct from gains in dB.
* If there are several comparable AC points, use **Previous** and **Next** in the chart. A dotted line shows the nominal prediction, a dashed line shows the earlier reading and a solid line shows the later one. Equal traces can overlap. Read the peak values and phase below the chart. The comparison asks for every original observation and includes DC and a changing output. A new value at a different frequency cannot stand in for the earlier failure.

For the filter example above, start with these **before** notes.

```text
ac,out,100,-6,-58
part,R1,10k
```

In the checklist enter **1** for the DC voltage and leave the other fields blank. Choose **Compare readings**. The result is incomplete. Choose **Edit follow-up → Paste a list** and replace the list with this full set.

```text
part,R1,10k
dc,out,1
ac,out,100,-1.445,-32.14
```

The result allows ordinary tolerance. All entries must be individually consistent with the nominal family and pass the shared-parameter exclusion test. Extra entries also count. If the original notes already allowed normal behavior, the comparison cannot establish that anything was repaired. Unbounded, weak, high-impedance and excessively disturbed readings can withhold a comparison. Leaving out a required point cannot hide a receiver problem from the original test. A compatible answer establishes neither a physical repair nor the actual value of one component.

**Save notes and circuit** includes the normalized circuit and the text of your input. **Save comparison** also includes the second set. Open the JSON in BenchGuide to recalculate it. The reader never trusts the stored verdict or suggested next measurement. This reopens an unpowered plan. Layout history, instrument evidence and probe approvals do not travel with notes. Keep files containing your circuit and observations private unless you choose to share them.

For a complete terminal example with two different input files, [recheck a 67.245 Hz recording](CLI.md#compare-two-waveform-files). The result opens in the same visual checklist.

## Reuse a recording

On the [simulated AD2 recording](https://nazeeh111.github.io/ohmkind/#ad2) open **Signals → Find the fault**. BenchGuide checks current revision, contact, connectivity, identity, receiver, the channel pair and timing before using the DC result and seven complex output samples. The step trace is a separate functional check. The search never substitutes the intended values for missing readings. The two remaining families are R1 and C1. This example has no qualifying impedance sweep. When a different timed record includes one, choose **Include … sweep** to recheck it against the same fixture, sequence, route, standards and adjacent branches. **Signals only** restores the voltage-only view. No label or stored simulation value can stand in for the missing sweep. **See a hidden path** opens the separate shunt comparison for that recording.

A record remains tied to its revision. An edit, changed pin map or expired survey invalidates the comparison. Open the plan separately to explore private notes. Exported analyses describe a simulation and its assumptions. They cannot enter the inspection history as a survey or establish a repair.

## Why another point can help

1. Form one family for ordinary tolerance and one for each possible changed passive. Search both sides of tolerance, between 0.1 and 10 times nominal. Divide each side into twenty logarithmic intervals. These are enclosures of continuous values. They are not forty guessed replacements.
2. The linear equation matrix changes by a rank-one update in conductance, capacitance, inductance or gain. Its determinant and a replaced-column determinant are therefore affine in each variable separately. Across a box of component values, each is a weighted average of the vertex values with the **same** nonnegative weights. This property does not generally hold for the voltage ratio itself.
3. Project the denominator onto a direction that is positive at every vertex. Divide each numerator residual magnitude by this positive projection, and take the maximum to enclose the possible complex voltage in a disk. An uncertain projection leaves the box in contention. Extra tests combine residuals across measurements at shared component values. Only a strictly positive separating sum over every vertex rejects an interval by this method. A surviving box can still contain no feasible solution.
4. Apply 20 mV at DC. The AC allowance is a disk enclosing ±0.5 dB and ±5°, plus 0.1 mV. It may keep values beyond the individual rectangular limits. Enlarge predictions for an unknown future reading as well. The disk boundaries include numerical padding. This floating-point implementation is not a certified interval proof.
5. Use the transfer impedance from every connected strip to bound the effect of input resistance, series resistance, stray and receiver capacitance. Screen out proposals above 100 kΩ, a weak AC signal below 1 mV, uncertain bounds or excessive disturbance. Use a 20 mV DC budget and the fractional magnitude change corresponding to 0.5 dB for AC. These screens assess modeled loading only. They do not authorize a connection.
6. Pairs whose enlarged disks do not overlap cannot produce a common response in this model. The largest mutually overlapping set bounds how many explanations one reading could leave. Prefer a small worst case, then pairs separable by two tests, then one. Residual range reduction can help with an otherwise inconclusive result. A separate part reading is a fallback, never obtained from the same response.
7. For an alternative explanation, look for one concrete fit and check it with a second solver. Add a series or parallel component that gives the same terminal impedance in an ideal model. Compare every original accessible point at all search frequencies. At DC a series capacitor pair is open and parallel ideal inductors are a short. Their internal DC state is undetermined. There is no hidden probe at the extra internal junction. A failed example search cannot exclude another circuit.

## Results and limits

The [protocol](DIAGNOSIS-PLAN.md), [frozen inputs and code hashes](diagnosis-freeze.json), [individual cases](diagnosis-rows.json) and [reader](checks/diagnosis-reader.cjs) accompany the study. The reader never received the actual component values or future observations. A separate process delivered measurements from ngspice 47 with simulated observation errors. Eight circuit types were known during development. Each had six off-grid changed values and one within-tolerance control. The first observation was at the output at 100 Hz. At most four more were allowed, including at most one independent value. The initial program is preserved in [the scored commit](https://github.com/nazeeh111/ohmkind/commit/15482fff9015dda93b8eeb6178ebba608154e3ac).

| Network | Correct unique calls out of six changes |
| --- | ---: |
| Divider | 6 |
| Two-stage filter | 5 |
| Ideal gain stage | 6 |
| Bridge | 2 |
| Coil network | 6 |
| Parallel capacitors | 2 |
| High-pass section | 6 |
| Branched filter | 6 |

* The true part and its value stayed in the surviving set for all 48 faults. The search isolated 39 correctly and abstained on nine. It had 81.25% coverage and 39 correct out of 39 unique calls. All eight controls still allowed normal values and remained ambiguous. There were zero false unique calls, zero false alarms on controls, and no cases with an empty set.
* The signal-only prefix isolated 14 faults. The 115 observations included 30 independent part checks. The difference is descriptive. Each next test depended on the previous data. This was not a randomized comparison of strategies.
* The first version missed both wall-time targets. Initial p95 was 5,392 ms against 1,000 ms. Update p95 was 415 ms against 250 ms. The corresponding CPU figures were 348 ms and 18 ms. Timings cover numerical work in the reader only. Original observations and timings remain in the raw file.
* A [later runtime replay](diagnosis-runtime.json) used contiguous arrays for interval bounds and reused the shared tolerance corners when numerically suitable. It preserved all requested points, groups, ranges, counts and outcomes across two passes, with 112 first readings and 118 updates. First-answer wall p95 was 1,918 ms and update p95 was 635 ms. CPU p95 was 119 ms and 18 ms respectively. Both wall-time goals remained unmet. The timing runs were on a shared host, without a controlled comparison of machine load. These are repeated calculations on the same 56 cases.
* A unique result is conditional on the model. The study did not establish field coverage, physical limits, instrument accuracy or time saved by people. A wrong connection, contact failure, second changed part, hidden path or omitted parasitic can invalidate the inference. For those issues, start in **Inspect**.

## Response time

All times are milliseconds. The 95th percentile is the observation at or above 95% of the sorted sample count, rounded up to the next whole rank. These are elapsed times on a shared host. CPU time counts only work scheduled on behalf of the process, including its own overhead. Neither includes human reaction time. A fast replay after a slow one is insufficient evidence of reliable performance.

The first single-change study missed both deadlines. Its original samples and the first two-pass [timing replay](diagnosis-runtime.json) remain intact. The [subsequent checklist build](https://github.com/nazeeh111/ohmkind/commit/8af0e32c67ac0d59e9cce211148866cdf4fb494a) replayed those same 115 decisions twice and reached 713.1 ms at first reading and 179.2 ms on updates. The [two-change study](pair-rows.json) timed the additional example search at 681.0 ms elapsed and 40.8 ms CPU at the 95th percentile across 40 cases. It excludes importing, the first search and rendering.

The [adaptive study](adaptive-rows.json) missed both elapsed-time targets. Initial p95 was 4,036.9 ms and update p95 was 1,637.7 ms, with CPU p95 of 204.7 ms and 78.8 ms. This includes constructing the model and both searches for the first decision. The narrower [tolerance check](tolerance-rows.json) excludes the first search. It took 1,054.8 ms on the reused inputs and 894.3 ms on the fresh inputs at p95. Its respective CPU times were 39.3 and 40.7 ms. Its 1,000 ms target applied to the fresh set.

The [action benchmark](checks/action-time.cjs) timed 100 samples per action, including the first call. It exercises the application logic and string rendering under Node. It excludes DOM layout, browser paint, acquisition and startup. The [checklist](action-times.json), [two-part](pair-times.json), [tolerance](tolerance-times.json) and [planner](interface-times.json) runs retain individual samples. All time columns are 95th percentiles in milliseconds. The CPU and result columns in the first table refer to the planner revision. Host load was uncontrolled.

| Action | Target | Checklist | Two-part | Tolerance | Planner | CPU | Planner result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Change a plant input | 250 | 8.7 | 56.0 | 75.8 | 65.5 | 0.5 | Met |
| Review a circuit import | 250 | 392.5 | 419.9 | 652.9 | 239.4 | 8.5 | Met |
| Place one lead | 250 | 143.8 | 228.0 | 385.6 | 342.1 | 4.3 | Missed |
| Choose a sample for comparison | 1000 | 525.4 | 698.2 | 852.3 | 768.6 | 19.8 | Met |
| Move the hidden-path control | 250 | 309.2 | 471.1 | 654.3 | 361.9 | 7.5 | Missed |
| Locate a lead | 250 | 315.9 | 608.8 | 565.2 | 533.5 | 13.6 | Missed |
| Prepare the checklist | 250 | 88.3 | 220.4 | 225.5 | 205.6 | 2.2 | Met |
| Fit a new waveform | 250 | 329.3 | 533.4 | 700.5 | 386.2 | 9.4 | Missed |
| Compare the repair | 250 | 23.3 | 268.4 | 410.0 | 199.1 | 2.9 | Met |
| Open both hypotheses for trial 31 | 1000 | — | 1,295.1 | 1,723.1 | 1,066.5 | 33.4 | Missed |
| Add the ninth observation | 250 | — | 744.1 | 862.8 | 760.3 | 16.6 | Missed |
| Plan up to two checks | 1000 | — | — | — | 1,338.7 | 37.4 | Missed |
| Add the saved 3 kHz reading | 250 | — | — | — | 782.7 | 18.2 | Missed |

The first four runs missed four of nine, seven of eleven, eight of eleven and eight of thirteen elapsed targets respectively. The planner row uses the same model on the second click. The [separate 24-case test](#how-did-it-do-on-new-designs) rebuilds the model for each query and includes more complex circuits.

### Probe assignment builds

[Before automatic warnings](location-times.json), the screen looked for misleading parts only on request. The [first automatic warning run](probe-times.json) checks for an alternative automatically when one nominal connection remains or none fits. It missed **8 of 16** elapsed targets, compared with 9 of 16 on the earlier run. These are separate runs on a shared host. The last exercise now includes opening the two branches, checking for changed parts and showing their comparison. The earlier run timed the comparison after the branches were open.

| App action | Target | Earlier p95 | Current median | Current p95 | Current CPU p95 | Current result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Change a plant input | 250 | 106.0 | 0.1 | 51.8 | 0.3 | Met |
| Review a circuit import | 250 | 272.5 | 22.6 | 438.4 | 10.3 | Missed |
| Place one lead | 250 | 315.8 | 3.8 | 263.2 | 3.8 | Missed |
| Choose a comparison | 1000 | 522.3 | 57.7 | 410.8 | 12.6 | Met |
| Move the hidden-path control | 250 | 363.8 | 4.8 | 317.9 | 7.0 | Missed |
| Locate a lead | 250 | 252.1 | 3.8 | 363.9 | 6.5 | Missed |
| Prepare a checklist | 250 | 206.9 | 0.7 | 124.3 | 1.6 | Met |
| Fit a waveform | 250 | 388.9 | 27.6 | 324.7 | 6.7 | Missed |
| Compare a repair | 250 | 229.4 | 1.0 | 212.3 | 2.4 | Met |
| Compare trial 31 | 1000 | 807.9 | 458.7 | 911.6 | 29.2 | Met |
| Add the ninth reading | 250 | 543.8 | 201.3 | 577.1 | 13.7 | Missed |
| Plan up to two checks | 1000 | 1070.2 | 488.4 | 865.9 | 32.3 | Met |
| Add the saved 3 kHz reading | 250 | 587.0 | 236.8 | 603.0 | 15.8 | Missed |
| Open the probe exercise | 1000 | 600.6 | 260.6 | 576.4 | 19.8 | Met |
| Add the second frequency | 250 | 413.6 | 29.2 | 417.4 | 13.9 | Missed |
| Check the competing branch | 1000 | 394.9 | 430.4 | 857.7 | 30.0 | Met |

All figures are milliseconds. The median is the middle of 100 observations for that action, using the lower rank. The 95th percentile takes the 95th sorted observation. Scheduling can delay completion even when process CPU time is short. The code does not identify the reason for any one delay. These tests cannot measure animation smoothness or time saved by people. The six counterbalanced orders in the human protocol remain unrun.

### Reproduce

```sh
python3 -B studio/checks/diagnosis.py --check
python3 -B studio/checks/diagnosis.py --check --native
node studio/checks/fault.cjs
node studio/checks/challenge.cjs
node studio/checks/sweep.cjs
node studio/checks/tone.cjs
node studio/checks/handover.cjs
node studio/checks/after.cjs
python3 -B studio/checks/recheck.py
node studio/checks/pairs.cjs
python3 -B studio/checks/adaptive.py --check
python3 -B studio/checks/adaptive.py --native
python3 -B studio/checks/tolerance.py --check
python3 -B studio/checks/tolerance.py --native
python3 -B studio/checks/reading.py --check
python3 -B studio/checks/reading.py --native
node studio/checks/copper.cjs
python3 -B studio/checks/pairs.py --check
python3 -B studio/checks/pairs.py --native
python3 -B studio/checks/dispute.py --check
node studio/checks/action-time.cjs --check
node studio/checks/action-time.cjs --time
python3 -B studio/checks/diagnosis-time.py --check
python3 -B studio/checks/diagnosis-time.py --time
```

The native check regenerates the responses from fixed numeric templates. It never passes an uploaded circuit to ngspice. The first two commands check the stored search decisions. The original times are historical. The last command measures two new replays without replacing the stored figures. The initial freeze and score commands refuse to replace the original evidence.

Keep prototypes disconnected and unpowered. No mains. No physical continuity or impedance test is authorized by these examples.

### All assignments and a virtual test

[Initial joint run](joint-times.json) with 100 samples per action. The joint comparison includes opening all candidate assignments from the two branches. The simulated intervention and independent part recheck reuse that session. All three new actions met their elapsed targets. Across all 19 actions, 7 missed. These are Node action and markup times in milliseconds on a shared host. They exclude browser layout, acquisition, and human response. The row names correspond to the raw file.

| Action | Target | Median | 95th percentile | CPU 95th percentile | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| home | 250 | 0.3 | 17.8 | 1.5 | Met |
| import | 250 | 3.1 | 343.0 | 7.8 | Missed |
| place | 250 | 1.9 | 211.6 | 4.6 | Met |
| suggest | 1000 | 13.9 | 428.6 | 17.0 | Met |
| move | 250 | 3.4 | 275.5 | 7.8 | Missed |
| locate | 250 | 4.1 | 333.3 | 8.6 | Missed |
| checklist | 250 | 0.8 | 52.6 | 1.8 | Met |
| fit | 250 | 3.9 | 309.4 | 8.5 | Missed |
| repeat | 250 | 1.2 | 130.4 | 3.0 | Met |
| compareCases | 1000 | 283.8 | 798.5 | 40.6 | Met |
| ninthReading | 250 | 15.5 | 563.6 | 20.6 | Missed |
| plan | 1000 | 340.1 | 702.6 | 41.1 | Met |
| replan | 250 | 14.1 | 475.4 | 21.4 | Missed |
| locatePair | 1000 | 20.4 | 553.1 | 26.4 | Met |
| secondTone | 250 | 5.7 | 412.7 | 14.9 | Missed |
| alternatives | 1000 | 107.5 | 687.9 | 37.0 | Met |
| joint | 1000 | 337.5 | 880.3 | 43.8 | Met |
| simulate | 250 | 2.1 | 232.6 | 4.0 | Met |
| recheckPart | 250 | 3.3 | 201.5 | 11.3 | Met |

### Accessible results after changing a reading

The result announcement now reads the newly rendered panel. The previous version could repeat the earlier simulated verdict after the student supplied a different part record. The [interaction check](checks/interaction.cjs) exercises the overlap message, separation, result, repair, contradictory reading and remaining uncertainty at three screen widths.

The [release timing run](bench-times.json) again measured 100 samples per action. The joint comparison took 815.8 ms at the 95th percentile and the virtual test 170.4 ms. Both met their targets. The independent part recheck took 359.8 ms and missed its 250 ms target. Across all 19 actions, eight missed their elapsed targets. These measurements cover actions and markup generation. They do not time the browser or a screen reader.
