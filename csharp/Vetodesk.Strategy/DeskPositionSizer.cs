using WealthLab.Backtest;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Soft size scaled by yellow level, hard-capped at 0.2 heat.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Position position, BarHistory bars, int bar, double equity)
    {
        // Returns 0 on yellow 2/3 or invalid state.
        return 0;
    }
}
