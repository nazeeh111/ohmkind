# Two faults across successive inspections

## Purpose and scope

The original synthetic studies scored one fault per build. This additional test asks whether an occupied socket with high contact resistance can hide a wrong capacitor, then lead to a premature repair claim. It uses the existing synthetic generators. The generator, observation schema and fault types are known to the developer. No one assembles a circuit. There is no physical or human comparison.

## Protocol before generating inputs

Freeze the HTML program digest, this protocol, runner digests and a single fresh seed before generating the first cases. Make 36 independent builds. For each of the three families and each of the four component sets in the [existing generator](../revf/study/make.py), draw a healthy build, a poor-contact build and a poor-contact build with an incorrect C1. Randomize the observation order. Keep the source, contact evidence, body readings and any permitted synthetic signals, with an opaque ID. Supply no answer keys or later observations to the first classifier process. Record the byte digest of its decisions and times before running the follow-ups or grading.

A poor contact must be localized to the selected pin. Supply no functional capture on that inspection. In the two-fault condition, change only the recorded capacitor value by the same factor used in the original capacitance generator. Keep the contact fault and physical hole observations intact. The first action must address contact. A correct first decision need not predict the second fault.

The 24 contact cases receive a fresh observation after a simulated reseat. The 12 single-contact cases should now pass. The other 12 should reveal the still-incorrect capacitor. Check steady voltage, the step and frequency gain separately. Try one further incorrect capacitor, then restore the intended one. Require a later revision, a new diagnosis and all four functional checks, including phase. Record the original failed checks and every later failed check. No finding or signal may transfer from another revision.

## Acceptance criteria

Keep the existing 90% primary accuracy and 95% decisive coverage targets in each family, with no more than 5% false alarms on healthy builds. A refusal on a faulty build is a miss. A refusal on a healthy build reduces accuracy and coverage. Count a wrong type or wrong contact pin as a miss. The 95th percentile first software diagnosis must be below 2,000 ms using nearest rank. Measure parsing and diagnosis in the classifier. Exclude process startup, file transfer, the interface and hardware acquisition.

Report the number of poor contacts correctly located out of 24. Require zero premature acceptances, zero accepted wrong replacements and all 24 correct restorations accepted. Count the interventions that were simulated, including incorrect attempts. Each of the 12 hidden wrong capacitors should pass the steady voltage test while failing both the step and gain tests. Keep the issued first result if any target fails. Later checks are replays.

## Reproduction and limitations

Compare every first decision and follow-up against the issued result, with software time reported separately. Regenerate raw inputs on demand from the seed and check the digests. The study reuses component associations and synthetic calibration. It cannot estimate physical reliability, accuracy for unknown parts, user effort, assembly speed, human savings or superiority over another system.
