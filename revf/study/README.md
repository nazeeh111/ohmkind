# A second diagnostic draw

[Plan and cutoffs](PLAN.md) · [Seed, program and plan hashes](start.json) · [Outcomes](first-run/results.json) · [First verdicts](first-run/blind/first.json) · [Run receipt](first-run/blind/receipt.json) · [Attempt history](first-run/scoring/rechecks.json)

This study reuses the family definitions and observation simulator. I changed the design values, loads, physical placements, affected terminals and severity of some faults. The classifier runs on a directory containing only unlabeled inputs. It records the initial predictions and timing before grading. The grader checks the file hashes before opening the answer key. Running it again is a replay.

| Circuit | First decisions | Misses | False alarms | Coverage | Software p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Passive | 32/32 | 0/28 | 0/4 | 100% | 304.4 ms |
| Ideal active | 32/32 | 0/28 | 0/4 | 100% | 283.4 ms |
| Two stages | 32/32 | 0/28 | 0/4 | 100% | 744.0 ms |
| Overall | 96/96 | 0/84 | 0/12 | 100% | 438.8 ms |

All 12 direct supply bridges were flagged. All 12 poor contacts were localized, across four different lead positions. All 12 wrong capacitors passed DC and failed both step and frequency gain. The later simulations cover 96 attempts, including 12 wrong replacements. All 12 wrong replacements failed. All 84 subsequent restorations were accepted after fresh structure, identity and functional checks. These interventions use the known correct design. No person made a repair.

For the 18 controls, a reused optical frame was rejected in each family. Three old captures were marked stale. Twelve uncertain or incomplete observations were indeterminate. No control was classified healthy. Those records have their own denominator.

The records supply component associations, values and synthetic sense data. They cover one fault at a time. The developer knows how the cases were generated. This is a label-separated synthetic evaluation, with software time recorded on the development host. Real sensing, setup time, labor, teaching benefit, comparative performance and safety are open. The [earlier study](../RESULTS.md) and its 144 trials are reported separately.

## What changed afterward

The guided exercises came after this draw. The [build script](../build.py) reconstructs the frozen program for comparison with the original receipt. The [paired replay](replay.json) and [comparison code](replay.py) cover every decision, including the 18 withheld controls. They also check every revision, failed attempt, repeat list and functional result in the 84 repair histories. Only the first decision time is excluded from the equality test. The measured times and pass conditions for the replay are reported separately.

## Reproduce

From the BenchGuide directory, audit the issued grade first. The other commands use an unused directory. The generator never overwrites an issued result.

```sh
python3 -B revf/study/grade.py revf/study/first-run
python3 -B revf/study/replay.py
python3 -B revf/study/make.py trial-replay
node revf/study/classify.cjs trial-replay/blind
node revf/study/repairs.cjs trial-replay
python3 -B revf/study/grade.py trial-replay --record
```

[Inputs](first-run/blind/observations.json.gz) · [Key](first-run/scoring/key.json) · [Rechecks](first-run/scoring/followups.json.gz). The JSON is gzip compressed for the large records. The key contains a family, condition, planned subgroup number and optional target lead. Timing and compression bytes can vary on a different host. The original decisions and receipt are retained.
