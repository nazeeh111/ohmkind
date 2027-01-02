# BenchGuide from the command line

Run these commands from the project root with Node.js 22 or newer. The CLI uses
[the designer API](api.cjs) and the local `docs/index.html` build. It needs no
package install, account or instrument. It simulates a design or checks a local
record supplied by you. It never commands a device.
An exported draft gives no manufacturing or power approval.

## Replay a before and after SDK pair

Run this from the repository root with Python 3 and Node.js. It uses the stored inspection and raw sample blocks on each side of a repair. No SDK installation, hardware access or network service is needed for this replay.

```sh
python3 -B studio/recheck.py \
  --before reve/data/before-inspection.json reve/data/before-sdk.json \
  --after reve/data/after-inspection.json reve/data/after-sdk.json \
  --save filter-recheck.json --report response.html
```

Choose **Open file** in the app and select `filter-recheck.json`. Inspect **History**, **Inspect** and **Signals**. Keep this file local if it contains private measurements. Supply a new path for each save. Open `response.html` in a browser or print it. It contains no scripts, remote fonts, input names, netlists, file paths, instrument serials or device identifiers. It does contain measurement values and revision numbers. The chart shows 12 samples and the later model band. Expand the table for all 60 pairs of output samples. Omit `--save` and `--report` for a read-only run. Add `--json` to receive per-block timing, voltage, fitted response, independent checks, reconstructed circuits and source digests. The summary contains local instrument and circuit information.

The included data are two simulated acquisitions at revisions 7 and 8. The first passes DC while the step, gain and phase disagree. The second repeats structure, identity and all four response checks. At 1 ms the output moves from 96.2 mV to 636.8 mV. All 60 step samples are inside the later range. Two channels were sampled together within each block. Ten blocks per revision were acquired in sequence. The two 10 Hz blocks are distinct. The verifier checks each block independently and averages complex ratios. The optional app file contains the converted surveys. Keep the original inspection and SDK files for independent replay.

The command requires a matched fixture and instrument, the same design and output, a later revision, separate correctly ordered blocks and a usable converted survey on each side. It refuses a contact, identity or polarity conflict as a basis for comparing signals. Investigate those faults in the circuit bench first. A successful recheck is a statement about the supplied records only. The recheck exits 0 on acceptance, 1 when the inputs are usable but the repair is unconfirmed, 2 for invalid arguments and 3 on failed validation or file errors.

## Recover the channel order

Use `locate` when one channel is the buffered circuit input but the channel number or the other signal point is unknown. Each file has a shared time column and simultaneous channels. The files need different frequencies and unchanged channel positions. Use a text circuit without a survey. The command requires `--buffered` to acknowledge the receiver model. It does not open hardware.

```sh
d=studio/examples/recheck
node studio/cli.cjs locate --circuit "$d/ladder.cir" --node ear --buffered \
  --wave "$d/probes-10.csv"
node studio/cli.cjs locate --circuit "$d/ladder.cir" --node ear --buffered \
  --wave "$d/probes-10.csv" --also "$d/probes-3000.csv" --json
```

The first command leaves two locations. The second puts channel 2 at `tap` and channel 1 at `ear` under the modeled assumptions. Use up to five `--also` options. A single waveform file can come from stdin with `-`. The command estimates the tone from the larger swing, then checks both channels at the same frequency. The order of the columns is always preserved.

Add `--readings FILE` to test independent notes across **every** connection, for example `part,C47,220n` on the ladder. Use only one stdin stream. The `jointDiagnosis` object includes a list of compatible part families per channel assignment, and separate `cause` and `assignment` decisions. A null cause can mean nominal, ambiguous, limited or unexplained. Read its own `status`. The `virtualTest` field contains a prospective model experiment only for supported branches. See [the complete example](JOINT.md).

The JSON result contains `possibilities` within nominal tolerances, `unknown` points that failed the receiver or level checks, and `outside` assignments ruled out under the nominal model. `next` suggests another frequency when one separates predicted ratios. `counterexamples` lists concrete changes to a single part that can revive an otherwise excluded assignment. A null value means this additional check was unavailable. An empty list cannot rule out every other explanation.

