# Additional refusal and observability checks

The primary C trial is already defined in [PLAN.md](PLAN.md). Keep the following sensitivity exercises separate from its accuracy and latency statistics. Do not tune or replace primary thresholds using these exercises.

1. Every otherwise healthy passive record must lose its healthy verdict for a missing pair, stale contact revision, missing value, uncertain contact, missing acquisition ID, unknown tag, wrong load binding or unqualified pickup. Target 40/40 withheld or rejected. No positive repair decision from an unresolved record.
2. Evaluate the 20 tag values on the assumed divider under a common switch resistance, reference variation, noise, extra series resistance on the tag itself and 3-frame stability. Target zero incorrect accepted identifiers for the nominal cases. Report rejected readings and silent misidentification separately at all stress levels. The challenge cannot prove that a resistor tag reliably identifies an arbitrary physical part.
3. Check the prospective three-period trial allocation independently of any human measurements. Each participant slot must contain each system and each circuit family once. All six system orders must occur equally often. A scoring template must return no human effect with no data. Verify missed diagnoses, false alarms, timeouts and paired summaries with temporary in-memory fixtures.
