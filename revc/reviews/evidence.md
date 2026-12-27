Packet `5106ca400a46278c6fbaf744eb75d2d578dfc06aae1fe0fa98b161690e7bda40` verified current. Read `revc/PLAN.md`, `receiver.py`, `app/{controller,evidence,feed,lab,plan,serial}.js`, `checks/workflow.cjs`.

The plan requires fresh evidence for each build revision and independent electrical confirmation of contact. Four findings emerged in isolated packet tests. I stubbed response scoring to pass for the two session tests.

- **High — `app/controller.js` 82–88.** Rechecks compare against the original failure, skipping the latest revision. With failure 1 and current failure 3, importing healthy 2 produced `accepted:true`. Require rejection of 2 while retaining 3, then accept a qualifying 4.
- **High — `app/controller.js` 35–40, 55–58.** Session restore checks placement alone against the archived verdict. Changing only `virtual.poor` to `["R1.1"]` restored `healthy` until inspection returned `contact`. Require immediate invalidation or rejection on reopen.
- **High — `app/feed.js` 6–7, 74–77.** Polling overwrites the incoming contact revision with the local revision. A mismatched revision rejected directly yielded `good` after that substitution. With identical sequence and positions, require a mismatched station revision to leave contacts unknown.
- **Medium — `app/evidence.js` 119–130 and `app/lab.js` 176.** Two supply tags on one strip with no contact readings yielded `short` and “Remove the bridge.” Preserve the stop warning, distinguish potential from confirmed shorts, and require independently qualified contacts before asserting a conducting supply path.

No edits or hardware tests.
