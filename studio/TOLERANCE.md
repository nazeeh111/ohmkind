# A reading near the tolerance limit

## What failed

The [adaptive study](ADAPTIVE.md) missed planted pairs in cases 8 and 11. The final independent value excluded the marked value of a different component, even though its uncertainty still overlapped that component’s allowed tolerance. One example used an inductor. The other used a capacitor. The original observations, misses and code remain unchanged.

## Rule for the follow-up

For a component outside the proposed pair, keep its marked value when the independent reading allows it. Otherwise intersect its tolerance and the interval of the independent indication. If they overlap, try their midpoint, then their lower and upper endpoints. Use the same choice at every frequency. For multiple neighbors, use the same fractional position in every intersection. Each reported example must still pass the original loading screen and independent solver checks. This is a bounded search. Failure to find a fit proves nothing about the absence of one.

## Commitments before the new comparison

* Replay the same final observation sets from all 30 earlier cases. This includes the two development examples. It does not collect new data or retroactively change the earlier score.
* Separately generate 30 new cases on the six fixed networks of the adaptive study. For each network use three cases with two wrong passive values, one case with a single change and one control within tolerance. Choose a capacitor or inductor outside the changed set. Put it 4.3 to 4.9 percent away from its marking and give it a separate reading 1.6 to 1.95 percent farther in that direction. Check that the reading interval excludes the marking and includes the true value. Vary the other unchanged values within tolerance. Use the earlier change ratios and signal noise limits. These cases deliberately stress the problem and cannot estimate its prevalence.
* Give both searches the same signed steady output, complex readings at 100 Hz and 1 kHz, and a separate reading of the near-limit neighbor. A separate process sees only the target circuit and the four notes. It receives no component labels for the changes, actual values, generator seed or model choice. The source circuits and the selection rule are known to the developers. Freeze a new seed and input digests before the first run.
* For the new set, aim to include at least 14 of the 18 planted pairs, retain an ordinary explanation on all intact controls and return zero invalid examples. Report alternatives even for the controls. Lower the risk of false alarms by explicitly labeling any retained ordinary interpretation. A valid example does not establish a fault.
* Independently simulate every extended example in ngspice. Check each value, neighbor interval, direct reading and signal against the same limits as the first two-part study. Use no uploaded netlists or web connections. Measure the extra computation after the one-change analysis, including the baseline pair search. Use a 1,000 ms target at the nearest-rank 95th percentile, with elapsed and CPU times reported separately. Do not infer board latency or human savings.
