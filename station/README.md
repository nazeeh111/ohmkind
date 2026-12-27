# What happens when a station update arrives late?

[Raw results](results.json) · [File recovery check](recovery.cjs) · [Original stream test](https://github.com/nazeeh111/ohmkind/blob/v2026.12.27/revd/checks/station-live.cjs)

The Rev D Python example writes synthetic events to a real temporary file. The JavaScript reader uses a simulated file picker and the computer's wall clock. It rejects a read that takes at least 350 ms and expires a packet older than 750 ms. The checks and deadlines were the same in all three sessions.

| Session | Observed sequence | Reads | 95th percentile packet age at read |
| --- | --- | ---: | ---: |
| 1 | Poor contact, then expired | 2 | 745 ms |
| 2 | Poor contact, then expired | 108 | 491 ms |
| 3 | Poor contact, pending edit, successful simulated repair, then expired | 457 | 355 ms |

The writer completed all 465 updates each time. The first two sessions did not reach a verified repair. The third did. Each expired session cleared its active evidence. The first two were run while other work was active. The third ran separately. These observations cannot attribute the failures to a particular resource or establish reliable live timing. Packet age is separate from the duration of a file read.

## Recover from complete inspection files

If a stream ends early, leave power disconnected. In the current studio, use **Open** to review a complete inspection and choose **Inspect this record**. Declare a board edit before supplying a fresh independent inspection. A pending recheck can be saved and reopened while waiting for that file.

The separate file exercise used the two [original simulated inputs](https://github.com/nazeeh111/ohmkind/tree/v2026.12.27/revd/examples) after the timeouts. It rejected the old file, a demo shortcut and an early as-built export. Only fresh evidence completed the simulated repair.

For reproduction, run `node revd/checks/station-live.cjs` at the source root. The expected order can fail under scheduling delays. To replay the saved files, download [recovery.cjs](recovery.cjs) from this folder and run `node recovery.cjs /path/to/ohmkind` from the folder containing the script. Neither test accesses hardware.
