using WealthLab.Core;
using WealthLab.Backtest;
using Vetodesk.Core;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Caps notional at 20 percent of equity.
/// Returns 0 only on invalid inputs.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        if (basisPrice <= 0 || equity <= 0 || double.IsNaN(basisPrice) || double.IsNaN(equity))
            return 0;

        double heat = Math.Min(Certificate.MaxHeat, 0.2);
        double dollars = heat * equity;
        if (cash > 0 && dollars > cash)
            dollars = cash;

        double shares = Math.Floor(dollars / basisPrice);
        return shares < 1 ? 0 : shares;
    }
}
