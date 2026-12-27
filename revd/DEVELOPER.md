# Build, run and extend the studio

Use the root of the extracted BenchGuide folder as the working directory. The user interface opens directly from [BenchGuide-D.html](../BenchGuide-D.html). The HTML file is self-contained. No server, third-party package installation, account, model service or network fetch is required. The optional serial, camera and file-watching interfaces depend on browser support and explicit local permission. They are off by default.

**Preserve the evidence.** Verify the extracted files first. Work in a separate copy for builds. Generated outputs, example files and reports are rewritten by the test scripts. Preserve any original surveys and recordings outside those generation paths.

```sh
python3 -B revd/verify.py
shasum -a 256 -c SHA256SUMS.txt
node revd/cli.cjs --help
node revd/cli.cjs projects
node revd/cli.cjs run revd/examples/filter.recipe.json
```

The manifest is in the release ZIP. The recorded environment used Node.js 24.14.0, Python 3.14.7 and a C++17 host compiler. The source uses modern Node and Python features. The offline release tests use standard libraries. No instrument drivers, firmware flasher, KiCad or external SPICE engine are required to run them.

## One path from design to verified repair

[The recipe](examples/filter.recipe.json) starts with a real bundled design, places C1.1 at E7, auto-fills the rest, checks it, changes R1 and requires the old result to disappear. It introduces the wrong capacitor, tries the wrong replacement, repeats the inspection, fits the specified part and requires a successful repeat. **expect** checks the first diagnosis at that step. **verified** checks the repair trace. Changing a required expectation is a convenient way to test a CI failure. The interpreter accepts an allowlist of actions. It never executes code from the project.

To create fresh outputs without overwriting a project, run the following in a shell. Reopen either generated JSON project with **Import**.

```sh
work=$(mktemp -d)
node revd/cli.cjs goal "Filter a sensor at 330 Hz" --project > "$work/design.json"
node revd/cli.cjs check "$work/design.json" --spice > "$work/filter.cir"
node revd/cli.cjs layout "$work/design.json" --mini --svg > "$work/board.svg"
node revd/cli.cjs simulate "$work/design.json" --mode db --csv > "$work/gain.csv"
node revd/cli.cjs sweep "$work/design.json" --ref C1 --hz 330 --csv > "$work/choices.csv"
node revd/cli.cjs system "$work/design.json" --plant heat --compare
node revd/cli.cjs run revd/examples/filter.recipe.json --project > "$work/repaired.json"
node revd/cli.cjs inspect revd/examples/before.json revd/examples/after.json --report > "$work/recheck.md"
node revd/cli.cjs inspect revd/examples/anonymous.json --spice
node revd/cli.cjs logic revd/examples/greeting.vcd --lane 1 --baud 9600
node revd/cli.cjs loading 100000 --hz 10000 --extra-pf 1
node revd/cli.cjs loading 100000 --taps 2 --csv > "$work/loading.csv"
node revd/cli.cjs report revd/examples/feedback-project.json > "$work/lab-report.html"
printf '%s\n' "$work"
```

Other useful invocations include `node revd/cli.cjs tune examples/passive.asc --ref C1 --target 330`, `node revd/cli.cjs layout examples/passive.asc --mini --place R1.1=E1,C1.1=C7` and `node revd/cli.cjs check revc/examples/filter.xml --parts`. A file argument of `-` reads stdin. Text, CSV, SVG, Markdown and JSON results go to stdout. An import or usage failure reports to stderr and returns exit status 2. A successful command can report a detected fault. Inspect the result or use recipe assertions as the acceptance gate.

## Experiment notebook and export

The [notebook](app/notebook.js) stores up to eight named design runs. Each carries a normalized netlist, output, design revision, rule, sensor model, demand, perturbation, test frequency, goal and user comment. It accepts a 48-character name and 600-character note. The project includes the unrecorded draft. Keep a copy before moving to a different project.

Both runs use the current probe frequency, plant, demand and fault when compared. Each keeps its own component values and control rule. The two step traces are evaluated on a common span. A saved run can be opened as a fresh practice project. Retained evidence belongs to its original observed project. A saved simulation has no power, measurement or repair authority. Inputs in older D files without a notebook open with an empty one.

