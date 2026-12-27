# Ohmkind studio

**Give your idea a circuit.** Bring a question about a device. Try it, see why it behaves that way, and take away an editable design. BenchGuide is the part of the studio for building on a breadboard and reviewing what happened on a bench.

[Try the introduction](../Meet-Ohmkind.html) · [Open the studio](../Ohmkind.html) · [Play the 29-second tour](../Ohmkind-Tour.html) · [Try five predictions](../Ohmkind-Lab.html) · [Read the evidence](RESULTS.md)

Open a single HTML file locally. No login, server, hardware, external font or account is needed. The simulation opens paused. The tour has a timeline, chapter buttons and a transcript.

## One minute with Fern friend

![An illustrated soil probe, a flag, two sensor controls and their shared timeline](preview/studio.png)

1. Choose **Let soil dry**. The green trace falls. The light is already bright enough. Watch the timer and the red flag.
2. Select **Rule met** below the trace. The first changed soil sample is at 510 ms. The filtered reading crosses its threshold at 520 ms. The flag request follows at 670 ms. The mechanism takes time to rise.
3. Choose **See inside**. Follow the same sample from moisture to voltage to a digital count. Select **Filter** for the circuit or **Digital value** for the controller. Return to **Device** to keep exploring.
4. Choose **Dim light**. A dry plant alone does not satisfy this rule. Use **Short burst** to try a change that ends before the timer completes.

The time labels describe the simulated device. Playback is slowed down to make the transitions visible. The picture, signal plot, timing markers and explanation share one simulated clock.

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

## What to save

- **Save editable project** keeps the design, pattern, note and up to 20 previous revisions. Ctrl / Command S saves this file outside text entry.
- **My projects → Save the shelf** keeps the active project and up to eight earlier ones, including sensor CSV contents, private notes, manual input changes, paused sample, selected channel and practice placements. Open the shelf file and choose one project or open all when space permits. A fresh studio can restore nine at once. Project checks, bench measurements and hardware state are excluded. [Try a saved shelf](examples/paused-shelf.json).
- **Review ZIP** requires current passing checks. It contains the passive card, component and pin tables, SPICE, KiCad, draft CAM, case data, 3D geometry and host controller logic. [Fern friend archive](examples/fern-review.zip) · [Printable record](examples/fern-record.html). The connector, resistor and capacitor estimate covers only those items.
- **Bench records** have independent exports. Save the inspection, pending recheck, completed record or repair trace there. A project suggestion cannot transfer bench evidence into a changed design.

There is no background storage. Save the files you want before closing the tab. The [review tools](DEVELOPER.md) run locally. The app keeps proposals local and leaves review in your hands.

## Hardware boundary

Treat every board as an unpowered prototype. No mains. The small PCB is a passive input card. External sensors, power, protection, reference, processor, ADC and output drivers remain outside it. Keep bench sources disconnected. The independent cutoff, contacts, calibration, protection, switching, grounding, sensing and physical performance have not been validated. An illustrative prediction cannot establish that it is safe to carry out a measurement. Start with the [engineering scope](../revd/hardware/BUILD.md) and [test evidence](RESULTS.md).

[How to rebuild](DEVELOPER.md) · [Research and design decisions](RESEARCH.md) · [Hardware and cost estimates](../revd/hardware/BUILD.md) · [Earlier learning labs](../reve/README.md) · [Product story](brand/LAUNCH.md)

