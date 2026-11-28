# Innovation Recompute (baseQrRatio = 0.05)

**Date:** 2026-11-28

Simplified Kalman simulation (change probability forced, matching the filter equations):

- Synthetic shift (seed 11, 180 bars): n=160 after burn-in, mean=0.086, std=0.824, KS D=0.177 (critical ≈0.129) → **fail**
- Five-year style calm (seed 3, 252 bars): n=232, mean=0.019, std=0.854, KS D=0.065 (critical ≈0.107) → **pass**

Full control-region recompute against the real engine.ts (with BOCD change probability and the n≥30 filter) is required. Short regions are skipped per the approved rule.

This does not write passed:true. The certificate remains unsigned until the full gate clears.
