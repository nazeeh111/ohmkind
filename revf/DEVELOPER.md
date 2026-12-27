# Work on Ohmkind

Run these commands inside the BenchGuide folder. The HTML files have no external dependencies. The checks require a recent Node.js, Python 3 and a C++17 compiler. The local run used Node 24. KiCad 10 is optional for native CAD reproduction. Native typography, film rasterization and image encoding use macOS tools. No test command below opens a serial device, instrument or camera.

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

## Five predictions

Run `node revf/labbook.cjs` to compare the standalone lab book with the simulation. Give a new HTML destination to create a separate copy. The questions use native controls, rendered scenes and data from the two simulated acquisitions. Keep the file beside the studio and introduction for their two links to work.

## State and simulation contracts

[build.py](build.py) starts from a checked digest of the issued E application. Each integration point must be unique. The source files in [app](app) and the five artwork manifests produce both start pages. [index.cjs](index.cjs) reads the bundled program locally for tests and the CLI. Only run trusted application builds. User data enters as JSON, circuit text or numeric CSV.

- A [project](examples/fern.json) stores the revision, device, pattern, earlier designs and note. Reopening requires fresh tests. A [shelf](examples/paused-shelf.json) also stores input sequences, clock position, selected channel, which view was open and the proposed and populated holes of the virtual practice circuits. See [session.js](app/session.js). It accepts one to nine records and reconstructs each from input data. The name of a local CSV file is omitted. Notes and the CSV contents are present, so review the file before sharing. An identical shelf can be reopened in a fresh session. Mixing a full shelf into an existing one requires room.
- [signal.js](app/signal.js) integrates a two-state linear RC model for each held voltage. The virtual samples are taken at the end of each 10 ms interval. Quantization uses 0 through 4095. The release threshold is separated from the trigger by four percentage points of full scale. The delay starts at the first qualifying sample. [verify_engine.py](checks/verify_engine.py) uses a different matrix calculation and compiles the generated controller for the host.
- For two sensors, the [CSV example](examples/fern-sensors.csv) uses `time_ms,A_V,B_V,want`. The optional last field is the desired output bit. For one input omit `B_V`. Provide 2–400 increasing times in multiples of 10 ms, starting at 10 and ending no later than 4000. Input levels must be decimal numbers in [0,1] V. The last supplied level is held between samples. The **current signal trace** CSV has additional observations and a different header.
- [teach.js](app/teach.js) retains incomplete answers and exhaustively tests candidate directions and logic. It chooses the unanswered case maximizing the product of the on and off group sizes. It requires a complete, consistent set before the comparison. [mechanics.js](app/mechanics.js) supplies illustrative flag and motor movement after each decision. These poses cannot change the decision or the test result.
- [review.js](app/review.js) and [work.js](app/work.js) keep a proposal bound to its base project, revision and permitted changes. [Example brief](examples/fern-brief.json) · [Proposed edit](examples/fern-change.json) · [Local comparison](examples/fern-change-review.json). The comparison is recomputed and the person must accept the edit. Test goals, executable commands and bench results are outside the proposal contract.

## Tools for an assistant

`node revf/ohm.cjs tools` prints the local function schemas. `node revf/mcp.cjs` runs a stdio server using MCP 2025-11-25. The five calls are `ohmkind_catalog`, `ohmkind_draft`, `ohmkind_test`, `ohmkind_compare` and `ohmkind_fit`. They take bounded data and return suggestions or calculations. No secret, remote service, device connection or account is required. The [test transcript](data/tools.json) comes from local clients. No particular hosted model has been tested.

## Bench records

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

