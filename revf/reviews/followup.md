# Further review from a learner's point of view

[Earlier visual feedback](visual-response.md) and [device handoff findings](product-response.md) remain part of the review history. This follow-up is the implementer's inspection and verification. The final packet records what was checked. It does not imply a second person approved hardware.

| Finding | Correction and check |
| --- | --- |
| A full-document image hid how much scrolling the laptop view needed. | Added [window height handling](../app/fit.js) and [fitted desktop controls](../preview/desk.png). The same 13 sizes were tested before and after. A height-only resize now updates slider coordinates. |
| Two sensor sliders shared an assumed horizontal span in the large layout. | The fitted view records each actual span. A simulated pointer interaction changes A without changing B, then B without changing A. The larger view can be restored. |
| It was hard to see which instant caused the output to change. | The [experiment](../preview/what-if.png) uses a shared clock, two outcomes, one overlaid voltage plot, two separate output-request tracks and a table. The shorter version says when a 10 ms request ends before visible travel. |
| A title wrapped over the next line at 320 pixels. | Matched the wrapping width to the actual renderer, including its inner four-pixel allowance. Repeated the width sweep and native type checks. |
| A good receiver reading could conceal excessive disturbance at the source. | [The stress case](../preview/tap.png) uses an explicit failure message. The proposal does not change the original D qualification or the separate impedance calibration. |
| The first layout export used a smaller design rule and no local footprint library. | Rerouted the board and shipped local libraries. A second readback covers the pins, plotted conductors, copper, drilled holes and failure controls. See the [board report](../receiver/README.md). |
| A radio exercise reached the correct local HTML file but the optional server gave a 404. | Added the book and the four explicit local HTML names to the server allowlist. The [handler check](../../revd/checks/handoff.py) compares served bytes with the packaged files. |
| A copied guide skipped the import review and referred to a missing light action after opening the internal view. | Followed the steps using the actual handlers on the packaged program. The revised guide names Review file and uses the same shadow interval as the simulator. |

The book originally asked a learner to reproduce every state from prose. The [nine guided experiments](../preview/guides.png) now open the actual studio in a separate tab. The first version highlighted a large area of the photograph even when a smaller labeled control existed. The revised outline targets the smaller control. It also avoids two competing exit buttons on a phone and keeps the previous-step arrow out of the first step. The board drawing now fits fully inside the classroom gallery.

The [guide check](../checks/guides.cjs) verifies a comparison cursor separately from its original, and keeps the difference between a full-precision resistance and its displayed value. It also confirms that the sixth strip is selected in the board view and that both unsuccessful and successful repairs reach the intended states.

The original palette check reported 52 white numerals on pale panels. The screen places each numeral on a filled circle. The [studio color check](../checks/colors.py) follows the SVG paint order for rectangles and disks. Its controls include a pale circle, a point just outside a disk and a later rectangle covering a circle. The [result](../data/contrast.json) still describes samples only.

A replay with two faults exposed a gap in the report. It jumped from the first blocked inspection to the accepted one and missed the failed waveform between them. [History](../app/history.js) now preserves every inspection. The acceptance check still starts at the first failure. A [three-file test](../checks/history.cjs) exercises pending saves, reopen, sample isolation and stale inputs. A side-by-side review also showed that scaling each chart to its own peak obscured the difference between the last two curves. The [revision view](../preview/sequence-review.png) now puts compatible traces on a shared scale. The next action is near the diagnosis on a phone, before the table of leads.

The changing states were rendered from the application and examined as SVG rasterizations. The [raw logs](../data/all.log), [separate follow-up cohort](../study/README.md), and [test scope](../RESULTS.md) record automation, analysis timing and unresolved claims.
