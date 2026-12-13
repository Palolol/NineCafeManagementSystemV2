using NineCafe.ExpertSystem.Models;

namespace NineCafe.ExpertSystem.Engine;

/// <summary>
/// Goal-driven Backward Chaining inference engine.
/// Starts from a target hypothesis (GoalKey / ExpectedValue), recursively proves sub-goals
/// through rules, combines MYCIN Certainty Factors, and reports any missing evidence facts.
/// </summary>
public static class BackwardChainingEngine
{
    public static InferenceResponse ProveGoal(
        string goalKey,
        string? expectedValue,
        IEnumerable<Fact> initialFacts,
        IEnumerable<ExpertRule> rules,
        double firingThreshold = CertaintyFactorMath.DefaultFiringThreshold)
    {
        if (string.IsNullOrWhiteSpace(goalKey))
        {
            throw new ArgumentException("GoalKey is required for backward chaining.", nameof(goalKey));
        }

        var memory = new Dictionary<string, List<Fact>>(StringComparer.OrdinalIgnoreCase);
        foreach (var f in initialFacts)
        {
            ForwardChainingEngine.AddOrCombineFact(memory, new Fact
            {
                Key = f.Key.Trim(),
                Value = f.Value.Trim(),
                CertaintyFactor = CertaintyFactorMath.Clamp(f.CertaintyFactor),
                Source = string.IsNullOrWhiteSpace(f.Source) ? "user" : f.Source
            });
        }

        var enabledRules = rules.Where(r => r.Enabled).ToList();
        var trace = new List<InferenceTraceStep>();
        var missingFacts = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var activeGoalStack = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var conclusions = new Dictionary<(string Key, string Value), DerivedConclusion>();

        int stepCounter = 1;

        void ResolveGoal(string targetKey, string? targetVal)
        {
            if (activeGoalStack.Contains(targetKey)) return; // Cycle guard

            activeGoalStack.Add(targetKey);
            try
            {
                // 1. Find all rules that conclude targetKey (and optional targetVal)
                var candidateRules = enabledRules
                    .Where(r => string.Equals(r.ConclusionKey, targetKey, StringComparison.OrdinalIgnoreCase)
                             && (string.IsNullOrWhiteSpace(targetVal)
                                 || string.Equals(r.ConclusionValue, targetVal, StringComparison.OrdinalIgnoreCase)))
                    .ToList();

                // If no rules conclude this key, check whether it's in Working Memory; otherwise mark missing
                if (candidateRules.Count == 0)
                {
                    if (!memory.ContainsKey(targetKey))
                    {
                        missingFacts.Add(targetKey);
                    }
                    return;
                }

                // 2. Recursively resolve premise sub-goals for each candidate rule
                foreach (var rule in candidateRules)
                {
                    foreach (var premise in rule.Premises)
                    {
                        if (!memory.ContainsKey(premise.FactKey))
                        {
                            ResolveGoal(premise.FactKey, expectedValue: null);
                        }
                    }

                    // 3. Evaluate rule once sub-goals have been attempted
                    var eval = ConditionEvaluator.EvaluateRule(rule, memory, firingThreshold);
                    foreach (var m in eval.MissingFactKeys)
                    {
                        missingFacts.Add(m);
                    }

                    if (!eval.Satisfied) continue;

                    double derivedCf = CertaintyFactorMath.PropagateRule(rule.RuleCf, eval.PremiseCf);
                    double combinedCf = ForwardChainingEngine.AddOrCombineFact(memory, new Fact
                    {
                        Key = rule.ConclusionKey,
                        Value = rule.ConclusionValue,
                        CertaintyFactor = derivedCf,
                        Source = "inferred"
                    });

                    trace.Add(new InferenceTraceStep
                    {
                        StepNumber = stepCounter++,
                        Mode = "Backward",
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
                    if (!conclusions.TryGetValue(ck, out var dc))
                    {
                        dc = new DerivedConclusion { Key = rule.ConclusionKey, Value = rule.ConclusionValue };
                        conclusions[ck] = dc;
                    }
                    dc.CertaintyFactor = Math.Round(combinedCf, 4);
                    dc.ConfidenceLabel = CertaintyFactorMath.ToConfidenceLabel(combinedCf);
                    dc.SupportingRules.Add($"{rule.Id}: {rule.Name}");
                    if (!string.IsNullOrWhiteSpace(rule.Recommendation) && !dc.Recommendations.Contains(rule.Recommendation))
                    {
                        dc.Recommendations.Add(rule.Recommendation);
                    }
                }
            }
            finally
            {
                activeGoalStack.Remove(targetKey);
            }
        }

        ResolveGoal(goalKey.Trim(), expectedValue?.Trim());

        // Determine final goal status from Working Memory
        bool goalReached = false;
        double goalCf = 0.0;
        if (memory.TryGetValue(goalKey.Trim(), out var goalFacts))
        {
            var matching = string.IsNullOrWhiteSpace(expectedValue)
                ? goalFacts.OrderByDescending(f => Math.Abs(f.CertaintyFactor)).FirstOrDefault()
                : goalFacts.FirstOrDefault(f => string.Equals(f.Value, expectedValue.Trim(), StringComparison.OrdinalIgnoreCase));

            if (matching is not null && Math.Abs(matching.CertaintyFactor) > firingThreshold)
            {
                goalReached = true;
                goalCf = Math.Round(matching.CertaintyFactor, 4);
            }
        }

        return new InferenceResponse
        {
            Mode = "Backward",
            GoalKey = goalKey.Trim(),
            ExpectedValue = expectedValue?.Trim(),
            GoalReached = goalReached,
            GoalCf = goalCf,
            WorkingMemory = ForwardChainingEngine.FlattenMemory(memory),
            Conclusions = conclusions.Values.OrderByDescending(c => Math.Abs(c.CertaintyFactor)).ToList(),
            Trace = trace,
            MissingFacts = missingFacts.OrderBy(x => x).ToList()
        };
    }
}
