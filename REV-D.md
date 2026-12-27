# BenchGuide D

[Open the circuit studio](BenchGuide-D.html) · [Read the test results](revd/REPORT.md) · [See the hardware](revd/hardware/BUILD.md) · [Use the CLI](revd/DEVELOPER.md)

**Start by opening BenchGuide-D.html in a modern browser.** Everything needed for practice is inside that file. You can design a circuit, see what it does, use it to control a simulated fan, pump or shade and investigate a fault without buying anything. Save projects locally before switching work or reloading. The recent list lasts for this session. Save first to keep the current work when starting a different project.

![The studio with the schematic, charge curve, active component and proposed board layout](revd/data/studio.png)

## Your first repair

1. Choose **First lab** next to the project name. C1 is a capacitor. The rising line shows how it stores charge after the input switches on.
2. Choose **Try 1 µF**. At 1 ms the original output has reached about 632 mV. The larger capacitor has reached only 95 mV. The dashed curve keeps the old design visible.
3. Choose **Restore & build**. Follow the six insertion prompts or use **Fill practice board**. A–E on a single numbered strip share copper. The stripe on the example capacitor marks its negative lead. The two source leads represent disconnected terminals.
4. **Check build**, then **Introduce fault**. The final voltage still looks right. Compare the time trace, gain and phase. **Test C1 in place** estimates the value from a simulated frequency sweep.
5. **Choose replacement**. Try the wrong value first. Fit it and **Repeat all checks**. The original measurements expired on the edit. Now use **100 nF**. The repair counts only after the failed check and the complete repeated functional suite pass.
6. **Finish lesson** opens the history. Open **Lab notebook → Export HTML report** for a readable record. **Save** creates a project you can reopen with **Import**. For a harder problem, find **Mystery diagnosis** and choose what evidence to request before making a guess.

## Save an experiment and compare it

From the footer choose **Lab notebook** (or **Notes**). Enter a name and a prediction. Select **Record current design**. Change C1 in Studio and return to the notebook. Select the saved run. The dashed trace is the earlier design. **Step** uses a common time axis and **Gain** uses a common frequency range. **System** compares the two control rules on the same simulated device under the current demand and fault.

Save up to eight runs in the project. **Open practice copy** restores an experiment without any old electrical evidence. **Remove selected run** has a one-step undo. **Save project** keeps the editable notebook and current inspection. **Export HTML report** gives you a local, printable document. It includes notes and settings. Review it before sharing it. **Markdown notes** gives you a text version.

[View a completed report](revd/examples/feedback-report.html) or import [its editable project](revd/examples/feedback-project.json). In the project, look at **History** for the wrong and correct replacements. Open **Lab notebook** to see what lowering the controller thresholds cost in fan run time.

![Lab notebook with the original and proposed control response and duty comparison](revd/data/notebook.png)

## Make the circuit do something

With the low-pass filter open, choose **Systems** (on a narrow screen, **Loops**). Run the cooling fan. The virtual sensor drives this circuit, the controller reads its output and airflow changes the next sensor reading. Compare **System** with **Signal**. Select **Compare control rules** and see how much more often the fan must run to keep the chamber cooler. **Use this rule** updates the controller. Try heavy demand or a stuck actuator. A better threshold cannot repair a stuck fan.

![Virtual cooling system with the proposed thresholds, temperature overlay and fan duty](revd/data/feedback.png)

| I want to… | Start here |
|---|---|
| Design for a specific purpose | **Projects → Design from a goal**. Try “filter noise at 330 Hz”. Review the tolerance range and apply a candidate. Use **Checks** to change the allowed error. |
| Draw a circuit | **Projects → Blank drawing**. Select a part and its two endpoints. Join wires at endpoints, mark ground and output, then simulate. **Edit circuit** gives you the text version. |
| Understand a signal | Choose **Signal explorer**. Pick two nodes. Press **Play**, move the cursor, mark A and read the time and voltage difference. Watch current, energy and power at the same instant. |
| Compare parts | Pick a symbol, **Pin design**, then change its value. Compare step, pulse, sine, gain or phase. Try **Tune design** or sweep a value. A design prediction is separate from verification of a build. |
| Build with ordinary leads | Choose **3D board**. Drag to rotate, use **Top** to pick holes, or **Layers** to inspect the cards. **Probe points** previews the connections. Try a different free hole. The guide checks the connections and adjusts the remaining placements. |
| Practice with a stock board | Choose **Mini board**. Use the first twelve numbered strips of the top bank. This is manual practice. It keeps the D simulation load. It has no automatic electrical sensing or LED commands. |
| Test something you found | Find **Read a part** for resistor colors and three-digit codes. **Part tester** estimates R, L or C from calibrated data. Try an unknown parallel branch to see why it may refuse a value. |
| See the evidence | Choose **Test → Evidence**. Compare a visible lead with its independent contact reading. **Match unlabelled parts** uses observed connections and types. **As built** shows reconstructed groups. |
| Try an instrument | Find **Measurement replay**. Compare the two channels of a capture with the sequential strip survey. Check the poor joint at B5 and the three-revision repair log. |
| Program a controller | **Controller** (or **Code**) accepts five settings for averaging, thresholds, hold and output. Try the LED, fan and servo. Inspect the gate trace or open a digital VCD recording in **Logic analyzer**. Try the 9600 baud serial example. |
| Learn at my own pace | **Learn** offers shorter and technical explanations. **Text & keys** switches to a reflowing, keyboard-friendly view with a table of lead positions and contact states. |

