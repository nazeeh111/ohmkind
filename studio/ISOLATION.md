# Off-state faults and acquisition timing

**Keep the prototype disconnected and unpowered. Leave J2 open. No mains.** This is a design review and a replay of synthetic data. The proposed alternatives exist only as logic models. No board, relay, sensor, instrument, fixture or safety function was tested. The guide firmware requests no measurement power.

[Reproduce the audit](checks/isolation.py) · [Cutoff pin table](../revd/hardware/cutoff/pins.csv) · [Prototype restrictions](../revd/hardware/BUILD.md) · [Review status](README.md#prototype-release-is-blocked)

## What can still conduct?

The issued cutoff connects SRC through K1, MID, K2 and the series resistor R10 to LIMITED. The two control paths use different resistors, R6 and R7, and share the sink Q1. The assembly definition leaves the control supply interrupted at J2. A shared driver is a common failure point if that supply is present. A shorted switch output is modeled as conductive even with no control supply.

The table considers an off command. Each row has its own fault set. A minimal path is a combination of faults that leaves a modeled conductive route, with no smaller subset doing so. Counting faults gives no probability of safe operation.

| Configuration | Smallest number of modeled faults that can conduct | Example |
| --- | ---: | --- |
| Issued open link | 2 | K1 and K2 both short |
| Shared drive with a hypothetical control supply | 1 | Q1 conducts continuously |
| Concept with two independent inhibit paths | 2 | One stuck driver and a short on the other stage |
| Same concept with a separate source disconnect | 3 | A fault on each of three independent stages |
| Three stages with common causes admitted | 1 | A parallel feed bypasses the chain or one false demand reaches all stages |

The [model](checks/isolation.py) binds the first two cases to the issued connections and enumerates the remaining alternatives separately. The third and fourth rows assume independence. There is no evidence of that independence in a built system. The last row deliberately removes the assumption. A source disconnect would need to cover all feeds, including inactive test drivers and returns. Images, light commands, microcontroller state and a model of switch position cannot establish a physical open circuit.

A future review must demonstrate independent removal of energy, direct observation of the actual route, controlled discharge, no rebound, a bounded fault current even after a protection fault, and an independent latched stop. It must address switching transients, stored energy, returns through the host, temperature, common faults and protection of the connected instrument. The [AD2 manual, page 7](https://digilent.com/reference/_media/reference/test-and-measurement/analog-discovery-2/ad2_rm.pdf) describes the USB and ground reference. A differential input does not remove common-mode constraints.

The [Panasonic switch listing](https://industry.panasonic.com/ap/en/products/control/relay/photomos/number/aqy212eh) specifies a maximum off-state leakage of 1 µA and maximum turn-on and turn-off times of 4 ms and 1 ms under its specified conditions. It lists no overcurrent protection. The binary model omits leakage. These component specifications cannot guarantee timing for a complete route. See the [manufacturer's safety cautions](https://industry.panasonic.com/global/en/products/control/relay/photomos/cautions_use).

## What the two simulated WaveForms recordings establish

The [before](../reve/data/before-sdk.json) and [after](../reve/data/after-sdk.json) records provide two simultaneous inputs per acquisition block. They contain separate DC, step and frequency blocks, including two distinct 10 Hz records. Each revision uses ten sequential blocks. The [input adapter](../revd/receiver.py) checks configuration and calibration metadata, converts the two time series and rejects incompatible records. Its collection harness accepts simulated instruments only.

| Computed from both recorded schedules | Result |
| --- | ---: |
| Address to enable, minimum | 3.10 ms |
| Enable to first sample window, minimum | 5.70 ms |
| Time in that window beyond the sample count divided by the reported rate, minimum | 1.70 ms |
| Time left before the 185 ms request limit, minimum | 76.90 ms |
| Off to next opening sequence within a revision, minimum | 297.75 ms |
| First to last block completion in either revision | 3.66452 s |

The 405 ms guard is measured from the previous enable to the following open command. It is a different interval from the final two rows. A driver request, reported feedback and the physical state of a switch are distinct. These timestamps describe a virtual clock. They give no measured acquisition latency, switching margin or isolation guarantee.

The script separately damages 129 copies of metadata or lane data per revision in memory. It rejects missing or stale permission, swapped lanes, compressed windows, premature switching, impossible sequencing, a missing sample, a lost simultaneous flag, a request at the limit and a one-nanosecond dead-time violation. The original recordings remain unchanged. See `isolation.acquisitions` in the [raw check results](results.json) for all 20 rows in nanoseconds, their inputs and file digests.

## Run offline

```sh
python3 -B studio/checks/isolation.py
python3 -B studio/checks/electrical.py
python3 -B reve/checks/sdk_pair.py
```

The first command has no instrument dependencies. The second compares twelve historical electrical records, keeps the hardware permission false and checks the original lockout. The third exercises receive-only WaveForms calls with simulated devices and compares the raw and converted output against the supplied files.
