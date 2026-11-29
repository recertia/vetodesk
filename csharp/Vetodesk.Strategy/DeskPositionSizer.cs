using Vetodesk.Core;
using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Reads the rule published by DeskMetaStrategy, including the live heat and drawdown sliders.
/// Slider defaults apply only when the strategy has not published yet.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    private double _peak;

    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        var sized = PerformanceGate.Size(basisPrice, equity, cash, _peak, DeskRun.Rule);
        _peak = sized.Peak;
        return sized.Shares;
    }
}
