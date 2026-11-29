using WealthLab.Core;

namespace Vetodesk.Indicators;

/// <summary>
/// BOCD Regime Label Indicator. Pure recursive state. Never reads Kalman.
/// </summary>
public class BocdRegimeIndicator : IndicatorBase
{
    public override string Name => "BOCD Regime";
    public override string Abbreviation => "BOCD";
    public override string HelpDescription => "Bayesian Online Changepoint Detection regime label. One-way: does not read Kalman.";
    public override WLColor DefaultColor => WLColor.Blue;
    public override bool IsSmoother => false;

    public override void Populate()
    {
        // Closed-bar only. Full implementation required for real values.
        for (int n = 0; n < Bars.Count; n++)
            Values[n] = 0;
    }
}
