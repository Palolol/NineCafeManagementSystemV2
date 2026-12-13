using System.Text.Json;
using System.Text.Json.Serialization;
using NineCafe.ExpertSystem.Models;

namespace NineCafe.ExpertSystem.Knowledge;

/// <summary>
/// Thread-safe Knowledge Base store for NineCafe IF-THEN production rules (persisted to data/rules.json).
/// </summary>
public sealed class RuleStore
{
    private readonly string _rulesPath;
    private readonly object _lock = new();
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() }
    };

    public RuleStore(string? rulesPath = null)
    {
        _rulesPath = rulesPath ?? Path.Combine(ResolveRoot(), "data", "rules.json");
        EnsureInitialized();
    }

    public List<ExpertRule> GetAll()
    {
        lock (_lock)
        {
            EnsureInitialized();
            return JsonSerializer.Deserialize<List<ExpertRule>>(File.ReadAllText(_rulesPath), JsonOpts) ?? new();
        }
    }

    public ExpertRule Upsert(ExpertRule rule)
    {
        lock (_lock)
        {
            var rules = GetAll();
            if (string.IsNullOrWhiteSpace(rule.Id))
            {
                rule.Id = $"R{rules.Count + 1:D2}";
            }

            int idx = rules.FindIndex(r => string.Equals(r.Id, rule.Id, StringComparison.OrdinalIgnoreCase));
            if (idx >= 0) rules[idx] = rule;
            else rules.Add(rule);

            Save(rules);
            return rule;
        }
    }

    public bool Delete(string id)
    {
        lock (_lock)
        {
            var rules = GetAll();
            int removed = rules.RemoveAll(r => string.Equals(r.Id, id, StringComparison.OrdinalIgnoreCase));
            if (removed > 0) Save(rules);
            return removed > 0;
        }
    }

    public List<ExpertRule> ResetToDefaults()
    {
        lock (_lock)
        {
            var defaults = CreateDefaultNineCafeRules();
            Save(defaults);
            return defaults;
        }
    }

    private void EnsureInitialized()
    {
        if (!File.Exists(_rulesPath))
        {
            Save(CreateDefaultNineCafeRules());
        }
    }

    private void Save(List<ExpertRule> rules)
    {
        var dir = Path.GetDirectoryName(_rulesPath);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        File.WriteAllText(_rulesPath, JsonSerializer.Serialize(rules, JsonOpts));
    }

    public static List<ExpertRule> CreateDefaultNineCafeRules() => new()
    {
        // --- Multi-hop Chain 1: Seasonal Demand & Bean Restocking ---
        new ExpertRule
        {
            Id = "R01",
            Name = "Dry/Cool Peak Season Detection",
            Category = "Demand",
            Description = "Cambodia Nov–Feb cool/dry season typically boosts cafe foot traffic.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Season.IsDryPeak", Operator = ConditionOperator.Equals, ExpectedValue = "true" },
                new() { FactKey = "Daily.CupsSold", Operator = ConditionOperator.GreaterOrEqual, ExpectedValue = "55" }
            },
            ConclusionKey = "Demand.Level",
            ConclusionValue = "High",
            RuleCf = 0.85,
            Recommendation = "Prepare extra ice, milk, and cup sleeves ahead of peak rush hours."
        },
        new ExpertRule
        {
            Id = "R02",
            Name = "Weekend Volume Surge",
            Category = "Demand",
            Description = "Independent evidence confirming High demand when cups sold >= 70.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Daily.CupsSold", Operator = ConditionOperator.GreaterOrEqual, ExpectedValue = "70" }
            },
            ConclusionKey = "Demand.Level",
            ConclusionValue = "High",
            RuleCf = 0.75,
            Recommendation = "Assign 2 baristas on shift to keep espresso queue under 5 minutes."
        },
        new ExpertRule
        {
            Id = "R03",
            Name = "High Coffee Bean Burn Rate",
            Category = "Inventory",
            Description = "High demand + strong espresso/cup volume increases daily bean consumption.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Demand.Level", Operator = ConditionOperator.Equals, ExpectedValue = "High" },
                new() { FactKey = "Daily.CupsSold", Operator = ConditionOperator.GreaterOrEqual, ExpectedValue = "50" }
            },
            ConclusionKey = "Inventory.BeanBurnRate",
            ConclusionValue = "High",
            RuleCf = 0.90,
            Recommendation = "Monitor Phnom Penh Roasters bean hopper levels at shift close."
        },
        new ExpertRule
        {
            Id = "R04",
            Name = "Urgent Coffee Bean Restock Needed",
            Category = "Inventory",
            Description = "Chained rule: High bean burn rate combined with <= 3 days of stock triggers urgent reorder.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Inventory.BeanBurnRate", Operator = ConditionOperator.Equals, ExpectedValue = "High" },
                new() { FactKey = "Inventory.BeanStockDays", Operator = ConditionOperator.LessOrEqual, ExpectedValue = "3" }
            },
            ConclusionKey = "Action.RestockBeans",
            ConclusionValue = "Urgent",
            RuleCf = 0.95,
            Recommendation = "Place an immediate bean restock order with supplier (Phnom Penh Roasters)."
        },

        // --- Multi-hop Chain 2: Cash Drawer & Withdrawal Risk ---
        new ExpertRule
        {
            Id = "R05",
            Name = "High Cash Withdrawal Ratio",
            Category = "CashControl",
            Description = "Flags when withdrawals exceed 30% of daily gross drink income.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Daily.WithdrawalRatio", Operator = ConditionOperator.GreaterThan, ExpectedValue = "0.30" }
            },
            ConclusionKey = "Risk.CashOutflow",
            ConclusionValue = "High",
            RuleCf = 0.85,
            Recommendation = "Require manager sign-off on cash register withdrawals above 30% of daily income."
        },
        new ExpertRule
        {
            Id = "R06",
            Name = "Low Net Cash Buffer",
            Category = "CashControl",
            Description = "Register net cash below 150,000 KHR ($37.50) risks change-fund shortage.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Daily.NetCashRiel", Operator = ConditionOperator.LessThan, ExpectedValue = "150000" }
            },
            ConclusionKey = "Risk.CashOutflow",
            ConclusionValue = "High",
            RuleCf = 0.70,
            Recommendation = "Verify register drawer notes and top up 1,000/5,000 KHR small change."
        },

        // --- Multi-hop Chain 3: Customer Debt / Credit Risk ---
        new ExpertRule
        {
            Id = "R07",
            Name = "Unpaid Customer Debt Threshold",
            Category = "Credit",
            Description = "Total unpaid customer tabs over 40,000 KHR ($10) with >= 2 open tabs.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Debt.UnpaidTotalRiel", Operator = ConditionOperator.GreaterThan, ExpectedValue = "40000" },
                new() { FactKey = "Debt.UnpaidCount", Operator = ConditionOperator.GreaterOrEqual, ExpectedValue = "2" }
            },
            ConclusionKey = "Risk.CreditDefault",
            ConclusionValue = "High",
            RuleCf = 0.85,
            Recommendation = "Follow up on oldest unpaid tabs and mark settled debts via /debts."
        },
        new ExpertRule
        {
            Id = "R08",
            Name = "Cash + Debt Combined Liquidity Warning",
            Category = "Finance",
            Description = "Chained rule: High cash outflow combined with High credit risk signals liquidity squeeze.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Risk.CashOutflow", Operator = ConditionOperator.Equals, ExpectedValue = "High" },
                new() { FactKey = "Risk.CreditDefault", Operator = ConditionOperator.Equals, ExpectedValue = "High" }
            },
            ConclusionKey = "Alert.LiquiditySqueeze",
            ConclusionValue = "true",
            RuleCf = 0.90,
            Recommendation = "Pause new customer credit tabs until existing unpaid tabs are collected."
        },

        // --- Profitability Rules ---
        new ExpertRule
        {
            Id = "R09",
            Name = "Healthy Monthly Operating Margin",
            Category = "Finance",
            Description = "Monthly profit margin >= 50% indicates strong cafe unit economics.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Monthly.ProfitMarginPercent", Operator = ConditionOperator.GreaterOrEqual, ExpectedValue = "50" }
            },
            ConclusionKey = "Status.HealthyMargin",
            ConclusionValue = "true",
            RuleCf = 0.90,
            Recommendation = "Operating margin is healthy (>= 50%); consider reinvesting in specialty drinks."
        },
        new ExpertRule
        {
            Id = "R10",
            Name = "Margin Compression Alert",
            Category = "Finance",
            Description = "Profit margin below 35% warrants supplier and expense audit.",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new() { FactKey = "Monthly.ProfitMarginPercent", Operator = ConditionOperator.LessThan, ExpectedValue = "35" }
            },
            ConclusionKey = "Alert.MarginCompression",
            ConclusionValue = "true",
            RuleCf = 0.85,
            Recommendation = "Audit /expenses and compare dairy/bean quotes across /suppliers."
        }
    };

    public static string ResolveRoot()
    {
        string cwd = Path.Combine(Directory.GetCurrentDirectory(), "ai_expert_system");
        if (Directory.Exists(cwd)) return cwd;
        if (File.Exists(Path.Combine(Directory.GetCurrentDirectory(), "NineCafe.ExpertSystem.csproj")))
            return Directory.GetCurrentDirectory();
        return Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", ".."));
    }
}
