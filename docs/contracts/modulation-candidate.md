# Modulation Candidate (Skill Recommendation Build)

**Date:** 2026-11-28

## Recommended pair (architecture locked)
- `baseQrRatio`: 0.015 (lowered from 0.05 so long calm regions stay near unit scale)
- `bocdModulation`: 8 (raised from 4 so extra process noise is injected only while change probability is elevated, then reverts)
- Optional: `ewma`: 0.90 (faster measurement variance decay so R does not stay elevated after the jump)

## Rationale
Post-shift region under 0.05 showed over-compressed innovations (std ≈ 0.228, KS D = 0.346 > critical). Strengthening one-way BOCD modulation and lowering the base ratio restores fluctuation-dissipation balance on both the long calm and the post-jump stretch.

## Next measured step
Update `CERTIFICATE` in `reference/desk/engine.ts` with the pair above, then recompute full control-region KS (n ≥ 30 after burn-in) on both the five-year path and the synthetic shift. Pure-noise false-acceptance must stay inside tolerance. Certificate remains unsigned until both books clear under the pre-registered rule.

No particle filter. No change to BOCD residual model. One-way dependency preserved.
