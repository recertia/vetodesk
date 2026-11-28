# BOCD RegimeLabel Indicator Contract

**Schema reference:** DecisionLogEntry 1.0, ConfigCertificate 1.0  
**One-way rule:** BOCD never reads Kalman outputs.

## Requirements
- Pure recursive state: truncated run-length posterior, observation-model sufficient statistics, hazard rate.
- Outputs: change probability, expected run length, regime confidence, soft regime label, compact run-length posterior summary.
- Observation model must pass the rolling control-region check before certification.
- Deterministic and prefix-invariant.
- Implementation must use log-space for numerical stability.
- Truncation: probability-mass threshold (e.g. 1e-4) plus hard max run length for determinism.

## Open items for freeze
- Exact observation series (returns / log-returns / log-prices).
- Conjugate observation model (recommend Normal-Gamma or Student-t).
- Hazard function (constant / geometric preferred).
- Precise truncation parameters.

This contract is versioned with the schemas. Changes require re-certification.
