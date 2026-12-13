namespace NineCafe.ExpertSystem.Models;

public enum ConditionOperator
{
    Equals,
    NotEquals,
    GreaterThan,
    GreaterOrEqual,
    LessThan,
    LessOrEqual,
    Contains
}

public enum LogicalOperator
{
    All, // AND -> min(CF)
    Any  // OR  -> max(CF)
}

/// <summary>
/// A fact in Working Memory with a MYCIN Certainty Factor in [-1.0, +1.0].
/// </summary>
public sealed class Fact
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public double CertaintyFactor { get; set; } = 1.0;
    public string Source { get; set; } = "user"; // "user" | "database" | "csv_xlsx" | "inferred"
}

/// <summary>
/// A single IF condition inside a production rule.
/// </summary>
public sealed class RuleCondition
{
    public string FactKey { get; set; } = string.Empty;
    public ConditionOperator Operator { get; set; } = ConditionOperator.Equals;
    public string ExpectedValue { get; set; } = string.Empty;
}

/// <summary>
/// IF-THEN rule with an expert-assigned Certainty Factor (RuleCF) in [-1.0, +1.0].
/// </summary>
public sealed class ExpertRule
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Operations";
    public string Description { get; set; } = string.Empty;
    public LogicalOperator LogicalOperator { get; set; } = LogicalOperator.All;
    public List<RuleCondition> Premises { get; set; } = new();
    public string ConclusionKey { get; set; } = string.Empty;
    public string ConclusionValue { get; set; } = string.Empty;
    public double RuleCf { get; set; } = 0.85;
    public string Recommendation { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
}

public sealed class InferenceTraceStep
{
    public int StepNumber { get; set; }
    public string Mode { get; set; } = "Forward";
    public string RuleId { get; set; } = string.Empty;
    public string RuleName { get; set; } = string.Empty;
    public List<string> MatchedPremises { get; set; } = new();
    public double PremiseCf { get; set; }
    public double RuleCf { get; set; }
    public double DerivedCf { get; set; }
    public double CombinedCf { get; set; }
    public string ConclusionKey { get; set; } = string.Empty;
    public string ConclusionValue { get; set; } = string.Empty;
    public string Recommendation { get; set; } = string.Empty;
}

public sealed class DerivedConclusion
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public double CertaintyFactor { get; set; }
    public string ConfidenceLabel { get; set; } = string.Empty;
    public List<string> SupportingRules { get; set; } = new();
    public List<string> Recommendations { get; set; } = new();
}

public sealed class InferenceRequest
{
    public List<Fact> Facts { get; set; } = new();
    public double FiringThreshold { get; set; } = 0.2;
}

public sealed class BackwardChainingRequest
{
    public string GoalKey { get; set; } = string.Empty;
    public string? ExpectedValue { get; set; }
    public List<Fact> Facts { get; set; } = new();
    public double FiringThreshold { get; set; } = 0.2;
}

public sealed class InferenceResponse
{
    public string Mode { get; set; } = "Forward";
    public string? GoalKey { get; set; }
    public string? ExpectedValue { get; set; }
    public bool GoalReached { get; set; }
    public double GoalCf { get; set; }
    public List<Fact> WorkingMemory { get; set; } = new();
    public List<DerivedConclusion> Conclusions { get; set; } = new();
    public List<InferenceTraceStep> Trace { get; set; } = new();
    public List<string> MissingFacts { get; set; } = new();
}
