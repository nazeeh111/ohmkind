# Work in BenchGuide E

[Open the offline app](../BenchGuide-E.html) · [See one repair](examples/bench-record.html) · [Developer guide](DEVELOPER.md) · [Verification](RESULTS.md) · [Research](RESEARCH.md)

The app opens with a working night light. Everything in the four experiments is simulated. No account, extension, server, breadboard or instrument is required. The single HTML file includes the scenes, solver, examples and Studio.

## First time here

1. Press **Play**. A bird casts a short shadow. Notice the lamp and the cat.
2. Tap the picture. **Earlier** and **Later** stop on changes in the input or output. The explanation uses the same instant as the graph.
3. Pick a larger capacitor and **Test both conditions**. A capacitor stores charge. Making it larger makes the lamp wait. An overly long wait also delays nightfall.
4. Open **My limits** to try a different deadline. The starter tests keep their original thresholds.
5. Open **Circuit**. Select a symbol. Its function, pin roles and voltage are tied to this experiment. **Show the math** explains the timing.
6. **Build** is optional. Try the 3D view or the hole map. Pick a free hole in the same connected strip. A different layout is fine when it keeps the same connections.
7. In **Repair** choose **It looks connected**. Compare placement with the electrical contact reading. Reseat the simulated lead, then **Repeat all checks**. This practice copy leaves your own placements alone.

For a worked example, [open the night-light workbook](examples/night-light-workbook.json) with **Open → Choose a local file → Open and check**. Its [printable page](examples/night-light-report.html) shows the same model and notes.

## Explore another problem

| Lab | Experiment | What to watch |
| --- | --- | --- |
| Night light | Choose a delay that ignores a brief shadow | A higher setting can avoid a flash but respond too late at night. |
| Score button | Get exactly one point per press | Closing the contacts several times can add points even during a single press. |
| Cooling fan | Balance peak temperature and fan time | The fan takes time to spin up and coast down. |
| Water tank | Keep both a reserve and a safe simulated level | A pump can drain too much before it stops. |

**Make a test** lets you switch individual input intervals or adjust the load. A custom input changes the scene and its CSV. Only the two fixed reference inputs count toward the starter score. **Compare** runs both inputs at nominal part values and four combinations of resistance and capacitance tolerance. The results are sampled checks, with no guarantee for every value in between.

## Bring your own circuit

Choose **Open** for a local file or pasted text. Use an output node when there is more than one possible endpoint. Review the input and choose **Open on my bench**, **Open in Studio**, or a compatible lab. The model reader accepts a bounded linear subset. A device that needs an unavailable model stops import. Correct its definition or supply a reviewed equivalent before continuing.

- LTspice ASCII drawings support the local resistor, capacitor, polarized capacitor, inductor and voltage source symbols. Try the [original filter](../examples/passive.asc).
- SPICE supports linear R, C, L, V and ideal E devices with resolved values. Use 0 or GND as the return. A capacitor is treated as polarized unless its line ends with `; nonpolar`. Check physical markings independently.
- In KiCad choose **File → Export → Netlist**. Use the KiCad S-expression or XML export. Examples include [KiCad netlist](../revc/examples/filter.net) and [XML](../revc/examples/filter.xml). Raw schematics and arbitrary footprints need separate review.
- Other supported files include [simple CircuitJS text](../revd/examples/basic-circuitjs.txt), [VCD logic traces](../revd/examples/greeting.vcd), D projects, D surveys and saved E workbooks. C projects reopen as designs.
- The design limit is 24 components, 12 independent strips including jumper expansion and 240,000 text characters. The file picker accepts up to 8 MB. Studio has eleven example designs.
- Guided labs accept a 1 V grounded source, a series resistor from 1 kΩ to 100 kΩ and a shunt capacitor from 1 nF to 1 mF. For polarized parts the negative end must go to the return. The default design uses 10 kΩ. Imported resistor values change which E12 capacitor options appear. Lamp, motor, sensor and pump behavior comes from a virtual model. The board shows the signal circuit only.

## Design and compare

**New design** understands one filter cutoff, divider voltage or half-rise time. Try “High-pass at 1 kHz” or “Reduce voltage to 0.9 V”. Review the actual range and planned holes before keeping a draft. This is a local numerical search. Stock, prices, footprints and arbitrary devices are outside its scope.

On **Bench & AD2 → Plan**, select a part and **Try a substitution**. Enter up to eight possible values in the same component family. Compare the steady response, step, gain and phase. A candidate can fit the nominal result and still miss some tolerance combinations. Keeping a copy starts a new practice design and clears evidence. You can return to the previous Studio project from **Full studio**.

## Replay a recorded repair

1. Select **Bench & AD2 → Observed → AD2 signal repair**. On a phone use **Bench → Seen**.
2. Compare planned and reported part values. In **Contacts**, select a lead from the table to locate the hole and conductor.
3. Choose **Compare signals**. DC passes. At one millisecond the changing signal falls well below the shaded range. **Show the estimate** tests a single RC explanation against the separate step samples. An extra parallel load can look like a different capacitor.
4. **Replay the board edit**. The old results disappear. You can save the pending recheck and continue later.
5. **Read the next revision**. Open **Signals** to compare the model, the earlier response and the fresh record. **Files** offers a printable report, the pin list, project, inspection and, when established, as-built SPICE.
6. Try **Loose lead** to see six occupied holes, five good contacts and one poor contact. There is no trustworthy signal verdict for this board.

The included [receiver project](examples/receiver-project.json) is a simulated two-acquisition record. For your own previously recorded data, first open the design and use **Observed → Load a board survey**. Use **The board changed** before loading the next revision. The [developer guide](DEVELOPER.md) explains the WaveForms record converter and its checks.

## Keep your work

**Lab notebook** remembers settings, time, test input and a note in this session. Download a **workbook** to retain the guided labs. The workbook restores inputs and replays practice steps. Run the starter checks and inspect your board again for a fresh result. **Save this bench** stores the separate Studio project and evidence. **Save pending recheck** stores an edit with its earlier record while the current evidence stays empty. A browser reload clears unsaved changes. No background cloud or local storage is used.

Use **Text view** for reflow and tables. Tab moves between controls. Enter activates the focused item. Use arrows on the timeline, 3D board or hole map. Home and End reach the limits. Page Up and Page Down move through time. Escape goes back. In guided labs Ctrl or Command with K opens the lab picker, S downloads a workbook, and Z undoes an available setting or board edit. Reduced motion and text mode advance by event.

## Physical boundary

**Keep the prototype unpowered.** The [Rev D engineering files](../revd/hardware/BUILD.md) include design candidates, guide firmware, scan models and draft mechanical parts. The assembly, isolated cutoff, actual contact pickup, camera accuracy, component identification and loaded analog performance have not been qualified. The HTML app cannot authorize electrical tests. Studio’s optional lighting protocol is for an isolated guide only. Recorded data is historical. A camera position alone cannot prove electrical contact. No live AD2 or human study was used for this release.
