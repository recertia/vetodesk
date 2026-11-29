# Vetodesk C# Port

WealthLab 8 host for the Locked-Structure Multi-Policy Desk.

## Projects
- **Vetodesk.Core**: pure math matching the TypeScript oracle (BOCD, demeaned adaptive Kalman, sizing, policy). No WealthLab types.
- **Vetodesk.Indicators**: `BocdRegimeIndicator` and `AdaptiveKalmanIndicator` deriving from `IndicatorBase`.
- **Vetodesk.Strategy**: `DeskMetaStrategy` (`UserStrategyBase`) and `DeskPositionSizer`.
- **Vetodesk.Tests**: xUnit tests against the same synthetic series as the TypeScript reference.

## Current locked parameters
- `BaseQrRatio = 0.01`
- `BocdModulation = 6`
- Measurement variance: EWMA of demeaned return (`logReturn - slope`)

## Build
Target net8.0. Reference WealthLab.Core and WealthLab.Backtest from the WealthLab 8 installation folder in the Indicators and Strategy projects, then:

```bash
dotnet build csharp/Vetodesk.sln -c Release
```

Copy the output DLLs into the WealthLab installation folder and restart. TypeScript remains the independent oracle. Certificate stays unsigned until the full gate clears.
