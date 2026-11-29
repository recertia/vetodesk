namespace Vetodesk.Core;

public enum GateAction
{
    None,
    Buy,
    Sell
}

/// <summary>
/// Pre-registered gates. BOCD change is an input scalar only.
/// Decide is the residual baseline. DecideSlope is the slope-under-quiet-regime rule.
/// </summary>
public static class PerformanceGate
{
    public const double InnovThreshold = 1.5;
    public const double ChangeCutoff = 0.05;
    public const int MinHoldBars = 8;
    public const double HalfDrawdown = -0.15;
    public const double FlatDrawdown = -0.25;
    public const double SlopeThreshold = 0;

    public static GateAction Decide(double innov, double change, bool longOpen, int barsSinceEntry, double drawdown)
    {
        if (!double.IsFinite(innov) || !double.IsFinite(change) || !double.IsFinite(drawdown))
            return GateAction.None;

        if (longOpen && drawdown <= FlatDrawdown)
            return GateAction.Sell;

        if (longOpen && barsSinceEntry >= MinHoldBars && innov < 0)
            return GateAction.Sell;

        if (!longOpen && drawdown > FlatDrawdown && Math.Abs(innov) > InnovThreshold && change < ChangeCutoff)
            return GateAction.Buy;

        return GateAction.None;
    }

    public static GateAction DecideSlope(double slope, double change, bool longOpen, int barsSinceEntry, double drawdown)
    {
        if (!double.IsFinite(slope) || !double.IsFinite(change) || !double.IsFinite(drawdown))
            return GateAction.None;

        if (longOpen && drawdown <= FlatDrawdown)
            return GateAction.Sell;

        if (longOpen && barsSinceEntry >= MinHoldBars && (slope < SlopeThreshold || change >= ChangeCutoff))
            return GateAction.Sell;

        if (!longOpen && drawdown > FlatDrawdown && slope > SlopeThreshold && change < ChangeCutoff)
            return GateAction.Buy;

        return GateAction.None;
    }

    public static (double Shares, double Peak) Size(double basisPrice, double equity, double cash, double peak)
    {
        if (basisPrice <= 0 || equity <= 0 || !double.IsFinite(basisPrice) || !double.IsFinite(equity))
            return (0, double.IsFinite(peak) ? peak : 0);

        if (!double.IsFinite(peak) || peak <= 0 || equity > peak)
            peak = equity;

        double drawdown = (equity - peak) / peak;
        if (drawdown <= FlatDrawdown)
            return (0, peak);

        double dollars = Certificate.MaxHeat * equity;
        if (drawdown <= HalfDrawdown)
            dollars *= 0.5;
        if (cash > 0 && dollars > cash)
            dollars = cash;

        double shares = Math.Floor(dollars / basisPrice);
        return (shares < 1 ? 0 : shares, peak);
    }
}
