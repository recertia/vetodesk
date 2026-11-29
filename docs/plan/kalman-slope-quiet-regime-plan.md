# Technical Implementation Plan and Specifications
**Kalman Slope under Quiet BOCD Regime**
*(Pre-registered replacement for residual gate)*

**Date:** 2026-11-28
**Status:** Implemented. The six trading parameters are unfrozen as of 2026-11-29 and live on the strategy sliders. This table is the starting slider position, not a lock. See `docs/contracts/slider-parameters.md`.
**Acceptance window:** 2010-01-01 to 2026-11-27, costed at 10 bps round-trip.
**Baseline:** Residual-gate numbers on the same window.

## 1. Purpose

Replace the residual (normalized innovation) entry with a trade on the Kalman slope (velocity state). Enter long only when the slope is positive **and** the BOCD change probability is below the quiet-regime cutoff. This keeps the locked one-way BOCD → Kalman contract and tests whether the filtered state has an edge the residual does not.

## 2. Locked Invariants (do not change)

- BOCD never reads Kalman state or output.
- Kalman receives only the scalar BOCD change probability.
- PositionSizer receives no feedback into BOCD or Kalman.
- Closed-bar only, prefix-invariant, fail-closed on NaN/Inf.
- Certificate constants (hazard, prior, base Q/R, modulation, EWMA) stay fixed.
- New observation-model changes must clear DSR + CPCV + control-region checks before a signed certificate.

Heat, slope threshold, BOCD cutoff, hold, and the two drawdown cuts are strategy sliders. They are not in this lock.

## 3. Starting Slider Values

| Parameter | Starting value | Notes |
|-----------|-------|-------|
| Slope entry threshold | 0 | Long when slope is above the slider |
| BOCD change cutoff | 0.05 | Quiet regime |
| Minimum hold bars | 8 | Same as residual gate |
| Book heat cut (half size) | −15% from peak | Slider |
| Book heat flat | −25% from peak | Slider |
| Max heat | 0.20 | Slider, range 0.05 to 0.50 |
| Round-trip cost for acceptance | 10 bps | Unchanged |

## 4. Component Changes

### 4.1 AdaptiveKalmanIndicator

**File:** `csharp/Vetodesk.Indicators/AdaptiveKalmanIndicator.cs`

- Continue to write the normalized innovation to `Values` (diagnostic).
- Add a public `TimeSeries Slope` (or a second plottable series) that receives the filtered velocity / level-change from `AdaptiveKalman.Step`.
- Population logic otherwise unchanged. BOCD remains one-way.

### 4.2 DeskMetaStrategy

**File:** `csharp/Vetodesk.Strategy/DeskMetaStrategy.cs`

- Construct both indicators on `bars.Close` and call `Populate`.
- Read the six Strategy Settings and publish them as the live rule.
- In `Execute`:
  - Read `slope = _kalman.Slope[idx]` and `change = _bocd.Values[idx]`.
  - Fail-closed on NaN/Inf.
  - Entry and exit use the live slider rule, not hard-coded constants.
  - No same-bar reverse.

### 4.3 DeskPositionSizer

Reads the same live rule for heat and the two drawdown cuts.

## 5. Acceptance Test

On the identical 2010-01-01 → 2026-11-27 window with 10 bps round-trip:

- Must beat the residual-gate baseline on the same window after costs.
- Trade count ≤ residual-gate trade count (no increase in churn).
- Costed Sharpe ≥ residual-gate costed Sharpe.
- Max DD no worse than residual-gate max DD.

Full-sample CAGR is not an acceptance criterion. Later slider moves are operator runs. They are not a retune of this acceptance result.

## 6. Implementation Order

1. Extend `AdaptiveKalmanIndicator` to expose the slope series.
2. Update `DeskMetaStrategy` to use slope + quiet BOCD instead of residual.
3. Keep the existing min-hold and book-heat logic as slider defaults.
4. Build, copy, run the costed 2010–2026 backtest.
5. Expose the six trading parameters as WealthLab sliders and stop treating them as frozen.

## 7. Risks

| Risk | Mitigation |
|------|------------|
| Slope is still noise | Acceptance requires it to beat the residual gate on the registered window |
| Slider moved after the acceptance run | The acceptance result stands for the starting values. A later slider setting is a separate run |
| Slope series not available | Indicator must expose it before the strategy is wired |
| Overfit by moving sliders on the same sample | Sliders are allowed. They do not rewrite the recorded acceptance result |

This plan replaces the residual entry. The residual-gate numbers remain the baseline that the slope rule must beat. The residual `Decide` path stays on its own constants.
