using Vetodesk.Core;
using Xunit;

public class PerformanceGateTests
{
    [Fact]
    public void NaN_is_fail_closed()
    {
        Assert.Equal(GateAction.None, PerformanceGate.Decide(double.NaN, 0, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(2, double.PositiveInfinity, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(2, 0, true, 20, double.NaN));
    }

    [Fact]
    public void Entry_requires_large_innovation_and_quiet_bocd()
    {
        Assert.Equal(GateAction.None, PerformanceGate.Decide(1.5, 0.04, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(1.6, 0.05, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(-1.4, 0.01, false, 0, 0));
        Assert.Equal(GateAction.Buy, PerformanceGate.Decide(1.51, 0.049, false, 0, 0));
        Assert.Equal(GateAction.Buy, PerformanceGate.Decide(-2, 0, false, 0, -0.10));
    }

    [Fact]
    public void Signal_exit_waits_for_minimum_hold()
    {
        Assert.Equal(GateAction.None, PerformanceGate.Decide(-0.1, 0, true, 7, 0));
        Assert.Equal(GateAction.Sell, PerformanceGate.Decide(-0.1, 0, true, 8, 0));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(0.2, 0, true, 20, 0));
    }

    [Fact]
    public void Flat_drawdown_exits_even_inside_hold_and_blocks_entry()
    {
        Assert.Equal(GateAction.Sell, PerformanceGate.Decide(2, 0, true, 1, -0.25));
        Assert.Equal(GateAction.Sell, PerformanceGate.Decide(2, 0, true, 1, -0.40));
        Assert.Equal(GateAction.None, PerformanceGate.Decide(2, 0, false, 0, -0.25));
        Assert.Equal(GateAction.Buy, PerformanceGate.Decide(2, 0, false, 0, -0.249));
    }

    [Fact]
    public void One_action_only_sell_wins_over_buy()
    {
        Assert.Equal(GateAction.Sell, PerformanceGate.Decide(-1, 0, true, 8, -0.30));
    }

    [Fact]
    public void Size_is_zero_on_bad_inputs_and_deep_drawdown()
    {
        Assert.Equal(0, PerformanceGate.Size(0, 100_000, 100_000, 100_000).Shares);
        Assert.Equal(0, PerformanceGate.Size(100, double.NaN, 100_000, 100_000).Shares);
        var deep = PerformanceGate.Size(100, 70_000, 70_000, 100_000);
        Assert.Equal(0, deep.Shares);
        Assert.Equal(100_000, deep.Peak);
    }

    [Fact]
    public void Size_is_half_between_15_and_25_percent()
    {
        var half = PerformanceGate.Size(100, 80_000, 80_000, 100_000);
        Assert.Equal(80, half.Shares);
        var full = PerformanceGate.Size(100, 90_000, 90_000, 100_000);
        Assert.Equal(180, full.Shares);
    }

    [Fact]
    public void Peak_ratchets_up_and_cash_caps_dollars()
    {
        var raised = PerformanceGate.Size(50, 120_000, 120_000, 100_000);
        Assert.Equal(120_000, raised.Peak);
        Assert.Equal(480, raised.Shares);

        var capped = PerformanceGate.Size(10, 100_000, 500, 100_000);
        Assert.Equal(50, capped.Shares);
    }
}
