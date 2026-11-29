using WealthLab.Core;
using WealthLab.Backtest;
using Vetodesk.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Soft size scaled by yellow level, hard-capped at 0.2 heat.
/// Returns 0 on yellow >= 2 or invalid state.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        // Placeholder: real soft-size logic from Core will be wired once yellow/confidence/variance are available from the strategy.
        // For now, fail-closed.
        if (equity <= 0 || double.IsNaN(equity) || double.IsInfinity(equity))
            return 0;

        // Hard cap example: never exceed 0.2 heat
        const double maxHeat = 0.2;
        // Real implementation will read yellow level, confidence, predicted variance from strategy state.
        return 0;
    }
}
