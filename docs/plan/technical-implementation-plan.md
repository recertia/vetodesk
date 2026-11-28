**Complete Technical Implementation Plan and Specifications**  
**Locked-Structure Multi-Policy Desk on WealthLab**  
*(Final gap-closed version)*

**Vision.**  
One WealthLab MetaStrategy owns a fixed set of causal policies, a pure Bayesian Online Changepoint Detection (BOCD) RegimeLabel Indicator, an adaptive two-state Kalman filter whose process noise is modulated one-way by BOCD, and a hard risk PositionSizer. External agents may propose only parameter changes. Every proposal must clear a pre-registered, periodically recalibrated Deflated Sharpe Ratio (DSR) + online FDR + Combinatorial Purged Cross-Validation (CPCV) gate, a rolling control-region consistency check, and an innovation-distribution test before a versioned, signed config is loaded. Live execution remains deterministic, prefix-invariant, and fail-closed. Capital is protected by code invariants and measurable statistical honesty.

### 1. Component Specifications

**1.1 BOCD RegimeLabel Indicator**  
- Class: `BOCDRegimeIndicator : IndicatorBase`  
- Pure recursive state: truncated run-length posterior, observation-model sufficient statistics, hazard rate.  
- Outputs: change probability, expected run length, regime confidence, soft regime label, compact run-length posterior summary.  
- Observation model must pass the rolling control-region check before certification.  
- Strict one-way rule: BOCD never reads Kalman outputs.

**1.2 Adaptive Kalman State Estimator**  
- Class: `AdaptiveKalmanIndicator : IndicatorBase` (level + slope).  
- Process-noise covariance is modulated by BOCD change posterior (or expected run length) and realized volatility.  
- Constrained parameterization: single base ratio \(Q/R\) (or single scaling parameter) plus volatility exponent and BOCD modulation strength. Free independent \(Q\) and \(R\) are disallowed.  
- Outputs: level, velocity, innovation, predicted variance, Kalman gain.  
- Must pass the normalized-innovation distribution test on control regions.  
- Deterministic; prefix invariant.

**1.3 Multi-Policy Selector**  
- Fixed `IPolicy` implementations.  
- Locked decision table uses regime label, confidence, Kalman velocity, and Kalman uncertainty.  
- Structural changes follow the ADR process.

**1.4 Risk Overlay / PositionSizer**  
- Hard limits in code or versioned parameters.  
- Graduated yellow levels with hysteresis (section 5).  
- Event-override mode driven by versioned event catalog.  
- Sizing fully deterministic.

**1.5 ConfigController**  
- Sole owner of active configuration.  
- Two slots: `current` and `previous`.  
- Atomic load at bar boundary after signature/hash verification and dry-run.  
- Rollback to `previous` on decision-log mismatch, hard-limit breach, or operator command.

### 2. Versioned Contracts

**ConfigCertificate** (schema 1.0) includes Kalman parameters, control-region definition hash, latest pure-noise calibration result, and innovation-test result.

**DecisionLogEntry** (schema 1.0)

```json
{
  "schema_version": "1.0",
  "timestamp": "iso8601",
  "bar_index": 0,
  "config_hash": "sha256",
  "regime_posterior_change": 0.0,
  "regime_confidence": 0.0,
  "run_length_posterior_summary": [0.0, 0.0, 0.0],
  "kalman_level": 0.0,
  "kalman_velocity": 0.0,
  "kalman_innovation": 0.0,
  "kalman_predicted_var": 0.0,
  "active_policy": "string",
  "signal": "Buy|Sell|None",
  "size_multiplier": 1.0,
  "heat_before": 0.0,
  "heat_after": 0.0,
  "yellow_level": 0,
  "operator_status": "green|yellow|red",
  "event_override_active": false,
  "order_ids": []
}
```

### 3. Promotion Gate, Control Regions, and Calibration

**Rolling control regions.**  
Active control regions are rolling windows that pass a stationarity screen (BOCD change probability below a low threshold for a minimum bar count). The set of regions is versioned inside the ConfigCertificate. Changing the definition is a parameter change and must re-clear the gate.

**Control-region consistency check.**  
On every active control region the observation-model residuals and Kalman normalized innovations must be consistent with the assumed distribution (pre-registered Kolmogorov-Smirnov or equivalent). Failure blocks certification.

**Promotion protocol.**  
1. Typed parameter-only proposal.  
2. Freeze evaluation snapshot.  
3. Run control-region + innovation-distribution checks.  
4. Execute CPCV.  
5. Compute DSR and online FDR decision.  
6. Accept only if all thresholds are met.  
7. Emit signed certificate.

**Pure-noise calibration.**  
Initial calibration measures realized false-acceptance rate on a large pure-noise set. Lightweight recalibration (several hundred proposals) runs every fixed number of accepted configs or every calendar quarter. Result is written to the certificate ledger. Deviation outside tolerance freezes the gate until resolved.

### 4. Non-Functional Requirements and Reconciliation

