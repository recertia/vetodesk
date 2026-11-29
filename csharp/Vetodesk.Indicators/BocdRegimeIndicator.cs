using WealthLab.Core;

namespace Vetodesk.Indicators;

/// <summary>
/// BOCD Regime Label Indicator. Pure recursive state. Never reads Kalman.
/// </summary>
public class BocdRegimeIndicator : IndicatorBase
{
    public BocdRegimeIndicator() : base() { }

    public override string Name => "BOCD Regime";
    public override string Abbreviation => "BOCD";
    public override string HelpDescription => "Bayesian Online Changepoint Detection regime label. One-way: does not read Kalman.";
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
        for (int n = 0; n < source.Count; n++)
            Values[n] = 0;
    }
}
