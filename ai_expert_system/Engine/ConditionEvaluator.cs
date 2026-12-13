using System.Globalization;
using NineCafe.ExpertSystem.Models;

namespace NineCafe.ExpertSystem.Engine;

/// <summary>
/// Evaluates rule conditions against Working Memory facts (supporting numeric &amp; string comparisons).
/// </summary>
public static class ConditionEvaluator
{
    public sealed record PremiseEvaluation(
        bool Satisfied,
        double PremiseCf,
        List<string> MatchedDescriptions,
        List<string> MissingFactKeys);

    public static PremiseEvaluation EvaluateRule(
        ExpertRule rule,
        IReadOnlyDictionary<string, List<Fact>> workingMemory,
        double firingThreshold = CertaintyFactorMath.DefaultFiringThreshold)
    {
        var matchedCfs = new List<double>();
        var descriptions = new List<string>();
        var missing = new List<string>();

        foreach (var cond in rule.Premises)
        {
            if (!workingMemory.TryGetValue(cond.FactKey, out var candidates) || candidates.Count == 0)
            {
                missing.Add(cond.FactKey);
                if (rule.LogicalOperator == LogicalOperator.All)
                {
                    return new PremiseEvaluation(false, 0.0, descriptions, missing);
                }
                continue;
            }

            Fact? bestMatch = null;
            foreach (var fact in candidates)
            {
                if (Matches(fact.Value, cond.Operator, cond.ExpectedValue))
                {
                    if (bestMatch is null || fact.CertaintyFactor > bestMatch.CertaintyFactor)
                    {
                        bestMatch = fact;
                    }
                }
            }

            if (bestMatch is null)
            {
                if (rule.LogicalOperator == LogicalOperator.All)
                {
                    return new PremiseEvaluation(false, 0.0, descriptions, missing);
                }
                continue;
            }

            matchedCfs.Add(bestMatch.CertaintyFactor);
            descriptions.Add($"{cond.FactKey} ({bestMatch.Value}) {FormatOp(cond.Operator)} {cond.ExpectedValue} [CF={bestMatch.CertaintyFactor:F2}]");
        }

        if (matchedCfs.Count == 0)
        {
            return new PremiseEvaluation(false, 0.0, descriptions, missing);
        }

        if (rule.LogicalOperator == LogicalOperator.All && matchedCfs.Count < rule.Premises.Count)
        {
            return new PremiseEvaluation(false, 0.0, descriptions, missing);
        }

        double aggregatedCf = CertaintyFactorMath.AggregatePremises(
            matchedCfs,
            requireAll: rule.LogicalOperator == LogicalOperator.All);

        bool fires = aggregatedCf > firingThreshold;
        return new PremiseEvaluation(fires, aggregatedCf, descriptions, missing);
    }

    public static bool Matches(string actualRaw, ConditionOperator op, string expectedRaw)
    {
        if (op is ConditionOperator.GreaterThan or ConditionOperator.GreaterOrEqual
            or ConditionOperator.LessThan or ConditionOperator.LessOrEqual)
        {
            if (TryParseNumber(actualRaw, out double actualNum) && TryParseNumber(expectedRaw, out double expectedNum))
            {
                return op switch
                {
                    ConditionOperator.GreaterThan => actualNum > expectedNum,
                    ConditionOperator.GreaterOrEqual => actualNum >= expectedNum,
                    ConditionOperator.LessThan => actualNum < expectedNum,
                    ConditionOperator.LessOrEqual => actualNum <= expectedNum,
                    _ => false
                };
            }
            return false;
        }

        if (op == ConditionOperator.Contains)
        {
            return actualRaw.Contains(expectedRaw, StringComparison.OrdinalIgnoreCase);
        }

        if (TryParseNumber(actualRaw, out double aNum) && TryParseNumber(expectedRaw, out double eNum))
        {
            bool eq = Math.Abs(aNum - eNum) < 1e-6;
            return op == ConditionOperator.Equals ? eq : !eq;
        }

        bool strEq = string.Equals(actualRaw.Trim(), expectedRaw.Trim(), StringComparison.OrdinalIgnoreCase);
        return op == ConditionOperator.Equals ? strEq : !strEq;
    }

    private static bool TryParseNumber(string raw, out double val)
        => double.TryParse(raw.Replace(",", "").Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out val);

    private static string FormatOp(ConditionOperator op) => op switch
    {
        ConditionOperator.Equals => "==",
        ConditionOperator.NotEquals => "!=",
        ConditionOperator.GreaterThan => ">",
        ConditionOperator.GreaterOrEqual => ">=",
        ConditionOperator.LessThan => "<",
        ConditionOperator.LessOrEqual => "<=",
        ConditionOperator.Contains => "contains",
        _ => op.ToString()
    };
}
