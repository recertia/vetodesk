using Vetodesk.Core;
using Vetodesk.Indicators;
using WealthLab.Backtest;
using WealthLab.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Locked desk. Defaults match the frozen slope rule.
/// Strategy Settings can change slope, BOCD cutoff, hold, drawdown cuts, and heat before a backtest.
/// </summary>
public class DeskMetaStrategy : UserStrategyBase
{
    private AdaptiveKalmanIndicator? _kalman;
    private BocdRegimeIndicator? _bocd;
    private int _entryBar = -1;
    private double _peakEquity;

    public DeskMetaStrategy()
    {
        AddParameter("Slope Threshold", ParameterType.Double, 0, -0.01, 0.01, 0.0001);
        AddParameter("BOCD Change Cutoff", ParameterType.Double, 0.05, 0, 0.5, 0.01);
        AddParameter("Min Hold Bars", ParameterType.Int32, 8, 1, 40, 1);
        AddParameter("Half Drawdown", ParameterType.Double, -0.15, -0.5, 0, 0.01);
        AddParameter("Flat Drawdown", ParameterType.Double, -0.25, -0.6, -0.05, 0.01);
        AddParameter("Max Heat", ParameterType.Double, 0.2, 0.05, 0.5, 0.05);
    }

    public override void Initialize(BarHistory bars)
    {
        PublishRule();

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

        var rule = PublishRule();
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

        var action = PerformanceGate.DecideSlope(slope, change, longOpen, held, drawdown, rule);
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

    GateRule PublishRule()
    {
        var rule = new GateRule
        {
            SlopeThreshold = Parameters[0].AsDouble,
            ChangeCutoff = Parameters[1].AsDouble,
            MinHoldBars = Parameters[2].AsInt,
            HalfDrawdown = Parameters[3].AsDouble,
            FlatDrawdown = Parameters[4].AsDouble,
            MaxHeat = Parameters[5].AsDouble
        };
        DeskRun.Rule = rule;
        return rule;
    }
}
