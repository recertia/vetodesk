# Desk Performance Gate — Technical Implementation Plan

**Locked-structure multi-policy desk. One-way BOCD → Kalman. Hard PositionSizer.**

## 1. Problem

The current `DeskMetaStrategy` on `main` buys when the Adaptive Kalman normalized innovation is positive and sells when it is negative. That residual is constructed to be approximately N(0,1). Trading its sign produces ~650 trades per year on a four-name book. The 18.5 % full-sample CAGR is dominated by 1980–1999. Post-2000 returns are mid-single to low-double digit with a −41 % drawdown. BOCD is computed and unused. Costs are not applied.

## 2. Invariants (unchanged)

- BOCD never reads Kalman state. The only scalar that flows BOCD → Kalman is the change probability.
- Live execution remains deterministic, prefix-invariant, and fail-closed.
- Hard heat cap remains 0.2.
- All new parameters clear the existing DSR + CPCV + control-region gate before certification.

## 3. Required changes

### 3.1 Entry gate (both conditions)

Open a position only when **both** are true:

- `|normalized innovation| > 1.5`
- BOCD change probability `< 0.05`

Either condition alone is insufficient. The innovation must be large relative to the filter, and the regime must not be in a shift.

### 3.2 Minimum hold

After entry, ignore exit signals for a minimum of 5 bars (configurable, target 5–10). This is a turnover control, not an alpha source. Target well under 100 trades per year on a five-name book.

### 3.3 Book-level heat visible to the PositionSizer

Expose a yellow / drawdown state that `DeskPositionSizer.SizePosition` can read:

- At −15 % from the equity peak, cut size in half.
- At −25 %, return 0 (go flat) until the gate resets.

The strategy computes the state. The sizer enforces it. No feedback into BOCD or Kalman.

### 3.4 Costed retest (acceptance test)

Re-run the identical symbols and bars on the 2010–2026 window only, with 10 bps round-trip costs, before and after the gate. Accept the change only if:

- Turnover falls by a large factor (target ≥ 5× reduction).
- Costed Sharpe on that window does not collapse.

Full-sample CAGR is not an acceptance criterion.

## 4. Implementation steps

1. **Indicators remain pure.** No change to `BocdRegimeIndicator` or `AdaptiveKalmanIndicator` `Populate` methods.
2. **Strategy**
   - In `Initialize`, create both indicators, set `Parameters[0].Value = bars.Close`, call `Populate`.
   - Track last entry bar and current book drawdown.
   - In `Execute`, apply the dual gate and the min-hold before calling `PlaceTrade`.
3. **Sizer**
   - Add a public property or method the strategy can set (yellow level or peak-to-trough drawdown).
   - `SizePosition` reads that state and returns the capped share count or 0.
4. **Tests**
   - Golden-path unit test: high innovation + low BOCD change → trade; high BOCD change → no trade.
   - Min-hold test: exit signal inside the hold window is ignored.
   - Sizer test: −15 % drawdown halves size; −25 % returns 0.
5. **Paper / retest**
   - Costed 2010–2026 backtest with the gate.
   - 30-day paper with innovation and BOCD change logged on every entry.

## 5. Exit criteria

- Dual gate and min-hold are live in `DeskMetaStrategy`.
- Sizer enforces the book-level heat cut.
- Costed 2010–2026 retest shows ≥ 5× turnover reduction without Sharpe collapse.
- One-way BOCD → Kalman contract is unchanged (reflection test still passes).

## 6. Risks

| Risk | Mitigation |
|------|------------|
| Thresholds overfit to the full history | Pre-register 1.5 / 0.05 / 5-bar; judge only on 2010–2026 |
| Sizer state is stale | Strategy writes the state on every bar before sizing |
| Min-hold hides a real regime shift | BOCD change probability can still force a flat via the sizer |
| Cost model is wrong | Run 5 bps and 15 bps as sensitivity |
