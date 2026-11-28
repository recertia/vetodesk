# Vetodesk

Locked-Structure Multi-Policy Desk on WealthLab.

## Layout
- `docs/schemas/` — frozen JSON schemas (ConfigCertificate, DecisionLogEntry)
- `docs/contracts/` — mathematical and operational contracts, including `phase-0-freeze.md`
- `docs/plan/` — technical implementation plan and C# port companion plan
- `reference/desk/` — deterministic reference through phase 10, plus schema-1.0 certificate, ADR paper result, and nightly tape (innovation still fails)
- `calibration/` — pure-noise sets and control-region definitions
- `tests/` — synthetic-shift and reconciliation tests

Local source of truth for documents: `d:\\vetodesk`.

## C# Port
See `docs/plan/csharp-port-technical-implementation-plan.md`. TypeScript remains the independent oracle. Innovation KS 0.228 remains a hard block.
