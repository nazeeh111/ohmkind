"""Specification model solely for interlock fault injection. No hardware outputs."""
import math

COMMON = ('current_limiter','ground_map','inputs_protected','common_mode','watchdog',
          'break_confirmed','no_external_source','stimuli_open','healthy')
COLD = ('isolated','power_open','bleed_complete','all_nodes_checked')
PRE = ('no_short','wiring','polarity','identity','contact','model')

def eligible(operation, evidence, revision, now):
    if operation not in ('continuity','impedance','power','sense'):
        return False
    required = COMMON + COLD
    if operation in ('power','sense'):
        required += PRE
    if operation == 'sense':
        required = COMMON + PRE + ('powered_within_limits',)
    if operation == 'impedance':
        required += ('rlc_cal','drive_limited','isolated_part')
    if operation == 'continuity':
        required += ('drive_limited',)
    if operation == 'sense':
        required += ('scan_cal',)
    try:
        return (type(revision) is int and revision >= 0 and
                type(evidence['revision']) is int and evidence['revision']==revision and
                all(type(t) in (int,float) and math.isfinite(t) for t in (now,evidence['stamp'])) and
                0 <= now-evidence['stamp'] <= .05 and
                all(evidence[k] is True for k in required) and
                (operation=='sense' or
                 (type(evidence['residual']) is list and len(evidence['residual'])==12 and
                  all(type(x) in (float,int) and math.isfinite(x) and abs(x)<.01
                      for x in evidence['residual']))))
    except (KeyError, TypeError, ValueError, OverflowError):
        return False

def pairs(strips):
    # Fixed simultaneous reference and target. Separate calls are sequential.
    ref, *others = strips
    if len(set(strips)) != len(strips) or any(type(i)!=int or not 1<=i<=12 for i in strips):
        raise ValueError("bad route")
    return [(ref,x) for x in others]
