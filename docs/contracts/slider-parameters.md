# Slider parameters are not frozen

**Unfrozen:** 2026-11-29

The six WealthLab Strategy Settings own the live trading rule. Changing a slider changes the next backtest. It does not require a new certificate.

| Slider | Starting value | Range |
|---|---|---|
| Slope Threshold | 0 | −0.01 to 0.01 |
| BOCD Change Cutoff | 0.05 | 0 to 0.5 |
| Min Hold Bars | 8 | 1 to 40 |
| Half Drawdown | −0.15 | −0.50 to 0 |
| Flat Drawdown | −0.25 | −0.60 to −0.05 |
| Max Heat | 0.20 | 0.05 to 0.50 |

Starting values are the positions the sliders open on. They are not a lock.

Still frozen, and not on a slider:

- BOCD hazard, Normal-Gamma prior, truncation, and run-length cap
- Kalman base Q/R, volatility exponent, BOCD modulation, EWMA of R, sigma reference
- One-way BOCD to Kalman dependency
- Residual-gate constants used only by `Decide`