A successful command means the comparison ran. The top-level `status` applies to the original nominal-only comparison, even when supplied with independent notes. Use `jointDiagnosis.status` when evaluating a possible changed part. `conditional` means a single nominal assignment survives, `ambiguous` means several remain, `limited` means points could not be checked and `unexplained` means no nominal assignment fits. Even a conditional match can point at the wrong branch if the circuit differs from the plan. [See the stress test](DIAGNOSIS.md#when-the-circuit-is-wrong). Recordings never become a wiring observation or verified repair.

## Fit a paired waveform

Use `tone` to report the fundamental ratio of two channels in a [sample file](DIAGNOSIS.md#given-two-waveforms). Omit `--hz` to estimate the frequency. Use `-` in place of the file for stdin. The second command is for simultaneous recordings behind the modeled receivers only.

```sh
node studio/cli.cjs tone --wave pair.csv --hz 100 --json
node studio/cli.cjs isolate --circuit examples/passive.asc --wave pair.csv --point out --buffered --json
```

The first result is the ratio of the recorded channels. The second corrects the reference tap for the modeled input receiver. `--point` names channel 2. It may be an internal node. `--node` selects the circuit output. Both are independent of the channel numbers. A waveform can be combined with `--readings` if the points do not repeat. Only one input can use stdin.

### Compare two waveform files

Try the [practice filter](examples/recheck/ear.cir). The circuit has a 730 mV source, an output named `ear` and an independent reading of capacitor C93. The files are synthetic pairs of buffered channels. The two waveforms were generated separately, with different starting phases. No device or physical board was used.

```sh
d=studio/examples/recheck
node studio/cli.cjs isolate --circuit "$d/ear.cir" \
  --point ear --buffered --hz 67.245 \
  --wave "$d/before.csv" --readings "$d/before.txt" \
  --after-wave "$d/after.csv" --after "$d/after.txt" \
  --out recheck.json
```

The [first recording](examples/recheck/before.csv) and [initial note](examples/recheck/before.txt) isolate R32 under the one-change assumption. The [second recording](examples/recheck/after.csv) and [new checks](examples/recheck/after.txt) are compatible with the intended filter. Open `recheck.json` in BenchGuide to see the comparison. You can leave out `--out` to avoid creating a file. For a negative example, use `before.csv` for both recordings. With just the two recordings and no later DC or part readings the comparison is incomplete.

* `--after-wave` repeats the original point in `--wave`. Each CSV needs both channels on the same time base. The first and second CSVs can be from different times. `--hz` applies to the initial fit. BenchGuide estimates the frequency of the repeat independently and checks drift before fitting at the original frequency. The visual checklist uses the same code. Put supplemental readings in `--after`. A duplicate row is refused.
* `--buffered` states an assumption for both pairs. The command reports the estimated peak input and the drive used in the model. Only compare the normalized outputs if the circuit is linear at both drive levels. The application cannot infer clock synchronization or calibrate the inputs from a CSV.
* `--out` creates a new file with the normalized netlist and unverified readings. Compatible, failed and incomplete comparisons can all be saved. An existing file cannot be overwritten. This option is separate from `--json`, which prints the analytical report, including the two fitted pairs. Keep the original recordings if you need to inspect the samples again.

## Pick a measurement from an incomplete diagnosis

The small filter in this checkout makes a useful test. Run these commands in a shell with `printf` support, or save one reading per line and replace `--readings -` with `--readings path/to/readings.csv`.

```sh
printf 'ac,out,100,-6,-58\n' | node studio/cli.cjs isolate --circuit examples/passive.asc --readings -
printf 'ac,out,100,-6,-58\npart,R1,10k\n' | node studio/cli.cjs isolate --circuit examples/passive.asc --readings - --challenge C1 --json
```

The first observation fits both a changed resistor and a changed capacitor. The independent resistance in the second command leaves C1 as the single possible changed part. The optional `--challenge C1` search looks for the same response with a different physical explanation. The extra path for this example is a capacitor in parallel.

* Choose the output with `--node NET`. Exclude a point with `--skip net/out` or an unavailable value with `--skip part/C1`. Repeat the option for additional points.
* Omit `--readings` when opening a bench record with a qualified timed capture. `--use-sweeps` requests only independently qualified impedance records from that same revision. A recording with simulated values or markings alone cannot supply a sweep.
* In JSON, inspect `status` for `isolated`, `ambiguous`, `nominal` or `unexplained`. Without `--after`, exit zero means the analysis completed. It does not establish a unique diagnosis. `candidates` includes a null reference when ordinary tolerance remains possible. `next` carries the suggested point and predicted bands. The alternative result can be null if no fixed-neighbor example was found.
* A complex value is a pair containing its real and imaginary parts. `next.bands` contains outer disks described by their center `at` and `radius`, in volts or component units. Times and sample timing must come from the current record. [Reading format and limits](DIAGNOSIS.md).

### Look for a second changed value

Use this on saved measurements from the same editable plan. The [netlist](examples/recheck/ladder.cir) and [eight readings](examples/recheck/ladder.txt) reproduce trial 31. They use simulated data.

```sh
d=studio/examples/recheck
node studio/cli.cjs isolate --circuit "$d/ladder.cir" --node ear \
  --readings "$d/ladder.txt" --two-parts --out second.json --json
```

Open `second.json` with **Open file**. The reader reruns both analyses. It restores the requested pair, signal and simulated replacement choice where they still apply, ignoring the saved outcomes. No original sample files are embedded.

For an open-ended comparison, start with one line from the same case. Use a fresh output path. The CLI refuses to overwrite existing files.

```sh
sed -n '2p' "$d/ladder.txt" | node studio/cli.cjs isolate \
  --circuit "$d/ladder.cir" --node ear --readings - --two-parts --out plan.json --json
```

With more than two explanations, open `plan.json` to see the interactive bands. `twoParts.plan.names` lists the rows. Each entry in `steps` has its `ranges` in that order, `apart` as zero-based index pairs and `worst` as the maximum number of overlapping ranges. `separated` counts distinct pairs across both checks. Recompute after each new observation.

* When the receiver cannot support a reading, `status` is `review`. Inspect `review.line`, `review.point`, `review.why` and `review.detail`. The original notes remain available. The reader withholds the single-change candidates and next check.
* Otherwise, `status` and `candidates` retain the one-change result. `twoParts.examples` contains concrete alternatives, one per pair at most. Each example uses SI units. Review `comparison` for a point and two disjoint predicted intervals, `aim` and `other`. Signal levels are in volts, capacitor values in farads, inductors in henries and resistors in ohms. `null` means no qualifying comparison was found.
* `twoParts.conflict.lines` identifies a conflicting subset for one changed value. `revisit` identifies rows whose removal individually restores at least one possibility. Blank lines do not count. Nothing is removed from your project.
* Use `--skip part/C47` or `--skip net/link` to request other available points in the report. A saved project always reassesses availability. Use `--two-parts` on one group of unverified notes. It cannot be combined with `--after`, `--after-wave`, a recorded inspection or the sweep option.
* A zero process exit here means the example search completed. If `twoParts.normalAllowed` is true, a circuit within tolerance still fits. `neighbors` records any value inside both the normal tolerance and an independent reading interval that excluded the exact marking. The same neighbor value is used across the example. An empty set does not rule out a second changed part. Do not authorize a repair or power based on this search.

### Compare two sets of notes

Use the [worked example](DIAGNOSIS.md#compare-your-repair-notes) to create `before.txt` and `after.txt`. For this calculation, files contain one measurement per line.

```sh
node studio/cli.cjs isolate --circuit examples/passive.asc --readings before.txt --after after.txt --json
```

`status` and `next` describe the initial search. `comparison.verdict` describes the later readings. With `--after`, the command returns zero only for `compatible`. The other outcomes are `partial`, `outside`, `loading` and `unclear`, with exit 1. Use up to 32 initial rows and 34 later rows, each text file up to 4,096 bytes. These results cannot serve as observation or repair evidence.

## Find a pulse the device should ignore

```sh
node studio/cli.cjs pulse --duration-ms 150 --input A
node studio/cli.cjs pulse --duration-ms 150 --expect-off --json
node studio/cli.cjs pulse --preset door --duration-ms 510 --out door-pulse.csv
```

The first command explores a short moisture change. In the default plant design, it leaves the nominal flag command off. Eight of the sixteen tested tolerance combinations send an on command. With `--expect-off`, the second command exits **1** because one or more tested settings turned on. The report includes a 160 ms wait as a preview, with the result of testing it at all 17 settings. No edit is applied. The original recording may have a different timing goal.

Choose `--input A` or `--input B` on a two-input project. Supply a length of 10 through 3000 ms in 10 ms steps. Omitting the length uses the design’s short-pulse setting. Time offsets in the report are relative to the sensor change, 100 ms into the test. A null first command means there was no trigger in the four-second simulation. The shortest length is a search at the design values. The tolerance count uses the chosen duration.

`--out` saves the requested input CSV, including a zero-valued `want` column only when you request `--expect-off`. It can save the stimulus of a failed test so you can reproduce it. Open it on a design with the same sensors. Saving this trace leaves the source project and its tests untouched.

## Compare layouts before placing leads

```sh
node studio/cli.cjs layout --circuit examples/passive.asc --min-mm 10.16
node studio/cli.cjs layout --circuit examples/passive.asc --min-mm 10.16 --pick 1 --out compact.json
node studio/cli.cjs bench --circuit compact.json --practice --json
node studio/cli.cjs layout --circuit examples/multistage.cir --board mini --json
```

The first command compares alternatives and the second saves option 1 as a new editable bench. **Open file** in the app reads the same JSON. No observation is carried into a new layout. The third command fills the suggestions and generates a separate simulated inspection in memory.

Option 0 is the current plan. Other options depend on the circuit, placed leads and spacing. Use the same arguments when choosing by index. `--min-mm` restricts the shortest resistor span to at least 7.62, 10.16 or 12.7 mm. The default of 0 applies no minimum. The current plan remains listed if below the minimum, but cannot be exported with that limit. A null set of probes means that no suitable trio was found or the circuit does not support this study.

Start with an uninspected plan that still has loose leads. A board change needs a completely empty layout. The guide uses 5.08 mm between strips. The mini board uses 2.54 mm. The search can preserve the intended nets and still miss a mechanical obstruction. These are geometric suggestions only. Keep power, sources and probes disconnected.

## Explain one moment

```sh
node studio/cli.cjs explain --at-ms 970
node studio/cli.cjs explain --at-ms 2220 --json
node studio/cli.cjs explain --signal revf/examples/fern-sensors.csv --at-ms 810
```

Use `--project FILE` or `--preset ID` to switch the design. Supply an optional
input CSV with `--signal FILE`. Choose an exact sample from 10 through 4000 ms
in steps of 10. Omitting the time selects the project's current sample.
The JSON contains both sides of each filter, switching thresholds, the rule,
timer and output. The optional `delayOnly` field describes a search with fixed
parts. It lists every remaining mismatch at the selected delay. Without a
goal this field is null. Success means an explanation was available, including
at samples where the desired state differs. The command never applies an edit.

## Reproduce the Fern friend example

Inspect the proposed timing repair before accepting it. The starting revision
misses 9 of 400 samples. The first difference occurs at 970 ms. Preview keeps
the current revision and shows the proposed resistor values and hold time.

```sh
node studio/cli.cjs preview --command 'match timing'
node studio/cli.cjs check --command 'R1 13k and R2 15k and wait 180 ms' --apply --json
```

The second command checks the changed design in memory. It should report
revision 2 and zero goal mismatches. In JSON, inspect `review.study` for the
425 shifted input cases and `review.named` for any saved test requirements. To save and reopen the fitted design,
choose new paths for the design and draft.

```sh
node studio/cli.cjs preview --command 'match timing' --apply --out fern-fixed.json
node studio/cli.cjs check --project fern-fixed.json
node studio/cli.cjs package --project fern-fixed.json --out fern-draft.zip --json
```

The JSON save opens in the designer. It carries no review verdict. The ZIP
includes a fresh simulation review and a resumable `design.json`. Open the
archive only after a successful exit. Inspect its notes and signals before sharing.

## Go from an LTspice plan to a checked record

Read the connection plan first. A successful plan has no observed circuit yet.
The second command places the remaining pins in simulation, checks the
connections and estimates C1 from a simulated, calibrated sweep.

```sh
node studio/cli.cjs bench --circuit examples/passive.asc
node studio/cli.cjs bench --circuit examples/passive.asc --practice --meter C1 --json
node studio/cli.cjs bench --circuit examples/multistage.cir --practice --meter R2
```

The last command intentionally exits 1. The other branches make R2 ambiguous.
An active stage also blocks a passive measurement. The CLI never generates
a sweep for a supplied recording. Choose `--node NAME` to select the output
of a text circuit. An LTspice file may be UTF-8, a Unicode file with a byte
order mark or a Windows-1252 drawing. Other supported text formats use UTF-8
or a Unicode byte order mark.

Replay two supplied converted surveys in order.

```sh
node studio/cli.cjs bench --circuit reve/examples/before.json --survey reve/examples/after.json --json
```

The starting record has a response failure. The second record must match
the circuit, output, fixture and origin and advance the revision. The supplied
pair is simulated. Inspect `recheck`, `observed.checks`, `observed.analysis` and
`observed.netlist`. A missing netlist means the evidence was insufficient.
A standalone healthy record cannot prove a repair without an earlier failure.

`bench` reads files of up to 8,000,000 bytes each. It accepts up to 23
follow-up surveys. Keep snapshots separate from `--practice`. The command
does not write files. It never reads a raw oscilloscope file as a converted
survey. See the [WaveForms conversion path](../revd/DEVELOPER.md) for context.

## Compare a substitution

```sh
node studio/cli.cjs bench --circuit examples/passive.asc --vary R1 --value 22k
node studio/cli.cjs bench --circuit examples/passive.asc --vary R1 --target 0.35 --json
```

The first command predicts the response to a 22 kΩ resistor. The second
chooses from nearby standard values for 0.35 V at 1 ms. `comparison` contains
the before and after model traces and the receiver load. `comparison.search`
records the finalists, tolerance sample ranges and largest errors in volts.

`comparison.separation` reports whether an existing sample could separate the
two modeled values. Its `selected` field includes a zero-based index, time in
seconds or frequency in hertz where relevant, both ranges and their gap.
The `reading` field stays empty without a compatible current record for that
output. The `reason` field explains when the program withholds a selection.
[Selection rule and checks](RESEARCH.md#choosing-an-informative-sample)

The output of the original circuit remains selected. `--node` can select
a different output of a text circuit.

A prediction can accompany a failed recorded repair. The original failure
still determines the exit code. The prediction never edits observation files,
drives an instrument or constitutes a new inspection. [See the model
limits](README.md#what-if-you-changed-one-part).

## Read a digital recording

```sh
node studio/cli.cjs logic --capture revd/examples/greeting.vcd --channel 1
node studio/cli.cjs logic --capture revd/examples/greeting.vcd --channel 2 --reference 3 --json
```

Channels are numbered from 1 in declaration order after expanding vectors.
The first command lists the duration and transition count. The second
intentionally exits 1 because the signals differ. With a reference, a
difference, unknown interval, unknown final state or changes overwritten at
the same tick prevent a match. Without a reference, success means the
recording was parsed. Multiply a tick count by `secondsPerTick` to get
seconds. A difference solely at the last sample has zero duration and is
still reported. `simulation` is null because a VCD file cannot authenticate
its origin. No timing offset is applied.

## Bring a project, sensor trace or edits

Each run starts fresh. Select a preset with `--preset ID` or load design,
workspace or editable project JSON with `--project FILE`. The default preset
is `fern`. See `--help` for all IDs. A separate `--signal FILE` loads a
[sensor CSV](README.md#bring-your-own-data) after the project opens. Both
inputs must be regular UTF-8 files of at most 8,000,000 bytes each.
The editable `fern.json` on its own has no recorded goal, so the review
skips that check. Adding `fern-sensors.csv` restores the nine mismatches.

```sh
printf '%s\n' 'R1 13 kΩ' 'R2 15k and wait 180 ms' |
  node studio/cli.cjs check --project revf/examples/fern.json \
    --signal revf/examples/fern-sensors.csv --stdin --apply --json
```

Pass each Guide edit as a quoted `--command TEXT` or use `--stdin` for one
edit per line. The two forms are exclusive. The CLI accepts up to 16 edits of
240 characters each. Stdin accepts 16,384 UTF-8 bytes and skips blank lines.
For untrusted text, pipe the data directly to stdin. Never interpolate it into
a shell command.

Only requests that produce a design proposal count as edits. Examples include
`Move R1 right`, `Set C1 to 470 nF` and `wait 200 ms`. Questions, navigation
and internal button names cannot serve as edits. Without `--apply`, preview
shows one pending change. With `--apply`, the CLI accepts edits in order on
a temporary copy. A rejected edit stops the run before any output file is
created. A new device or different sensor set can change the available goal
or virtual wiring. Inspect the review before using a draft.

## Use the result in a script

| Command | Result |
| --- | --- |
| `tone` | [Estimate amplitude, gain and phase](#fit-a-paired-waveform) from a time column and two simultaneous voltage columns. |
| `isolate` | [Compare observations](#pick-a-measurement-from-an-incomplete-diagnosis), find [two-part explanations](#look-for-a-second-changed-value) or [recheck two recordings](#compare-two-waveform-files). Optional `--out FILE` saves the circuit and notes. |
| `pulse` | Sensor duration, switching boundary and tolerance replay. Optional CSV. |
| `layout` | Equivalent assembly plans and projected spacing. Optional saved bench JSON. |
| `explain` | One sample, its decision and an optional timing comparison. |
| `preview` | Current design and any proposed changes. Optional `--out FILE` saves the current design. |
| `check` | Fresh review of the applicable simulator checks. |
| `bench` | Circuit plan, available observations, optional component check, substitution comparison and repair history. |
| `logic` | Digital event counts, differences, unknown intervals and time base. |
| `package` | Same review, followed by a draft ZIP only if it passes. |

`--out` uses exclusive creation. Existing paths, including dangling symlinks,
are refused. The CLI creates no parent directories or default files. Without
`--out`, package sends only ZIP bytes to piped stdout. A terminal or
`--json` requires an explicit ZIP destination. Shell redirection can truncate
an existing file before the CLI starts. Prefer `--out` for files.

With `--json`, completed operations print one JSON object to stdout, including
failed reviews. `ok` indicates success of the requested operation. A successful
preview makes no claim about passing review. `design` describes the active
revision. `edits` includes each proposed design and whether it was accepted.
`goal` is null without a desired trace. A review row with `passed: null`
means that check was skipped. `artifact` gives the saved byte count and SHA-256
digest, when present. The design report omits local paths and
timestamps. Bench results use SI units, decibels and degrees. A null analysis
means the timed comparison was unavailable. The flags `physical` and
`hardwareVerified` never authorize hardware. Usage, input and I/O errors return a JSON object with `ok: false`,
`status` and `error` on stderr.

| Exit | Meaning |
| --- | --- |
| 0 | Requested operation succeeded |
| 1 | Review failure, unmet pulse goal, no layout meeting the minimum, incomplete evidence, an ambiguous requested part measurement or a follow-up outside the comparison requirements |
| 2 | Invalid options or missing consent to apply an edit |
| 3 | Rejected input or edit |
| 4 | File or output error, including an existing destination |
| 70 | Unexpected simulator error |

Run `node studio/checks/cli.cjs` to check real imports, edit order, review
failures, save and reopen, ZIP parity with the designer and output protection.
