namespace Vetodesk.Core;

public struct KalmanState
{
    public double Level;
    public double Slope;
    public double P00;
    public double P01;
    public double P11;
    public double VarEwma;
}

public static class AdaptiveKalman
{
    public static KalmanState Init(double logPrice)
    {
        var r = Certificate.SigmaRef * Certificate.SigmaRef;
        return new KalmanState { Level = logPrice, Slope = 0, P00 = r, P01 = 0, P11 = r * 0.1, VarEwma = r };
    }

    public static (KalmanState State, double Innovation, double Predicted, double Normalized) Step(
        KalmanState state, double logPrice, double logReturn, double change)
    {
        var demeaned = logReturn - state.Slope;
        var varEwma = Certificate.Ewma * state.VarEwma + (1 - Certificate.Ewma) * demeaned * demeaned;
        var measurement = Math.Max(varEwma, 1e-12);
        var sigma = Math.Sqrt(measurement);
        var q = Certificate.BaseQrRatio * measurement * Math.Pow(sigma / Certificate.SigmaRef, Certificate.VolatilityExponent) * (1 + Certificate.BocdModulation * change);

        var levelP = state.Level + state.Slope;
        var slopeP = state.Slope;
        var p00 = state.P00 + 2 * state.P01 + state.P11 + q;
        var p01 = state.P01 + state.P11;
        var p11 = state.P11 + q;

        var innovation = logPrice - levelP;
        var predicted = p00 + measurement;
        var k0 = p00 / predicted;
        var k1 = p01 / predicted;

        return (new KalmanState
        {
            Level = levelP + k0 * innovation,
            Slope = slopeP + k1 * innovation,
            P00 = (1 - k0) * p00,
            P01 = (1 - k0) * p01,
            P11 = p11 - k1 * p01,
            VarEwma = varEwma
        }, innovation, predicted, innovation / Math.Sqrt(predicted));
    }
}