| Requirement | Target | Enforcement |
|-------------|--------|-------------|
| Prefix invariance | 0 differences on signals, sizes, yellow levels, posterior summaries, and Kalman state | Nightly reconciliation |
| BOCD + Kalman latency | < 8 ms/symbol | CI |
| Config load + dry-run | < 50 ms | Measured |
| CPCV evaluation | < 30 min | Gate timeout |

Nightly reconciliation replays the last 30 trading days and asserts bit-identical signals, sizes, yellow levels, run-length posterior summaries, and Kalman state (level, velocity, predicted variance) against a reference implementation. Any discrepancy forces yellow-2.

### 5. Graduated Yellow States, Hysteresis, Event Override, and Operator Status

**Graduated levels** (example thresholds; versioned):

| Level | Condition | Effect |
|-------|-----------|--------|
| 0 (green) | High confidence, low Kalman uncertainty, normal heat | Full size |
| 1 | Moderate confidence drop or elevated uncertainty | Size × 0.5; freeze correlated entries |
| 2 | Low confidence, high change posterior, or elevated heat | Size × 0.25; no new same-direction entries |
| 3 (red) | Hard limit or operator/kill | Exits only |

**Hysteresis.**  
A change in operator status requires the underlying condition to persist for a minimum number of bars (versioned, typically 3–5). Both raw level and hysteresis-filtered status are recorded.

**Event-override catalog.**  
Versioned artifact with expiry dates. Entries may be added by typed proposal under lightweight review. Every override is reviewed in the weekly post-mortem. Repeated overrides of the same class trigger process review. Override forces yellow-2 or red for a declared number of bars and is logged.

**Operator status.**  
Single green / yellow / red derived from the hysteresis-filtered health event.  
- Green: normal.  
- Yellow: graduated yellow; no size increase or added correlated risk.  
- Red: last-certified config; no new entries. Any other action is a process violation.

### 6. Degraded-Mode Matrix

| Condition | Behavior | Recovery |
|-----------|----------|----------|
| Gate unreachable | Last certified config | Auto-resume |
| BOCD confidence collapse / NaN | Force yellow-2 | Automatic |
| Config signature/hash failure | Reject candidate | Next valid certificate |
| Decision-log write failure | Halt new entries | Operator clear |
| Late or missing bar | Skip bar | Resume |
| Event override active | Force yellow-2 or red | Automatic expiry |
| Reconciliation failure | Force yellow-2 | Clear after fix |

Chaos tests (gate kill, config corruption, late bar, heat breach) remain mandatory exit criteria.

### 7. Structural versus Parameter Changes

Parameter changes (including Kalman scaling, hysteresis length, control-region definition) follow the normal gate.  
Structural changes require ADR, full re-certification (control-region, innovation test, pure-noise calibration), and parallel paper run (60 days or 20 high-intensity days containing at least one high-volatility episode).

### 8. Health-Event Stream

Every bar the MetaStrategy emits the full health event containing config hash, regime confidence, Kalman uncertainty, raw and hysteresis-filtered yellow level, event-override flag, heat, daily P&L, certificate age, gate reachability, reconciliation status, and operator status.

### 9. Phased Build and Exit Criteria

**Phase 0 – Foundation**  
BOCD + one-way adaptive Kalman + DecisionLogEntry (with posterior summary and Kalman fields) + synthetic-shift regression test + prefix-invariant reconciliation.  
Exit: zero differences on 5 years; synthetic regime shift produces finite, monotonic yellow transitions; control-region and innovation tests implemented.

**Phase 1 – Config Control**  
ConfigCertificate + two-slot ConfigController + chaos tests.  
Exit: all chaos cases pass.

**Phase 2 – Gate, Calibration, and Observability**  
External gate with pure-noise calibration + rolling control regions + innovation test + hysteresis + event catalog + health stream + 30-day paper run.  
Exit: measured false-acceptance rate within tolerance; paper performance inside CPCV distribution; operator status stable under hysteresis.

**Phase 3 – Full Soft Sizing**  
Graduated yellow driven by BOCD + Kalman uncertainty.  
Exit: levels trigger correctly and hard limits hold.

### 10. Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Kalman–BOCD feedback oscillation | Strict one-way dependency + synthetic-shift test |
| Control-region staleness | Rolling, stationarity-screened, versioned regions |
| Calibration drift | Periodic lightweight pure-noise recalibration |
| Event-catalog drift | Versioned catalog with expiry and weekly review |
| Status flicker | Hysteresis on operator status |
| \(Q/R\) non-identifiability | Constrained ratio + innovation distribution test |
| Incomplete state reconciliation | Nightly check of posterior summary and Kalman state |
| Regime or parameter overfitting | All parameters, including Kalman and hysteresis, clear DSR + CPCV + control-region checks |

This plan is complete. All previously identified architectural, statistical, and operational gaps are closed with explicit, testable specifications. The first deliverable is the freezing of the two JSON schemas (including the new fields), the one-way BOCD→Kalman rule, the hysteresis rule, and the ConfigController state machine. All subsequent implementation builds on those contracts.