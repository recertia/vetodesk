using Vetodesk.Core;
using WealthLab.Core;
using WealthLab.Indicators;

namespace Vetodesk.Indicators;

/// <summary>
/// BOCD Regime Label Indicator. Pure recursive state. Never reads Kalman.
/// </summary>
public class BocdRegimeIndicator : IndicatorBase
{
    public BocdRegimeIndicator() : base() { }

    public override string Name => "BOCD Regime";
    public override string Abbreviation => "BOCD";
    public override string HelpDescription => "Bayesian Online Changepoint Detection change probability. Does not read the Kalman filter.";
    public override string PaneTag => "BOCD";
    public override WLColor DefaultColor => WLColor.DodgerBlue;

    protected override void GenerateParameters()
    {
        AddParameter("Source", ParameterType.TimeSeries, PriceComponent.Close);
    }

    public override void Populate()
    {
        TimeSeries source = Parameters[0].AsTimeSeries;
        DateTimes = source.DateTimes;
        var state = Bocd.Fresh();
        for (int n = 0; n < source.Count; n++)
        {
            if (n == 0 || source[n - 1] <= 0 || source[n] <= 0)
            {
                Values[n] = 0;
                continue;
            }
            var step = Bocd.Step(state, Math.Log(source[n] / source[n - 1]));
            state = step.State;
            Values[n] = step.Change;
        }
    }
}
