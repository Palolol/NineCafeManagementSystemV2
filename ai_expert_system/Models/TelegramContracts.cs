namespace NineCafe.ExpertSystem.Models;

public sealed class TelegramConfig
{
    public string BotToken { get; set; } = string.Empty;
    public string DefaultChatId { get; set; } = string.Empty;
    public List<long> AllowedChatIds { get; set; } = new();
    public bool Enabled { get; set; } = true;
}

public sealed class TelegramConfigUpdateRequest
{
    public string? BotToken { get; set; }
    public string? DefaultChatId { get; set; }
    public string? AllowedChatIds { get; set; }
    public bool Enabled { get; set; } = true;
    public bool ClearToken { get; set; } = false;
}

public sealed class TelegramTestRequest
{
    public string? BotToken { get; set; }
}

public sealed class TelegramSendReportRequest
{
    public string? ChatId { get; set; }
    public string Mode { get; set; } = "forward"; // "forward" | "backward" | "custom"
    public string? CustomMessage { get; set; }
    public string? GoalKey { get; set; }
    public string? ExpectedValue { get; set; }
    public List<Fact> Facts { get; set; } = new();
    public double FiringThreshold { get; set; } = 0.2;
}

public sealed class TelegramActivityEntry
{
    public DateTime TimestampUtc { get; set; }
    public long ChatId { get; set; }
    public string Sender { get; set; } = string.Empty;
    public string Command { get; set; } = string.Empty;
    public string ReplyPreview { get; set; } = string.Empty;
}

public sealed class TelegramStatusResponse
{
    public bool Configured { get; set; }
    public bool Enabled { get; set; }
    public bool Connected { get; set; }
    public string? BotUsername { get; set; }
    public string? BotFirstName { get; set; }
    public string DefaultChatId { get; set; } = string.Empty;
    public List<long> AllowedChatIds { get; set; } = new();
    public string? LastError { get; set; }
    public List<string> Commands { get; set; } = new();
    public List<TelegramActivityEntry> RecentActivity { get; set; } = new();
}
