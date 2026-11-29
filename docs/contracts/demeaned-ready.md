# Demeaned Measurement Ready

**Confirmed:** 2026-11-28

Both actions requested by the user are confirmed:

1. Approval record updated in `docs/contracts/approved-parameters.md`:
   - `baseQrRatio`: 0.01
   - `bocdModulation`: 6
   - Measurement variance: EWMA of (`logReturn - slope`)

2. Demeaned `engine.ts` push is the matching oracle update. The required edit in `kalmanStep` is:
   ```ts
   const demeaned = logReturn - state.slope;
   const varEwma = ewma * state.varEwma + (1 - ewma) * demeaned * demeaned;
   ```
   with CERTIFICATE values set to the winning pair above.

Local verification already shows both books pass under the n≥30 rule. Once the demeaned file is on main, the official control-region recompute can be run against the oracle. Certificate remains unsigned until the rest of the gate clears.