[Printable report](app/paper.js) emits a single script-free HTML file. It includes model charts, an accessible comparison table, current evidence, lead mapping, available paired repair traces, the current netlist, saved notes and a draft if present. The source restricts network and scripts via a content security policy. Reports include user content. Review before sharing. [Sample report](examples/feedback-report.html) · [sample project](examples/feedback-project.json) · [round-trip checks](checks/notebook.cjs).

## Programmatic entry

[The CommonJS API](index.cjs) loads the local bundled program, leaving out the final browser mount. Rebuild first if you edited source. Load only the trusted local application bundle. Untrusted netlists and recordings are inputs to parsers.

```js
const bench = require('./revd/index.cjs')
const fs = require('node:fs')
const design = fs.readFileSync('examples/passive.asc', 'utf8')
const state = bench.open(design, 'passive.asc')
bench.action(state, 'assemble')
bench.action(state, 'inspect')
console.log(bench.summary(state))
bench.action(state, 'fault:contact')
console.log(bench.summary(state).finding)
bench.action(state, 'repair')
bench.action(state, 'repair-do')
if (state.w.report) throw Error('Old results survived a repair')
bench.action(state, 'inspect')
const saved = bench.exportD(state)
if (!bench.restoreD(saved).w.trace.accepted) throw Error('Incomplete repeat')
console.log(bench.renderScreen(state, 1360, true).buttons.length)
```

The higher-level entry points are `open`, `action`, `summary` and `recipe`. Lower-level exports serve the app and checks. `renderScreen` returns the SVG plus native button and field geometry. Its final flag draws placeholder form contents for standalone visual review. `renderA11y` returns the reflowing text equivalent. [Browser mount](app/mount.js) binds controls, keyboard movement, focus, local files, drawing, cursor motion and the camera overlay. [Text view](app/access.js) supplies headings, a data table and current result summaries.

## Input contracts

| Data | Supported path | Intentional boundary |
|---|---|---|
| SPICE | Linear R, C, L, independent voltage V and ideal voltage-controlled voltage E with four terminals. Names and engineering suffixes are normalized. | Up to 24 components in a 240,000-character circuit, one grounded input for prediction, a separate output and room for the required 12-strip layout. Positive source values up to 3 V are simulation inputs only. |
| LTspice | Supported two-terminal symbols and wiring, flags, rotations and mirrored placements. See [the parser](../revc/app/asc.js) and [mirror example](../revc/examples/mirror.asc). | AC-only sources use a practice interpretation. Unknown symbols, models and unsupported expressions stop import. No LTspice process runs. |
| KiCad | [S-expression netlist](../revc/examples/filter.net) or [XML netlist](../revc/examples/filter.xml). | Export a netlist from the schematic editor first. Native hierarchical schematic or layout files are outside the parser. |
| CircuitJS | [Simple text drawing](examples/basic-circuitjs.txt) with supported linear parts and coordinates. | Device types and source waveforms outside the parser are rejected. |
| Digital recordings | [VCD example](examples/greeting.vcd), scalar and bounded bus signals, at most 16 expanded lanes, 150,000 changes, unique identifiers. | Retains X and Z. UART assumes non-inverted 8N1 and selected baud. At most 512 frames. No inference of line voltage, bus arbitration or physical timing. |
| Sessions and evidence | [D project](examples/session.json), [survey](examples/before.json), [unlabelled observations](examples/anonymous.json), [converted AD2 example](examples/ad2.json) and accepted complex sweep records. | Files have an 8 MB limit, with tighter limits for some payloads. A saved verdict is recomputed. Acquisition identifiers, binding and timestamps enforce consistency. Local records have no trusted hardware signature. |

For a minimal editable circuit use the following text. For this SPICE subset a capacitor defaults to the polarized practice model. The explicit `; nonpolar` metadata accepted on a capacitor line marks a reversible part. Confirm orientation against the actual component.

```text
V1 in 0 1
R1 in out 10k
C1 out 0 100n
```

## How the layers fit

