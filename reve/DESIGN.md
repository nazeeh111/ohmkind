# Design record

The central question is “If I change this, will it still work when the world changes?”

## What a learner needs

- A familiar object that responds visibly to the input.
- A single short goal with an observable failure on arrival.
- One accessible control that makes a meaningful change.
- Predictable before and after results, including trade-offs.
- A way to try their own input without losing a reference test.
- One time shared by the scene, signal, readout and decision.
- An explanation they can point to on a real diagram.
- A lead, hole and orientation when they choose to build.
- A clue and a reason to retest after a repair.
- Their work intact when they leave a lab or open Studio.
- A record that distinguishes computation from physical evidence.

## Direction before implementation

1. Framed sheet, seed 15504902. Quiet gray-green perimeter, slim rail of experiments, a single white working surface. The frame collapses into a lab picker on compact screens.
2. Helvetica Neue with system fallbacks. Distinct 24, 16, 14 and 12 px levels. Menlo for pin addresses, part values and aligned readings.
3. One deep teal for action. Warm enamel, ceramic, copper and muted blue belong to the illustrated experiment. Warning and confirmation always have text.
4. Signature interaction is an everyday scene frozen at the same instant as its signal trace. A movable time marker changes both. No autoplay.
5. Use real elevations only inside the instrument drawings. Flat controls, restrained separators, generous target areas and one obvious next action. Remove workspace chrome from the learning path.

## Baseline

Rev D opens on the circuit studio with 49 targets at desktop width, multiple navigation rows, a useful but vocabulary-heavy signal display and a build farther down the page. This release keeps advanced tools available and reduces how much a person must learn to start. The source and delivered Rev D HTML matched before work began.

## Check against the rendered product

The opening illustration shows the shadow and the lamp caught in the act. Play and the larger part choices are available before a graph needs explaining. The filled button checks both original conditions. The next action after a failure is connected to the failed test.

| Question | What changed or was checked |
| --- | --- |
| What can I do first? | Play, tap the illustration, or try a part. An explanation is one tap away. |
| Do related controls line up? | Scene, time marker and plot share a width. At small widths the same controls stack. |
| Does color carry meaning alone? | State words, checkmarks, crosses, question marks, line styles and the text view give independent cues. |
| Are quantities interpretable? | Time, units, voltage cursor, threshold and tolerance intervals stay near the result. |
| Does missing mean zero? | No contact evidence, no waveform, an expired revision and an observed poor contact have different explanations. |
| Can I tell traces apart? | Step, gain and phase separate the expected, prior and current traces. A shaded envelope includes the tolerance and measurement allowance. |
| What does a phone lose? | The experiment list moves to a menu. Bench stays in the header. Probe labels and a text list replicate the small physical marks. |

See [the opening](preview/night-light.png), [narrow view](preview/phone.png), [observed holes](preview/leads.png), [poor contact](preview/contact.png), [pending recheck](preview/pending.png) and [paired signals](preview/ad2-recheck.png). The [image index](preview/index.json) records the offline HTML, SVG and PNG digests. The views are program-generated SVG rasterized with [AppKit](checks/render.swift). They are not browser screenshots. The [layout test](checks/screens.cjs) checks geometry and rendered controls. No live browser, screen reader, hardware or human evaluation was completed.

The initial art-direction exercise used the Unslop methodology by Damir Sokolovsky ([@heydamir](https://x.com/heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The product illustrations and controls were drawn directly in code for this project.
