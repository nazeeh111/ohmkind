# Ohmkind studio

**Give your idea a circuit.** Bring a question about a device. Try it, see why it behaves that way, and take away an editable design. BenchGuide is the part of the studio for building on a breadboard and reviewing what happened on a bench.

[Try the introduction](../Meet-Ohmkind.html) · [Open the studio](../Ohmkind.html) · [Play the 29-second tour](../Ohmkind-Tour.html) · [Try seven predictions](../Ohmkind-Lab.html) · [First circuits PDF](../First-circuits.pdf) · [Read the evidence](RESULTS.md)

Open a single HTML file locally. No login, server, hardware, external font or account is needed. The simulation opens paused. The tour has a timeline, chapter buttons and a transcript.

## Learn by doing

![Nine exercises in the device, assembly and signal workspaces](preview/guides.png)

On a large laptop, choose **Learn**. On a smaller screen choose **Tools → Guided experiments** or open the phone menu. You can also start from the [lab book](../Ohmkind-Lab.html). Guess an answer, read the explanation and use **Try it in the studio** to see what happens. The book uses ordinary radio buttons and works offline.

Each link opens a fresh, simulated example in a new tab. Your own projects stay in the first tab. Use the outlined control directly or the orange button that repeats the same action near the top. Both operate the same example. The left arrow repeats the path up to the previous step. **Explore**, the close icon or Escape keeps the current circuit and ends the guide. Other actions can take you straight into free exploration. Save the project or repair trace you want to keep before closing the tab.

