# Acceptance follow-up

The [fresh review](second-return.md) changed the release decision. The earlier 215 ms adjacent check was necessary but insufficient. The [continuity checks](../checks/continuity.cjs) reproduce the findings with the packaged Node and application interfaces. The new checks are part of both smoke and full runs.

- **Clock feasibility.** Each block has a possible interval for its start based on the end stamp, the route limit, minimum settling time and required sample duration. The earliest feasible start is the larger of the lower bound and the last feasible start plus 405 ms. If it exceeds the latest possible start, no valid schedule exists. This checks all intervals and crosses file boundaries. A ten-block span of 1.944 s fails. This bound cannot prove the real relay state.
- **Station and files.** Project entry now checks the actual survey when opening a station snapshot. A recent heartbeat cannot update an expired board. A live station still needs independent physical validation.
- **Conflicting records.** An in-memory index rejects inconsistencies in a fixture revision or capture ID across project switches. Reopening identical saved contents still works. Only a successful load commits a reading. This index is local to the session. The plain redundant data in saved E files is not an authenticity mechanism.
- **Polarity.** Observed nodes still come from the independent conductor graph. The capacitor type is retained separately from the node assignment. Where a legacy record lacks a type, the export declares its reliance on the model and preserves nonpolar behavior. The export explicitly requires physical polarity confirmation.
- **Comparisons.** The CLI resolves a requested workbook lab to its own circuit. Missing labs are rejected. A 100 kΩ lamp workbook and its netlist yield matching options.
- **Correction without data loss.** A reversed pair, changed serial or invalid time sequence is rejected before assigning the project or advancing its history. The test submits the original fresh record after each rejection at all three entry points.

[Machine-readable decisions](../data/continuity.json) record the refusal cases, successful retries and round-tripped capacitor types. No claim of external validation follows from these tests.
