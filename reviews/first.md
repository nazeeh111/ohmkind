Packet `b89a9955ededdeda8bec26c34eab8f72e637c6fea68fb498d9a53730c14d5261` verified current with no stale members. I reviewed `PROTOCOL.md`, `safety.py`, `firmware/controller.py` and `firmware/main.py`.

`PROTOCOL.md:3` requires physical inhibition and forbids live approval from software. The firmware exposes receive routing and cues only. I found two consequential gaps in the modeled and simulated behavior.

- **High before enabling hardware** — `firmware/main.py:37–50` checks the 400 ms route timeout in the same loop that prints the acknowledgment. With permit high and `PAIR 1 1 2`, simulated GPIO showed enable asserted for 400 ms normally and 800 ms when the acknowledgment stalled for 800 ms. The 2 s watchdog cannot enforce 400 ms. To resolve, observe an independent cutoff at the specified deadline and on permit loss while output is blocked. No physical release was tested.
- **Medium, specification model** — `safety.py:23–33` accepts malformed evidence. With otherwise valid power evidence, `stamp=True` at `now=1.0` passed. A 12-entry residual mapping with keys `i/10000` and values `5.0` passed because iteration checked the keys. A list of twelve `0.01` readings correctly failed. Resolve by demonstrating that Boolean times and unsupported residual containers fail while valid fresh readings pass.

`firmware/controller.py:17–42` disabled the simulated route on stale sequence, duplicate strip and low permit. These checks support retaining the physically inhibited prototype scope. No files changed.
