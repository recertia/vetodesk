**Technical Implementation Plan and Specifications**  
**C# Port of the Locked-Structure Multi-Policy Desk to WealthLab 8**  
*(TypeScript reference remains the executable specification and independent oracle)*

**Vision.**  
One WealthLab 8 UserStrategyBase owns a fixed set of causal policies, a pure recursive BOCD RegimeLabel Indicator, an adaptive two-state Kalman filter whose process noise is modulated one-way by BOCD change probability, and a hard-risk PositionSizer. External agents may propose only parameter changes. Every proposal must clear the pre-registered Deflated Sharpe Ratio + online FDR + CPCV gate, the rolling control-region consistency check, and the innovation-distribution test before a versioned, signed ConfigCertificate 1.0 is loaded. Live execution remains deterministic, prefix-invariant, and fail-closed. The C# implementation matches the TypeScript reference on all synthetic verification paths before any paper or live capital is used. The current innovation Kolmogorov-Smirnov statistic of 0.228 is recorded and blocks promotion.

**1. Project Layout**  
- `csharp/Vetodesk.Core`: pure math (BOCD, Kalman, soft sizing, policy table, gate statistics). No WealthLab types.  
- `csharp/Vetodesk.Indicators`: `BocdRegimeIndicator : IndicatorBase` and `AdaptiveKalmanIndicator : IndicatorBase`.  
- `csharp/Vetodesk.Strategy`: `DeskMetaStrategy : UserStrategyBase`, `DeskPositionSizer : PositionSizerBase`, ConfigController.  
- `csharp/Vetodesk.Tests`: xUnit tests that replay the same synthetic series used by the TypeScript desk.  
Class library targeting the .NET version shipped with WealthLab 8. Reference `WealthLab.Core` and `WealthLab.Backtest`. Deploy by copying the DLLs into the WealthLab installation folder.

**2. Component Specifications**

**2.1 Pure Math (Core)**  
- BOCD: truncated run-length posterior, Normal-Gamma sufficient statistics, hazard rate. Outputs change probability, expected run length, regime confidence, soft label, residual, compact posterior summary.  
- Adaptive Kalman: constrained Q/R ratio, process noise = base_qr_ratio × measurement × (sigma/sigmaRef)^exponent × (1 + modulation × change). One-way: only the scalar change probability is accepted.  
- Soft size: confidence × uncertainty pressure, scaled by yellow level, hard-capped at 0.2 heat.  
- Policy table: locked decision table (trend-follow, mean-revert, stand-aside) driven by label, confidence, velocity, yellow.  
- All functions pure and deterministic. State is fully reconstructible from the price series alone. No new parameters or alternative formulas are introduced. Any difference from the TypeScript is a bug.

**2.2 Indicators**  
- `BocdRegimeIndicator : IndicatorBase`. Private recursive state. `Populate()` walks closed bars. Never reads Kalman.  
- `AdaptiveKalmanIndicator : IndicatorBase`. Accepts BOCD change probability as a parameter or companion series. Outputs level, velocity, innovation, predicted variance, normalized innovation.  
- Both support closed-bar only for the live path. State lives in the indicator instance.

**2.3 Position Sizer**  
- `DeskPositionSizer : PositionSizerBase`. `SizePosition` receives the current yellow level, confidence, and predicted variance from the strategy. Applies soft size and hard heat limit. Returns 0 on yellow 2/3 or on any invalid state.

**2.4 MetaStrategy**  
- `DeskMetaStrategy : UserStrategyBase`.  
  - `Initialize`: create indicators, load last signed certificate, run dry-run.  
  - `Execute`: on each closed bar, update BOCD then Kalman then policy then sizer. Place trade or stand aside. Write DecisionLogEntry. Apply hysteresis. Check health and degraded modes.  
  - Two-slot ConfigController performs atomic swap only at bar boundary after signature and dry-run success. Rollback on heat breach or chaos.

