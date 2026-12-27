# Design decisions

The product constraint was simple. A person who notices an output error should be able to reach the relevant part, test a change and find the affected hole without reconstructing the project by hand.

| Reference | What changed in BenchGuide | How to check it |
| --- | --- | --- |
| [Cuprio’s design workflow](https://cuprio.dev/how-it-works) and [simulation documentation](https://cuprio.dev/docs/simulate) | The same part feeds the signal calculation, routed passive board, case and review. Only the affected practice layouts expire on value edits. The proposed rule change can be inspected before applying it. | Move a connector and compare the lid openings, then change a resistor and look for a fresh check. |
| [siliXon’s editor](https://docs.silixon.io/designing/editor) | The inspector follows a designator across schematic, board and practice placement. Copper, 3D, exploded and case views use the same grid. | Select C2, inspect both pads and switch to the hole map. |
| [Wokwi’s logic analyzer](https://docs.wokwi.com/guides/logic-analyzer) | A VCD trace can be inspected outside the application. The checked archive also contains a C++ controller and test runner. | Compile the extracted controller and replay every ADC pair in the VCD. Compare both gate bits and the request. |
| [BenchTwin](https://benchtwin.com/) and the [earlier comparison](../revf/RESEARCH.md) | A sample can be explored at the same instant across the signal, circuit and device. A physical observation is stored separately and carries its own revision. | Replay a contact failure, edit it and try an earlier survey. |
| [Robotics Lab](https://robotics-lab-app.vercel.app/), [Tinkercad Circuits](https://www.tinkercad.com/circuits), [Blueprint](https://www.blueprint.io/) and [BuildPCB](https://buildpcb.tech/) | Keep the entry exercise concrete and provide an inspectable engineering handoff. | Start without installing an editor, then reopen the saved project in a fresh session. |

These are design references. There was no head-to-head user study or access to the internals of those products. The local search fits a constrained circuit family. It does not synthesize arbitrary electronics or purchase parts.

## Claims the interface must keep separate

- A planned circuit, a simulated placement and independent observations can disagree. Component value, lead presence, contact and electrical connection have distinct evidence.
- The logic model's sample interval is 10 ms. The AD2 replay has its own acquisition timestamps. The browser's drawing speed is neither of those clocks.
- A timing fit on one sequence can fail on others. [Independent check](../revf/checks/tune.py) and [per-run rows](../revf/data/timing.json) provide a reference for the 425-case comparison.
- The illustrated bodies and assembly lettering are guides. [Passive-card CAD validation](../revf/checks/kicad.py) and the [receiver study](../revf/receiver/README.md) cover different designs. Inspect every output against the selected hardware and its actual load before considering fabrication.
