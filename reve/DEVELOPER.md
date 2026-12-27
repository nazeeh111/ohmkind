# BenchGuide E · Build, replay and verify

[User guide](README.md) · [Evidence](RESULTS.md) · [Design rationale](RESEARCH.md) · [Rev D reference](../revd/DEVELOPER.md)

Run commands in the extracted BenchGuide directory. Use Node.js 20 or newer, Python 3.10 or newer and a C++17 compiler for the full inherited hardware checks. No package installation is required. Open the HTML directly to use the app. A host that permits loopback can also use `python3 -B app.py 8731` with the [local root](http://127.0.0.1:8731/). The previous application is at [/rev-d](http://127.0.0.1:8731/rev-d).

## Checks

```sh
python3 -B reve/verify.py
sh reve/check.sh smoke
python3 -B reve/build.py
sh reve/check.sh app
sh reve/check.sh all
```

Verify the release before changing files. The smoke suite uses the delivered HTML. The app suite rebuilds it, exercises the mounted handlers, models, files, simulated receiver and screens. The full suite also rebuilds A through D in a temporary copy, then exercises the embedded Studio with the previous regression tests. It can take substantial time. Run `sh reve/check.sh all --record` only in a working copy to refresh generated evidence. Add `--views /path/to/empty-folder` to retain the actual SVG renderings.

[build.py](build.py) checks the Rev D standalone application's hash and the uniqueness of each integration point. It adds the guided modules and two SDK simulations. The offline HTML has a restrictive content security policy and no network dependency. The Node API reads that same trusted bundle, strips the mount call and exposes selected functions. Imported files, controller text and scenarios are data. Do not load a third party's HTML as an application bundle.

## Reproducible experiments

```sh
node reve/cli.cjs labs
node reve/cli.cjs compare lamp
node reve/cli.cjs compare key examples/passive.asc
node reve/cli.cjs goal "Reduce voltage to 0.9 V" --band 5
node reve/cli.cjs goal "Block DC at 1 kHz" --spice
node reve/cli.cjs spares examples/passive.asc C1 "82n, 100n, 120n"
node reve/cli.cjs run reve/examples/night-light.json
node reve/cli.cjs run reve/examples/score-button.json
node reve/cli.cjs open examples/multistage.cir
node reve/cli.cjs inspect reve/examples/before.json reve/examples/after.json
```

Output goes to stdout. Use a new directory when saving it. The app will reopen a workbook or a project. It will not execute arbitrary scenario text from a file.

```sh
out=$(mktemp -d)
node reve/cli.cjs run reve/examples/night-light.json --workbook > "$out/my-lab.json"
node reve/cli.cjs run reve/examples/night-light.json --svg --width 390 > "$out/phone.svg"
node reve/cli.cjs run reve/examples/night-light.json --csv > "$out/timeline.csv"
node reve/cli.cjs inspect reve/examples/before.json reve/examples/after.json --paper > "$out/repair.html"
node reve/cli.cjs inspect reve/examples/before.json reve/examples/after.json --spice > "$out/as-built.cir"
node reve/cli.cjs studio simulate examples/passive.asc --mode db --csv > "$out/gain.csv"
```

A command can successfully report a faulty circuit. Check the finding, the recheck state and the origin. A failed assertion or unsupported operation in an E scenario exits with code 2. The `studio` subcommand delegates to the previous CLI. See [its command reference](../revd/DEVELOPER.md) for additional tools.

### Scenario format

The [night-light recipe](examples/night-light.json) and [score-button recipe](examples/score-button.json) use `BenchGuide-E-scenario-1`. Choose lamp, key, heat or tank. A compatible source string and an output node are optional. Up to 100 steps may give one operation each.

| Operation | Meaning |
| --- | --- |
| `setting` | One offered value. The units are µF for lamp, nF for key, °C for heat and cm for tank. Imported resistance changes the choices. |
| `action` | An available guided action from the bounded list in [cli.cjs](cli.cjs). The runner checks the control exists in the actual rendered state. |
| `seek` | Fraction of the simulation from 0 through 1. |
| `bits` | Sixteen binary input intervals for a lamp or button. |
| `memo` | A note of up to 400 characters while the notebook is open. |
| `expect` | Optional assertions about the resulting event. See the [recorded actions](examples/night-light-events.json). |

A repair exercise has its own simulated board. The event fields `finding` and `verified` refer to this copy. The fields `placed`, `board` and `revision` refer to the learner's separate board. `goals` refers only to the two starter conditions. Custom inputs and personal constraints cannot change this result.

## Receiver files

```sh
out=$(mktemp -d)
python3 -B -m reve.receive \
  --pair reve/data/before-inspection.json reve/data/before-sdk.json \
  --pair reve/data/after-inspection.json reve/data/after-sdk.json \
  --out "$out/paired.json"
node reve/cli.cjs inspect "$out/paired.json"
```

[receive.py](receive.py) accepts one to 24 ordered inspection and waveform record pairs. It uses [the Rev D converter](../revd/receiver.py) and the E import and replay rules. It rejects changed loads, missing calibration, repeated contact or capture IDs, inconsistent acquisition times and mismatched fixture evidence. It reopens the proposed output before creating a **new** file. It does not open hardware or control any source. Open the resulting JSON on **Bench & AD2**. One pair is a historical inspection. A recheck needs a failed revision and a fresh response from the same fixture.

The two sample captures come from [the SDK test double](checks/sdk_pair.py) using the actual finite-block input calls. The paired inputs represent simultaneous channels within each block. Blocks are sequential. The recorded profile applies to a buffered, input-referred measurement. Do not substitute the impedance of a direct scope input. For independent receiver and impedance calibration checks, see [the calibration script](../revd/checks/calibration.py), [receiver tests](../revd/checks/receiver.py) and [high-impedance model](../revd/hi_z.py). These are simulations. The [hardware review](../revd/hardware/BUILD.md) lists missing commissioning work. Keep all electrical actions inhibited.

## Files and trust

E workbooks store lab inputs and placement state. The app rebuilds each circuit and replays the exercise. It discards any supplied score. Read-only Studio projects and exported surveys include a redundant copy of saved acquisition data in E. This detects inconsistent edits to a file, including sample changes with the same capture ID. It provides **no authentication**. A coordinated rewrite can alter both copies. Legacy D data may predate this check. Station identity, measurement provenance, physical qualification and activity on another computer cannot be proved from a JSON file.

Edit history follows the current workspace, including a Studio switch and pending-recheck export. A separately opened historical file in a new session has no knowledge of unrecorded physical edits. A fresh independent survey is required after every real change. The file follower is for user-selected station files, as described in the [station protocol](../revd/DEVELOPER.md). No live station, camera, AD2 or hardware cutoff was tested here.

## Release evidence

The [report builder](checks/report.py) checks the evidence against the HTML checksum. Run `python3 -B reve/checks/report.py` to check the text. After a complete `--record` in a working copy, `python3 -B reve/checks/report.py --write` updates the report for that run. Review the output before distribution. [Design checks](DESIGN.md) link the original views and their hashes.

The app tracks conflicting observations by fixture and revision and also by acquisition ID while it is open. It accepts an identical saved copy. A station heartbeat does not renew a reading. Rejecting a bad file leaves the pending recheck available for a corrected observation. [Regression cases](checks/continuity.cjs) include station snapshots, channel order, conflicting captures and inconsistent whole-scan timing.
