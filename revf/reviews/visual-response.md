# What changed after the two visual reviews

[The initial critique](visual-first.md) and [the second critique](visual-second.md) cover rendered frames. Neither reviewer claimed browser, assistive-device or hardware verification. The changes and checks below are the implementer's follow-up. They do not imply another independent sign-off.

| Finding | Change and where to inspect it |
| --- | --- |
| An inactive opening and several equally prominent actions | [The introduction](../preview/intro-phone.png) starts with a damp plant. Drying the soil updates the same readings used by the studio. The preview identifies the wait. The design opens with the exact sensor states and time. |
| Generic artwork, unanchored labels and stepped motion | One physical instrument and subject-specific peripherals share a fixed camera. The fern has modeled leaves. The registered marker positions follow their probes. The illustrated flag follows a critically damped step. The unlit fan has 32 separately rendered rotor positions, so its angular position can carry through shutdown. [Frame test](../checks/frames.cjs). |
| The delay and the failed pulse were hard to see | The trace shows a request legend, delay shading and timing marks. Pressing a time jumps to that exact sample. [The comparison](../preview/timing.png) and individual-case replay make an early response inspectable. |
| Board leads looked suspended and selection was unclear | The [lifted PCB](../preview/pcb.png) connects the part leads to their pads. The selected package has a contour. [The practice board](../preview/assembly.png) identifies input, output and return. Confirmation changes the selected pin cue on the [repaired board](../preview/repair.png). |
| The device's scope and engineering boundary were hard to follow | **See inside** connects the selected input to the circuit, digitized value, direction, timer and output. During review, a saved layout is labeled as planned. **Bench records** distinguishes a visual observation from a contact and never infers an as-built netlist from design intent. |
| Growth made the workspace harder to navigate | A horizontal workspace keeps project, view and file actions in stable locations. The rule editor contains a working scene. **Teach by example** leads from a physical situation to a reviewable change. The shelf resumes from a picture of the exact paused sample. **Open** previews an imported circuit or measurement before it can be applied. |

## Additional regressions discovered during implementation

- Finer flag positions exposed a premature playback stop. At 240 ms after the request the illustration was still at 99.388% travel. Playback now follows the actual final pose. Rapid changes during an illustration preserve earlier sample history.
- Previously, a second tap on the selected light could effectively skip the hold interval. It now leaves the pending timer alone.
- A contact-only failure could be repaired without a useful before-and-after waveform. The report now reconstructs changes in lead position and contact from the earlier revision and labels the absence of a prior response. Signal overlays require matching metadata.
- Ten intermediate widths shortened a long project name. At constrained widths the project switcher is labeled Projects and the full name remains in the workspace and accessible name.
- The file picker and drop handling share a request identity. Superseded reads, edits made while waiting, multiple files and late completions after navigation are covered by [handler tests](../checks/mount.cjs).

Measurements of SVG coordinates, native font metrics, pixel readback of the tour and control-event fixtures have different scopes. [The results](../RESULTS.md) report them separately.

