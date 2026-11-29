using Vetodesk.Core;
using WealthLab.Core;
using WealthLab.Indicators;

namespace Vetodesk.Indicators;

/// <summary>
/// Adaptive two-state Kalman. The only BOCD input is the change probability.
/// </summary>
public class AdaptiveKalmanIndicator : IndicatorBase
{
    public AdaptiveKalmanIndicator() : base() { }

    public override string Name => "Adaptive Kalman";
    public override string Abbreviation => "AKalman";
    public override string HelpDescription => "Normalized Kalman innovation. Measurement variance is the EWMA of the demeaned return.";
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
        var bocd = Bocd.Fresh();
        KalmanState? kalman = null;
        for (int n = 0; n < source.Count; n++)
        {
            if (n == 0 || source[n - 1] <= 0 || source[n] <= 0)
            {
                Values[n] = 0;
                continue;
            }
            double logReturn = Math.Log(source[n] / source[n - 1]);
            double logPrice = Math.Log(source[n]);
            var regime = Bocd.Step(bocd, logReturn);
            bocd = regime.State;
            kalman ??= AdaptiveKalman.Init(logPrice - logReturn);
            var step = AdaptiveKalman.Step(kalman.Value, logPrice, logReturn, regime.Change);
            kalman = step.State;
            Values[n] = step.Normalized;
        }
    }
}
