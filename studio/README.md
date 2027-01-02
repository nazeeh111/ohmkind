# BenchGuide user guide

[Start here](https://nazeeh111.github.io/ohmkind/#start) · [Designer](https://nazeeh111.github.io/ohmkind/#design) · [Draw](https://nazeeh111.github.io/ohmkind/#draw) · [Repair](https://nazeeh111.github.io/ohmkind/#bench) · [Command line](CLI.md) · [Project](../README.md)

| What are you working on? | Go to |
| --- | --- |
| Your first project | [Try an example](#try-something-before-you-start) · [Design a device](#make-your-first-design) · [Draw a circuit](#draw-a-circuit-and-find-its-pins) |
| A circuit file or breadboard | [Import](#bring-a-circuit-to-the-bench) · [Compare layouts](#compare-two-ways-to-build-the-same-circuit) · [Check what is connected](#see-what-is-actually-connected) |
| A surprising result | [Choose a measurement](#which-measurement-will-help) · [Look for two wrong values](DIAGNOSIS.md#two-changed-values) · [Trace a poor contact](#trace-two-failures-on-one-board) |
| Saved recordings | [Recover missing labels](#recover-a-recording-with-missing-labels) · [Two channels](DIAGNOSIS.md#given-two-waveforms) · [WaveForms replay](CLI.md#replay-a-before-and-after-sdk-pair) · [Logic analyzer](#follow-a-digital-recording) |
| A change to verify | [Recheck readings](DIAGNOSIS.md#compare-your-repair-notes) · [Compare substitutions](#what-if-you-changed-one-part) · [Save and reopen](#keep-your-work) |

Use the simulated bench for these exercises. [Leave the prototype unpowered](#prototype-release-is-blocked).

## Try something before you start

On the [project table](https://nazeeh111.github.io/ohmkind/#start), choose **Water the soil**. The plant alarm stops asking for water. Dry the soil and block the light. The flag stays down because the room is dark. **Open this design** carries the changed recording into the designer. If you want the original timing exercise, choose **Inspect timing** on the plant example.

**First circuit** lets you try a different socket. **Loose connection** lets you compare the ends of one resistor. The examples run in simulation, with no instrument connected.

For your own device, try “A fan when the room gets above 28 °C”. Review the proposed input, output and rule before applying them. The local guide recognizes one or two sensors and one output. You can also start with a drawing or file. Use **Designer** to skip the examples.

## Trace two pads

[Open the copper view](https://nazeeh111.github.io/ohmkind/#copper) or choose **Trace a PCB** on the start screen. This is a planned two-layer filter card. The connectors represent the sensor inputs and outputs to the controller.

1. Start at J1.1 and finish at J2.1. The path passes through R1. The highlighted copper is 13.97 mm long, excluding the resistor itself. Select **Find peak**. At that sample the first pad is about 580 mV, the second about 224.5 mV. Reverse the two points and the difference changes sign.
2. Choose **Clear** and select J1.2 and J4.2. Both are returns on GND. The modeled difference is zero. Choose **Front** to hide the return path, then **Both** to bring it back. All layers are viewed from above.
3. Pick any other two gold pads, or use the **First pad** and **Second pad** selectors under **Paths**. On a phone, tap the pad names under the board to see the inspector. Use **Schematic** or **3D board** to follow the selected points across views. **Back to copper** returns to the same path.
4. Drag a component body to propose a placement change. The old layout stays active until you accept the preview. A revision clears the old path. Recheck routing and timing before exporting a draft.

The local Guide accepts commands such as `trace J1.1 to J2.1` or `probe across C1`. They change the simulated view only. The display chooses a path with the fewest passive components and then the shortest drawn copper. Its voltage comes from the two simulated nodes. It cannot establish current flow, real continuity, contact or a safe probing setup.

## Recover a recording with missing labels

[Find the probes](https://nazeeh111.github.io/ohmkind/#locate). A two-stage filter has an input, a midpoint called **link** and an output called **ear**. Both possible outputs follow the input closely at 10 Hz. Choose a connection to highlight its signal hole on the virtual board. Open **Why this frequency?** to compare the predictions for a second recording. Then reveal the 3 kHz recording.

The model puts channel 2 on the input and channel 1 at **ear**. Review the corrected values and choose **Compare all connections**. These are unverified notes. The search keeps other assignments and checks them after each new reading. Use **Undo last reading** to remove added notes, then **Back to recordings** to restore the original waveform view. The saved search file contains the assumed connection, fitted ratios and notes. Keep the original CSV files separately.

[Try a misleading signal](https://nazeeh111.github.io/ohmkind/#lookalike). A second circuit has branches called **blue** and **gold**. The marked parts point to gold. See why a change on blue fits too. Choose **Test both branches**. **Reveal C1** identifies a changed part but leaves the old probe location unknown. For a different question, choose **No record** and then **Run virtual test**. In a fresh simulation with the probes fixed, a known change on blue distinguishes three predictions. **Simulate the repair** removes that extra capacitor and restores the marked value. [Follow the evidence](JOINT.md).

### Use your own two channels

1. Open the [waveform reader](https://nazeeh111.github.io/ohmkind/#scope). Drop a paired CSV or paste samples and choose **Read signal**. To practice with a file, use [10 Hz](examples/recheck/probes-10.csv).
2. Select **Choose a circuit**, import the [two-stage filter](examples/recheck/ladder.cir) or your own supported text circuit, and confirm the plan. If asked, the sample output is `ear`.
3. Choose **Check probe locations**. BenchGuide tries both channel orders. Open **Add another CSV** to use [3 kHz](examples/recheck/probes-3000.csv). Review the fit, then choose **Add this recording**. Each frequency gets a separate file. Keep the channel positions and receiver settings identical throughout.
4. If the model has competing explanations, select one to see its planned holes. **Save report** keeps the nominal assignments and ratios. For a reopenable search, use **Check all connections** or **Review this assignment → Compare all connections**, then **Save comparison**. Reopening checks the saved ratios again. The original waveform samples stay in the CSV files. Virtual changes and repairs are illustrations and are never resumed as new evidence. Changing the plan invalidates this analysis. **Undo last recording** removes only the most recently added frequency.

Each file must contain simultaneous sine samples, with one channel on the buffered source. This exercise assumes identical modeled receivers. A direct scope connection, different attenuations or moving a probe can completely change the answer. See [waveform limits](DIAGNOSIS.md#given-two-waveforms), [the tests](DIAGNOSIS.md#how-reliable-is-the-probe-map) and [the command line](CLI.md#recover-the-channel-order).

## Which measurement will help?

[Open the planner](https://nazeeh111.github.io/ohmkind/#choose) or choose **Signal mystery → Plan a test**. Explore possible values with the slider. **Reveal saved reading** uses the actual sample from this simulated case. Choose **Use all 8 saved signals** to compare the remaining two explanations. [See why the second suggestion can change](DIAGNOSIS.md#choosing-across-many-explanations).

Choose **Hole map** to see where a suggested reading belongs. In the example, C5 and E5 share the signal strip. Choosing either only moves the marker. Occupied holes and sockets under a mapped body are excluded. On a suggested part check, the marks locate its two leads instead. The preview cannot verify contact, visibility or access on a physical board. Switch back to **Ranges** to compare predictions.

The individual reading form accepts values such as `3 kHz`, `505.9 mV`, `−6 dB` and `−54.66°` in the corresponding fields. Pasted lists and CSV files keep their specified column units.

On the start screen choose **Signal mystery** and then **100 Hz wave**. The simulated output drops from the expected 714 mV to 432 mV. Choose **Solve the mystery** or [open it here](https://nazeeh111.github.io/ohmkind/#diagnose). One part in a two-stage filter has changed. Is it R1, C1 or C2? Try a replacement before looking at the next clue. The result will tell you which tests still fail. Choose **Reveal reading** to see what happens in the middle of the filter.

With your own file, choose **Plan → Find the fault**. You can type one saved reading, paste a list, or choose **Try a mystery here** to experiment with a changed value in your own design. Voltage readings and separate component values provide different information. [Walkthrough and limitations](DIAGNOSIS.md).

Use the [waveform reader](https://nazeeh111.github.io/ohmkind/#scope) for a CSV of paired samples. A recording can carry into a circuit import. Check the point, the source and the receiver assumptions before adding a model note. **Compare a repair** builds a blank checklist from your original readings. You can drop a second CSV into **Read CSV** for a specific frequency. It also asks for steady and changing output. **Save comparison** keeps both sets of notes. Open the JSON to repeat the analysis. [Step-by-step example](DIAGNOSIS.md#compare-your-repair-notes).

For raw timed surveys, the [offline replay](CLI.md#replay-a-before-and-after-sdk-pair) compares two WaveForms SDK records with their corresponding board inspections. The sample command produces a printable sheet, plus a local project you can reopen to inspect both revisions. The repair sheet uses system fonts and embeds the data table for offline reading.

### When two mistakes cancel

[Try two wrong parts](https://nazeeh111.github.io/ohmkind/#balance). A larger resistor slows charging. A smaller capacitor speeds it up. In this example their combined effect hides both mistakes at the tested points. Select **R1**, then **C1**. Each restores just the indicated value in the simulation. **Both** restores the original pair. **Neither** returns to the proposed pair.

For a case where another reading helps, choose **Try a two-stage case** or [open trial 31](https://nazeeh111.github.io/ohmkind/#dispute). Compare the two ranges for C47. Select **Try 92 nF for C47**. Return with **Back to 8 readings** and try **220 nF** to explore the other outcome. The extra reading is an illustration, independent of the original score. To test a different observation, choose **Enter a saved reading**. The form starts at the suggested point. You can review and edit each line without deleting the original board or a timed recording.

A possible pair can coexist with a healthy board. Look for **No fault is required** before interpreting a proposed change. A part measured near its tolerance limit may differ from its marking without being wrong. [Two examples where this mattered](DIAGNOSIS.md#when-the-measured-value-differs-from-the-marking).

### Can you tell whether a repair worked?

[Try two capacitors](https://nazeeh111.github.io/ohmkind/#recheck). In **Steady only**, the output reads about 1 V and there is no repeat of the failed signal test. Choose **Try 220 nF** and **Try 100 nF**. Watch the solid line move relative to the dotted target. Open **What was checked?** to see the steady voltage, the AC gain and phase, and a separate resistor reading. **Why C1?** takes you to the original diagnosis. These are simulated readings.

## Make your first design

Open [**Fern friend**](https://nazeeh111.github.io/ohmkind/#design). Dry soil and bright light should raise a flag. Choose **Try inputs** and change the light. The resistor and capacitor smooth changes before the controller sees them. The controller waits a little longer to ignore brief flickers. The picture shows movement after the command.

**Guide** understands local commands. Try *Why C2?*, *Move R1 right*, *Set C1 to 470 nF*, *Set R1 to 15k and wait 180 ms* or *How much does it cost?* Use **+** to describe another idea or start with one of eight examples. Combine one or two inputs with a lamp, flag, fan or silent chime. Review the proposed rule, thresholds and assumptions. Use **Brief** for precise settings.

Select a part in **PCB** or **Schematic**. **Inspect** shows its role, polarity, value and pins. Pick a network to see all the pads it joins. In **Copper**, drag a part or use placement arrows. Preview the route and clearance before applying it. The enclosure follows the connector locations. The sensors, leads and readout in **System** are virtual. Only the passive filter board is included in the PCB design.

The parts worksheet groups matching specifications. Enter board count, unit prices and an optional bare PCB price. Totals exclude labor, tax, shipping, enclosure, controller and sensors. No supplier is contacted.

## Can a short change fool the alarm?

[![Pulse experiment showing how small changes in the parts can affect a command.](preview/pulse.jpg)](https://nazeeh111.github.io/ohmkind/#pulse)

Open [**Try a pulse**](https://nazeeh111.github.io/ohmkind/#pulse), or choose it from the System view in the designer. Start with the plant alarm and **A · Soil moisture**. Here ms means milliseconds. A 100 ms change lasts one tenth of a second.

1. The soil reading drops from 58% to 2% while the light holds at 63%. The lower voltage has to get through the resistor and capacitor. The rule becomes true 20 ms after the change. The controller starts timing then.
2. Choose **Just short**. At 150 ms the flag command stays off with the design values. The same pulse switches the command on in 8 of 16 combinations of high and low part values. This is a count of particular cases. It gives no probability of failure.
3. Choose **First trigger**. A 160 ms pulse triggers the command at 170 ms. The capacitor is still returning toward its starting voltage. The controller sees the condition for a little longer than the sensor change lasts.
4. Return to **Just short**. If you want the alarm to ignore this change, choose **Save stay-off test**. BenchGuide keeps your current recording. The test requires the command to stay off during all four seconds. **Preview 160 ms wait** checks a possible change against that goal and shows how it would affect the original recording. Review the other timing checks before accepting. You can undo an accepted change.
5. **See circuit** selects the capacitor on this input. **Build this input** takes the same resistance and capacitance to a single-input practice board. On that board they have the local names R1 and C1. A sensor experiment cannot establish whether a lead makes contact. **Open in scope** asks before changing the selected recording. You can also save the input as CSV.

The chart starts at the change. The CSV includes an initial 100 ms interval, and each value applies over the interval ending at its timestamp. The [calculation and limits](RESEARCH.md#when-a-short-change-gets-through) explain why changing the time or component values can affect the result.

## Follow a single decision

Open **[Follow the signal](https://nazeeh111.github.io/ohmkind/#explain)**. The white line marks the selected time. The traces show the controller's view of the sensors, the combined rule, its output command and the goal. Amber shading marks disagreements.

1. At **970 ms**, the command turns on. Select **Earlier change**. At **820 ms** both filtered inputs first meet the rule for this event. Go back one more sample to **810 ms**. The soil and light have already changed, but the filters are still catching up.
2. Read the sensor values and the voltages after filtering. Expand **How the sensor is read** to see the numbers the controller uses. It switches on and off at different thresholds to resist flicker. Select **Find C2 in the circuit** to see the light filter. Return through **Simulate → Why at … ms?**.
3. Choose **Check timer**. **Inspect 2220 ms** shows the one mismatch that survives a timer change. The proposed 190 ms wait would fix eight of nine mismatches on this recording. Both inputs have switched off and the goal asks for ten more milliseconds. Waiting longer before switching on cannot fix how quickly it switches off. Choose **Preview 190 ms** to see that trial. You can discard it without changing the project.
4. **Compare a full fix** searches the supported combinations of parts and timing. You can review or discard the result. **Save explanation** keeps the current sample and the timing comparison as JSON. The [command line](CLI.md) can reproduce the same result.

This study counts samples that disagree across the original four seconds. It considers all 201 waits at 10 ms intervals, favoring the current setting in a tie. It makes no claim about an unseen recording, other component tolerances or a physical device.

## Go from C2 to a working circuit

Choose C2 and **Board → Breadboard**. On the initial layout, try E7 instead of D7 for the positive lead. The five holes A to E in one numbered column share a strip. The negative lead cue should move to E9. The separate input B fixture calls R2 and C2 by the local names R1 and C1.

Fill the remaining leads and choose **Simulate scan**. Inspect the contact readings and the reconstructed SPICE circuit. A synthetic fixture models each observation separately from the placement plan. **Probe cues** shows free points for input, output and return. **3D workbench** opens the retained instrument view on this layout.

**Try a fault** creates a separate simulation. Choose *It looks connected* or *A misleading reading*. Run the next check, repair the cause and retest. A successful recheck enables a downloadable trace. The original assembly stays intact.

In **Wire**, pick a terminal on the board and a terminal on a device. Pin 1 is the signal and pin 2 the return in the illustration. The check follows the actual virtual connections, including shared returns. A missing or swapped signal blocks playback. These results give no physical connection or power approval.

## Draw a circuit and find its pins

Open the [drawing grid](https://nazeeh111.github.io/ohmkind/#draw). Select **R1**, enter **22kΩ** and choose **Apply to R1**. The 1 ms value falls because the larger resistor charges the same capacitor more slowly. The output with a constant input eventually settles near the same level. Save the drawing to keep grid positions, including unfinished lines. **SPICE** saves the connected circuit, without the drawing coordinates.

For a blank start, use **Clear drawing**. Select each pair of points in order. The first endpoint of the source is positive.

| Tool | Value | Points |
| --- | --- | --- |
| Source | 1 V | C2, C6 |
| Resistor | 10kΩ | C2, I2 |
| Capacitor | 100nF, nonpolar | I2, I6 |
| Wire | | I6, C6 |
| Ground | | C6 |
| Output | | I2 |

The drawing grid has its own coordinates. The board planner chooses physical socket positions after compiling the network. A crossing needs a junction or an endpoint to join two wires. A connection on the body of a part is refused. A polarized capacitor starts at its positive end.

Choose **Open in bench**. **Plan** shows the diagram, connections, output and proposed holes. Select a symbol to follow its lead. Use **Assemble** to place the pins. **Continue drawing** reopens the diagram. Changing it creates a separate assembly. Returning to the same drawing in the current tab reopens its earlier layout.

## What if you changed one part?

[Compare two resistor values](https://nazeeh111.github.io/ohmkind/#compare) or choose **Try a value** on a drawing or connection plan. The dashed line is the original circuit. The green line is your proposal. Move the cursor or use the arrow keys. For the RC example, raising R1 from 10 kΩ to 22 kΩ changes the predicted voltage at 1 ms from about 0.632 V to 0.365 V. The steady voltage changes by less than 1 mV. Higher resistance slows the charge flowing into the capacitor.

1. Choose a resistor, capacitor or inductor. Type a value with units and choose **Try value**. On a two-stage filter, select a node such as **mid** or **out**. The highlighted diagram shows where that signal comes from.
2. To work backwards, enter **0.35** for the voltage at 1 ms and choose **Find a value**. The search tries nearby preferred values. It checks the four closest nominal choices and the original at every combination of the tolerance extremes. It picks the smallest worst sampled error. An unreachable target still has a nearest choice. Check its error.
3. Compare **Step**, **Gain** and **Phase**. Gain is relative to the input. Frequency samples are connected by straight lines to guide the eye. **Save comparison** records both curves, the source, load and search details in JSON.
4. **Use in drawing** changes the drawing and supports Undo. **Build a separate copy** preserves the original bench record, creates a fresh plan and selects the changed part. A new layout has no observations. The copied simulation uses the standard receiver until you attach a record.

**Find a clear sample** asks when a reading could tell the two values apart. In the 10 kΩ versus 22 kΩ example, the steady readings overlap. At 1.45 ms the predicted voltage ranges are separated by about 141 mV, even after the sampled tolerances and comparison allowances. The checked ranges appear on a shared scale. If the ranges overlap at every usable sample, the app says so. A compatible current recording can add a reading at that exact output and time. A single reading cannot establish a repair.

The search covers positive R, L and C values between one tenth and ten times the original value, using the 12 preferred numbers per decade and the original. It supports up to five varying parts. Checking discrete extremes cannot establish a bound between them or guarantee physical performance. Check the whole response again after substitution.

## Bring a circuit to the bench

Select **Import** or **Open** and choose a file, or paste the circuit text. Supply the output node if it is ambiguous. Review the normalized values before accepting. A single grounded source and separate output are needed for signal comparison. The small linear solver accepts resistors, inductors, capacitors, independent voltage sources and ideal voltage-controlled voltage sources. An ideal source has no physical package assignment. Unsupported parts, libraries and directives need a resolved model before simulation.

Choose **Review text** or press **Ctrl + Enter** on Windows and Linux or **⌘ + Enter** on Mac. For a simple circuit the preview shows the signal path. For other topologies or long names it lists the pins on each network. In a supported text circuit with several possible outputs, **Read voltage at** lets you select an internal point and check the preview again. With the [two-stage filter](../examples/multistage.cir), try **mid** and **out**. The intended netlist stays the same. Choose **Edit text** to return to a pasted draft, or **Open circuit bench** to accept the plan.

If a model is missing, the error stays next to the source. **Select line** highlights a unique matching line. The local editor keeps the original text. When an import fails on a small SPICE or LTspice file and the editor is empty, the app offers an editable copy. A second file that finishes loading while you type cannot replace your new work. A circuit name such as **SPICE circuit 2** distinguishes separate pastes.

For example, a line containing `XU1 in out 0 CustomAmp` needs a supported, independently reviewed model. The app cannot infer how that amplifier behaves. The [buffered filter example](../examples/active.cir) shows how a separate teaching circuit represents a voltage-controlled source. An ideal source does not predict the behavior of a particular chip.

The bench planner supports up to 24 parts on 12 strips of five holes, subject to available holes and routing. It proves net equivalence independently of the physical coordinates. Simulation checks are more limited than layout, including a cap on the number of varying parts. A successful plan says nothing about contact quality or the value in a socket.

Try the [LTspice example](https://nazeeh111.github.io/ohmkind/#assembly).

[![The capacitor guide shows E7 and E9. The stripe marks the negative end.](preview/assembly.jpg)](https://nazeeh111.github.io/ohmkind/#assembly)

1. Choose **Start assembly**. Place both R1 leads, then select C1.1. Choose **Strip 7** to enlarge the five sockets. B7 already holds a lead. Pick E7. The close-up moves to strip 9 for the other pin. **All strips** returns to the board.
2. Choose **Fill remaining**. Switch between the hole map and **3D guide**. **Probe cues** reserves free sockets for input, output and return. These are visual examples. Keep the actual supply and instruments disconnected.
3. **Simulate scan** generates evidence for this placement. Inspect the number of occupied holes, good contacts, observed conductor groups and resolved identities separately. The as-built SPICE export requires sufficient independent evidence. This practice data comes from a synthetic fixture.
4. Remove a lead. An old reading cannot follow that edit. Undo restores a placement, so a new inspection is still necessary.

**Hole lights** previews the steady and pulsing locations using the same address mapping as the guide firmware. The optional browser serial interface requires an explicit port selection and a BG4 heartbeat. It can issue light positions and a dark command only. Leaving assembly or hiding the page ends the link. Keep the physical prototype disconnected pending independent review. A software timeout is no guarantee of physical isolation.

[![An earlier 3D guide view with the suggested probe locations.](preview/probes.jpg)](https://nazeeh111.github.io/ohmkind/#assembly)

### Look closely before placing a pin

In **Assemble**, choose **3D guide**. Drag the board to turn it, or use the arrow buttons. Choose **Top** to look straight down. **Close up** centers the selected lead. **Full board** restores the whole view.

Select a hole to preview the connection. On the keyboard, focus the 3D view and use the arrow keys to move one socket at a time. **Home** resets the view. **Escape** clears a preview. **Hole map** gives the full set of 60 active positions as buttons.

- If the proposed socket can preserve the circuit, choose **Place in** followed by its address. The simulator checks the position again before recording the placement.
- If another lead is already there, select that lead to inspect it. A conflict cannot be committed through the preview.
- A preview changes neither the recorded placement nor the light commands. It also cannot confirm occupancy or contact.

The three probe markers use **I** for input, **O** for output and **0** for return. Read the full names and sockets below the model. The markers are simulation cues. No automatic probing or hardware qualification takes place.

### Compare two ways to build the same circuit

Open a fresh [filter plan](https://nazeeh111.github.io/ohmkind/#assembly). Start assembly and choose **Compare layouts** before placing the last lead. Try **Compact**. On this board the starting plan uses five columns and the compact version uses three. Pick R1 or C1 to see which two holes would change. Filled positions stay fixed. An open circle is a suggestion.

Check the distance between the intended bends of a resistor with leads at opposite ends. Choose a minimum at least that large if one is available. The initial filter lets you keep **10.16 mm** between resistor leads while using three columns. A larger minimum may rule out some layouts. **Any** removes the constraint. It never confirms that a part fits. The search covers a limited set of alternatives and does not account for body height, mounting stress or signal interference.

**Keep current** cancels the comparison. **Use this layout** checks the connections, fixed positions and minimum spacing again. The applied minimum stays with this board for the current session. Changing a proposal does not insert any leads. Undo restores the plan without restoring expired readings.

A resistor, an inductor or a capacitor explicitly marked nonpolar can face either way. A polarized capacitor or a marked source cannot silently reverse. Exchanging reversible ends can change which lead is called pin 1. Probe positions follow the circuit connections.

### Check a resistor from your kit

Select R1 in **Compare layouts**, then expand **Check the leads on R1**. Enter the diameter of the straight wire and the minimum distance between the two bends in millimeters. The illustration shows what to measure. Leave a field empty if you do not know it.

Try **MRS25**. The nominal 0.60 mm leads in this example exceed the 0.56 mm upper limit listed for the proposed guide socket. This remains true even if the holes are 10.16 mm apart. **MRS16** uses a different lead diameter. On the mini board the app compares wire size against a [BusBoard BB170](https://www.busboard.com/BB170) example. Your actual mini board may differ. Verify the exact part and socket. Never force a lead.

The [reference dimensions](RESEARCH.md#room-between-holes-and-socket-size) are examples. Choosing an example neither identifies the part nor changes its value. The comparison does not test grip, clearance or contact. Changing the layout only changes the simulation.

### Practice on a mini board

[Open a 170-hole mini breadboard](https://nazeeh111.github.io/ohmkind/#mini). The full 3D model shows both banks. The hole map enlarges A through E and strips 1 through 12. These are the 60 working positions. The other 110 holes are shown for orientation. The pitch in this simulation is 2.54 mm in both directions. Check your actual board’s markings and dimensions separately.

**Try a mini board** in layout comparison opens the same design on a separate, empty board. **Circuits** retains the first assembly for this session. The new board receives no observations. **Simulate scan** generates a synthetic exercise only. A stock mini board provides no lamp link, contact sensing or instrument connection.

Probe suggestions exclude occupied sockets and the estimated paths of components and wire spans. For example, with the 10.16 mm compact layout, the resistor crosses B6. The return suggestion moves to C6. This geometric rule cannot establish space for a real probe body. Leave the prototype disconnected and unpowered.

### See what is actually connected

**Assemble** shows the intended part on its own with the destination for each lead. These are suggestions. The picture does not prove that anyone inserted the component. The guide treats a voltage source as a virtual reference. Keep real sources and instruments disconnected.

On **Inspect**, switch between **Board** and **As built**. Select a pin in the group list to find its socket. Each N number labels one conductor group derived from the recorded connections. In **Board**, enlarge the strip to compare the contacts. A gray body marked C means the record identifies a capacitor without establishing its package polarity. The negative supply terminal defines the reference. The diagram uses the recorded component values. If the connection graph is incomplete, the view explains which proof is missing. It never substitutes the design drawing. Networks too complicated for a single chain remain available as a group list and as SPICE when qualified.

Try the exercise at E9. Notice how the circuit becomes available only after a new inspection resolves the contact. The reconstructed circuit can still fail its waveform checks.

## Trace two failures on one board

Open the [repair replay](https://nazeeh111.github.io/ohmkind/#bench). All six leads appear seated. R1.1 at E9 measures about 18.5 Ω in this simulation. Only five contacts pass. Signal comparison is withheld.

[See the enlarged strip on a phone](preview/contact.jpg). Choose **Strip 9** on the board to compare the readings at B9 and E9. The light indicates a suggested location. A contact result comes from a separate observation.

Choose **Replay reseating R1**, then **Replay fresh inspection**. Revision 7 has six usable contacts and passes DC. At 1 ms the model expects 0.632 V and the record gives about 0.096 V. The part reading is about 98.8 nF, but the signal behaves like roughly 988 nF. Extra capacitance across the output can look like a wrong part. The waveform alone cannot settle which explanation is right.

Switch between **Step**, **Gain** and **Phase**. The green line is the current record. The dashed line and shaded band are the loaded nominal model and its allowed range. The two channels in each example block are simultaneous. The ten blocks are sequential. **Replay board edit** expires the readings. **Replay fresh inspection** loads revision 8. Inspect the earlier orange trace and **History**. The 1 ms sample is now about 0.637 V.

To try the separate wrong-component case, return to **Designer → Board → Breadboard → Try a fault**. A DC match does not establish the capacitance.

### Can a signal identify a capacitor?

[Try one trace with two circuits](https://nazeeh111.github.io/ohmkind/#parallel). This uses the same simulated revision 7 as the AD2 example. The output fits roughly 988 nF while the part reading is 98.82 nF.

[![Two modeled capacitors with 988 nF in total. The green curve and amber readings lie below the dashed design response.](preview/parallel.jpg)](https://nazeeh111.github.io/ohmkind/#parallel)

1. Choose **One part** to put all the fitted capacitance into C1. At 1 ms the green curve and amber points almost coincide.
2. Move the slider or choose **Match part reading**. The capacitor in the model now has its reported value. A hypothetical parallel path accounts for the rest. The trace is unchanged. Both paths see the same voltage, so the total capacitance determines how much charge flows.
3. Choose **Exclude extra path**. The modeled voltage rises much faster. The amber observations and dashed design line stay fixed. Restore the path or compare the numbers under **Compare 60 samples and seven tones**.
4. **Find C1 at C7** returns to the inspection. **Save model comparison** keeps the alternative calculations in a separate JSON file. It cannot update the observed netlist or accept a repair.

Use **Why two circuits fit** on a qualifying response to reopen the comparison. It requires a timed, matched single-resistor and single-capacitor circuit with excess capacitance and a smaller separate part reading. A part reading is useful only to the extent that its measurement excludes the surrounding network. [Scope and test cases](RESEARCH.md#when-two-circuits-produce-one-trace)

### Follow a capture back to the board

[Open a simulated AD2 recording](https://nazeeh111.github.io/ohmkind/#ad2) and choose **Capture map**. The upper row is the input and the lower row is the output. One vertical pair of dots means the recorder sampled both channels in the same block. The ten blocks are sequential. The chart plots completion times relative to the first completion. These times have a different origin from the step plot, which starts at the input edge inside block 2.

[![The two recorded channels and the first of two 10 Hz blocks.](preview/capture.jpg)](https://nazeeh111.github.io/ohmkind/#ad2)

Select block 3 or 4. Both are 10 Hz captures. The importer checks that the two observations agree, then combines their complex ratios. **Show phase** and **Show gain** point to the same combined frequency result. Choose a pin such as **C1.1 · C7** to locate its observed conductor. The sighting of a pin on that conductor cannot establish the physical instrument connection.

If a long pause would make the labels overlap, the map switches to equally spaced blocks and flags the change. The exact delays are still available. The map is available only for a compatible timed inspection. A practice scan has no acquisition clock. An edit expires the map and response together. See the [timing audit](ISOLATION.md) for the raw block evidence and the limits of that evidence.

### Check your own observation file

Open a circuit and choose **Attach survey**, or open a converted observation directly. Try the [first](../reve/examples/before.json) and [second](../reve/examples/after.json) simulated records. **Board changed** expires the first record. Save the pending recheck before leaving if the next inspection is not ready. The next record must match the project and advance the evidence. Timestamps, channel order and circuit binding can reject inconsistent data. They cannot authenticate an instrument or the user supplying the record.

The [station monitor](https://nazeeh111.github.io/ohmkind/#monitor) has a three-step replay. **Follow station file** reads a single file selected by the user on a supporting browser. It expects a Rev D stream, clears observations when a board edit arrives and expires packets older than 750 ms. **Review snapshot** stops following and offers a copy for inspection. Follow mode never drives a measurement. The [station writer and WaveForms conversion guide](../revd/DEVELOPER.md#recorded-equipment-and-one-way-station) describes the local tools.

The [station integration test](checks/stream.py) exercises the real Python file writer and the shipped reader. A simulated clock advances after each confirmed read. It covers 465 example packets and a second sequence of three packets with fresh simulated WaveForms data. The file picker is a test double. See the [test conditions](ISOLATION.md#following-a-station-file) before interpreting those counts.

## Check a part or a probe

Open the [component tester](https://nazeeh111.github.io/ohmkind/#tester), select C1 and choose **Simulate sweep**. Compare the impedance seen at the pins with the estimate for the part. The four frequencies are 100, 300, 1,000 and 3,000 Hz. A single plausible resistance, inductance or capacitance must remain after subtracting the other observed branches. The model checks calibration standards separately for each route and frequency. Its 5% bound is a model criterion, with sampled neighbor tolerances. Physical accuracy has not been measured.

Try **Circuits → Two-stage filter**. Assemble and inspect it, then test R2. The other paths mask the part. A connected active stage also blocks this passive estimate. An imported survey needs its own calibrated sweep before the tester will report a value. The program never fabricates a missing sweep for a recorded board.

Open [Probe loading](https://nazeeh111.github.io/ohmkind/#loading) and choose **Hidden error**. Compare the change at the circuit with the change at the receiver. At 10 kHz the readout can appear inside 5° while the circuit has already moved by more. **My circuit** uses the planned output and the supplied receiver load when available. The reference exercise has its own fixed 100 kΩ source, parasitics and skew. This calculation cannot upgrade a measurement or qualify a receiver.

## Compare a fix

On the opening example, choose **Compare a fix**. For this example the search evaluates 16,281 combinations of resistances and hold times. The proposed 13 kΩ and 15 kΩ resistors and 180 ms wait remove the nine disagreements in the four-second trace.

Choose **Try different sensor timing**. Each square counts matches across 17 nominal and tolerance settings. Switch between **Exact timing** and **Within 10 ms** to preview how the requirement affects coverage without saving a rule. The 25 squares shift the start and end of light relative to the soil event. Of 425 runs, 271 match exactly. All switch within 10 ms. The shifted runs are separate from the recording used to choose the change.

[![Choosing the timing limit changes the number of settings that meet it, before saving a test.](preview/limits.jpg)](https://nazeeh111.github.io/ohmkind/#explain)

Pick a square and choose **Require exact timing** or **Allow 10 ms** to keep its input as a test. This is optional. An exact test with a mismatch will block the review ZIP. Inspect it under **Saved tests**. Tolerances are engineering requirements, so choose a rule your device actually needs.

Choose **Apply change**, then **Check this revision**. **Release** reports circuit equivalence, routed copper, controller cases, virtual wiring, case clearance and a desired output when supplied. Changes require a fresh check. The goal check uses nominal values.

## Try another signal

In **Simulate → Draw**, mark when each condition is true. Each 100 ms square spans ten simulation samples. You can include a requested output. The preview stays separate until you choose **Use this signal**. **Signals** restores recent traces for compatible inputs in this session.

Choose **Saved tests** to keep up to eight recordings with goals. Each checks the initial state, the number of transitions and their timing at five settings for one input or 17 for two. Replay uses the named input on the current design. A change to the input channels makes earlier tests incompatible. Keep the original recording if you want to return to its timing experiment.

## Follow a digital recording

Open [Logic analyzer](https://nazeeh111.github.io/ohmkind/#digital), **Simulate → Logic analyzer** or a local VCD file. VCD is a text recording of digital changes. Try the [serial example](../revd/examples/greeting.vcd), or choose **Serial example** inside the analyzer. At 9,600 baud it reads “BenchGuide”. Choose a channel first. Select a second channel only if you have a reason to compare them.

The plant project starts with **Controller output** and **Goal**. Choose **See 970 ms in simulation** to visit that sample in the current design. This link is unavailable for an external recording. The first simulation sample occurs at 10 ms. **Next difference** moves to the next interval of disagreement. **Mark this time** fixes an independent cursor. **Next edge** and the zoom controls let you measure a short pulse without converting the trace to 10 ms samples. An overwritten event at a single timestamp or an unknown or high-impedance state can hide a difference.

This viewer accepts a bounded VCD subset. Use up to 32 expanded bit lanes, 16 bits per vector and 150,000 recorded bit changes. VCD input can come from a compatible logic analyzer, including simulations that use Wokwi's [VCD export](https://docs.wokwi.com/guides/logic-analyzer). Verify channel names, trigger and time base. File origin and instrument accuracy remain unverified.

**Save as a test** pairs the selected digital lane with the current project's input sequence. This is a new requirement for the simulated controller. It cannot establish that an imported capture came from that circuit. This option requires four seconds, a fully wired project, known levels at all 400 samples and transitions that fit the 10 ms grid. Subsample pulses stay visible in the analyzer and cannot be silently turned into a test. Save the raw recording separately.

## Keep your work

Use the project menu or **Ctrl / Command S** for a local design JSON. It keeps the design, edits, selected drive, part, layout, virtual leads, copper layer, saved tests and prices. It excludes conversations, observations, permissions and review status. Save bench records and repair traces separately. The session menu holds up to eight earlier projects. Save before reloading.

**Save → Download offline app** downloads the simulator. After passing the applicable checks, **Release → Download ZIP** creates an engineering draft. Open **design.json** to resume. Check its contents before sharing, especially signals and notes.

Use **1–6** for stages, **G** for the sidebar, **Space** for playback and **Ctrl / Command K** for tool search. Use the arrow keys, **+**, **−** and **Home** on the focused canvas. In Breadboard, arrow keys move between holes. On phones, **More** beside the board views opens the full list. **Shortcuts** can turn off single-key commands. The timeline and drawing also support arrow keys.

## Classic workbench

The following instructions cover the [instrument view](https://nazeeh111.github.io/ohmkind/#device). You can open it from the project menu on the current design. Choose **Back to designer** to return when the bench session is inactive.

### A first circuit

**Fern friend** should raise a flag when soil is dry and the room is bright. Open **Device**, choose **Water plant**, then **Let soil dry**. The levels come from virtual sensors. The capacitor smooths changes before the controller sees them. A timer then prevents brief changes from triggering a request.

**Follow one part.** Choose C2 on the schematic. The PCB highlights that capacitor. The breadboard view gives its two planned holes and polarity. Select **Holes** for the strip map. **Guide me** opens the six-lead practice board for that input. Each channel uses a separate copy of the practice board. The local C1 on the second board corresponds to C2 in the combined design.

Change the first lead from D7 to E7 on the practice board. These holes share a strip. The suggested second lead moves to E9. On other layouts the hole names may differ. BenchGuide checks that the planned connections still agree. A plan says where a lead should go. Independent evidence is required to know where it is and whether it makes contact.

### Look for a timing error

1. [Open Review](https://nazeeh111.github.io/ohmkind/#test) in a fresh tab. On small screens this tab is called **Test**. The first disagreement in the supplied example is at 970 ms.
2. Choose **Find a match**. The local search keeps the rule, thresholds and capacitors fixed. It considers the resistance choices and 201 permitted hold times. The comparison shows the old values alongside the proposed values.
3. Choose **Vary input timing**. Each square is one independent pair of light-on and light-off offsets. Its number counts complete matches at 17 tested component settings. Selecting a square loads the setting with the most disagreements for that pair into the scope. The target requests a 200 ms delay and a 20 ms release. A highlighted error can be as short as a single 10 ms sample.
4. Go **Back** and choose **Apply & retest**, or keep the original design. A fresh model pass covers standard behavior, the passive card and the example. The 425 other runs remain a separate test. They are never used to rank the proposal.

![A timing study showing each start and end offset with the corresponding signal](preview/timing.jpg)

**Read the scope.** The green and indigo traces are inputs A and B. Voltage view shows the filtered signals on a common 0–1 V range. The dashed level in each voltage row is the nominal switching threshold. Logic view shows the gates, request and target when available. Drag the time marker, use the previous and next buttons or focus the trace and use arrow keys. The focus button switches between four seconds and a half-second detail. The logic download uses VCD.

### Bring your own data

| Input | What to expect |
| --- | --- |
| [LTspice drawing](../examples/passive.asc) or [SPICE deck](../examples/multistage.cir) | Use **Open**, drop or paste the file and select **Review file**. Inspect values, unresolved devices, output node and planned nets. Take the checked circuit to the bench or open it in the advanced simulator. |
| KiCad netlist export or simple CircuitJS text | Use **Open**. The parser accepts a limited component set. An unsupported device must be resolved before it can be simulated. A KiCad project directory is a different input format. |
| [Sensor sequence](../revf/examples/fern-sensors.csv) | Provide time_ms and A_V, plus B_V for two inputs. The optional want column specifies a requested binary outcome. Use 2–400 rows beginning at 10 ms, with strictly increasing multiples of 10 ms up to 4000 ms. Levels from 0 to 1 V hold until the next entry. |
| [Before](../reve/examples/before.json) and [after](../reve/examples/after.json) | The two example records are synthetic. Inspect the first record, mark the board changed, then load the second. The earlier reading cannot certify the edit. |
| [Workspace examples from earlier versions](../revf/examples) | Project JSON, shelf files and proposals retain their original format identifiers. Review each file before adopting it. |

The device composer handles one or two sensor filters. Only compatible passive RC stages transfer as input values. More elaborate circuits stay in the bench or advanced simulator. Start with **New** to try the eight supplied devices or describe one using the local vocabulary. No cloud account or API key is needed.

### Diagnose a fault

**Bench & AD2** has the practice guide, imported evidence, probe comparisons, part tester and advanced labs. The **Loose lead** example has six visible leads and five good contacts. A bad contact blocks a complete connectivity verdict. The **AD2 signal repair** example passes steady voltage and fails the step, gain and phase tests. Extra capacitance can come from the component or its surroundings. A fitted equivalent value is not proof of part identity.

Use **Replay the board edit** and read the next revision. Review the new structure, identity, steady response, transient and frequency checks. In the example the two channels of each block are simultaneous. Blocks acquired at different times are sequential. Earlier records remain available as history.

### Save, reopen and share

- **Save workspace** includes the active design, note, sequence, camera, selected component, practice placement and cursor. It excludes inspections, test verdicts and device permissions. Reopen through **Open** and choose the saved design.
- **Save editable project** is smaller. It keeps the design, history and custom test. Use a workspace to keep the input recording or the hole layout.
- **Save all projects and layouts** opens the shelf. Save observation records separately in the bench. Files and projects stay in the current session until you explicitly save them.
- **Save BenchGuide offline** downloads the simulator. Open the HTML file locally. The app needs no build step. Save your circuit separately before closing a tab.
- **Download draft ZIP** requires a current simulation and routing pass. The ZIP includes the active design and stimulus. Check its contents before sharing. The STL study has no retention, thermal, cable or print validation. The lid is exported face down and flips about X for assembly.
- **Ctrl or Command K** opens tool search. The number keys 1 through 6 switch primary views. Arrow keys move a focused trace, socket map or 3D board. Use **Home** to reset a focused camera. **Ctrl or Command S** saves the project. Add **Shift** for the workspace. Use the first keyboard link for text view.

## Prototype release is blocked

A [separate cutoff drawing](cutoff/README.md) gives the two optical inputs different paths and open links. The archive is for review only. Keep J2 on the earlier board open. Keep JA and JB on the study card unpopulated. There is no hardware safety approval.

Keep the electronics disconnected and unpowered. The website and CLI have no AD2 power or stimulus controls. The optional indicator link only requests guide lights. It cannot establish isolation, safe voltage, contact or permission to drive a test.

The [cutoff pin list](../revd/hardware/cutoff/pins.csv) shows two [AQY212EH switches](https://industry.panasonic.com/ap/en/products/control/relay/photomos/number/aqy212eh) in series between the source and the limiting resistor. Both control inputs share Q1. The [parts list](../revd/hardware/cutoff/parts.csv) leaves the J2 interlock gap open. Keep it open. A successful software check does not establish that either switch opened.

I compared the switch connections with a simple model of a commanded off state. In this model a shorted output conducts regardless of its control input. The table gives the smallest combinations that leave a path in each case. The hypothetical case is used to expose a fault.

| Modeled control supply | Paths that defeat the off command |
| --- | --- |
| Specified open gap | Both switch outputs shorted |
| Hypothetical supply present | Common sink conducts by itself, or both switch outputs are shorted |

The [switching audit](ISOLATION.md) compares the shared driver with two hypothetical alternatives. It also checks the duration and order of each paired recording. The newly modeled alternatives have no board layout or physical approval.

This [counterexample and replay](checks/electrical.py) includes no leakage, stored energy, external returns or parallel sources. Physical failures could have other causes. The test also checks that the stored hardware permission is false and the production request remains low. Run `python3 -B studio/checks/electrical.py` to compare 12 regenerated records in memory without replacing the originals.

Before any physical activity, independent engineering review must address common failures, a separate means of removing all sources, monitored isolation, contact ratings, the USB return path, limiting and input protection. The [AD2 reference manual](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) describes the grounding and input constraints. See the [prototype limits](../revd/hardware/BUILD.md#safety-boundary-for-the-simulator-and-future-review) and [device cautions](https://industry.panasonic.com/global/en/products/control/relay/photomos/cautions_use). No mains. No continuity or impedance drive on an unverified board. Independent checks for de-energization, discharge and rebound, separate calibrations, wiring, polarity, identity and shorts remain prerequisites. The simulation cannot satisfy those physical prerequisites.

## Reproduce the checks

From the project root, use recent Python 3, Node.js and a C++17 compiler. The supplied program is ready to open. Rebuilding only creates the single site HTML file.

```sh
python3 -B studio/build.py --check
python3 -B studio/checks/isolation.py
python3 -B studio/checks/stream.py
python3 -B studio/checks/chain.py --check
python3 -B studio/checks/ngspice.py
python3 -B studio/checks/diagnosis.py --check
python3 -B studio/checks/diagnosis-time.py --check
python3 -B studio/checks/pairs.py --check
python3 -B studio/checks/adaptive.py --check
python3 -B studio/checks/tolerance.py --check
node studio/checks/action-time.cjs --check
python3 -B studio/cutoff/review.py
python3 -B studio/verify.py --parent
python3 -B studio/verify.py --spice
python3 -B studio/verify.py --native
```

Use `--check` to replay historical inputs. The diagnosis studies and timing benchmarks retain the first recorded runs. The [individual case guide](DIAGNOSIS.md#reproduce) describes optional reference runs and new measurements.

The last command requires KiCad CLI and ngspice. `--spice` reruns the solver comparisons, including leakage, while checking the archived CAD files against their earlier native results. The [independent comparison](RESEARCH.md#a-coil-exposes-a-numerical-error) includes the original failure and the corrected coil response. The checks include the simulated input-only WaveForms pair and the lamp firmware on mock pins. Test outputs never give the browser a hardware permit. Use `python3 -B studio/build.py` after changing a studio source file. The build pins the archived application and imports the same numerical search used by the local CLI. [Recorded run](results.json) · [Research and decisions](RESEARCH.md) · [Earlier designer view](preview/designer.jpg) · [Archived hardware and software reproduction](../revf/DEVELOPER.md)

Hardware, calibration, interlocks, high-impedance performance, cost in use and time saved by people remain open. Keep hardware disconnected and unpowered. No mains.
