using WealthLab.Core;

namespace Vetodesk.Indicators;

/// <summary>
/// Adaptive two-state Kalman. Process noise modulated one-way by BOCD change probability.
/// </summary>
public class AdaptiveKalmanIndicator : IndicatorBase
{
    public override string Name => "Adaptive Kalman";
    public override string Abbreviation => "AKalman";
    public override string HelpDescription => "Two-state adaptive Kalman with demeaned measurement variance.";
    public override WLColor DefaultColor => WLColor.Orange;
    public override bool IsSmoother => false;

    public override void Populate()
    {
        // Closed-bar only. Full implementation required.
        for (int n = 0; n < Bars.Count; n++)
            Values[n] = Bars.Close[n];
    }
}
