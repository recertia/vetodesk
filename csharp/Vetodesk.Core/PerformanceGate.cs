namespace Vetodesk.Core;

public enum GateAction
{
    None,
    Buy,
    Sell
}

/// <summary>
/// Trading-rule values the strategy sliders own. Defaults are the starting slider positions, not a lock.
/// </summary>
public readonly struct GateRule
{
    public double SlopeThreshold { get; init; }
    public double ChangeCutoff { get; init; }
    public int MinHoldBars { get; init; }
    public double HalfDrawdown { get; init; }
    public double FlatDrawdown { get; init; }
    public double MaxHeat { get; init; }

    public static GateRule Defaults => new()
    {
        SlopeThreshold = PerformanceGate.SlopeThreshold,
        ChangeCutoff = PerformanceGate.ChangeCutoff,
        MinHoldBars = PerformanceGate.MinHoldBars,
        HalfDrawdown = PerformanceGate.HalfDrawdown,
        FlatDrawdown = PerformanceGate.FlatDrawdown,
        MaxHeat = Certificate.MaxHeat
    };
}

public static class DeskRun
{
    public static GateRule Rule = GateRule.Defaults;
}

/// <summary>
/// Decide is the residual baseline and stays on its constants.
/// DecideSlope and Size take the slider rule. Defaults apply only when no rule is passed.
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
        => DecideSlope(slope, change, longOpen, barsSinceEntry, drawdown, GateRule.Defaults);

    public static GateAction DecideSlope(double slope, double change, bool longOpen, int barsSinceEntry, double drawdown, GateRule rule)
    {
        if (!double.IsFinite(slope) || !double.IsFinite(change) || !double.IsFinite(drawdown)
            || !double.IsFinite(rule.SlopeThreshold) || !double.IsFinite(rule.ChangeCutoff) || !double.IsFinite(rule.FlatDrawdown)
            || rule.MinHoldBars < 0)
            return GateAction.None;

        if (longOpen && drawdown <= rule.FlatDrawdown)
            return GateAction.Sell;

        if (longOpen && barsSinceEntry >= rule.MinHoldBars && (slope < rule.SlopeThreshold || change >= rule.ChangeCutoff))
            return GateAction.Sell;

        if (!longOpen && drawdown > rule.FlatDrawdown && slope > rule.SlopeThreshold && change < rule.ChangeCutoff)
            return GateAction.Buy;

        return GateAction.None;
    }

    public static (double Shares, double Peak) Size(double basisPrice, double equity, double cash, double peak)
        => Size(basisPrice, equity, cash, peak, GateRule.Defaults);

    public static (double Shares, double Peak) Size(double basisPrice, double equity, double cash, double peak, GateRule rule)
    {
        if (basisPrice <= 0 || equity <= 0 || !double.IsFinite(basisPrice) || !double.IsFinite(equity)
            || !double.IsFinite(rule.MaxHeat) || rule.MaxHeat <= 0
            || !double.IsFinite(rule.HalfDrawdown) || !double.IsFinite(rule.FlatDrawdown))
            return (0, double.IsFinite(peak) ? peak : 0);

        if (!double.IsFinite(peak) || peak <= 0 || equity > peak)
            peak = equity;

        double drawdown = (equity - peak) / peak;
        if (drawdown <= rule.FlatDrawdown)
            return (0, peak);

        double dollars = rule.MaxHeat * equity;
        if (drawdown <= rule.HalfDrawdown)
            dollars *= 0.5;
        if (cash > 0 && dollars > cash)
            dollars = cash;

        double shares = Math.Floor(dollars / basisPrice);
        return (shares < 1 ? 0 : shares, peak);
    }
}
