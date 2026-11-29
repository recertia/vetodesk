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
        _kalman = new AdaptiveKalmanIndicator();
        _kalman.Parameters[0].Value = bars.Close;
        _kalman.Populate();
        PlotIndicator(_kalman);
        StartIndex = 2;
    }

    public override void Execute(BarHistory bars, int idx)
    {
        if (_kalman == null || idx < StartIndex)
            return;

        double innov = _kalman.Values[idx];
        if (double.IsNaN(innov) || double.IsInfinity(innov))
            return;

        bool longOpen = HasOpenPosition(bars, PositionType.Long);
        if (innov > 0 && !longOpen)
            PlaceTrade(bars, TransactionType.Buy, OrderType.Market);
        else if (innov < 0 && longOpen)
            PlaceTrade(bars, TransactionType.Sell, OrderType.Market);
    }
}
