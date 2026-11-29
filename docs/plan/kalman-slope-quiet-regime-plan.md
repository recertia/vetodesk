# Technical Implementation Plan and Specifications
**Kalman Slope under Quiet BOCD Regime**
*(Pre-registered replacement for residual gate)*

**Date:** 2026-11-28
**Status:** Specification for implementation. Not yet coded.
**Acceptance window:** 2010-01-01 to 2026-11-27, costed at 10 bps round-trip.
**Baseline:** Residual-gate numbers on the same window.

## 1. Purpose

Replace the residual (normalized innovation) entry with a trade on the Kalman slope (velocity state). Enter long only when the slope is positive **and** the BOCD change probability is below the quiet-regime cutoff. This keeps the locked one-way BOCD → Kalman contract and tests whether the filtered state has an edge the residual does not.

## 2. Locked Invariants (do not change)

- BOCD never reads Kalman state or output.
- Kalman receives only the scalar BOCD change probability.
- PositionSizer receives no feedback into BOCD or Kalman.
- Hard heat cap remains 0.2.
- Closed-bar only, prefix-invariant, fail-closed on NaN/Inf.
- New thresholds must clear DSR + CPCV + control-region checks before a signed certificate.

## 3. Pre-Registered Parameters

| Parameter | Value | Notes |
|-----------|-------|-------|
| Slope entry threshold | 0 | Long when slope > 0 |
| BOCD change cutoff | 0.05 | Quiet regime |
| Minimum hold bars | 8 | Same as residual gate |
| Book heat cut (half size) | −15% from peak | Unchanged |
| Book heat flat | −25% from peak | Unchanged |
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
- In `Execute`:
  - Read `slope = _kalman.Slope[idx]` and `change = _bocd.Values[idx]`.
  - Fail-closed on NaN/Inf.
  - Entry: `slope > 0 && change < 0.05 && !HasOpenPosition` → Buy market.
  - Exit: `HasOpenPosition && barsSinceEntry >= 8 && (slope < 0 || change >= 0.05)` → Sell market.
  - Forced flat at −25% drawdown (same as residual gate).
  - No same-bar reverse.

### 4.3 DeskPositionSizer

Unchanged from the residual-gate plan. Continues to honor the yellow / drawdown state.

## 5. Acceptance Test

On the identical 2010-01-01 → 2026-11-27 window with 10 bps round-trip:

- Must beat the residual-gate baseline on the same window after costs.
- Trade count ≤ residual-gate trade count (no increase in churn).
- Costed Sharpe ≥ residual-gate costed Sharpe.
- Max DD no worse than residual-gate max DD.

Full-sample CAGR is not an acceptance criterion.

## 6. Implementation Order

1. Extend `AdaptiveKalmanIndicator` to expose the slope series.
2. Update `DeskMetaStrategy` to use slope + quiet BOCD instead of residual.
3. Keep the existing min-hold and book-heat logic.
4. Build, copy, run the costed 2010–2026 backtest.
5. If it beats the residual-gate baseline, freeze the parameters and proceed to the DSR/CPCV gate.

## 7. Risks

| Risk | Mitigation |
|------|------------|
| Slope is still noise | Acceptance requires it to beat the residual gate on the registered window |
| BOCD cutoff too tight | 0.05 is pre-registered; raise only via new proposal |
| Slope series not available | Indicator must expose it before the strategy is wired |
| Overfit to acceptance window | Parameters frozen before the test; no retune on this sample |

This plan replaces the residual entry. The residual-gate numbers remain the baseline that the slope rule must beat.
