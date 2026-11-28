# Approved Parameters (Innovation Fix)

**Approved:** 2026-11-28

## Kalman
- `baseQrRatio`: 0.05 (raised from 1e-4 so that normalized innovations are consistent with N(0,1) on control regions)
- `volatilityExponent`: 1 (unchanged)
- `bocdModulation`: 4 (unchanged)

## Innovation test rule
- Control-region samples are tested only when the post-burn-in residual count n >= 30.
- Regions with n < 30 after the 20-bar burn-in are skipped; they are not treated as distribution failures.

## Unchanged
- BOCD observation model and residual
- One-way BOCD → Kalman dependency
- Hysteresis (4 bars)
- Hard heat cap (0.2)
- Architecture (pure recursive BOCD, two-state adaptive Kalman, hard PositionSizer)

This is a gated parameter proposal. Full recomputation of KS, pure-noise false-acceptance, CPCV, deflated Sharpe, and online FDR is required before any ConfigCertificate is signed. Dual TypeScript / C# match on gated fields is required.
