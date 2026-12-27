# Work on Ohmkind

Run these commands at the root of the Git clone or inside the extracted BenchGuide folder. The HTML files have no external dependencies. The checks require a recent Node.js, Python 3 and a C++17 compiler. The local run used Node 24. KiCad 10 is optional for native CAD reproduction. Native typography, film rasterization and image encoding use macOS tools. No test command below opens a serial device, instrument or camera.

## Start with an untouched package

```sh
python3 -B revf/verify.py
sh revf/check.sh smoke
```

The verifier checks the file manifest in the distributed ZIP. In a working tree without that manifest, it checks issued inputs, prior receipts and release evidence. A changed working tree is expected to differ from a release. Save the original files before regenerating them.

```sh
python3 -B revf/build.py
work="$(mktemp -d)"
sh revf/check.sh app --views "$work/run"
sh revf/check.sh all
```

- `smoke` uses the installed HTML and local controls. It touches no stored examples.
- `app` rebuilds the two app pages and exercises the simulator, project and bench workflows, controls, independent references, layout, controller, design files and tour. The optional `--views` output must be new or empty. Its `views` subdirectory contains desktop and phone SVGs. Its `suite` folder contains the 11 review ZIPs.
- `all` adds the earlier Studio and learning regressions, including the label-separated diagnostic evaluation in a scratch copy. The previous release HTML files stay untouched. The older hardware, calibration, firmware and optical checks can be run separately following [the E developer guide](../reve/DEVELOPER.md) and [D guide](../revd/DEVELOPER.md).
- `--record` replaces generated examples and results in a working copy. Retain the previous evidence before using it. An unmodified copy of the issued program can replay the tests without this flag. `--native` additionally runs KiCad. The default verifies the 99 exported input files against the saved native reports.
- `python3 -B revf/checks/previews.py "$work/run/views" --destination "$work/previews"` produces native bitmaps and runs Core Text checks on macOS. This requires Swift, AppKit and the system fonts. Portable XML checks use the JavaScript and Python suites.

## Create downloadable kits

Run the following from a clean clone with an empty destination name. The command verifies the installed application and builds both ZIPs with fixed paths and timestamps. Only files in the current Git commit can enter the packages. The test option also extracts the starter, opens every example and replays both sides of the repairs. The full archive includes a per-file digest list.

```sh
python3 -B revf/distribute.py --test ../ohmkind-downloads
(cd ../ohmkind-downloads && shasum -a 256 -c SHA256SUMS.txt)
```