1. [Builder](build.py) combines D modules and reused B/C parsers, planner, evidence and component tester with [the shell](app/window.html). [Project handling](app/sessions.js) reparses originals and re-evaluates observations during restore. User projects are downloaded explicitly. No background cloud copy is maintained.
2. [Drawing](app/draw.js) snaps endpoints to a grid. [Planner](../revc/app/plan.js) assigns strips, makes jumpers for high fan-out and compares net partitions independently of node names. It accounts for reversible ends. [Mini layout](app/mini.js) adapts spacing on a commodity board. [3D projection](app/scene.js) supplies orbit views and picking. Optimization is heuristic and has no field solver or package clearance guarantee.
3. [Linear solver](app/sim.js) uses modified nodal analysis with pivoting, complex frequency solves, and a zero-state backward-Euler transition. It composes short updates by repeated squaring for long intervals. The nominal receiver has 1.8 pF strip stray and 4.7 kΩ into 1 GΩ in parallel with 8 pF, repeated for taps. Ideal E stages have no saturation or supply model. [Signal explorer](app/probes.js) follows node and branch quantities on one timeline. Currents are signed from the first terminal toward the second. Capacitor current is the interval average. No uncontrolled external SPICE simulation is launched.
4. [Design goals](app/experiments.js) parse a small set of phrases with explicit units. Candidate selection uses standard values. [Design checks](app/contract.js) examine low- and high-pass crossings, divider DC, a single-capacitor half-rise or 1 kHz amplitude. Margins are 2, 5, 10 or 20 percent. With at most six varying parts the solver checks tolerance corners. Multiple crossings, insufficient samples or an interval straddling a limit can prevent a decision. Corner sampling cannot certify arbitrary interior extrema.
5. [Observation](app/observe.js), [qualification](app/qualification.js) and [matching](app/match.js) keep the design and evidence separate. Three frames score occupancy. Reported physical ends, pickup observations and compensated pairs of strips form a graph. Identity and polarity need their own support. Inferred labels are proposed only on a unique assignment. Raw surveys use local part references or independently reported ends. Names and planned strip positions cannot supply missing electrical evidence.
6. [Inspection](app/inspect.js) and the reused [evidence engine](../revc/app/evidence.js) compare observations with design expectations. Missing safety and contact evidence takes precedence over functional evidence. A possible bridge stays visible under unknown orientation. An edit makes dependent results stale. A successful repair needs a newer consistent observation, the original failed check and a full functional repeat. A simulation exercise may generate a new observation. An imported observation requires new data.
7. [Passive tester](../revc/app/inplace.js) and [calibration](../revc/app/impedance.js) estimate impedance from measured ratios and independently calibrated standards. The known background admittance is solved with the source removed. The part estimate comes from the remaining admittance. Test uncertainties and background tolerances before assigning R, L or C. Attached in-place sweeps must also identify the observed port, acquisition, surrounding branches and origin. An unqualified estimate cannot close a repair.

## Evaluate the receiver before trusting a trace

`loading` takes a resistance in ohms, a frequency from 1 Hz to 10 kHz, one to three taps and an optional extra capacitance per tap in pF. JSON output separates predicted signal agreement and reference conditions. Physical qualification is always false. The CSV option sweeps the plot from 1 Hz to 10 kHz. The display settings are exploratory. They do not change circuit measurements, saved receiver profiles or assembly permissions.

[Worked comparisons](EXPERIMENTS.md) · [browser model](app/budget.js) · [numerical sweep](checks/margins.py) · [verification](checks/budget.cjs)

## Bridge an analog design to code

The five directives below program a **virtual** controller. Each ADC conversion is quantized to 12 bits over 0–3.3 V. The moving average and two thresholds give separate turn-on and turn-off decisions. Hold and average are sample counts. The parser permits an LED, fan or servo. The exported [Arduino-style sketch](examples/replay-light.ino) replays samples and writes serial text. It has no hardware pin mapping. The [host comparison](checks/sketch.cjs) tests the logic independently of an Arduino board support package.

```text
average 4
above 0.85
below 0.65
hold 2
output led
```

[Feedback lab](app/systems.js) advances the plant using the previous gate, advances actuator position with a first-order lag, derives sensor voltage, updates the circuit, then samples the ADC for the next gate. The fan, tank and shade use 720 samples at 0.25, 0.20 and 0.10 seconds respectively. Demand changes twice during each run. A stuck actuator, lost reading and a negative 15% span bias are separate perturbations. The controller search compares the current program and up to 15 threshold pairs on the chosen condition. Its cost includes time over the goal, peak excess, clipping, transitions and duty. This is a teaching model with chosen coefficients. The result is neither a universal optimum nor a machine controller.

