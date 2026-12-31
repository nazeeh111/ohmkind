# Choosing readings on unfamiliar circuits

This is a locked software experiment. No person, physical board, device or network action is part of it. The questions are how often a small observation budget retains the actual changed references, how often the result is unique and how often a unique answer is wrong.

## Before seeing any scores

Use the six new nominal circuits in [the driver](checks/reading.py). They cover a twin T, a low-pass section with an inductor, a coupled gain stage, a bypass path, a differential stage and a series network. Verify that nominal imports, solver setup and template generation work. Do not select cases by their hidden outcome.

Draw two cases with two changes, one with one change and one within tolerance per circuit. Draw ordinary values throughout their allowed intervals. Independently choose a ratio from 0.27–0.65 or 1.6–3.4 for each changed value. Shuffle the 24 cases. The reader process sees only the intended deck, output, permissions for part notes and observations so far. It never receives the altered values, topology label, faults, future signals or scores. The developers can see the nominal designs and generator. This is label separation in software, with no external holdout or human blinding.

Generate loaded voltages using ngspice and the existing fixed, single-strip-per-node receiver model. Offset each magnitude by up to 0.14 dB, phase by up to 1°, DC by up to 5 mV and an independent part indication by up to 2%. Use the same sample at a given point in every strategy. Do not assume a real in-circuit meter can isolate a part.

## Matched observation budget

Start with output at 100 Hz. Each strategy has up to two extra observations and gets a fresh decision after each. Keep an early stop. A screened case or empty result counts as no answer. Do not drop misses.

1. The fixed schedule adds output at 1 kHz and 3 kHz even if the earlier match looks unique. These are stored simulations.
2. The signal planner may choose any qualified unused voltage point, including DC. Independent part checks are disabled.
3. The extended planner has the same limit with at most one independent component reading. It can request this only when it finds no separating signal. This arm has different access to evidence.

For either planner, compare one or two available checks. Count each pair of displayed explanations once if their closed outer ranges are separated with a small numerical guard at either check. Prefer a signal first. Maximize that count, then minimize part checks, plan length and the largest overlap at the first check. Further ties prefer more splits on the first check, fewer AC readings and more relative margin. Recompute after every answer. One-change families have outer bounds. A two-change row represents only a concrete example. A range that excludes that example cannot eliminate every value of those parts.

## Prespecified targets

* Retain the correct set of references for at least 17 of the 18 altered cases. Find the correct set alone in at least 9 of 18. Allow zero wrong unique calls and zero controls that exclude ordinary tolerances.
* Accept no modeled pair outside the original residual limits on independent replay. Check every final example against its entire history at 20 mV DC, 0.5 dB gain, 5° wrapped phase and 5% of the indicated part value.
* Report the 95th percentile elapsed and process CPU milliseconds for the extended planner at first and subsequent calls. Elapsed targets are 1,000 and 250 ms, respectively. Include parsing, building the bank, both searches and choosing checks. Exclude file I/O, user input, instrument, browser and rendering time.
* Report retention, wrong unique answers, controls, ambiguity, misses, no answers, actual observations and extra part access separately. Compare against the fixed schedule on the same cases. No accuracy, speed or savings claim follows from separating displayed bands alone.

Use `--freeze` and `--score` once only. Both create new files exclusively. Use `python3 -B studio/checks/reading.py --check` for exact decision replay and `--native` to regenerate observations and independently check the final examples. Original timing samples remain attached to the original run.
