using Vetodesk.Core;
using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Full heat 0.2, half at -15% from peak, zero at -25%.
/// Peak is tracked from the equity argument. No feedback into BOCD or Kalman.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    private double _peak;

    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        var sized = PerformanceGate.Size(basisPrice, equity, cash, _peak);
        _peak = sized.Peak;
        return sized.Shares;
    }
}