## Recorded equipment and one-way station

The [receiver](receiver.py) integrates the inherited [WaveForms input adapter](../revb/capture.py) and [Kelvin reducer](../revc/kelvin.py). Rev D CLI conversion reads existing records and creates a **new** output. The exercised adapter is a simulated WaveForms device. The [JavaScript preflight](receiver.cjs) and the app check the station binding, lead evidence, loaded prediction, range, pair, chronology, calibration and timing. AD2 acquisition in the test flows has two simultaneous lanes per block. A complete experiment is sequential. Keep electrical outputs locked and all physical equipment disconnected.

```sh
work=$(mktemp -d)
python3 -B -m revd.receiver revd/data/sdk-inspection.json revd/data/sdk-raw.json "$work/record.json"
node revd/cli.cjs inspect "$work/record.json"
python3 -B -m revd.station "$work/stream.json"
```

During the last command, find **Station monitor** and choose **Follow station file** if the browser supports a file handle. The synthetic writer owns a new file for 465 updates spaced by 100 ms sleeps. Disk and scheduling delays add to the nominal 46.5 s. It writes an initial poor contact, a pending edit with no data, then an independent revision. A repeated packet cannot change in place. An observation expires after 750 ms. If the reader was delayed, the monitor clears the view and checks for a fresh packet before dropping the file. Only a newer sequence from the same writer can restore a hidden reading. An expired packet, changed stream or conflicting survey closes the link. A new board revision clears the previous result immediately. Updates are local and read-only to the app. **Open snapshot** explicitly imports a copy into the project. Use the three demo steps if [file picking](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) is unavailable.

[Guide firmware](firmware/main.py) is separate from [the transaction model](firmware/matrix.py). The web link waits for a BG4 LIGHTS heartbeat. It can send only CUE and DARK. The first coordinate is primary and up to three additional sites may blink. A missing acknowledgment cancels the link. The firmware drops partial frames after 220 ms, expires a cue at 900 ms, blanks between intersections and holds the independent request low. All electrical and optical behavior needs physical validation. [Hardware and calibration details](hardware/BUILD.md).

## Rebuild and diagnose regressions

```sh
python3 -B revd/build.py
sh revd/check.sh --quick
sh revd/check.sh
sh revd/check.sh --legacy
```

Use **one** verification mode appropriate to the change. Quick rebuilds the app, verifies existing copper and regrades frozen inputs, then exercises the main workflows. It requires a matching frozen app and trial bundle. For a changed bundle run the full suite. It also routes the five boards and generates CAM. It recreates the synthetic challenge, freezes decisions before grading, checks numerical convergence, tests generated sketches and renders the screen matrix. The legacy option includes the earlier suites in an isolated copy. It controls the clock of one inherited serial mock. See the [results](REPORT.md).

Run `node revd/checks/firmware-loop.cjs` to send commands from the packaged browser client through an emulated serial port to the actual MicroPython entry point on simulated pins. This requires Python and Node only.

Run `node revd/checks/station-live.cjs` for a separate wall-clock exercise of the Python writer and JavaScript reader. The test uses a real temporary file and a simulated browser picker. A long scheduling pause can force a safe timeout. This timing-sensitive exercise runs separately from the deterministic station checks.

To investigate one surface, use `node revd/checks/screens.cjs "$work/screens"` in a fresh temporary output directory. The SVGs cover desktop and narrow views. Run `python3 -B revd/checks/contrast.py "$work/screens"` on those renders for a limited text-color regression check. The separate [mount check](checks/mount.cjs) exercises app events in a test DOM. For an additional LTspice fixture, `node revd/checks/workflow.cjs /path/to/reference.asc` expects the specific 1 kΩ AC example described in the [reference notes](REFERENCES.md). For arbitrary designs use `cli.cjs check`.

For a new model, add explicit import tests, unit and model bounds, terminal ordering, polarity, simulator behavior, placement equivalence, contact ambiguity, stale-record and negative examples. Keep it simulation-only unless an independent receiver, hardware and safety case cover the new mode.