To rebuild just the three simulated repair projects and compare them with the shipping copies, run `node revf/receiver/projects.cjs`. Pass a new folder name to write the results there. Run `python3 -B revf/receiver/sequence.py` for the full three-branch file replay. See the [independent simulator notes](receiver/README.md#two-repairs-on-one-board).

## Local command line

```sh
node revf/ohm.cjs list
node revf/ohm.cjs new 'Start the fan when it gets warm or I press a button.'
node revf/ohm.cjs check fern
node revf/ohm.cjs simulate fern revf/examples/fern-sensors.csv > "$work/signals.csv"
node revf/ohm.cjs fit fern revf/examples/fern-sensors.csv
node revf/ohm.cjs compare fern revf/examples/fern-change.json
node revf/ohm.cjs circuit fern examples/passive.asc A
node revf/ohm.cjs export fern "$work/fern.zip"
```

A project can be a starter ID, a local device JSON file or a single input stream specified by `-`. The CLI sends results to standard output and errors to standard error. Export uses a new file. Other readable outputs include `brief`, `parts`, `code`, `paper` and `svg`. Review the [CLI tests](checks/tools.cjs) for failure cases.

## Tune a sensor recording

The `fit` command changes only the timer. The `tune` command also considers one resistor per input. It keeps component capacitances, logic, thresholds and requirements fixed. Give it a starter ID or design JSON and a CSV with the `want` column. The report lists the interval of feasible waits for each resistor choice. A proposal requires agreement on every requested sample at every tested corner, followed by the ordinary functional suite. Infeasible inputs and designs that already meet the targets produce no proposed change.

```sh
work="$(mktemp -d)"
node revf/ohm.cjs tune fern revf/examples/fern-sensors.csv > "$work/search.json"
node revf/ohm.cjs tune fern revf/examples/fern-sensors.csv shelf > "$work/timing.json"
node revf/ohm.cjs tune fern revf/examples/fern-sensors.csv proposal > "$work/change.json"
node revf/ohm.cjs compare fern "$work/change.json"
python3 -B revf/checks/tune.py
```

The comparison shelf has independent copies of the original inputs with a shared cursor. The proposal is bound to the unedited source revision. Every applied edit invalidates previous tests. The [independent check](checks/tune.py) repeats the search with a two-state matrix exponential and a set of admissible timer values, compiles the controller, and replays the comparison set. [Test plan](TUNING-PLAN.md) · [Machine-readable results](data/timing.json)

## Check the integrated lessons

The [guided exercises](app/guide.js) use nine fixed fragment names. The fragment is read once on startup. It never supplies code, commands, paths or circuit data. Links in the lab book and in the studio open a separate tab. The guide starts a clean example and calls the same handlers as the corresponding switches, hole targets, instrument selectors and repair controls. Progress is transient. A free edit ends the scripted path so replay cannot replace a user edit.

The [exercise replay](checks/guides.cjs) checks physical-model state, stored readings and timestamps at every step. The [mount test](checks/guide-mount.cjs) runs the offline HTML in the project's DOM fixture, including fragment entry, direct placement, resize, keyboard exit and a file drop. It checks target and isolation attributes on links. Browser tab behavior, assistive technology and actual input devices need a separate test.

```sh
node revf/checks/guides.cjs
node revf/checks/guide-mount.cjs
python3 -B revf/study/replay.py
```

The [first program](study/start.json) was locked before this guided interface existed. `compose(frozen=True)` rebuilds those exact bytes. The grader checks that digest for the issued first run. The current app must pass a separate [comparison](study/replay.json) with the same observation bytes. The comparison skips only elapsed milliseconds in the first decisions.

## Check the repair worksheet

The read-only [report](../Ohmkind-Trace.html) loads no remote assets. The builder combines the fixed simulated SDK records with the checked ngspice sweep. The browser receives only numeric rows and a hash-bound script. The source measurements are independent of the student's answers.

```sh
python3 -B revf/receiver/readback.py
node revf/receiver/trace.cjs
node revf/checks/trace.cjs
```

These commands audit existing outputs. To produce a separate version, pass a new destination ending in `.html` to the builder and the worksheet test. For a new numerical run, follow the [external simulator instructions](receiver/README.md#external-simulator-check). Analysis of arbitrary SPICE text in a native simulator is outside this interface.

## Compare two runs

The comparison uses the simulated device clock. The supplied time is the last unchanged sample. A 100 ms change after 520 ms replaces ten inputs ending at 530 through 620 ms. Each run integrates from the same initial condition. The search is exhaustive in 10 ms increments within the remaining time, only at nominal part values. It reuses the unchanged channel's independent gates and recomputes the changed lane. [Full model](app/experiment.js) · [View and interaction](app/compare-view.js) · [Independent calculation](checks/experiment.py).

```sh
node revf/ohm.cjs experiment fern switch-a 520 B low 100
node revf/ohm.cjs experiment fern switch-a 520 B low 0
node revf/ohm.cjs pair fern switch-a 520 B low 100
node revf/ohm.cjs receiver hidden 10000
```

The first command reports the changed input, rule and output times. In the second, zero means to search for the shortest duration. The third prints a two-project JSON shelf for Open. The final command gives signed phase and gain errors from the three-case receiver study at one tone. It never calls a device. For a larger design study, use [the schematic, CAM, input model and scripts](receiver/README.md). Older D calibration files cannot qualify the proposed board.

The project shelf continues to read older records. A new manually primed trace that first changes before 500 ms carries an explicit `early: true` tag. Times must still advance on valid samples. The pair writer recomputes every sample of both exported runs before returning any data. Shelf files include the actual input streams. Review them before sharing.

The separate [label-separated study](study/README.md) records a one-time first evaluation, with subsequent reproducible replay commands. The regular regression suite keeps the earlier benchmarks and verifies the additional comparison and receiver behaviors.

## Seven predictions

Run `node revf/labbook.cjs` to compare the standalone lab book with the simulation. Give a new HTML destination to create a separate copy. The questions use native controls, rendered scenes and data from the two simulated acquisitions. Keep the file beside the studio and introduction for their two links to work.

## State and simulation contracts

[build.py](build.py) starts from a checked digest of the issued E application. Each integration point must be unique. The source files in [app](app) and the five artwork manifests, together with the [checked receiver geometry](receiver/draft/lead/design.json), produce both start pages. [index.cjs](index.cjs) reads the bundled program locally for tests and the CLI. Only run trusted application builds. User data enters as JSON, circuit text or numeric CSV.

- A [project](examples/fern.json) stores the revision, device, pattern, earlier designs and note. Reopening requires fresh tests. A [shelf](examples/paused-shelf.json) also stores input sequences, clock position, selected channel, which view was open and the proposed and populated holes of the virtual practice circuits. See [session.js](app/session.js). It accepts one to nine records and reconstructs each from input data. The name of a local CSV file is omitted. Notes and the CSV contents are present, so review the file before sharing. An identical shelf can be reopened in a fresh session. Mixing a full shelf into an existing one requires room.
- [signal.js](app/signal.js) integrates a two-state linear RC model for each held voltage. The virtual samples are taken at the end of each 10 ms interval. Quantization uses 0 through 4095. The release threshold is separated from the trigger by four percentage points of full scale. The delay starts at the first qualifying sample. [verify_engine.py](checks/verify_engine.py) uses a different matrix calculation and compiles the generated controller for the host.
- For two sensors, the [CSV example](examples/fern-sensors.csv) uses `time_ms,A_V,B_V,want`. The optional last field is the desired output bit. For one input omit `B_V`. Provide 2–400 increasing times in multiples of 10 ms, starting at 10 and ending no later than 4000. Input levels must be decimal numbers in [0,1] V. The last supplied level is held between samples. The **current signal trace** CSV has additional observations and a different header.
- [teach.js](app/teach.js) retains incomplete answers and exhaustively tests candidate directions and logic. It chooses the unanswered case maximizing the product of the on and off group sizes. It requires a complete, consistent set before the comparison. [mechanics.js](app/mechanics.js) supplies illustrative flag and motor movement after each decision. These poses cannot change the decision or the test result.
- [review.js](app/review.js) and [work.js](app/work.js) keep a proposal bound to its base project, revision and permitted changes. [Example brief](examples/fern-brief.json) · [Proposed edit](examples/fern-change.json) · [Local comparison](examples/fern-change-review.json). The comparison is recomputed and the person must accept the edit. Test goals, executable commands and bench results are outside the proposal contract.

## Tools for an assistant

`node revf/ohm.cjs tools` prints the local function schemas. `node revf/mcp.cjs` runs a stdio server using MCP 2025-11-25. The seven calls are `ohmkind_catalog`, `ohmkind_draft`, `ohmkind_test`, `ohmkind_compare`, `ohmkind_fit`, `ohmkind_experiment` and `ohmkind_receiver`. They take bounded data and return suggestions or calculations. No secret, remote service, device connection or account is required. The [test transcript](data/tools.json) comes from local clients. No particular hosted model has been tested.

## Bench records

Run `node revf/checks/history.cjs` for a file-based regression with [three independent inputs](data/inspection-history.json). The original failure determines the recheck. The adjacent inspections determine the visual comparison. The action handler blocks use of a sample in a pending user session. `node revf/checks/guide-mount.cjs` also checks the `#case-01` route through the mounted control handlers in a DOM fixture. The exported history documents observations. It cannot authenticate hardware or authorize power.

```sh
python3 -B reve/checks/sdk_pair.py
python3 -B -m reve.receive \
  --pair reve/data/before-inspection.json reve/data/before-sdk.json \
  --pair reve/data/after-inspection.json reve/data/after-sdk.json \
  --out "$work/paired.json"
node reve/cli.cjs inspect "$work/paired.json"
```

This runs finite-block WaveForms acquisition code with a test double. The [record converter](../reve/receive.py) checks the acquisition and independently supplied inspection against each other. The [firmware and hardware studies](../revd/hardware/BUILD.md) remain unqualified. Loading a file never authorizes measurement. [records.js](app/records.js) keeps built-in and user observations separate and hides stale results. [probe.py](checks/probe.py) is an offline synthetic comparison, independent of the D receiver calibration and the RLC path.

## Native design readback

```sh
python3 -B revf/checks/geometry.py "$work/run/suite"
python3 -B revf/checks/kicad.py "$work/run/suite" "$work/native"
```

The native checker finds `kicad-cli` on the path or through the local Stack+ media tool. It creates private settings and does not modify the source ZIPs. For each card, inspect `input-card.kicad_pro` alongside the schematic, PCB, local symbols, footprints and library tables. Keep the project directory together. [card.py](checks/card.py) separately reads the generated manufacturing subset, placement, footprint clearances and component connectivity. The native check covers the KiCad files. The custom CAM still requires external review.

## Print the two-page guide

Run `python3 -B revf/brand/reference.py ../proof` in a release clone. This optional publishing tool uses Node.js, ReportLab, pypdf, Poppler and the system Arial and Courier New fonts on macOS. It checks the sensor trace, timing, contact readings and paired step data against the application before rendering. The new folder contains the PDF, extracted text and two rendered pages. Embedded object names and font information can differ between exports.

## Recreate visual assets

The release includes the images. Ordinary development only needs `build.py`. To regenerate the originals in a disposable copy, start with an empty `revf/assets`, keeping the original images elsewhere. Run the following with a writable scratch directory. A full render is computationally expensive. Output from a different compiler or JPEG encoder may differ. Rebuild and revalidate derived products after artwork changes.

```sh
python3 -B revf/scene/render.py "$work/base" --keep
python3 -B revf/scene/variants/produce.py "$work/poses" --keep
python3 -B revf/scene/variants/position.py "$work/positions" --keep
python3 -B revf/scene/variants/inbetween.py "$work/smooth" --keep
python3 -B revf/scene/variants/coast.py "$work/coast" --keep
python3 -B revf/build.py
```

The C++ scene uses a shared camera, original solid geometry and consistent light samples. [Artwork receipts](assets) bind the geometry and individual JPEGs. The fern, rotor, flag and input tiles are rendered in 3D. JavaScript selects the corresponding pose and adds the live readings.

The silent tour has its own six-scene timeline. Recreate it in fresh storage with enough room for roughly 1.5 GB of pixels. The player and animation can be created independently of the installed versions.

```sh
node revf/brand/film.cjs "$work/story"
swiftc revf/brand/raster.swift -o "$work/raster"
"$work/raster" render "$work/story"
python3 -B revf/brand/animate.py "$work/story" "$work/tour.png"
"$work/raster" verify "$work/story" "$work/tour.png"
python3 -B revf/brand/package_tour.py "$work/tour.png" "$work/story/ohmkind.srt" "$work/tour.html"
```

The source audit compares every simulation-generated frame and caption with the issued art and reassembles the player from the verified PNG. The player check decodes the frames and exercises timing, reverse seeks, keyboard stepping, chapter jumps and pausing. Browser codecs, hardware timing and display frame pacing are separate concerns.

