# Phase 0 working freeze

These values complete the contracts the plan left as versioned parameters. They are the initial pre-registration. Pure-noise calibration may move promotion thresholds. It may not move the one-way rule, the schemas, or the regime-label vocabulary without an ADR.

## BOCD

- Observation: one-bar log return of the close. Causal. No future bars.
- Model: Adams and MacKay message passing in log space. Normal-Gamma conjugate, Student-t predictive.
- Hazard: constant, H = 1/250. Prior hyperparameters and the hazard are certificate parameters.
- Truncation: drop tail mass below 1e-4, then renormalize. Hard cap 512 run lengths.
- Logged summary: [expected run length, MAP run length, posterior entropy].
- Change probability: P(run length = 0 | data).
- Confidence: 1 − H(p) / log(K), clipped to [0, 1].
- Soft labels, and only these: shift if change probability ≥ 0.25; uncertain if confidence < 0.55; established if expected run length ≥ 40 and confidence ≥ 0.55 and not a shift; forming otherwise.
- BOCD never reads Kalman outputs.

## Kalman

- Local linear trend on log price. Observation is log close.
- R tracks realized variance and is not free.
- Q = base_qr_ratio × R × (σ / σ_ref) ^ exponent × (1 + modulation × change probability).
- Certificate carries only base_qr_ratio, volatility_exponent, and bocd_modulation_strength.
- Normalized innovation z = innovation / sqrt(predicted variance).

## Tests and regions

- Kolmogorov-Smirnov against N(0, 1) on every control region with at least 30 bars, α = 0.01, for both Kalman innovations and BOCD residuals.
- Stationarity screen: change probability below 0.02 for at least 40 contiguous bars.
- Definition hash is control_region_definition_hash.

## Gate

- Deflated Sharpe probability of skill ≥ 0.95.
- Online FDR α = 0.10.
- CPCV with embargo at least the maximum holding period.
- Recalibrate 400 pure-noise proposals every 10 accepted certificates or each calendar quarter.
- Tolerance ±2 percentage points. Outside tolerance, the gate freezes.

## Operations

- Hysteresis: 4 closed bars. Raw level and filtered status are both logged.
- ConfigController: current and previous. Atomic load at the bar boundary after signature, hash, and dry-run.
- Reconciliation oracle is an independent deterministic implementation. A difference on the last 30 trading days forces yellow-2.
- Phase 0 exit: zero differences on 5 years, finite monotonic yellow transitions on a synthetic regime shift, control-region and innovation tests implemented.
