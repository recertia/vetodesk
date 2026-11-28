# Adaptive Kalman State Estimator Contract

**Schema reference:** DecisionLogEntry 1.0, ConfigCertificate 1.0  
**Dependency:** Receives BOCD change posterior or expected run length (one-way).

## Requirements
- Class: AdaptiveKalmanIndicator : IndicatorBase (level + slope).
- Process-noise covariance modulated by BOCD change posterior (or expected run length) and realized volatility.
- Constrained parameterization: single base ratio Q/R (or single scaling parameter) plus volatility exponent and BOCD modulation strength. Free independent Q and R are disallowed.
- Outputs: level, velocity, innovation, predicted variance, Kalman gain.
- Must pass the normalized-innovation distribution test on control regions.
- Deterministic; prefix invariant.

## Open items for freeze
- Exact state model (local linear trend on price or return).
- Precise modulation function.
- Innovation test parameters (pre-registered KS or equivalent).

This contract is versioned with the schemas. Changes require re-certification.
