# BenchGuide

**Find the next measurement that matters.** A filter can pass a steady voltage check and still respond too slowly. Give BenchGuide a reading, compare the possible causes and see what would tell them apart. Try the repair in simulation before changing your design.

**[Open BenchGuide](https://nazeeh111.github.io/ohmkind/#start)** · [Try the two-branch experiment](https://nazeeh111.github.io/ohmkind/#lookalike) · [Trace two pads](https://nazeeh111.github.io/ohmkind/#copper) · [Choose a reading](https://nazeeh111.github.io/ohmkind/#choose) · [Find the probes](https://nazeeh111.github.io/ohmkind/#locate) · [User guide](studio/README.md) · [Command line](studio/CLI.md) · [Test results](#what-has-been-tested)

[![BenchGuide opens on a working plant alarm with two sensors, a filter card and a flag display.](studio/preview/start.jpg)](https://nazeeh111.github.io/ohmkind/#start)

The examples run locally in a browser. No login, model subscription or hardware is needed. To keep the app offline, choose **Save → Download offline app** or open [docs/index.html](docs/index.html) from a checkout. Save projects and observations separately.

**Simulation only.** Leave the hardware disconnected and unpowered. [Why hardware release is blocked](studio/README.md#prototype-release-is-blocked).

## Start with a question

| I want to… | Start here |
| --- | --- |
| Make a device | [Design a plant alarm](https://nazeeh111.github.io/ohmkind/#start). Water the soil, block the light or [describe a different device](https://nazeeh111.github.io/ohmkind/#design). |
| Build a circuit | [Draw a filter](https://nazeeh111.github.io/ohmkind/#draw), [try a socket in 3D](https://nazeeh111.github.io/ohmkind/#mini) or [bring your own netlist](#bring-your-own-circuit). |
| Find a fault | [Solve a mystery](https://nazeeh111.github.io/ohmkind/#diagnose) or [inspect a loose connection](https://nazeeh111.github.io/ohmkind/#bench). |
| Check a repair | [Compare two capacitors](https://nazeeh111.github.io/ohmkind/#recheck) or [read two waveforms](https://nazeeh111.github.io/ohmkind/#scope) from a CSV. |

<details>
<summary>Browse all 23 questions and guided exercises</summary>

| What do you want to find out? | Try this |
| --- | --- |
| Which channel was the input? | [Find the probes](https://nazeeh111.github.io/ohmkind/#locate) using a second recording and the circuit diagram. |
| How can the wrong branch look right? | [Check a misleading signal](https://nazeeh111.github.io/ohmkind/#lookalike) and see which component makes two branches indistinguishable. |
| Where does this pad go? | [Follow the copper](https://nazeeh111.github.io/ohmkind/#copper) from the soil sensor to the controller. Find the largest voltage difference, reverse the two pads and see the same path in the schematic. |
| What should I check next? | [Start with one reading](https://nazeeh111.github.io/ohmkind/#choose). Nine explanations fit. Move the marker across the predicted ranges and reveal a saved voltage to reduce the list to four. |
| Could two faults hide each other? | [Try restoring R1 or C1](https://nazeeh111.github.io/ohmkind/#balance). Both values are wrong and the response still looks right. Replacing either one alone makes it worse. |
| Which part changed? | [Solve a two-stage mystery](https://nazeeh111.github.io/ohmkind/#diagnose). Three parts can explain the first reading. Reveal one more and see which possibilities disappear. |
| How much signal gets through? | [Read two waveforms](https://nazeeh111.github.io/ohmkind/#scope). Choose **Try an example**. Compare the two amplitudes on one scale, then align their heights to see the lag. |
| Did my change fix it? | [Try two capacitors](https://nazeeh111.github.io/ohmkind/#recheck) or [recheck paired CSV files](studio/CLI.md#compare-two-waveform-files). Compare [two sets of notes](studio/DIAGNOSIS.md#compare-your-repair-notes) or [replay a pair of SDK recordings](studio/CLI.md#replay-a-before-and-after-sdk-pair). DC alone cannot establish a filter repair. |
| Where do I start? | [Try the plant alarm](https://nazeeh111.github.io/ohmkind/#start). Water the soil or block the light. Watch the alarm change. Choose **Open this design** to keep experimenting. |
| What if I use a different resistor? | [Compare values](https://nazeeh111.github.io/ohmkind/#compare). Try **Find a clear sample**. The 10 kΩ and 22 kΩ predictions are easiest to tell apart at 1.45 ms in this step response. Set a goal of 0.35 V at 1 ms to search for a value. |
| Will a brief change set off the alarm? | [Try a pulse](https://nazeeh111.github.io/ohmkind/#pulse). Choose **Just short**. The flag stays down at the design values, but 8 of 16 tolerance combinations raise it. Turn that example into a test. |
| Why does the flag go up 40 ms early? | [Follow the signal](https://nazeeh111.github.io/ohmkind/#explain). Step back to the instant both sensors become active. See what changing the timer alone would miss, then compare a full fix. |
| Where can I put a lead? | [Use the 3D view](https://nazeeh111.github.io/ohmkind/#mini). Drag to rotate, choose **Close up**, then select a hole or use the arrow keys. Read the predicted connection before placing the lead. |
| Can I use an ordinary breadboard? | [Open the mini board](https://nazeeh111.github.io/ohmkind/#mini) for a 170-hole example. Toggle between the full 3D view and the working strips. The mini board has no automatic sensing. |
| How much room do I need? | [Compare layouts](https://nazeeh111.github.io/ohmkind/#assembly) after choosing **Start assembly**. Set a minimum resistor spacing and see which suggestions change. Installed leads stay where you placed them. |
| Can I use a different hole? | [Build the LTspice filter](https://nazeeh111.github.io/ohmkind/#assembly). Place the two R1 leads. Choose **Strip 7** and try E7 for C1.1. The next pin cue follows the new position. |
| Can I follow a digital edge? | [Open the logic analyzer](https://nazeeh111.github.io/ohmkind/#digital). Inspect the first disagreement or import a compatible VCD recording. A short pulse stays visible even when it would fall between controller samples. |
| How can six seated leads make only five good contacts? | [Inspect E9](https://nazeeh111.github.io/ohmkind/#bench). Replay the repair, then find the second fault that passes a DC check. |
| Could two different circuits give this trace? | [Split the capacitance](https://nazeeh111.github.io/ohmkind/#parallel) between the recorded part and a hypothetical extra path. Leave the recording alone and see what changes in the model. |
| Were these readings taken together? | [Open a simulated AD2 record](https://nazeeh111.github.io/ohmkind/#ad2). Choose **Capture map** to see the paired input and output, locate their pins and follow one block back to the response. |
| Can the board tell what this part is? | [Test C1](https://nazeeh111.github.io/ohmkind/#tester). Compare what appears at the pins with the estimate after accounting for other paths. |
| What if the probe changes the answer? | [Try Hidden error](https://nazeeh111.github.io/ohmkind/#loading). The indicated phase can look acceptable while the modeled circuit is already outside the limit. |
| How does the app respond to a board edit? | [Play three station updates](https://nazeeh111.github.io/ohmkind/#monitor). Watch the old evidence disappear, then open the new inspection. |

</details>

## Which branch produced the trace?

[![A 300 Hz recording at 234 mV can come from gold at A6 with the marked values or blue at A7 with a 220 nF capacitor in place of 100 nF.](studio/preview/branches.svg)](https://nazeeh111.github.io/ohmkind/#lookalike)

[Compare the two explanations](https://nazeeh111.github.io/ohmkind/#lookalike). With the marked parts the signal points to **gold**. A wrong capacitor on **blue** makes the responses identical. Choose **Test both branches → Run virtual test → Simulate the repair**. The extra capacitor separates three predictions. The output lands at 76.66 mV, in just one range. Removing the test capacitor and fixing C1 restores both changing signals. DC passes the whole time.

Try **Reveal C1** separately. The part record rules out the 100 nF drawing, yet either branch could have supplied the original signals. [Why no sweep can guarantee the old probe label](studio/JOINT.md) · [One-command regression](studio/checks/joint.cjs)

[Recover missing probe labels](https://nazeeh111.github.io/ohmkind/#locate) from two simultaneous channels. Explore which holes could have supplied them and why a second frequency helps. [Use your own CSV files](studio/README.md#recover-a-recording-with-missing-labels) or run the [command-line example](studio/CLI.md#recover-the-channel-order).

## Follow the same signal from drawing to diagnosis

[![Planned path from J1.1 through R1 to J2.1. At 2,210 ms the simulated voltage difference reaches 355.5 mV.](studio/preview/pads.svg)](https://nazeeh111.github.io/ohmkind/#copper)

[Trace two pads](https://nazeeh111.github.io/ohmkind/#copper) and choose **Find peak**. The first pad reaches 580 mV while the second is still at 224.5 mV. Follow the path through R1 and the 13.97 mm of copper on either side. Switch to the schematic or 3D board without losing the selected pins. [How to choose another pair](studio/README.md#trace-two-pads).

[Start a separate investigation](https://nazeeh111.github.io/ohmkind/#choose) with one simulated voltage. Nine explanations fit it. The planner compares the predicted ranges across all nine and suggests a reading between the filter stages. **Reveal saved reading** reduces the list to four. **Use all 8 saved signals** leaves two.

## When a convincing answer is incomplete

[![A two-stage filter and the two separate ranges for C47 that distinguish a change in R17 from a change in both R17 and C47.](studio/preview/reading.svg)](https://nazeeh111.github.io/ohmkind/#dispute)

In [trial 31](https://nazeeh111.github.io/ohmkind/#dispute), eight readings leave R17 as the only suspect if one part changed. The same readings also fit a different R17 together with a changed C47. Select **Try 92 nF for C47**. That extra observation rules out R17 alone. Choose **Back to 8 readings**, then **Try 220 nF**. R17 alone still fits. The first eight readings came from a scored simulation. The two extra values were added afterward for teaching.

If a pair fits and ordinary tolerances can explain the same notes, the comparison says **No fault is required**. It also shows when an independently measured component can differ from its marking and remain within tolerance.

To check your own design, choose **Plan → Find the fault**, add your observations and choose **Could two parts explain it?**. Compare the indicated ranges, locate the two parts on your plan and try restoring one or both without editing your project. You can also [run the example from the terminal](studio/CLI.md#look-for-a-second-changed-value).

## What if the diagnosis is right and the repair fails?

[![The simulated two-stage filter should deliver 714 mV. The recorded response is 432 mV at 100 Hz.](studio/preview/signal.jpg)](https://nazeeh111.github.io/ohmkind/#diagnose)

A 22 kΩ resistor can look exactly like a 10 kΩ resistor with an extra 12 kΩ in series. In the [guided mystery](https://nazeeh111.github.io/ohmkind/#diagnose), reveal the signal and the independent part value. Choose **What else could cause this?** Replace the same part in both models. Only one signal recovers.

On your own design, open **Plan → Find the fault**. Enter saved readings or try an unknown value in a simulation. Skip inaccessible points, compare competing explanations and see why the next reading could help. [How the search works, its limits and the original trials](studio/DIAGNOSIS.md).

## One change, two different questions

A plant alarm needs dry soil and daylight. Both filtered inputs cross their thresholds at 820 ms. The controller waits 150 ms and asks the flag to rise at 970 ms. The goal is 1,010 ms. Increasing the wait to 190 ms fixes the start time but still stops the alarm too early. **Compare a full fix** finds a proposal that agrees with all 400 samples. **Try different sensor timing** changes when the light appears and disappears. Of 425 simulations, 271 match exactly and 425 are within 10 ms.

Pick a cell. Choose the timing requirement that matters to your project. BenchGuide can save that scenario and test it on future revisions. A failed requirement blocks the draft ZIP. A successful simulation cannot certify hardware.

The **Guide** uses local rules. Try *Run a fan when temperature is above 28 °C for 200 ms* or *Set C1 to 470 nF*. Inspect the proposal, then accept or discard it. The device designer supports one or two sensor inputs. The fabrication output covers the **passive filter card**. The sensors, controller and output are virtual.

## Bring your own circuit

Use **Open** for supported [LTspice drawings](examples/passive.asc), [SPICE decks](examples/multistage.cir), KiCad netlist exports, simple CircuitJS text and saved projects. Review the normalized component values, output and planned connections. The [drawing grid](https://nazeeh111.github.io/ohmkind/#draw) starts with an editable filter. The linear solver supports resistors, capacitors, inductors, voltage sources and ideal voltage-controlled sources. Unsupported models stay visible in the editor. For a unique match, **Select line** highlights the source that needs attention.

After import, pick an output and inspect the plan before opening a bench. Use **3D guide** and **Probe cues** to find three available sockets. The locations follow your layout.

[![Planned input, output and return probe positions on a virtual twelve-strip board.](studio/preview/probes.jpg)](https://nazeeh111.github.io/ohmkind/#assembly)

The bench keeps the plan separate from the observed circuit. It checks occupancy, contact, connectivity and identity independently. A lead can be visible while its electrical contact is poor. **Inspect → As built** shows the reconstructed circuit and lets you trace a measured group back to its pins. Only sufficiently resolved observations yield a netlist. Editing the board expires earlier measurements. The supplied [before](reve/examples/before.json) and [after](reve/examples/after.json) records come from a simulated WaveForms SDK device.

[![A repaired signal inside the expected band, with the earlier failing response in orange.](studio/preview/bench.jpg)](https://nazeeh111.github.io/ohmkind/#bench)

## Reproduce a repair

Run these from the checkout with Node.js 22 or newer. They explain a controller decision, search for a resistor, simulate a component check and verify the supplied repair replay.

```sh
node studio/cli.cjs explain --at-ms 2220
node studio/cli.cjs bench --circuit examples/passive.asc --vary R1 --target 0.35
node studio/cli.cjs bench --circuit examples/passive.asc --practice --meter C1
node studio/cli.cjs bench --circuit reve/examples/before.json --survey reve/examples/after.json
```

To regenerate the comparison from both raw SDK simulations, use the [offline recheck command](studio/CLI.md#replay-a-before-and-after-sdk-pair). It can produce a printable inspection sheet and a project that reopens with both observations. The earlier output was 96.2 mV at 1 ms. The later output is 636.8 mV, inside the later 560.5–704.6 mV model range.

See [the CLI guide](studio/CLI.md) for structured output, command previews, saved tests and packaging. A reviewed example ZIP contains 40 files, including editable KiCad drawings, draft manufacturing data, controller source, SPICE, a case study, budget and simulation results.

## What has been tested

* The [joint replay](studio/JOINT.md#what-generalizes) checked 112 scenarios allowing a changed part **and** an uncertain connection. All 112 retained the actual combination. Every case left multiple part explanations open without another observation.
* In [80 simulated cases](studio/DIAGNOSIS.md#how-reliable-is-the-probe-map) with components in tolerance, the adaptive search found the correct probe assignment in 72 and left eight open. The fixed sequence resolved 68. Neither made a wrong single call. Both elapsed targets for the reader were missed.
* In [16 deliberately misleading builds](studio/DIAGNOSIS.md#when-the-circuit-is-wrong), the nominal model pointed to the wrong branch every time. The alternative search included the actual location and changed part in every case. **All 16 healthy controls also admitted alternatives.** A lookalike is a reason to check independently.
* In the [single-change study](studio/DIAGNOSIS.md#results-and-limits), the app isolated the right part in 39 of 48 simulated faults and kept nine cases open. No unique call was wrong.
* In a [24-case test on six new designs](studio/DIAGNOSIS.md#how-did-it-do-on-new-designs), a fixed sweep found a unique correct explanation for 3 of 18 faults. Adaptive voltage checks did so for 5. With one independent part reading allowed, the count rose to 9. Both elapsed-time targets were missed.
* With [two changes at once](studio/DIAGNOSIS.md#two-changed-values), six of 16 cases admitted more than one pair. A good numerical fit still needs independent evidence.
* The [latest timing run](studio/DIAGNOSIS.md#response-time) met the targets for opening the joint comparison and running the virtual test. The independent recheck missed its target. Eight of 19 elapsed-time targets were missed overall. There have been no human trials.

<details>
<summary>View all software checks, raw results, hardware files and limitations</summary>

| Check | Evidence |
| --- | --- |
| Current studio | [Run data](studio/results.json) cover 216 designer render cases, 123 bench render states, 40,344 virtual wiring permutations and seven simulated repair exercises. The retained workbench has 510 layout checks at 17 widths and 37 guided steps. The compiled controller agrees with all 400 samples in the example. |
| Two faults in sequence | The [new 36-build synthetic study](studio/RESEARCH.md#when-a-contact-hides-a-second-fault) localized 24 contact faults, then revealed 12 hidden incorrect capacitors. All 12 wrong replacements were rejected. The [first decisions](studio/chain-first.json) and [48 simulated interventions](studio/chain-results.json) are separate from the older replay. |
| Waveforms and repairs | [288 synthetic fits](studio/checks/tone.cjs) met the example limits. A [separate calculation](studio/checks/after.cjs) supplied six unfamiliar filters at different source levels. The reader accepted all six corrected examples and rejected all six unchanged faults. The [raw recording recheck](studio/checks/recheck.py) ran 32 channel fits across two simulated SDK recordings, reopened both revisions and rejected a deliberately unchanged response. |
| Unfamiliar circuits | A [follow-up on six other networks](studio/ADAPTIVE.md) recorded every request for another reading. The first search lost two of 18 planted pairs when a separate part reading excluded the marking. The revised rule [recovered both](studio/DIAGNOSIS.md#when-the-measured-value-differs-from-the-marking). On 30 new stress cases it included 18 of 18 planted pairs, while all six intact controls also had possible two-change explanations. |
| Two changed values | [40 additional simulations](studio/pair-rows.json) included 16 two-change cases. The search returned each planted pair, plus 11 other examples consistent with the measurements. Six cases had multiple answers. All 27 examples passed a separate ngspice check. No examples were returned for the 24 controls. [Study and limits](studio/DIAGNOSIS.md#two-changed-values). |
| Probe locations | [Reference voltages and assignments](studio/location-rows.json) · [Changed parts and 64 independent numerical checks](studio/lookalike-rows.json) · [Import, review and undo replay](studio/checks/route-replay.py) |
| Fault isolation | In [56 label-separated simulations](studio/diagnosis-rows.json), 39 of 48 faults were uniquely identified, nine stayed ambiguous and all eight controls retained an ordinary explanation. Voltage readings alone isolated 14. There were no false unique calls. The first timing run missed both targets. [Later timings and remaining misses](studio/DIAGNOSIS.md#response-time). |
| Diagnosis | [Locked synthetic cases](revf/study/README.md) cover 96 primary builds and 18 controls. The [current replay](studio/checks/replay.cjs) checks all 114 stored decisions and 84 complete repair histories. The original synthetic set had 0 misses in 84 faults, 0 false alarms in 12 healthy cases and 96 of 96 primary cases decided. A further 18 damaged follow-up controls were withheld or rejected. These are regressions on known records. |
| Copper paths | [An independent distance table](studio/checks/copper.cjs) agreed on all 1,184 ordered pairs of different pads across eight designs. Tests included layer crossings, through pads, the signed voltage difference and expiry after edits. This checks drawings only. |
| 3D assembly | A [separate camera calculation](studio/checks/orbit.cjs) checked all 60 active socket centers in 72 views, 16 close-ups and 12 refused actions. A projection check does not measure touch accuracy or physical placement. |
| Alternate layouts | [The placement check](studio/checks/arrange.cjs) compared 512 partial layouts with an independent enumeration of reversible parts. It also reversed all nine resistors in a ladder, checked minimum spacing in 24 previews and reopened four saved assemblies before scanning them again. |
| Pulse duration | The [pulse test](studio/checks/pulse.cjs) compared the threshold search with full sweeps on all 12 sensor inputs in eight examples. A second calculation of filtered voltage and controller state checked 482,800 samples, including tolerance settings. |
| Timing explanation | [All 201 timer choices](studio/checks/decision.cjs) were compared with full simulation replays on each of eight designs, totaling 643,200 samples. The report distinguishes the sensor input, filtered voltage, switching threshold, rule, timer and command. |
| Substitutions | The [comparison check](studio/checks/comparison.cjs) reuses [36 saved ngspice traces](revf/receiver/sequence) from 12 networks. It covers 2,160 step samples and 252 frequency points. This checks agreement between models. |
| Numerical accuracy | A [fresh 74-circuit comparison](studio/RESEARCH.md#a-coil-exposes-a-numerical-error) found a coil error at 50 µs. After the fix the largest step difference across 4,440 samples was 11.69 µV against the same 100 µV limit. The [initial failure](studio/spice-initial.json) and [reference rows](studio/spice-rows.json) are preserved. |
| Signals | Inspect [model and loading assumptions](revf/receiver/README.md), [numerical checks](revf/RESULTS.md), [recorded SDK examples](reve/examples) and [raw data](revf/data). The example records are simulated. |
| Independent cutoff concept | A [disconnected two-path coupon](studio/cutoff/README.md) includes 31 review files, simulated fault cases and 240 discharge comparisons. Common causes and leakage remain important. Leave JA and JB unpopulated. |
| Switching and calibration | The [read-only replay](studio/checks/electrical.py) reproduced 12 retained results. It checked 528 modeled routes, 2,153 fault injections and 4,224 cutoff logic combinations. The [switching audit](studio/ISOLATION.md) also reproduced the timing of 20 simulated blocks and rejected 258 inconsistent variants. Physical isolation remains unverified. |
| Firmware and sensing | [Host checks](studio/checks/cues.cjs) compare 60 indicator addresses against the PCB and replay 360 synthetic optical changes. [Indicator link tests](studio/checks/indicators.cjs) use mock serial ports. The [station loop](studio/ISOLATION.md#following-a-station-file) carries 468 synthetic updates through real temporary files, a simulated file picker and a virtual clock. |
| Proposed hardware | See the [costed BOM](revd/hardware/bom.csv), [fabrication drawings](revd/hardware/BUILD.md), [firmware](revd/firmware), [calibration and acquisition tools](revd/DEVELOPER.md) and [receiver draft](revf/receiver/draft). |

</details>

**Keep the physical prototype unpowered. No mains.** The [cutoff review](studio/README.md#prototype-release-is-blocked) identifies a shared driver and a two-switch failure that can leave a conductive path. Keep the documented interlock gap open. Use simulation only. The published website cannot qualify interlocks, authorize power or measure an AD2. Physical safety, sensing, accuracy, timing, actual cost and savings for people remain unverified. No participants have completed the counterbalanced study. The [Rev D estimate](revd/hardware/BUILD.md) is $39.66 for the guide and $316.95 for the broader engineering set before the optional camera. Those estimates assume existing equipment and different sensing coverage from the earlier design.

## Run and verify

From the repository root, use Python 3, a recent Node.js and a C++17 compiler. The native checks also use ngspice and KiCad CLI. Use `--spice` to rerun ngspice with the archived CAD results. Omit both options for the offline replay. The most recent comparison reused the KiCad 10.0.8 results from [the identical checked files](https://github.com/nazeeh111/ohmkind/commit/15482fff9015dda93b8eeb6178ebba608154e3ac) after the host could no longer start KiCad. The full `--native` command still requires both applications.

```sh
node studio/checks/joint.cjs
python3 -B studio/build.py --check
python3 -B studio/verify.py --spice --parent
```

Open `docs/index.html` directly or run `python3 -B app.py 8731` and open `http://127.0.0.1:8731/`. See [rebuild instructions](studio/README.md), [design research](studio/RESEARCH.md) and the [full historical regression suite](revf/DEVELOPER.md).

The repository address retains **ohmkind** for existing links. Older Ohmkind project files and shelf identifiers remain supported. The [previous studio](Ohmkind.html), [learning labs](BenchGuide-E.html), [advanced studio](BenchGuide-D.html), [earlier reports](RESULTS.md) and [archived releases](https://github.com/nazeeh111/ohmkind/releases) remain available. The legacy `BenchGuide.html` file is the Rev B archive. The current app is **[BenchGuide](https://nazeeh111.github.io/ohmkind/)**.
