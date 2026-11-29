using Vetodesk.Core;
using Xunit;

public class AdjustableGateTests
{
    [Fact]
    public void Default_rule_matches_prior_slope_gate()
    {
        var rule = GateRule.Defaults;
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.0001, 0.049, false, 0, 0, rule));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.0001, 0.05, false, 0, 0, rule));
        Assert.Equal(GateAction.Sell, PerformanceGate.DecideSlope(-0.01, 0, true, 8, 0, rule));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(-0.01, 0, true, 7, 0, rule));
    }

    [Fact]
    public void Slope_threshold_blocks_a_weaker_slope()
    {
        var rule = GateRule.Defaults with { SlopeThreshold = 0.01 };
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.009, 0, false, 0, 0, rule));
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.011, 0, false, 0, 0, rule));
    }

    [Fact]
    public void Wider_cutoff_and_shorter_hold_change_the_rule()
    {
        var rule = GateRule.Defaults with { ChangeCutoff = 0.20, MinHoldBars = 2 };
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.01, 0.10, false, 0, 0, rule));
        Assert.Equal(GateAction.Sell, PerformanceGate.DecideSlope(0.01, 0.20, true, 2, 0, rule));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, 0.20, true, 1, 0, rule));
    }

    [Fact]
    public void Heat_and_drawdown_scale_size()
    {
        var full = PerformanceGate.Size(10, 1000, 1000, 1000, GateRule.Defaults);
        var cool = PerformanceGate.Size(10, 1000, 1000, 1000, GateRule.Defaults with { MaxHeat = 0.1 });
        Assert.Equal(20, full.Shares);
        Assert.Equal(10, cool.Shares);
        var half = PerformanceGate.Size(10, 800, 800, 1000, GateRule.Defaults);
        Assert.Equal(8, half.Shares);
        var earlier = PerformanceGate.Size(10, 900, 900, 1000, GateRule.Defaults with { HalfDrawdown = -0.05 });
        Assert.Equal(9, earlier.Shares);
    }

    [Fact]
    public void Bad_rule_is_fail_closed()
    {
        var rule = GateRule.Defaults with { MaxHeat = double.NaN, MinHoldBars = -1 };
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.02, 0, false, 0, 0, rule));
        Assert.Equal(0, PerformanceGate.Size(10, 1000, 1000, 1000, rule).Shares);
    }
}
