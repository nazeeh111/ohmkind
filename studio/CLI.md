# BenchGuide from the command line

Run these commands from the project root with Node.js 22 or newer. The CLI uses
[the designer API](api.cjs) and the local `docs/index.html` build. It needs no
package install, account or instrument. It simulates a design or checks a local
record supplied by you. It never commands a device.
An exported draft gives no manufacturing or power approval.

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
digest, or null when nothing was saved. The design report omits local paths and
timestamps. Bench results use SI units, decibels and degrees. A null analysis
means the timed comparison was unavailable. The flags `physical` and
`hardwareVerified` never authorize hardware. Usage, input and I/O errors return a JSON object with `ok: false`,
`status` and `error` on stderr.

| Exit | Meaning |
| --- | --- |
| 0 | Requested operation succeeded |
| 1 | Review found a failure, incomplete evidence or an ambiguous requested reading |
| 2 | Invalid options or missing consent to apply an edit |
| 3 | Rejected input or edit |
| 4 | File or output error, including an existing destination |
| 70 | Unexpected simulator error |

Run `node studio/checks/cli.cjs` to check real imports, edit order, review
failures, save and reopen, ZIP parity with the designer and output protection.
