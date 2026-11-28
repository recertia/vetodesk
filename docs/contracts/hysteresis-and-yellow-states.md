# Hysteresis and Graduated Yellow States Contract

**Schema reference:** DecisionLogEntry 1.0 (yellow_level, operator_status).

## Graduated levels (example thresholds; versioned in ConfigCertificate)
| Level | Condition | Effect |
|-------|-----------|--------|
| 0 (green) | High confidence, low Kalman uncertainty, normal heat | Full size |
| 1 | Moderate confidence drop or elevated uncertainty | Size × 0.5; freeze correlated entries |
| 2 | Low confidence, high change posterior, or elevated heat | Size × 0.25; no new same-direction entries |
| 3 (red) | Hard limit or operator/kill | Exits only |

## Hysteresis
A change in operator status requires the underlying condition to persist for a minimum number of bars (versioned, typically 3–5). Both raw level and hysteresis-filtered status are recorded.

## Operator status
Single green / yellow / red derived from the hysteresis-filtered health event.
- Green: normal.
- Yellow: graduated yellow; no size increase or added correlated risk.
- Red: last-certified config; no new entries. Any other action is a process violation.

This contract is versioned with the schemas.
