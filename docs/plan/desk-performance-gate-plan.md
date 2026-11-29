# Technical Implementation Plan and Specifications
**DeskMetaStrategy Performance Gate**
*(Pre-registered, locked-architecture version)*

**Date:** 2026-11-28
**Status:** Specification for implementation. Not yet coded.
**Acceptance window:** 2010-01-01 to 2026-11-27, costed at 10 bps round-trip.

## 1. Purpose

Replace the zero-cross of the Kalman innovation with a gated entry that requires both a large residual and a quiet BOCD regime, add a minimum hold, and make the book-level heat state visible to the PositionSizer. All changes preserve the locked one-way BOCD → Kalman contract.

## 2. Locked Invariants (do not change)

- BOCD never reads Kalman state or output.
- Kalman receives only the scalar BOCD change probability.
- PositionSizer receives no feedback into BOCD or Kalman.
- Hard heat cap remains 0.2.
- Closed-bar only, prefix-invariant, fail-closed on NaN/Inf.
- Parameters (including the new thresholds) must clear DSR + CPCV + control-region checks before a signed certificate.

## 3. Pre-Registered Parameters

These values are fixed for the first implementation and the 2010–2026 costed test. They may be changed only by a new proposal that clears the gate.

| Parameter | Value | Location |
|-----------|-------|----------|
| Innovation entry threshold | 1.5 | Strategy |
| BOCD change cutoff | 0.05 | Strategy |
| Minimum hold bars | 8 | Strategy |
| Book heat cut (half size) | −15% from peak | Sizer / shared state |
| Book heat flat | −25% from peak | Sizer / shared state |
| Round-trip cost for acceptance | 10 bps | Backtest setting |

## 4. Component Changes

### 4.1 DeskMetaStrategy

**File:** `csharp/Vetodesk.Strategy/DeskMetaStrategy.cs`

- In `Initialize`, construct both `BocdRegimeIndicator` and `AdaptiveKalmanIndicator` on `bars.Close`.
- Plot both.
- In `Execute` (closed bar only):
  - Read `innov = _kalman.Values[idx]` and `change = _bocd.Values[idx]`.
  - Fail-closed if either is NaN/Inf.
  - Track `barsSinceEntry` for the current position.
  - Entry: if `Math.Abs(innov) > 1.5 && change < 0.05 && !HasOpenPosition` → `PlaceTrade(Buy, Market)`.
  - Exit: if `HasOpenPosition && barsSinceEntry >= 8 && innov < 0` → `PlaceTrade(Sell, Market)`.
  - Do not reverse on the same bar.

### 4.2 Book-level state visible to the sizer

**New shared state (minimal):**
- A static or injected `DeskBookState` with `PeakEquity` and `CurrentEquity` (updated by the strategy or by WealthLab equity callbacks if available).
- Yellow level derived from drawdown:
  - Yellow 0: drawdown > −15%
  - Yellow 1: −25% < drawdown ≤ −15%
  - Yellow 2: drawdown ≤ −25%

### 4.3 DeskPositionSizer

**File:** `csharp/Vetodesk.Strategy/DeskPositionSizer.cs`

- Read yellow level from `DeskBookState`.
- Base shares = `floor(0.2 * equity / basisPrice)`.
- If yellow 1: return half the base shares.
- If yellow 2: return 0.
- Still fail-closed on NaN/Inf or non-positive equity/price.

### 4.4 Indicators

No changes to `BocdRegimeIndicator` or `AdaptiveKalmanIndicator` population logic. They already produce the required series.

## 5. Acceptance Test

Before any certificate is signed:

1. Run the identical symbol set and date range 2010-01-01 → 2026-11-27 with 10 bps round-trip.
2. Record: trade count, CAGR, max DD, Sharpe, underwater %, time in market.
3. Accept only if:
   - Trade count falls by at least 4× versus the zero-cross rule on the same window.
   - Costed Sharpe does not fall below 0.4.
   - Max DD does not exceed −30%.
4. Full-sample 1960–2026 CAGR is not an acceptance criterion.

## 6. Implementation Order

1. Add `DeskBookState` (static class or simple holder).
2. Update `DeskMetaStrategy` with the dual-indicator gate and min-hold.
3. Update `DeskPositionSizer` to honor yellow level.
4. Build, copy, run the 2010–2026 costed backtest, record metrics.
5. If the acceptance numbers hold, freeze the parameters in `docs/contracts/approved-parameters.md` and proceed to the existing DSR/CPCV gate.

## 7. Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Thresholds overfit to 2010–2026 | Pre-registered; any change requires a new proposal |
| Sizer cannot see equity peak | Explicit `DeskBookState` updated on every bar |
| BOCD cutoff too tight (no trades) | Start at 0.05; if trade count is near zero, raise to 0.10 only via new proposal |
| Min-hold too long | 8 bars is the registered value; do not tune on the acceptance window |

This plan is the contract for the next code change. Implementation follows these specs exactly.
