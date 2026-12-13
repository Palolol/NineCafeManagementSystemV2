using NineCafe.ExpertSystem.Models;

namespace NineCafe.ExpertSystem.Engine;

/// <summary>
/// Data-driven Forward Chaining inference engine.
/// Iteratively matches rules against Working Memory until fixed point, combining CFs via MYCIN calculus.
/// </summary>
public static class ForwardChainingEngine
{
    public static InferenceResponse Run(
        IEnumerable<Fact> initialFacts,
        IEnumerable<ExpertRule> rules,
        double firingThreshold = CertaintyFactorMath.DefaultFiringThreshold)
    {
        var memory = new Dictionary<string, List<Fact>>(StringComparer.OrdinalIgnoreCase);
        foreach (var f in initialFacts)
        {
            AddOrCombineFact(memory, new Fact
            {
                Key = f.Key.Trim(),
                Value = f.Value.Trim(),
                CertaintyFactor = CertaintyFactorMath.Clamp(f.CertaintyFactor),
                Source = string.IsNullOrWhiteSpace(f.Source) ? "user" : f.Source
            });
        }

        var enabledRules = rules.Where(r => r.Enabled).ToList();
        var firedRuleIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var trace = new List<InferenceTraceStep>();
        var conclusionTracker = new Dictionary<(string Key, string Value), DerivedConclusion>();

        int stepNumber = 1;
        bool progressed = true;
        int maxIterations = Math.Max(10, enabledRules.Count * 2);

        for (int iter = 0; iter < maxIterations && progressed; iter++)
        {
            progressed = false;

            foreach (var rule in enabledRules)
            {
                if (firedRuleIds.Contains(rule.Id)) continue;

                var eval = ConditionEvaluator.EvaluateRule(rule, memory, firingThreshold);
                if (!eval.Satisfied) continue;

                firedRuleIds.Add(rule.Id);
                progressed = true;

                double derivedCf = CertaintyFactorMath.PropagateRule(rule.RuleCf, eval.PremiseCf);
                double combinedCf = AddOrCombineFact(memory, new Fact
                {
                    Key = rule.ConclusionKey,
                    Value = rule.ConclusionValue,
                    CertaintyFactor = derivedCf,
                    Source = "inferred"
                });

                trace.Add(new InferenceTraceStep
                {
                    StepNumber = stepNumber++,
                    Mode = "Forward",
                    RuleId = rule.Id,
                    RuleName = rule.Name,
                    MatchedPremises = eval.MatchedDescriptions,
                    PremiseCf = Math.Round(eval.PremiseCf, 4),
                    RuleCf = Math.Round(rule.RuleCf, 4),
                    DerivedCf = Math.Round(derivedCf, 4),
                    CombinedCf = Math.Round(combinedCf, 4),
                    ConclusionKey = rule.ConclusionKey,
                    ConclusionValue = rule.ConclusionValue,
                    Recommendation = rule.Recommendation
                });

                var ck = (rule.ConclusionKey, rule.ConclusionValue);
                if (!conclusionTracker.TryGetValue(ck, out var entry))
                {
                    entry = new DerivedConclusion
                    {
                        Key = rule.ConclusionKey,
                        Value = rule.ConclusionValue
                    };
                    conclusionTracker[ck] = entry;
                }

                entry.CertaintyFactor = Math.Round(combinedCf, 4);
                entry.ConfidenceLabel = CertaintyFactorMath.ToConfidenceLabel(combinedCf);
                entry.SupportingRules.Add($"{rule.Id}: {rule.Name}");
                if (!string.IsNullOrWhiteSpace(rule.Recommendation) && !entry.Recommendations.Contains(rule.Recommendation))
                {
                    entry.Recommendations.Add(rule.Recommendation);
                }
            }
        }

        var orderedConclusions = conclusionTracker.Values
            .OrderByDescending(c => Math.Abs(c.CertaintyFactor))
            .ToList();

        return new InferenceResponse
        {
            Mode = "Forward",
            GoalReached = orderedConclusions.Count > 0,
            GoalCf = orderedConclusions.FirstOrDefault()?.CertaintyFactor ?? 0.0,
            WorkingMemory = FlattenMemory(memory),
            Conclusions = orderedConclusions,
            Trace = trace
        };
    }

    internal static double AddOrCombineFact(Dictionary<string, List<Fact>> memory, Fact incoming)
    {
        if (!memory.TryGetValue(incoming.Key, out var list))
        {
            list = new List<Fact>();
            memory[incoming.Key] = list;
        }

        var existing = list.FirstOrDefault(f => string.Equals(f.Value, incoming.Value, StringComparison.OrdinalIgnoreCase));
        if (existing is null)
        {
            list.Add(incoming);
            return incoming.CertaintyFactor;
        }

        existing.CertaintyFactor = CertaintyFactorMath.Combine(existing.CertaintyFactor, incoming.CertaintyFactor);
        return existing.CertaintyFactor;
    }

    internal static List<Fact> FlattenMemory(Dictionary<string, List<Fact>> memory)
        => memory.Values.SelectMany(v => v).OrderBy(f => f.Source).ThenBy(f => f.Key).ToList();
}
