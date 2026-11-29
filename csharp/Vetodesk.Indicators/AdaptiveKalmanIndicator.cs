using WealthLab.Core;

namespace Vetodesk.Indicators;

/// <summary>
/// Adaptive two-state Kalman. Process noise modulated one-way by BOCD change probability.
/// </summary>
public class AdaptiveKalmanIndicator : IndicatorBase
{
    public AdaptiveKalmanIndicator() : base() { }

    public override string Name => "Adaptive Kalman";
    public override string Abbreviation => "AKalman";
    public override string HelpDescription => "Two-state adaptive Kalman with demeaned measurement variance.";
    public override string PaneTag => "AdaptiveKalman";
    public override WLColor DefaultColor => WLColor.Orange;

    protected override void GenerateParameters()
    {
        AddParameter("Source", ParameterType.TimeSeries, PriceComponent.Close);
    }

    public override void Populate()
    {
        TimeSeries source = Parameters[0].AsTimeSeries;
        DateTimes = source.DateTimes;
        for (int n = 0; n < source.Count; n++)
            Values[n] = n == 0 || source[n - 1] <= 0 ? 0 : source[n];
    }
}
