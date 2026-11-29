using WealthLab.Backtest;
using WealthLab.Core;
using Vetodesk.Indicators;

namespace Vetodesk.Strategy;

/// <summary>
/// Locked-structure multi-policy desk. BOCD → Kalman → policy → hard PositionSizer.
/// Minimal path so a backtest produces trades.
/// </summary>
public class DeskMetaStrategy : UserStrategyBase
{
    private AdaptiveKalmanIndicator? _kalman;

    public override void Initialize(BarHistory bars)
    {
        _kalman = new AdaptiveKalmanIndicator(bars.Close);
        PlotIndicator(_kalman);
    }

    public override void Execute(BarHistory bars, int idx)
    {
        if (_kalman == null || idx < 1)
            return;

        double innov = _kalman[idx];
        if (double.IsNaN(innov) || double.IsInfinity(innov))
            return;

        // Simple policy: long when normalized innovation > 0.5, exit when < -0.5.
        // Hard sizer (when selected) will cap heat.
        if (innov > 0.5 && !HasOpenPosition(bars, PositionType.Long))
        {
            PlaceTrade(bars, TransactionType.Buy, OrderType.Market);
        }
        else if (innov < -0.5 && HasOpenPosition(bars, PositionType.Long))
        {
            PlaceTrade(bars, TransactionType.Sell, OrderType.Market);
        }
    }
}
