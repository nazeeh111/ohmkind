# Independent acceptance review

Packet `994d120790323920083f0dbe9b4d0872f2df4f2ccd4ea5df00f5833bb93b8436`. The following is the original return on that packet.

**Verdict — hold acceptance.** A circuit should keep its nets, polarity and values through every transfer. A declared board edit must retire older measurements, and a repair pass requires a coherent, fresh acquisition. I reproduced five divergences in the verified E bundle.

| Severity | Reproduction and evidence | Observation that resolves it |
|---|---|---|
| High | **Impossible acquisition passes.** I spaced all ten completion timestamps 216 ms apart, keeping the final timestamp and capture ID. The bundle accepted the 1.944 s span as timed and reported a successful repair, including for a synthetic external-format record. `BenchGuide-E.html` 1875–1878 checks adjacent times only. `revd/receiver.py` 105–122 requires starts ≥405 ms apart and windows <190 ms, implying a span over 3.455 s. | Reject impossible spans across every interval and file boundary. The original before/after pair still passes. |
| High | **Station snapshot revives expired evidence.** After declaring revision 7 edited, I fed the bundled station handler a fresh heartbeat carrying the same revision 7 survey. `station-open` → `e-review` displayed its old capture as current while the stored minimum remained 8. Lines 6585–6588 bypass the project check. | Opening that snapshot keeps the pending edit intact, or shows it strictly as history. Revision 8 links to the original failure. |
| High | **Conflicting acquisition can reverse a verdict.** I set `after.raw.capture.samples.step[19]=0` and imported it after the edit. A second independently exported project with the original sample changed the same revision 8 and capture `SN-DEMO-9746250000` from failure to pass. Lines 9065–9073 compare only revision 7. Switching projects also allowed the conflicting raw survey. | Reject conflicting records for an already-seen fixture, revision or acquisition ID across project swaps. Identical saved copies still reopen. |
| Medium | **As-built SPICE loses polarity information.** `C1 0 out 100n ; nonpolar` assembled and passed. The observed export emitted `C1 0 N7 …` without the marker. Reimport made it polarized with positive at ground. Also reproduced with `passive.asc` using `cap`. Lines 1764–1784. | Round-trip preserves the nonpolar designation or explicitly withholds an unsupported polarity claim. |
| Medium | **CLI compares the wrong circuit.** A 100 kΩ lamp workbook piped into `node reve/cli.cjs compare lamp -` returned 10, 22, 47, 100 µF. The exact netlist returned 1, 2.2, 4.7, 10 µF. `reve/cli.cjs` 72–79, 124–127 reads the default Studio design after opening a workbook. | Workbook and netlist comparisons agree, or unsupported workbook input gives a clear error. |

Additional usability issue — opening a reversed channel pair through general Open consumed revision 8 as stale and prevented a corrected recheck with the original frames. Direct Bench upload rejected it without consuming the revision. Both paths should leave pending work intact after rejection.

I verified the pinned hashes, exercised bundled handlers and the CLI offline, and made no edits. All external-format observations were synthetic. Browser layout and physical behavior remain untested.
