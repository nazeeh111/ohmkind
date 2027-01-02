# Finding the probes on a saved recording

Protocol fixed before scoring. This is a synthetic mapping task. It cannot validate an instrument, identify a physical wire, or show time saved by a technician.

## Question

Given a circuit and simultaneous samples from two receivers, can the reader recover which channel received the source and where the other channel was connected? Can an additional frequency help? One receiver must see the modeled input. Both point assignments, probe factors and loads stay put across files. Each file is a separate block, with a common timebase for its two columns.

The reader gets the nominal circuit, its designated output and the CSV files used so far. It has no access to the build values, actual signal point, reference channel, reference simulator or unused samples. It gets no hint about the frequency. An estimation error over 0.02% stops the check for review. If an estimated frequency results in a request for the same tone again, count no further progress. The output listed on a circuit may be unrelated to the recorded point.

## Cases and limits

Use all nodes other than the source and return. Test both channel orders, two builds each, across eight templates. Six are from the earlier reading study. The shared-return bridge and matched parallel branches are new here. The two branches include an exactly indistinguishable control. One build per template uses nominal values. The other uses independently drawn, in-tolerance components. There are no defective parts in this study. All comparisons assume the buffered receiver used by the other studies, including loading at the unselected nodes.

Start at 100 Hz. Request at most two additional files using the preceding reply. Stop on a single remaining location, unsuitable model, incompatible reading or no separating frequency. Compare with stopping after the first file. Also compare with adding 300 Hz and 30 Hz in that order for an unresolved result, up to the same limit. Keep the same realization, order, offsets and error recipe across policies. The adaptive policy may choose a frequency already used by the fixed policy. Both receive identical samples there.

Use the installed ngspice solver for complex voltages at each frequency, and the exact voltage divider for the ideal source receiver. Include a fixed channel scale and phase difference per case, within 0.08 dB and 1 degree, independent DC offsets and bounded additive noise up to 0.1% of each peak. Produce 257 samples across eight cycles on a shared time column. Keep the complex reference outputs and trial recipe so samples can be rebuilt without a simulator. The scored task concerns ordinary tolerance only. The optional one-part counterexample search is a separate exercise. Record standalone CSV examples for the two-stage ladder separately. Exclude the ladder demonstration from scoring.

## Report

Targets before scoring are zero wrong single answers, no single answer on matched branches, at least 95% retention of the true assignment, at least 75% unique correct assignments across all cases, and 95th percentile elapsed times below 1000 ms initially and 250 ms on updates. Include all cases in the accuracy denominators. Count unsupported points and rejected waveforms as abstentions, separate from ambiguity. Retention counts the true assignment among explicit survivors, including ties. A case with unchecked points cannot score unique. Count elapsed and process CPU time in the JavaScript reader for decoding, fitting and searching, excluding file transfer, simulator work and screen layout. Reuse of the same network and reversed recordings makes the trials dependent. There are no participants.

A single answer means every other modeled assignment was excluded. A surviving assignment is still conditional. Calibration faults, unknown attenuators, a different revision, a moved cable or a damaged part can imitate a different point. The search cannot establish simultaneous sampling or verify its own assumptions. No result permits hardware use.
