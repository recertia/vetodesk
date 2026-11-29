using WealthLab.Core;
using WealthLab.Backtest;

namespace Vetodesk.Strategy;

/// <summary>
/// Hard-risk position sizer. Caps heat at 0.2. Returns share count.
/// </summary>
public class DeskPositionSizer : PositionSizerBase
{
    public override string Name => "Desk Hard Sizer";

    public override double SizePosition(Transaction t, BarHistory bars, int idx, double basisPrice, double equity, double cash)
    {
        if (basisPrice <= 0 || equity <= 0 || double.IsNaN(basisPrice) || double.IsNaN(equity))
            return 0;

        const double maxHeat = 0.2;
        double dollars = maxHeat * equity;
        if (cash > 0 && dollars > cash)
            dollars = cash;

        double shares = Math.Floor(dollars / basisPrice);
        return shares < 1 ? 0 : shares;
    }
}
