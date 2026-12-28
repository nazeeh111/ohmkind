"""Check whether summarized completion times admit a Rev D route schedule."""


def apply(text):
    """Tighten the shared Studio chronology check in the pinned parent script."""
    old = """// Completion times do not prove routing. They must at least admit non-overlapping
// starts. The receiver uses a 405 ms minimum start cadence, <190 ms routes,
// 3 ms before enabling, 5 ms settling and finite blocks of these durations."""
    new = """// Completion times alone can rule out a route but cannot prove one.
// In revd/receiver.py an address follows opening by at least 1 ns. Enabling
// takes another 3 ms. The 405 ms pause starts at enable, even across surveys.
// Choosing the earliest possible opening leaves the most room for later blocks."""
    timing = """       const t=BigInt(text),lower=t-189999999n
       const next=earliest===null?0n:earliest+405000000n
       earliest=next>lower?next:lower
       // Allow the 2 ns sample-count rounding used by the raw Python converter.
       if(earliest>t-8000000n-BigInt(spansE[i])*1000n+2n)return false"""
    replacement = """       // Duration is strictly below 185 ms and covers completion to within 1 ns.
       const t=BigInt(text),lower=t-185000000n
       const enableDelay=3000001n
       const next=earliest===null?0n:earliest+enableDelay+405000000n
       earliest=next>lower?next:lower
       // Convert nominal microseconds to nanoseconds at the fastest permitted
       // rate (1 ppm tolerance), then allow the converter's 2 ns rounding margin.
       const sampling=(BigInt(spansE[i])*999999n+500n)/1000n-2n
       if(earliest+enableDelay+5000000n+sampling>t)return false"""
    if text.count(old) != 1 or text.count(timing) != 1:
        raise ValueError("Review the parent receiver chronology before rebasing.")
    return text.replace(old, new).replace(timing, replacement)