**Find tools** with Ctrl K or ⌘K. Type a name, then press Enter. Escape goes back or cancels the pending endpoint. Tab moves through controls. Use the arrow keys on a focused board, grid, cursor or value selector. Use Home and End for the slider limits. If a device feature is unavailable, the bundled replays and file imports still work.

## Bring a real design or recorded data

Use **Import → Choose file** or paste text. Try [an LTspice drawing](revc/examples/mirror.asc), [a KiCad netlist](revc/examples/filter.net), [a linear SPICE deck](revd/examples/bandpass.cir), [a CircuitJS drawing](revd/examples/basic-circuitjs.txt), [a digital trace](revd/examples/greeting.vcd), [a saved project](revd/examples/session.json) or [an anonymous survey](revd/examples/anonymous.json). Choose the output explicitly if its name is unclear.

The simulator supports small linear circuits. Import is bounded. Unsupported models, incomplete evidence, ambiguous parts and out-of-range measurements can prevent a result. An observation file is a record to evaluate. It cannot establish that a device produced the values. [Supported formats, APIs and test commands](revd/DEVELOPER.md).

## When can a working circuit mislead you?

Try [the hidden capacitor project](revd/examples/slow-loop.json). Import the file and select **Lab notebook → System**. The fan runs exactly the same with either capacitor. Select **Step** to see how much slower the substitute really is. The steady voltage agrees in both cases.

Find **Probe loading** with Ctrl K or ⌘K. Set the source to 100 kΩ, the test frequency to 10 kHz and add 1 pF per strip. Watch the phase exceed the target. Switch to a lower frequency and check both the calculated error and whether the original calibration applies.

[Three guided experiments](revd/EXPERIMENTS.md) · [Capacitor comparison report](revd/examples/slow-loop.html)

## Decide how much hardware you need

| Option | Estimated materials, USD | What it adds |
|---|---:|---|
| Studio | 0 | Complete simulator, guided practice, control experiments, file replay |
| Stock mini board | 3.50 | Optional manual practice surface |
| Rev D guide | 39.66 | Proposed 60 ordinary sockets, individually addressed lights, stand |
| Guide and receiver | 71.80 | Adds a buffered two-channel scan design for a future AD2 bench |
| Engineering set | 316.95 | Includes alternate cold-test hardware, cutoff, split pickup and $160 in provisions for supplies, safety work and references |
| Set with camera | 351.95 | Includes an additional camera allowance |

The tiers are alternatives. Prices are estimates. The laptop, AD2, example circuit parts, assembly labor, delivery and taxes are excluded. Only the last tier allows for a new camera. [Costs and exclusions](revd/hardware/bom.csv) · [Engineering constraints and fabrication archive](revd/hardware/BUILD.md).

**Keep the physical circuit unpowered and disconnected. No mains.** Leave cutoff J2 absent. The software supports simulation, guide-light messages and recorded observations. The physical permit chain is incomplete. No firmware, checkbox, project or passing result authorizes drive, power, continuity or impedance testing. The receiver, contact pickup, optics, mechanical fit and human benefit await physical evaluation.

## Reproduce or extend

Work in a copy of this folder. First verify the unmodified ZIP extraction with `python3 -B revd/verify.py`. The build and test scripts then rebuild generated files. No package install is needed for the offline checks with Node.js, Python and a C++17 compiler available.

```sh
node revd/cli.cjs run revd/examples/filter.recipe.json
sh revd/check.sh --quick
sh revd/check.sh
```

Use `sh revd/check.sh --legacy` to include A–C controls. Optional `python3 -B app.py` serves D at [the local address](http://127.0.0.1:8731/) on a host that permits loopback. Earlier routes are `/rev-c`, `/rev-b` and `/records`. The standalone app does not need this service.

[Acceptance plan](revd/PLAN.md) · [Raw records and limitations](revd/REPORT.md) · [Design sources](revd/REFERENCES.md) · [Rev C](REV-C.md) · [Rev B](REV-B.md) · [Rev A](REV-A.md)
