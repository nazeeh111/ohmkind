# Two repairs on the same board

This is a deterministic integration test with known answers. It is outside both diagnostic cohorts. The study uses the same simulated fixture generator to make the physical observations, then replaces its analytical signal generator with an external ngspice solve. It replays each file through the app, including the interval when an edit invalidates the old measurements.

## Scope fixed before running

Use studio SHA-256 `8a7df1fd4ba8373584d0a47df51b2e4230412b81f1c6963fd3352282e1ac5d69` for the initial run. Use the four [design variants](../study/make.py) in each of three families with seed `420700 + 100 × family_index + variant_index`. Family order is passive low-pass, ideal buffered low-pass and two-stage passive ladder. Indices start at zero. Keep the randomized positions and part values fixed across revisions of each board. Acquire fresh optical and contact evidence on every revision. Use four different poor-contact lead locations.

1. The first inspection must retain the occupied lead and localize its poor contact. Withhold the signal and the as-built export.
2. After reseating the contact, use three electrical alternatives. In one branch C1 is 3.3 times the indicated value. In another C1 has an invisible parallel capacitance of 2.3 times its indicated value. A control branch has no added capacitance. The observed body value stays unchanged. The two slowed branches must pass DC, fail the step and at least one frequency test, and withhold repair acceptance. Their common terminal response does not establish the physical cause. The control should pass on the first repair.
3. Remove the electrical fault in each slowed branch. The resulting inspection must pass all four tests, preserve the initial failure and compare the most recent pair on the matching sampling grid. The two adjacent values in the report must agree with the two simulation points at 1 ms. A user edit must clear current measurements before every new record. Supplying the old record again must fail.

## Independent signals and limits

Construct the electrical model from the occupied strips and body pins. Each non-ground strip gets one receiver load with the reported series resistance, input resistance, input capacitance and board stray capacitance. The source is an ideal 1 V step with a 1 ns rise. The active stage is an ideal voltage-controlled voltage source. Use the guarded output with the actual load. Run to 3 ms with a maximum step of 0.5 µs. Save raw adaptive times, voltages, DC and complex AC values. Compare 60 samples spaced by 50 µs and seven tones from 10 Hz to 10 kHz. Do not count identical control and restored electrical states as independent solves.

Require all 12 contact localizations, all 24 intermediate refusals, all 24 final electrical repairs, all 12 one-repair controls and every repeated-record refusal. The two indistinguishable models must agree within 2 µV on DC and step samples, 0.0001 dB on gain and 0.001° on phase. Preserve failure results if any gate fails. No time target is inferred from a file replay. The existing latency targets are tested separately.

All stimuli, sensors, clocks, calibration flags and contacts are simulated. No physical board, SDK device, real-time inference, interlock, action on a powered circuit or participant comparison is studied here.
