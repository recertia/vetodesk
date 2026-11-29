using Vetodesk.Core;
using Vetodesk.Indicators;
using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Locked desk. Long only when Kalman slope is positive and BOCD change is below 0.05.
/// Exit after 8 bars when the slope turns down or the regime is no longer quiet.
/// A -25% book drawdown forces a flat.
/// </summary>
public class DeskMetaStrategy : UserStrategyBase
{
    private AdaptiveKalmanIndicator? _kalman;
    private BocdRegimeIndicator? _bocd;
    private int _entryBar = -1;
    private double _peakEquity;

    public override void Initialize(BarHistory bars)
    {
        _bocd = new BocdRegimeIndicator();
        _bocd.Parameters[0].Value = bars.Close;
        _bocd.Populate();
        PlotIndicator(_bocd);

        _kalman = new AdaptiveKalmanIndicator();
        _kalman.Parameters[0].Value = bars.Close;
        _kalman.Populate();
        PlotIndicator(_kalman);

        StartIndex = 2;
        _entryBar = -1;
        _peakEquity = 0;
    }

    public override void Execute(BarHistory bars, int idx)
    {
        if (_kalman == null || _bocd == null || idx < StartIndex)
            return;
        if (idx >= _kalman.Slope.Length)
            return;

        double slope = _kalman.Slope[idx];
        double change = _bocd.Values[idx];
        double equity = CurrentEquity;
        if (double.IsFinite(equity) && equity > _peakEquity)
            _peakEquity = equity;
        double drawdown = _peakEquity > 0 && double.IsFinite(equity) ? (equity - _peakEquity) / _peakEquity : 0;

        bool longOpen = HasOpenPosition(bars, PositionType.Long);
        if (longOpen && _entryBar < 0)
            _entryBar = idx;
        int held = longOpen ? idx - _entryBar : 0;

        var action = PerformanceGate.DecideSlope(slope, change, longOpen, held, drawdown);
        if (action == GateAction.Sell)
        {
            PlaceTrade(bars, TransactionType.Sell, OrderType.Market);
            _entryBar = -1;
        }
        else if (action == GateAction.Buy)
        {
            PlaceTrade(bars, TransactionType.Buy, OrderType.Market);
            _entryBar = idx;
        }
    }
}
