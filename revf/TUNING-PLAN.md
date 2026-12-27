# A single off-time disagreement

The shipped [sensor file](examples/fern-sensors.csv) is synthetic. With the original Fern device it disagrees at nine samples. The timing-only fit leaves one disagreement at 2220 ms. The request is still high, but both measured inputs have crossed their release thresholds. A change to the on-delay alone cannot keep the output up after an input gate drops.

## Fixed comparison

Keep the input file, logic, polarities, thresholds, capacitances, sensor definitions, board geometry and all four timing requirements unchanged. Use one series resistor per lane from 10, 11, 12, 13, 15, 16, 18, 20 and 22 kΩ, also retaining the original value as a candidate if different. Try joint waits from 0 to 2000 ms in 10 ms steps. Use the studio's loaded filter and 12-bit conversion with a 10 ms time step. The first candidate must match every requested output at nominal values and all 16 independent ±1% R and ±10% C corners. It must also pass all 102 standard behavior tests. If none satisfies these gates, withhold the change.

Rank eligible changes by the smallest gate decision margin in ADC codes near a transition, then fewer physical substitutions, smaller change in resistance, a smaller delay adjustment and deterministic ordering. Use the minimum margin across every sampled point, including the inactive spans. Favor a larger margin. The tie breakers do not represent prices. Keep the standard wait-only result visible.

## Independent checks after selection

Recompute candidate eligibility with an independent Python state transition implementation. Compare the original, wait-only change and selected design on all 400 samples for every corner. Verify that the original file bytes, sensor settings and functional goals are preserved. Reopen the proposed project and its comparison shelf in the normal studio. Check the firmware export in a host compiler against the expected decisions. A saved project must require fresh tests.

Use separate input files after design selection. Sweep start offsets 0, 50 and 160 ms on each input in turn and end offsets 0, 70 and 200 ms on each input in turn. Include every unique signed combination and allow up to one sample of disagreement per transition as a separate descriptive count. The common interval starts near 0.8 s and ends near 2.3 s. In every case request on 200 ms after both inputs become active and off 20 ms after either goes inactive. Report exact matches and worst deviation separately. Never train on these checks or infer general accuracy, physical margins, sensing performance or human savings.
