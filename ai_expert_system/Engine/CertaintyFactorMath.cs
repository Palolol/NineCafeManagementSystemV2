namespace NineCafe.ExpertSystem.Engine;

/// <summary>
/// Implements MYCIN (Shortliffe &amp; Buchanan) Certainty Factor (CF) calculus in [-1.0, +1.0].
/// </summary>
public static class CertaintyFactorMath
{
    public const double DefaultFiringThreshold = 0.2;

    public static double Clamp(double cf) => Math.Clamp(cf, -1.0, 1.0);

    /// <summary>
    /// Combines premise CFs for AND (min) or OR (max).
    /// </summary>
    public static double AggregatePremises(IReadOnlyList<double> premiseCfs, bool requireAll)
    {
        if (premiseCfs.Count == 0) return 0.0;
        return Clamp(requireAll ? premiseCfs.Min() : premiseCfs.Max());
    }

    /// <summary>
    /// Propagates certainty through a rule: CF_conclusion = CF_rule * CF_premise.
    /// </summary>
    public static double PropagateRule(double ruleCf, double premiseCf)
        => Clamp(Clamp(ruleCf) * Clamp(premiseCf));

    /// <summary>
    /// Combines two independent pieces of evidence for the same (Key, Value) hypothesis:
    ///   - Both >= 0: CF1 + CF2 * (1 - CF1)
    ///   - Both &lt; 0:  CF1 + CF2 * (1 + CF1)
    ///   - Opposite:  (CF1 + CF2) / (1 - min(|CF1|, |CF2|))
    /// </summary>
    public static double Combine(double cf1, double cf2)
    {
        cf1 = Clamp(cf1);
        cf2 = Clamp(cf2);

        if (cf1 >= 0 && cf2 >= 0)
        {
            return Clamp(cf1 + cf2 * (1.0 - cf1));
        }

        if (cf1 < 0 && cf2 < 0)
        {
            return Clamp(cf1 + cf2 * (1.0 + cf1));
        }

        double denom = 1.0 - Math.Min(Math.Abs(cf1), Math.Abs(cf2));
        if (denom < 1e-9) return 0.0;
        return Clamp((cf1 + cf2) / denom);
    }

    public static string ToConfidenceLabel(double cf)
    {
        double abs = Math.Abs(cf);
        string polarity = cf >= 0 ? "Confirmed" : "Disconfirmed";
        return abs switch
        {
            >= 0.85 => $"Very Strong ({polarity})",
            >= 0.60 => $"Strong ({polarity})",
            >= 0.40 => $"Moderate ({polarity})",
            > 0.20 => $"Weak ({polarity})",
            _ => "Uncertain / Below Threshold"
        };
    }
}
