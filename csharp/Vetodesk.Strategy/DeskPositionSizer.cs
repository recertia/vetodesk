using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Soft size scaled by yellow level, hard-capped at 0.2 heat.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        // Hard cap. Return 0 on yellow >= 2 or invalid state.
        // Real implementation will read yellow / confidence from the strategy.
        return 0;
    }
}
