using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Locked-structure multi-policy desk. BOCD → Kalman → policy → hard PositionSizer.
/// </summary>
public class DeskMetaStrategy : UserStrategyBase
{
    public override void Initialize(BarHistory bars)
    {
        // Load signed certificate, create indicators, dry-run.
    }

    public override void Execute(BarHistory bars, int idx)
    {
        // Closed-bar path only. Fail-closed.
    }
}