| Change the device | Build and repair | Read the signal |
| --- | --- | --- |
| [Raise the flag](../Ohmkind.html#try-timer) and find out where the wait starts. | [Place R1 at C5](../Ohmkind.html#try-placement) and find the probes. | [Compare two responses](../Ohmkind.html#try-response) that settle near 1 V. |
| [Add a short shadow](../Ohmkind.html#try-shadow) and track the delay. | [Watch the same hole](../Ohmkind.html#try-contact) before and after a contact repair. | [Change the probe load](../Ohmkind.html#try-probe) and reduce the frequency. |
| [Try an impossible rule](../Ohmkind.html#try-rule) with four examples. | [Try the wrong repair](../Ohmkind.html#try-repair), inspect the failed attempt and try again. | [Catch a misleading result](../Ohmkind.html#try-mask) and find the copper path on strip 6. |

The examples use the device, circuit and inspection controls in the regular studio. The lesson does not copy any observations into your own design. [Phone example](preview/guided-assembly-phone.png) · [First repair attempt](preview/guided-repair.png) · [Successful simulation](preview/guided-finish.png)

## One minute with Fern friend

![An illustrated soil probe, a flag, two sensor controls and their shared timeline](preview/desk.png)

1. Choose **Let soil dry**. The green trace falls. The light is already bright enough. Watch the timer and the red flag.
2. Select **Rule met** beside or below the trace. The first changed soil sample is at 510 ms. The filtered reading crosses its threshold at 520 ms. The flag request follows at 670 ms. The mechanism takes time to rise.
3. Choose **See inside**. Follow the same sample from moisture to voltage to a digital count. Select **Filter** for the circuit or **Digital value** for the controller. Return to **Device** to keep exploring.
4. Set **Light level** to **Dark**. A dry plant alone does not satisfy this rule. Use **Short burst** to try a change that ends before the timer completes.

The time labels describe the simulated device. Playback is slowed down to make the transitions visible. The picture, signal plot, timing markers and explanation share one simulated clock.

## Why did a 100 ms shadow matter?

![A side by side view of the same device, with an earlier and later flag request](preview/what-if.png)

1. Start with **Fern friend**. Choose **Let soil dry** and select **Rule met** at 520 ms.
2. Select **What if?** (also labeled **What if I change it?**) and choose **B · Light**, **Dark**, **100 ms**. At the time of the split, both versions still share the same capacitor charge and timer history.
3. Follow **Wait resets**, **Wait restarts** and **Request starts**. The light drops out at 540 ms, then qualifies again at 640 ms. The full 150 ms wait starts over. The new request arrives at 790 ms, 120 ms later than the original.
4. Use the chart or the arrow keys to compare one instant. The two device illustrations, voltage curves, colored request bars and table move together. **Start change here** moves the intervention, while **Back** returns to your original cursor.
5. Try **Find the shortest change**. At that same 520 ms starting point a 20 ms shadow changes a request. A 10 ms shadow does not. This conclusion applies to this input, device and four-second model.

**Try it on a copy** gives the new signal its own device and keeps the original on your shelf. **Save both runs** exports two input sequences with the design, without unrelated projects, notes, bench observations or test scores. Use **Open** to bring back the pair. [Sample pair](examples/fern-shadow.json). The controller asks for motion. A short request may end before the mechanism moves far.

On a short laptop display the device, inputs and signal share one view. The four-corner control next to **See inside** switches between fitted and large views. The phone puts the controls in a single column. Use the **Bench** shortcut near the bottom or find a tool using the top left menu.

## Catch an early switch-off

Open [fern-timing.json](examples/fern-timing.json) in **Open**, choose **Review file**, then **Open all 3 projects**. In the starter kit, find it in **Examples**. Each device pauses at the same 2.22 s sample.

![Three versions of the same sensor project at 2.22 seconds](examples/timing-comparison.png)

Use the project name at the top to switch between **Original**, **Timer only** and **Matched timing**. Choose **Tools → Replay a sensor CSV** to see the requested and actual output tracks.

- **Original** disagrees on nine of the 400 samples.
- **Timer only** delays raising the flag and leaves one disagreement. At 2.22 s the inputs have already released. Waiting longer before switching on cannot hold the flag up.
- **Matched timing** changes both input resistors and the timer together. At 2.22 s the flag is still requested. It switches off at 2.23 s as requested. Both input thresholds and the original capacitor values stay fixed.

To inspect the design change, reopen the unedited **Fern friend** and use **Open** with [fern-timing-change.json](examples/fern-timing-change.json). Compare the response time and the two resistors. Choose **Keep as a new revision** to apply it, then **Run tests**. Until you keep it, the live design is unchanged.

| Check the proposal | Replay the chosen version |
| --- | --- |
| ![A phone preview of the component and timer changes](examples/timing-change.png) | ![The two output tracks agree on the example](examples/timing-replay.png) |

A match to one file is only a starting point. In 425 simulations with shifted sensor timing, **271** runs matched exactly. The remaining **154** missed an edge by one 10 ms tick. The change also increased the slowest standard response from 170 ms to 210 ms. [Run details](RESULTS.md#why-did-one-sample-still-disagree) · [Repeat the search](DEVELOPER.md#tune-a-sensor-recording)

## Build the rule from examples

![The examples show how the two inputs affect the requested output](preview/teach.png)

Choose **Rule → Teach by example**. For a flag that rises only on damp, dark nights, answer yes for **Damp + Dark** and no for the three other combinations. The order adapts to your answers. When multiple rules are possible, the app picks a case that separates the alternatives. A conflict stays visible.

Choose **Compare this rule**. Look at one situation where the original and proposed versions differ. **Keep as a new revision** accepts the change and clears the previous test result. Run the tests again. Undo is available after an edit.

The interpreter in **New device** handles a limited set of familiar terms locally. Try “Run a fan when the temperature is above 29 °C or the door opens.” Check the preview, especially units, direction and the wait time. Each device has one or two inputs, a threshold or switch per input, AND or OR for two conditions, a wait and one simulated output. The example exercises do not infer a new numerical threshold or timing rule. They change which side of each threshold is active and how the conditions combine.

## Design and inspect

| To do this | Start here |
| --- | --- |
| Start from a design file | **Open** accepts one local file by drop, picker or paste. Three included samples exercise the same import path. |
| Follow a component | **Circuit** shows the selected input, connector numbers, parts, filtered voltage and trace. Open **PCB** for the same input. |
| Use available parts | **Circuit → Compare parts I have** ranks pairs by the largest cutoff error over the nominal and four tolerance combinations. Try the proposed pair before keeping it. |
| Check the probe itself | **Circuit → See how a probe affects it** compares raw and loaded signals. Scrub the graph or step through seven tones. Select **Unknown** to see why a number is withheld. |
| Try the receiver change | **Tools → Compare receivers** shows how a smaller timing error can hide a change at the circuit itself. Select **Inspect board** for the routed study. |
| Move a part | In **PCB**, rotate the board or use the top view. Lift the parts, select a part, lock it, change layers, adjust placement or search for shorter routes. A design change requires new checks. |
| Understand a failure | In **Tests**, explore individual cases. Follow the rule, output and release markers. Change the input mask or component tolerances. Save the exact trace. |
| Try personal timing | Draw a pattern in **My signal** or use **Tools → Replay a sensor CSV**. A desired-output column enables comparison. Independent checks still control the engineering archive. |
| Find a tool | Use **Tools**, the phone menu or Ctrl / Command K outside text fields. Search by task, such as “spares”, “AD2”, “logic” or “KiCad”. |
| Use keys or text | Tab through controls. Arrow keys and Home / End move the selected timeline, slider or board. Use **Text view** for tables and descriptions. With reduced motion, **Step** moves between events. |

### A design file and a bench record answer different questions

For a first import, open the [LTspice example](../examples/passive.asc) or choose **A filter from LTspice** under **Open**. Review its planned connections. A grounded 1 V source, a series resistor and a shunt capacitor can be compared with one input. More complex supported linear networks remain in BenchGuide. Try the [two-stage circuit](../examples/multistage.cir) or the [ideal controlled-source example](../examples/active.cir). Use KiCad netlist exports. Unsupported models and incomplete imports need review. A general KiCad schematic, arbitrary SPICE library or microcontroller program cannot be assumed compatible.

For practice, choose **BenchGuide → Guide me through the build**. Start with R1 in the hole map. If the suggested first hole is B5, try C5 on the same strip. Inspect the six connections. Select **Find probe points**. Practice on the guide and mini boards uses ordinary component leads. Neither surface in the app is a physical measurement.

![Practice board with labeled terminals and simulated probe positions](preview/assembly.png)

To work through a repair, choose **BenchGuide → Find and fix a fault**. Use **Show a useful check** or select a check yourself. Follow the highlighted pin, inspect the evidence, change the simulated part and repeat the checks. Try an incorrect replacement first. The first failed recheck stays in the trace. [Example repair trace](examples/repair-capacitance.json).

Choose **BenchGuide → Compare bench records** for separate observations. In **AD2 demo**, compare steady voltage and the step response at 1 ms. Inspect the estimated curve. The equivalent capacitance fits a simple model. Another parallel path can explain a similar response. In **Contact demo**, a lead can occupy a hole and have poor electrical contact. Replay a board edit and a fresh inspection. The report lists changes independently of the design plan.

To reproduce file intake, open [before.json](../reve/examples/before.json), review the file and select **Inspect this record**. Select **The board changed**, then choose [after.json](../reve/examples/after.json) as the new inspection. Both files are simulations. A pending recheck can be saved separately. The AD2 conversion scripts and limits are in the [developer guide](DEVELOPER.md).

## Find a second fault after a repair

Open **BenchGuide → Compare bench records → Two faults**, or [start the three-inspection case](../Ohmkind.html#case-01) in a local copy. The example runs in its own simulated session.

1. On revision 6, R1 is visible at E9. The recorded contact resistance is 18.5 Ω. Choose **Replay reseating R1**, then **Replay the new inspection**.
2. Revision 7 has six good contacts. The output settles near 1 V, yet the step reaches only 0.096 V at 1 ms. Choose **Compare estimated curve**. The estimate describes an equivalent capacitance. Another path across the capacitor could produce a similar response.
3. Choose **Replay the second repair**, then **Replay the new inspection**. The four signal checks now pass. On **History**, choose **Revision 7** to see the earlier curve beside the fresh one. Revision 8 reaches 0.637 V at the same instant. The dashed and solid curves use one voltage scale.
4. Choose **Save repair report**. The report keeps all three inspections, including why revision 6 had no waveform. Viewing an older inspection never restores expired readings.

To repeat this with local files, first open [inspection-6.json](examples/inspection-6.json) and choose **Review file → Inspect this record**. Choose **The board changed** before supplying [before.json](../reve/examples/before.json), and again before [after.json](../reve/examples/after.json). In the starter kit all three are in **Examples**. Save a pending recheck if you need to close the app between files. The examples contain simulated observations.

[Earlier inspection on a phone](preview/sequence-review-phone.png) · [Inspection history](preview/sequence.png) · [Regression results](data/inspection-history.json)

### Try the same challenge on three circuits

Open one of the projects below from **Examples** in the starter kit or **revf/examples** in the full release. Choose **Review file → Inspect this record → History**. Select revision 1 to find the weak connection. On revision 2, check which measurements fail before looking at revision 3.

| Simulation | Contact to inspect | Voltage at 1 ms on revisions 2 and 3 |
| --- | --- | --- |
| [Single filter](examples/repair-filter.json) | R1 lead 2 at E6 | 0.254 V → 0.619 V |
| [Ideal buffer](examples/repair-buffer.json) | C1 lead 1 at C6 | 0.318 V → 0.785 V |
| [Two stages](examples/repair-ladder.json) | C1 lead 2 at A8 | 0.176 V → 0.363 V |

Each project contains three simulated inspections. The ideal buffer uses a mathematical model without instrument timestamps. A larger capacitor and an additional parallel path gave the same response to within a fraction of a microvolt in these [ngspice comparisons](receiver/README.md#two-repairs-on-one-board). A slow curve alone cannot tell you which part to replace.

## Inspect a repair one sample at a time

Open the [interactive repair report](../Ohmkind-Trace.html) or choose **Inspect the readings** in the third [lab book](../Ohmkind-Lab.html#response) exercise. Start with **Step** at 1 ms. The dashed line is from before the repair, the solid line after. The blue band shows how much the design is allowed to vary. Use the arrow buttons or the slider to pick a sample. **Gain** and **Phase** remember the same frequency.

**Difference from ngspice** asks a different question. It shows how closely the second simulator matched each synthetic capture, including the faulty one. A small difference can coexist with a failed design check. Open **See all 75 readings per circuit** for the numbers, or save the CSV. The report is a read-only example. [How it was checked](receiver/README.md#external-simulator-check).

## What to save

- **Save editable project** keeps the design, pattern, note and up to 20 previous revisions. Ctrl / Command S saves this file outside text entry.
- **My projects → Save the shelf** keeps the active project and up to eight earlier ones, including sensor CSV contents, private notes, manual input changes, paused sample, selected channel and practice placements. Open the shelf file and choose one project or open all when space permits. A fresh studio can restore nine at once. Project checks, bench measurements and hardware state are excluded. [Try a saved shelf](examples/paused-shelf.json).
- **Review ZIP** requires current passing checks. It contains the passive card, component and pin tables, SPICE, KiCad, draft CAM, case data, 3D geometry and host controller logic. [Fern friend archive](examples/fern-review.zip) · [Printable record](examples/fern-record.html). The connector, resistor and capacitor estimate covers only those items.
- **Bench records** have independent exports. Save the inspection, pending recheck, completed record or repair trace there. A project suggestion cannot transfer bench evidence into a changed design.

There is no background storage. Save the files you want before closing the tab. The [review tools](DEVELOPER.md) run locally. The app keeps proposals local and leaves review in your hands.

## Hardware boundary

Treat every board as an unpowered prototype. No mains. The small PCB is a passive input card. External sensors, power, protection, reference, processor, ADC and output drivers remain outside it. Keep bench sources disconnected. The independent cutoff, contacts, calibration, protection, switching, grounding, sensing and physical performance have not been validated. An illustrative prediction cannot establish that it is safe to carry out a measurement. Start with the [engineering scope](../revd/hardware/BUILD.md) and [test evidence](RESULTS.md).

[How to rebuild](DEVELOPER.md) · [Research and design decisions](RESEARCH.md) · [Hardware and cost estimates](../revd/hardware/BUILD.md) · [Earlier learning labs](../reve/README.md) · [Product story](brand/LAUNCH.md)

