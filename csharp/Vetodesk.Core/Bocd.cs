namespace Vetodesk.Core;

public static class Bocd
{
    public sealed class State
    {
        internal List<Row> Rows = [];
    }

    internal sealed class Row
    {
        public double Mu;
        public double Kappa;
        public double Alpha;
        public double Beta;
        public int Run;
        public double LogP;
    }

    static readonly double[] Lanczos =
    [
        0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
        -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
        1.5056327351493116e-7,
    ];

    public static State Fresh() => new() { Rows = [Prior()] };

    public static (State State, double Change) Step(State state, double logReturn)
    {
        double h = Certificate.Hazard;
        double logPredPrior = LogStudentT(logReturn, Prior());
        var grown = new List<Row>(state.Rows.Count);
        var cpTerms = new List<double>(state.Rows.Count);
        foreach (var row in state.Rows)
        {
            double logPred = LogStudentT(logReturn, row);
            var updated = Update(row, logReturn);
            updated.Run = row.Run + 1;
            updated.LogP = row.LogP + logPred + Math.Log(1 - h);
            grown.Add(updated);
            cpTerms.Add(row.LogP + Math.Log(h));
        }
        var cp = Update(Prior(), logReturn);
        cp.LogP = LogSumExp(cpTerms) + logPredPrior;
        cp.Run = 0;
        var next = Truncate([cp, .. grown]);
        double change = 0;
        foreach (var row in next)
            if (row.Run == 0) change += Math.Exp(row.LogP);
        return (new State { Rows = next }, change);
    }

    static Row Prior() => new()
    {
        Mu = Certificate.Mu0,
        Kappa = Certificate.Kappa0,
        Alpha = Certificate.Alpha0,
        Beta = Certificate.Beta0,
        Run = 0,
        LogP = 0,
    };

    static Row Update(Row s, double x)
    {
        double kappa = s.Kappa + 1;
        return new Row
        {
            Mu = (s.Kappa * s.Mu + x) / kappa,
            Kappa = kappa,
            Alpha = s.Alpha + 0.5,
            Beta = s.Beta + (s.Kappa * (x - s.Mu) * (x - s.Mu)) / (2 * kappa),
            Run = s.Run,
            LogP = s.LogP,
        };
    }

    static List<Row> Truncate(List<Row> rows)
    {
        var weights = rows.Select(row => (row, p: Math.Exp(row.LogP))).ToList();
        var kill = new HashSet<Row>();
        var ordered = weights.OrderBy(item => item.p).ThenByDescending(item => item.row.Run).ToList();
        double tail = 0;
        foreach (var item in ordered)
        {
            int remain = rows.Count - kill.Count;
            if (remain <= 1) break;
            if (tail + item.p >= Certificate.TailMass) break;
            kill.Add(item.row);
            tail += item.p;
        }
        var survivors = ordered.Where(item => !kill.Contains(item.row)).ToList();
        while (rows.Count - kill.Count > Certificate.MaxRun && survivors.Count > 1)
        {
            var item = survivors[0];
            survivors.RemoveAt(0);
            kill.Add(item.row);
        }
        var kept = rows.Where(row => !kill.Contains(row)).ToList();
        double logZ = LogSumExp(kept.Select(row => row.LogP));
        return kept.Select(row => new Row
        {
            Mu = row.Mu,
            Kappa = row.Kappa,
            Alpha = row.Alpha,
            Beta = row.Beta,
            Run = row.Run,
            LogP = row.LogP - logZ,
        }).ToList();
    }

    static double LogGamma(double z)
    {
        if (z < 0.5) return Math.Log(Math.PI / Math.Sin(Math.PI * z)) - LogGamma(1 - z);
        z -= 1;
        double x = Lanczos[0];
        for (int i = 1; i < Lanczos.Length; i++) x += Lanczos[i] / (z + i);
        double t = z + 7.5;
        return 0.5 * Math.Log(2 * Math.PI) + (z + 0.5) * Math.Log(t) - t + Math.Log(x);
    }

    static double LogSumExp(IEnumerable<double> values)
    {
        double max = double.NegativeInfinity;
        foreach (var value in values) if (value > max) max = value;
        if (!double.IsFinite(max)) return double.NegativeInfinity;
        double sum = 0;
        foreach (var value in values)
            if (double.IsFinite(value)) sum += Math.Exp(value - max);
        return max + Math.Log(sum);
    }

    static double LogStudentT(double x, Row s)
    {
        double nu = 2 * s.Alpha;
        double scale2 = (s.Beta * (s.Kappa + 1)) / (s.Alpha * s.Kappa);
        double scale = Math.Sqrt(scale2);
        double z = (x - s.Mu) / scale;
        return LogGamma((nu + 1) / 2) - LogGamma(nu / 2) - 0.5 * Math.Log(nu * Math.PI) - Math.Log(scale)
            - ((nu + 1) / 2) * Math.Log(1 + (z * z) / nu);
    }
}
