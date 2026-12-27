# Disposition of bounded fresh-context Stack+ review

Independent reader revb_review used an empty conversation fork. Review scope was the original five pinned files. Hardware release remains blocked.

1. Accepted. U4 inverts REQ into U1.D and double-inverts ARM into CLK. A stable high request at the arm edge clocks a zero. A fault clears the latch. See the post-change pin map and 480 logic samples. These tests assume clean digital levels. Validate debounce, setup/hold, reset release, arming at brownout and retrip before release.
2. Accepted. Require WINDOW low and DIS high before address selection and again before request, with WINDOW high and DIS low during acquisition. Link enforces at least 405 ms between request starts. Tests exercise a prior window, stale commands and expiry. Worst-case physical cutoff and acquisition margins are still unverified.
3. Accepted. Use paired on/off subtraction, a maximum residual input uncertainty of 5 µV and refusal when the resulting resistance interval overlaps a threshold. The synthetic cases assume 2 µV. Validate independently on short, 0.1, 0.5, 1, 2, 5 and 30 Ω standards across current, temperature and position. If the required residual cannot be attained, change the front end and refreeze the gates.
4. Accepted. A separate Gerber/drill reader reconstructs both copper layers and checks the resulting partitions against the exported pin contract. This detects routing/export faults but cannot establish that the component specification itself is correct.
