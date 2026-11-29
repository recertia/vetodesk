using Vetodesk.Core;
using Xunit;

public class SlopeGateTests
{
    [Fact]
    public void NaN_is_fail_closed()
    {
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(double.NaN, 0, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, double.PositiveInfinity, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, 0, true, 20, double.NaN));
    }

    [Fact]
    public void Entry_requires_positive_slope_and_quiet_bocd()
    {
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0, 0.04, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(-0.01, 0, false, 0, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, 0.05, false, 0, 0));
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.0001, 0.049, false, 0, 0));
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.01, 0, false, 0, -0.10));
    }

    [Fact]
    public void Signal_exit_waits_for_hold_then_slope_or_regime()
    {
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(-0.01, 0, true, 7, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, 0.2, true, 7, 0));
        Assert.Equal(GateAction.Sell, PerformanceGate.DecideSlope(-0.01, 0, true, 8, 0));
        Assert.Equal(GateAction.Sell, PerformanceGate.DecideSlope(0.01, 0.05, true, 8, 0));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.01, 0.049, true, 20, 0));
    }

    [Fact]
    public void Flat_drawdown_exits_inside_hold_and_blocks_entry()
    {
        Assert.Equal(GateAction.Sell, PerformanceGate.DecideSlope(0.02, 0, true, 1, -0.25));
        Assert.Equal(GateAction.None, PerformanceGate.DecideSlope(0.02, 0, false, 0, -0.25));
        Assert.Equal(GateAction.Buy, PerformanceGate.DecideSlope(0.02, 0, false, 0, -0.249));
    }

    [Fact]
    public void Residual_gate_is_unchanged()
    {
        Assert.Equal(GateAction.None, PerformanceGate.Decide(1.5, 0.04, false, 0, 0));
        Assert.Equal(GateAction.Buy, PerformanceGate.Decide(1.51, 0.049, false, 0, 0));
    }
}
