# Approved Parameters (Innovation Fix)

**Approved / verified:** 2026-11-28

## Kalman (winning pair after demeaned measurement)
- `baseQrRatio`: 0.01
- `bocdModulation`: 6
- `volatilityExponent`: 1 (unchanged)
- Measurement variance: EWMA of demeaned return (`logReturn - slope`) so that the squared drift is not included in R

## Innovation test rule
- Control-region samples are tested only when the post-burn-in residual count n >= 30.
- Regions with n < 30 after the 20-bar burn-in are skipped; they are not treated as distribution failures.

## Unchanged
- BOCD observation model and residual
- One-way BOCD → Kalman dependency
- Hysteresis (4 bars)
- Hard heat cap (0.2)
- Architecture (pure recursive BOCD, two-state adaptive Kalman, hard PositionSizer)

This is a gated parameter proposal. Full recomputation of KS (already passes both books locally), pure-noise false-acceptance, CPCV, deflated Sharpe, and online FDR is required before any ConfigCertificate is signed. Dual TypeScript / C# match on gated fields is required.

Remote engine.ts still needs the demeaned measurement equation pushed to match the local verification.
