# How the studio changed

The research question was where someone loses the connection between an idea, a signal and a real component. I used public documentation, papers and a walkthrough of the local software. I did not purchase circuits or collect comparative user scores. The [earlier research notes](../reve/RESEARCH.md) describe which product claims could be checked and where observation becomes ambiguous.

## Learn from the object

[MakeCode’s introduction to its editor](https://makecode.adafruit.com/courses/maker/general/coding/environment) keeps a simulator near the program. [Shapr3D’s tool guide](https://support.shapr3d.com/hc/en-us/articles/7378907587484-Accessing-tools) describes using selection to decide which tools to offer. Those two ideas led to two specific changes.

1. The sensor and actuator stay visible while choosing a rule. **Teach by example** asks about situations someone can name, such as dry soil at night. The user picks an outcome. A local solver enumerates all compatible rules and chooses a question that separates the most remaining pairs. One sensor has two usable directions. Two sensors have eight expressible rules. Some complete answer sheets, including exclusive OR, cannot be expressed. The user sees that conflict before any edit.
2. **See inside** follows the selected input at the exact displayed time. The filter opens Circuit. The digital value opens Code. The request opens the explanation. A current result can be traced back to the layout, but a failed contact cannot be inferred from a simulated signal.

[Wokwi test scenarios](https://docs.wokwi.com/wokwi-ci/automation-scenarios) make input sequences explicit. In this studio, a failed reference case has its own captured settings. A learner can inspect the first 20 ms of a failure, switch input combinations, see sensitivity to component values, and export the cases. A separate personal sketch cannot make the reference set pass.

[Autodesk’s Tinkercad Circuits overview](https://www.autodesk.com/solutions/circuit-design-software), [Robotics Lab](https://robotics-lab-app.vercel.app/) and [BenchTwin](https://benchtwin.com/) prompted a practical test. Can someone see what the device is for before reading the circuit? Fern friend has a soil probe, a light input, a visible flag, a real hold interval in the control model and a changing signal. The [eight starters](preview/examples.png) use original modeled objects, the same camera and one consistent instrument. There is no comparison claim about performance or ease of use.

## Keep the engineering handoff inspectable

[Blueprint](https://www.blueprint.io/), [BuildPCB](https://buildpcb.tech/), [Cuprio’s workflow](https://cuprio.dev/how-it-works) and [its simulation documentation](https://cuprio.dev/docs/simulate) informed the path from a short brief to an editable design. The local interpreter proposes explicit conditions. All quantities are reviewed before adoption. A copied passive input can change component values. A previous measurement has no role in approving a different circuit.

[siliXon’s editor](https://docs.silixon.io/designing/editor), [checks](https://docs.silixon.io/manufacturing/checks) and [download choices](https://docs.silixon.io/manufacturing/downloads) prompted a second decision. A part move must have visible consequences for connections, routing and the next export. Ohmkind shows placements in 3D and top view and keeps locked parts in place during the routing search. Every accepted layout change retires the engineering checks. A suggested shorter route is a tested alternative. No global optimum is promised.

The [KiCad CLI documentation](https://docs.kicad.org/10.0/en/cli/cli.html), [schematic format](https://dev-docs.kicad.org/en/file-formats/sexpr-schematic/) and [board format](https://dev-docs.kicad.org/en/file-formats/sexpr-pcb/) informed the handoff. KiCad read the generated designs and exported pin lists and schematic plots. These two outputs answer separate questions. Are the pins connected correctly, and are the wires actually visible? The [Ucamco format resources](https://www.ucamco.com/en/gerber/downloads) inform the separate CAM readback. Vendor, mechanical and electrical review remain open.

## A bench needs independent evidence

The [Toastboard paper](https://iot.stanford.edu/pubs/drew-toastboard-uist2016.pdf) demonstrates breadboard instrumentation with fault guidance. [LightUp](https://tltlab.org/wp-content/uploads/2019/02/2013.IDC-CPB.LightUp.pdf) ties explanation to a physical circuit. BenchGuide keeps the inexpensive practice path independent of the experimental hardware. A populated hole, terminal contact, conductor group and component identity each have separate evidence. A contact failure is allowed to block a waveform and an as-built export. The [comparison protocol](../revd/PLAN.md) retains a prior-system condition and conventional breadboard plus AD2 condition. No time saving follows from an empty human study.

[Tektronix’s probe-loading explanation](https://www.tek.com/en/documents/application-note/how-oscilloscope-probes-affect-your-measurement) motivated three separate quantities in **Probe lab**. The instrument changes the node. The receiver and timing add error. A through ratio can estimate the loaded node more closely. That correction cannot reverse the first change. See [the planned stress cases](PROBE-PLAN.md) and [their results](RESULTS.md). The design has kept the older refusal for excessive input capacitance.

## Use precise review questions

I used the [independent glossary of vocabulary attributed to Lauren Tan](https://poteto.fyi/en/glossary/) and [community prompt index](https://poteto.fyi/en/prompts/). The original X post was inaccessible in this session. These are third-party sources. The product decisions below are my own.

| Term | What was checked |
| --- | --- |
| Information scent | Can someone find “compare my parts”, “AD2” or “logic” by task? The tool search keeps focus and the file preview names the next step. |
| Progressive disclosure | Can a first visit start with one meaningful action? The introduction starts with the soil. Later stages expose the circuit, controller and archive. |
| Perceived latency | Does the control under the pointer survive a frame change? Images are reused. Active inputs retain typing focus. A delayed file cannot replace a newer draft. |
| Graceful degradation | Can the device still be explored without a sensor, a model provider or cached SVG images? Local examples, direct image fallback, stepping and text view are separate paths. |
| Liveness | Can a person recover from pending evidence or an invalid file? The prior failure and explicit next action remain available. Newer evidence and a failed recheck are both exercised. |
| Vacuous truth | Does an empty test set count as a pass? Evidence checks require actual case counts, pin maps, negative controls, frame counts and signals. |

The [W3C slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/), [target-size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) and [motion guidance](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) informed keyboard operation, a 44 px target goal in the new studio, and reduced motion. Text and control bounds, flat contrast estimates and font measurements are partial checks. Real browser, assistive technology and usability tests remain open.

## Keeping time visible

A first pass at desktop screenshots looked complete because the captures included the whole document. At 1366 × 768 the last selected control required an additional 167 pixels of scrolling. A second test measured the actual coordinates of the sensor controls, cursor, time jumps, burst, view switch and timer relative to the height of a simulated window. The [baseline](data/viewport-before.json) and [follow-up](data/viewport-after.json) use the same 13 sizes and the same 520 ms sample. The shorter layout pairs the two sensors horizontally. Its graph spans the lower part of the screen and the three event buttons stay together.

[Gleicher and colleagues on visual comparison](https://graphics.cs.wisc.edu/Papers/2011/GAWJHR11/) describe comparing items side by side, at the same location, or through an explicitly drawn difference. The [What if? view](preview/what-if.png) uses all three. The pictures show the two simulated outcomes. The filtered voltages share an axis. The first disagreement and any delay are calculated from the two runs. The same controller rule drives both runs. Gold markers bracket the intervention. Dashed and solid strokes, stage names and a table distinguish the runs without color alone.

[Saleae’s timing and measurement guide](https://new.saleae.com/support/logic-software/viewing-and-analyzing-data/measurements-timing-markers) shows how explicit event markers and time ranges support signal analysis. In Ohmkind a marker can become the beginning of a new test. The original remains available while someone changes one sensor, finds the shortest consequential disturbance and checks which state changed first. One of the test cases has a 10 ms request that ends before the flag can rise very far.

The added [receiver exercise](receiver/README.md) asks whether a more accurate displayed number guarantees an accurate experiment. The hidden-error example makes both readings visible. Separate circuit and instrument checks prevent an improvement downstream from concealing loading upstream. The numerical error, independent circuit calculation, board geometry checks and actual experimental validation have different scopes.

These are design rationales. A reviewer with physical equipment and a comparison group of people would be needed to measure error reduction, usability or human time savings.

## Future models

[OpenAI’s Voyager announcement](https://openai.com/index/voyager/) discusses GPT-Ada. I used that as motivation to keep proposal generation separate from execution. The app supports local JSON briefs and exact versioned changes, with no dependency on a specific model. The tool definitions follow [function calling concepts](https://developers.openai.com/api/docs/guides/function-calling) and the [MCP lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tool contract](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). Only local example clients were tested. No inference call, managed service, deployment, device I/O or model-quality claim is part of this work.

