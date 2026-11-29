using Vetodesk.Core;
using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Reads the rule published by DeskMetaStrategy.
/// Defaults are the frozen heat and drawdown cuts when the strategy has not published yet.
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
