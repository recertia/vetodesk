namespace Vetodesk.Core;

public static class Certificate
{
    public const double Hazard = 1.0 / 250;
    public const double Mu0 = 0;
    public const double Kappa0 = 1;
    public const double Alpha0 = 1;
    public const double Beta0 = 1e-4;
    public const double BaseQrRatio = 0.01;
    public const double VolatilityExponent = 1;
    public const double BocdModulation = 6;
    public const double SigmaRef = 0.01;
    public const int HysteresisBars = 4;
    public const double TailMass = 1e-4;
    public const int MaxRun = 512;
    public const double ShiftChange = 0.25;
    public const double UncertainConfidence = 0.55;
    public const double EstablishedRun = 40;
    public const double YellowChangeHigh = 0.35;
    public const double YellowChangeMid = 0.12;
    public const double ConfidenceLow = 0.45;
    public const double ConfidenceHigh = 0.7;
    public const double Ewma = 0.94;
    public const double MaxHeat = 0.2;
    public const double MaxSize = 1;
}
