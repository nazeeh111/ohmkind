# Disposition of the Rev D evidence review

The [initial review](software.md) exposed cases where a plausible file could stand in for missing, stale or inconsistent evidence. These changes address the specific counterexamples. Independent reviewers have not approved a hardware release or authenticated external records.

| Initial finding | New rule | Check |
|---|---|---|
| Reused frame or capture presented as a repair | Direct import and restore enforce fixture, origin, revision and optical chronology. Old capture IDs and reused or unordered SDK blocks cannot verify a replacement. Pending edits clear results. | [Sequence gate](../app/qualification.js) · [restore](../app/sessions.js) · [station test](../checks/station.cjs) |
| Missing parallel branch or transplanted sweep | Match the measured terminals, origin, fixture and sequence. Require the full observed passive network, including each other branch, its value, tolerance and endpoints. Unknowns prevent a unique estimate. | [Qualification](../app/qualification.js) · [negative examples](../data/adversarial.json) |
| Unexpected strip tie or source outside the receiver range | Compare the number of observed strips per net. Withhold the single-load profile for tied strips. Bound driving-point impedance by suppressing the source in a mathematical model. A good loaded fit alone cannot qualify an SDK acquisition. | [Receiver preflight](../receiver.cjs) · [SDK faults](../data/sdk-check.json) |
| Repeated contact sample or wrong pickup | Bind each observation to its hole, split pickup, acquisition ID, fixture, revision, origin and board sequence. Reused ID or incomplete evidence remains unqualified. The reducer also checks cycle and channel metadata. | [Observation](../app/observe.js) · [adapter](../receiver.py) · [adversarial checks](../checks/adversarial.cjs) |
| Plan-derived symbols and lost bridge warnings | Read symbol and units from the observed part, show unknown polarity as unresolved, and retain a possible short warning if the reported supply pair shares a conductor. | [Observed drawing](../app/qualification.js) · [regression cases](../data/adversarial.json) |

Thirty shuffled physical-body assignments were also exercised without the intended placement map. Indistinguishable parallel bodies are deliberately unresolved. [Matching check](../checks/match.cjs) · [anonymous survey](../examples/anonymous.json).

The evidence contract is local consistency checking. Fabricated timestamps, forged identifiers and invented readings cannot be distinguished reliably from genuine acquisitions by these checks. A future live instrument needs independent acquisition provenance, interlocks and physical calibration. No imported record grants permission to energize a circuit.
