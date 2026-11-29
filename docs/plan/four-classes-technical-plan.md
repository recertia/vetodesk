# Technical Plan: Four WealthLab Wrapper Classes

**Goal.** Make `BocdRegimeIndicator`, `AdaptiveKalmanIndicator`, `DeskMetaStrategy`, and `DeskPositionSizer` discoverable and functional in WealthLab 8 while matching the TypeScript oracle (baseQrRatio = 0.01, bocdModulation = 6, demeaned EWMA).

Architecture remains locked: one-way BOCD → Kalman, hard heat cap 0.2, fail-closed, prefix-invariant, closed-bar only.

## 1. BocdRegimeIndicator : IndicatorBase

**File:** `csharp/Vetodesk.Indicators/BocdRegimeIndicator.cs`

**Requirements**
- Derive from `IndicatorBase`.
- Private recursive BOCD state (Normal-Gamma run-length posterior). Never reads Kalman output.
- `Populate()` walks only closed bars. Outputs change probability (primary series). Secondary series or parameters for confidence, expected run, residual.
- Required overrides: `Name`, `Abbreviation`, `HelpDescription`, `DefaultColor`, `IsSmoother`.
- Optional: `CalculatePartialValue` for chart streaming (live path still closed-bar only).
- Must match TypeScript `bocdStep` within 1e-12 on synthetic paths.

**Discovery**
WealthLab lists any public class deriving from `IndicatorBase` in a DLL in the install folder.

## 2. AdaptiveKalmanIndicator : IndicatorBase

**File:** `csharp/Vetodesk.Indicators/AdaptiveKalmanIndicator.cs`

**Requirements**
- Derive from `IndicatorBase`.
- Accepts BOCD change probability as a parameter or companion series (one-way).
- Measurement variance = EWMA of demeaned return (`logReturn - slope`).
- Process noise = baseQrRatio × measurement × (sigma/sigmaRef)^exponent × (1 + bocdModulation × change).
- Outputs: level (primary), velocity, innovation, predicted variance, normalized innovation (as parameters or additional series).
- Uses `Vetodesk.Core.AdaptiveKalman`.
- Must match TypeScript `kalmanStep` within 1e-12.

## 3. DeskMetaStrategy : UserStrategyBase

**File:** `csharp/Vetodesk.Strategy/DeskMetaStrategy.cs`

**Requirements**
- Derive from `UserStrategyBase`.
- `Initialize(BarHistory bars)`: create indicators, load last signed ConfigCertificate 1.0, run dry-run, set up ConfigController (two-slot).
- `Execute(BarHistory bars, int idx)`: on each closed bar only:
  1. Update BOCD.
  2. Pass change probability to Kalman (one-way).
  3. Select policy from locked table.
  4. Request size from DeskPositionSizer.
  5. Place trade or stand aside.
  6. Write DecisionLogEntry.
  7. Apply hysteresis.
  8. Check health and degraded modes.
- Fail-closed: any NaN, signature failure, or reconciliation mismatch forces yellow 2/3 and zero new entries.
- Prefix-invariant: state fully reconstructible from bars alone.

**Discovery**
WealthLab lists any public class deriving from `UserStrategyBase` under Strategies → Compiled Strategies.

## 4. DeskPositionSizer : PositionSizerBase

**File:** `csharp/Vetodesk.Strategy/DeskPositionSizer.cs`

**Requirements**
- Derive from `PositionSizerBase`.
- `SizePosition(...)` receives yellow level, confidence, and predicted variance from the strategy.
- Soft size = confidence × uncertainty pressure, scaled by yellow level (1.0 / 0.5 / 0.25 / 0).
- Hard cap at 0.2 heat. Returns 0 on yellow 2/3 or any invalid state.
- Uses `Vetodesk.Core` sizing functions.

## Build and Deploy

1. Indicators project references `WealthLab.Core.dll`.
2. Strategy project references `WealthLab.Core.dll` and `WealthLab.Backtest.dll`.
3. Both reference `Vetodesk.Core`.
4. `dotnet build csharp/Vetodesk.sln -c Release`
5. Copy the three DLLs to the WealthLab 8 folder. Restart.

## Verification

- Indicators and strategy appear in WealthLab UI.
- Phase 0: Core match tests against TypeScript oracle (1e-12).
- Phase 1: Indicators produce the same values as Core.
- Phase 2: Strategy decision log matches TypeScript on synthetic paths.
- Certificate remains unsigned until full gate (pure-noise, CPCV, DSR, FDR) clears.

## Non-functional

- Deterministic, no wall-clock in hot path.
- Per-symbol state.
- Closed-bar only for live path.
- Fail-closed on any invariant breach.