**2.5 Supporting Systems**  
- ConfigCertificate 1.0 model (nested Kalman, pure-noise, innovation_test, control-region hash, yellow thresholds, event-catalog hash). Schema validation rejects additional properties.  
- Promotion gate: deflated Sharpe, online FDR with gamma_t, CPCV with 4-bar embargo, control-region KS, innovation distribution test.  
- Calibration ledger, event catalog with expiry, health-event stream (12 fields), degraded-mode matrix with recovery paths.  
- Structural lock: PARAMETER_KEYS vs STRUCTURAL_KEYS. ADR does not authorize load.  
- DecisionLogEntry schema 1.0 is written every closed bar and validated on write. Extra fields are rejected.

**3. Equivalence Contract with TypeScript**  
On every synthetic path used by the TypeScript desk (synthetic-shift, five-year prefix, pure-noise set):  
- Posterior change, confidence, expected run, map run, entropy match within 1e-12.  
- Kalman level, velocity, predicted variance, normalized innovation match within 1e-12.  
- Raw yellow, filtered yellow, signal, size multiplier, exposure match exactly.  
- 30-day reconciliation oracle: zero differences. Mismatch forces yellow 2.  
- Prefix invariance: cutting the series at 60% and replaying matches the full run at the cut point.

**4. Promotion Gate**  
Unchanged from the locked plan. The current book records innovation_test.passed = false and p_value_or_statistic = 0.228. Any certificate that claims passed = true is rejected. Periodic pure-noise recalibration continues. Gate re-opens only when control-region definition changes and the new regions pass the innovation test.

**5. Non-Functional Requirements**  
- Deterministic: no wall-clock time in the hot path. Seeded RNG only for calibration tests.  
- Latency: BOCD + Kalman < 8 ms per symbol on closed bar. Config load < 50 ms. CPCV < 30 min.  
- Fail-closed: any NaN, signature failure, late bar, or reconciliation mismatch forces yellow 2 or 3 and zero new entries.  
- Prefix-invariant and reproducible from bars alone.

**6. Phased Build**  
**Phase 0 – Pure Math Match**  
Port Core. Exit: unit tests pass bit-for-bit (or 1e-12) against TypeScript on all golden series.  
**Phase 1 – Indicator Wrappers**  
Exit: indicators produce the same values as Core when fed the same bars. One-way rule enforced.  
**Phase 2 – Sizer and Strategy Skeleton**  
Exit: strategy on synthetic path produces matching decision log.  
**Phase 3 – Controller and Certificate**  
Exit: signed ConfigCertificate 1.0 loads, rejects bad signatures and structural keys, rolls back on heat breach. Innovation.passed=false rejects non-boot certificates.  
**Phase 4 – Gate, Regions, Ledger, Health**  
Exit: full promotion path refuses to sign while innovation fails. Hysteresis stable. Event catalog expires.  
**Phase 5 – WealthLab Reconciliation**  
Exit: 30-day oracle and five-year prefix match inside a WealthLab backtest.  
**Phase 6 – Paper**  
Exit: 30-day paper run. False-acceptance inside 3–7%. Operator status stable. Hard limits hold.  
**Phase 7 – Live Readiness**  
Exit: health stream clean, nightly reconciliation against TypeScript oracle passes, degraded-mode recovery verified.

**7. Risks and Mitigations**  
| Risk | Mitigation |  
|------|------------|  
| Floating-point divergence | Strict tolerance tests; pure math first; same math library where possible |  
| WealthLab bar timing / partial bars | Closed-bar only path; prefix invariance tests |  
| State leakage across symbols | Per-symbol state in strategy instance |  
| Schema drift | Hand-checked models against ConfigCertificate 1.0 |  
| Innovation fail ignored | Explicit check: certificate with passed=true is rejected on current book |  
| Structural change sneaks in | Key classification + ADR does not authorize load |  

This plan preserves every invariant of the original locked specification. The TypeScript reference remains the golden oracle. The innovation test failure is recorded and continues to block promotion. The C# pure math must be implementable from the TypeScript source alone.
