# BenchGuide user guide

[Launch the simulator](https://nazeeh111.github.io/ohmkind/) · [Open a design](https://nazeeh111.github.io/ohmkind/#open) · [Try a repair](https://nazeeh111.github.io/ohmkind/#try-repair) · [Return to the project](../README.md)

## A first circuit

**Fern friend** should raise a flag when soil is dry and the room is bright. Open **Device**, choose **Water plant**, then **Let soil dry**. The levels come from virtual sensors. The capacitor smooths changes before the controller sees them. A timer then prevents brief changes from triggering a request.

**Follow one part.** Choose C2 on the schematic. The PCB highlights that capacitor. The breadboard view gives its two planned holes and polarity. Select **Holes** for the strip map. **Guide me** opens the six-lead practice board for that input. Each channel uses a separate copy of the practice board. The local C1 on the second board corresponds to C2 in the combined design.

Change the first lead from D7 to E7 on the practice board. These holes share a strip. The suggested second lead moves to E9. On other layouts the hole names may differ. BenchGuide checks that the planned connections still agree. A plan says where a lead should go. Independent evidence is required to know where it is and whether it makes contact.

## Look for a timing error

1. [Open Review](https://nazeeh111.github.io/ohmkind/#test) in a fresh tab. On small screens this tab is called **Test**. The first disagreement in the supplied example is at 970 ms.
2. Choose **Find a match**. The local search keeps the rule, thresholds and capacitors fixed. It considers the resistance choices and 201 permitted hold times. The comparison shows the old values alongside the proposed values.
3. Choose **Vary input timing**. Each square is one independent pair of light-on and light-off offsets. Its number counts complete matches at 17 tested component settings. Selecting a square loads the setting with the most disagreements for that pair into the scope. The target requests a 200 ms delay and a 20 ms release. A highlighted error can be as short as a single 10 ms sample.
4. Go **Back** and choose **Apply & retest**, or keep the original design. A fresh model pass covers standard behavior, the passive card and the example. The 425 other runs remain a separate test. They are never used to rank the proposal.

![A timing study showing each start and end offset with the corresponding signal](preview/timing.jpg)

**Read the scope.** The green and indigo traces are inputs A and B. Voltage view shows the filtered signals on a common 0–1 V range. The dashed level in each voltage row is the nominal switching threshold. Logic view shows the gates, request and target when available. Drag the time marker, use the previous and next buttons or focus the trace and use arrow keys. The focus button switches between four seconds and a half-second detail. The logic download uses VCD.

## Bring your own data

| Input | What to expect |
| --- | --- |
| [LTspice drawing](../examples/passive.asc) or [SPICE deck](../examples/multistage.cir) | Use **Open**, drop or paste the file and select **Review file**. Inspect values, unresolved devices, output node and planned nets. Take the checked circuit to the bench or open it in the advanced simulator. |
| KiCad netlist export or simple CircuitJS text | Use **Open**. The parser accepts a limited component set. An unsupported device must be resolved before it can be simulated. A KiCad project directory is a different input format. |
| [Sensor sequence](../revf/examples/fern-sensors.csv) | Provide time_ms and A_V, plus B_V for two inputs. The optional want column specifies a requested binary outcome. Use 2–400 rows beginning at 10 ms, with strictly increasing multiples of 10 ms up to 4000 ms. Levels from 0 to 1 V hold until the next entry. |
| [Before](../reve/examples/before.json) and [after](../reve/examples/after.json) | The two example records are synthetic. Inspect the first record, mark the board changed, then load the second. The earlier reading cannot certify the edit. |
| [Workspace examples from earlier versions](../revf/examples) | Project JSON, shelf files and proposals retain their original format identifiers. Review each file before adopting it. |

The device composer handles one or two sensor filters. Only compatible passive RC stages transfer as input values. More elaborate circuits stay in the bench or advanced simulator. Start with **New** to try the eight supplied devices or describe one using the local vocabulary. No cloud account or API key is needed.

## Diagnose a fault

**Bench & AD2** has the practice guide, imported evidence, probe comparisons, part tester and advanced labs. The **Loose lead** example has six visible leads and five good contacts. A bad contact blocks a complete connectivity verdict. The **AD2 signal repair** example passes steady voltage and fails the step, gain and phase tests. Extra capacitance can come from the component or its surroundings. A fitted equivalent value is not proof of part identity.

Use **Replay the board edit** and read the next revision. Review the new structure, identity, steady response, transient and frequency checks. In the example the two channels of each block are simultaneous. Blocks acquired at different times are sequential. Earlier records remain available as history.

## Save, reopen and share

- **Save workspace** includes the active design, note, sequence, camera, selected component, practice placement and cursor. It excludes inspections, test verdicts and device permissions. Reopen through **Open** and choose the saved design.
- **Save editable project** is smaller. It keeps the design, history and custom test. Use a workspace to keep the input recording or the hole layout.
- **Save all projects and layouts** opens the shelf. Save observation records separately in the bench. Files and projects stay in the current session until you explicitly save them.
- **Save BenchGuide offline** downloads the simulator. Open the HTML file locally. The app needs no build step. Save your circuit separately before closing a tab.
- **Download draft ZIP** requires a current simulation and routing pass. The ZIP includes the active design and stimulus. Check its contents before sharing. The STL study has no retention, thermal, cable or print validation. The lid is exported face down and flips about X for assembly.
- **Ctrl or Command K** opens tool search. The number keys 1 through 6 switch primary views. Arrow keys move a focused trace, socket map or 3D board. Use **Home** to reset a focused camera. **Ctrl or Command S** saves the project. Add **Shift** for the workspace. Use the first keyboard link for text view.

## Reproduce the checks

From the project root, use recent Python 3, Node.js and a C++17 compiler. The supplied program is ready to open. Rebuilding only creates the single site HTML file.

```sh
python3 -B studio/build.py --check
python3 -B studio/verify.py --parent
python3 -B studio/checks/export.py --native
```

The last command also requires KiCad CLI. Use `python3 -B studio/build.py` after changing a studio source file. The build pins the archived application and imports the same numerical search used by the local CLI. [Recorded run](results.json) · [Research and decisions](RESEARCH.md) · [Archived hardware and software reproduction](../revf/DEVELOPER.md)

Hardware, calibration, interlocks, high-impedance performance, cost in use and time saved by people remain open. Keep hardware disconnected and unpowered. No mains.
