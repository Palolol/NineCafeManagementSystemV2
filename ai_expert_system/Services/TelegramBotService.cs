using System.Collections.Concurrent;
using System.Globalization;
using System.Text;
using System.Text.Json;
using NineCafe.ExpertSystem.Engine;
using NineCafe.ExpertSystem.Knowledge;
using NineCafe.ExpertSystem.Models;

namespace NineCafe.ExpertSystem.Services;

/// <summary>
/// Stores Telegram bot settings (data/telegram_config.json + TELEGRAM_BOT_TOKEN env override),
/// tracks live chat activity, and executes Expert System commands via Telegram long-polling.
/// </summary>
public sealed class TelegramBotService : BackgroundService
{
    private readonly RuleStore _ruleStore;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<TelegramBotService> _logger;
    private readonly string _configPath;
    private readonly object _configLock = new();

    private readonly ConcurrentDictionary<long, List<Fact>> _chatMemories = new();
    private readonly ConcurrentQueue<TelegramActivityEntry> _activityLog = new();

    private long _lastUpdateOffset;
    private string? _botUsername;
    private string? _botFirstName;
    private string? _lastError;
    private bool _commandsRegistered;
    private bool _webhookCleared;
    private CancellationTokenSource _pollWakeupCts = new();

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    public static readonly (string Command, string Description)[] BotCommands =
    {
        ("start", "Show welcome message, chat ID, and commands"),
        ("help", "Show all Expert System bot commands"),
        ("status", "Check Expert System & NineCafe data status"),
        ("facts", "List Working Memory facts and Certainty Factors"),
        ("setfact", "Set a fact: /setfact <Key> <Value> [CF]"),
        ("resetfacts", "Reset Working Memory to live DB or sample facts"),
        ("rules", "List all IF-THEN production rules"),
        ("addrule", "Add rule: /addrule Name | Key Op Val => OutKey=OutVal | CF | Rec"),
        ("forward", "Run Forward Chaining (data-driven) with CF"),
        ("backward", "Run Backward Chaining: /backward <GoalKey> [ExpectedValue]"),
        ("report", "Generate daily cafe advisory report")
    };

    public TelegramBotService(
        RuleStore ruleStore,
        IHttpClientFactory httpClientFactory,
        ILogger<TelegramBotService> logger)
    {
        _ruleStore = ruleStore;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        _configPath = Path.Combine(RuleStore.ResolveRoot(), "data", "telegram_config.json");
    }

    public TelegramConfig GetEffectiveConfig()
    {
        TelegramConfig stored;
        lock (_configLock)
        {
            stored = File.Exists(_configPath)
                ? JsonSerializer.Deserialize<TelegramConfig>(File.ReadAllText(_configPath), JsonOpts) ?? new()
                : new TelegramConfig();
        }

        string? envToken = Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN");
        string? envChatId = Environment.GetEnvironmentVariable("TELEGRAM_DEFAULT_CHAT_ID");
        string? envAllowed = Environment.GetEnvironmentVariable("TELEGRAM_ALLOWED_CHAT_IDS");

        if (!string.IsNullOrWhiteSpace(envToken)) stored.BotToken = envToken.Trim();
        if (!string.IsNullOrWhiteSpace(envChatId)) stored.DefaultChatId = envChatId.Trim();
        if (!string.IsNullOrWhiteSpace(envAllowed))
        {
            stored.AllowedChatIds = ParseChatIds(envAllowed);
        }

        return stored;
    }

    public TelegramConfig SaveConfig(TelegramConfigUpdateRequest req)
    {
        lock (_configLock)
        {
            var current = File.Exists(_configPath)
                ? JsonSerializer.Deserialize<TelegramConfig>(File.ReadAllText(_configPath), JsonOpts) ?? new()
                : new TelegramConfig();

            if (req.ClearToken)
            {
                current.BotToken = string.Empty;
            }
            else if (!string.IsNullOrWhiteSpace(req.BotToken))
            {
                current.BotToken = req.BotToken.Trim();
            }

            if (req.DefaultChatId is not null)
            {
                current.DefaultChatId = req.DefaultChatId.Trim();
            }
            if (req.AllowedChatIds is not null)
            {
                current.AllowedChatIds = ParseChatIds(req.AllowedChatIds);
            }
            current.Enabled = req.Enabled;

            var dir = Path.GetDirectoryName(_configPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            File.WriteAllText(_configPath, JsonSerializer.Serialize(current, JsonOpts));

            _commandsRegistered = false;
            _webhookCleared = false;
            _botUsername = null;
            _botFirstName = null;
            _lastError = null;
            CancelCurrentPollWait();
            return GetEffectiveConfig();
        }
    }

    public TelegramStatusResponse GetStatus()
    {
        var cfg = GetEffectiveConfig();
        bool configured = !string.IsNullOrWhiteSpace(cfg.BotToken);
        return new TelegramStatusResponse
        {
            Configured = configured,
            Enabled = cfg.Enabled,
            Connected = configured && cfg.Enabled && !string.IsNullOrWhiteSpace(_botUsername) && string.IsNullOrWhiteSpace(_lastError),
            BotUsername = _botUsername,
            BotFirstName = _botFirstName,
            DefaultChatId = cfg.DefaultChatId,
            AllowedChatIds = cfg.AllowedChatIds,
            LastError = _lastError,
            Commands = BotCommands.Select(c => $"/{c.Command} - {c.Description}").ToList(),
            RecentActivity = _activityLog.Reverse().ToList()
        };
    }

    public async Task<(bool Ok, string? Username, string? FirstName, string? Error)> TestConnectionAsync(
        string? overrideToken,
        CancellationToken ct = default)
    {
        string token = !string.IsNullOrWhiteSpace(overrideToken)
            ? overrideToken.Trim()
            : GetEffectiveConfig().BotToken;

        if (string.IsNullOrWhiteSpace(token))
        {
            return (false, null, null, "No Bot Token provided or saved.");
        }

        try
        {
            var (username, firstName) = await FetchBotIdentityAsync(token, ct);
            return (true, username, firstName, null);
        }
        catch (Exception ex)
        {
            return (false, null, null, ex.Message);
        }
    }

    public async Task SendMessageAsync(string chatId, string text, CancellationToken ct = default)
    {
        var cfg = GetEffectiveConfig();
        if (string.IsNullOrWhiteSpace(cfg.BotToken))
            throw new InvalidOperationException("Telegram BotToken is not configured.");
        if (string.IsNullOrWhiteSpace(chatId))
            throw new InvalidOperationException("Target Telegram ChatId is required.");

        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);

        foreach (var chunk in SplitMessage(text, 3900))
        {
            var url = $"https://api.telegram.org/bot{cfg.BotToken}/sendMessage";
            using var resp = await client.PostAsJsonAsync(url, new { chat_id = chatId, text = chunk }, ct);
            if (!resp.IsSuccessStatusCode)
            {
                string body = await resp.Content.ReadAsStringAsync(ct);
                throw new InvalidOperationException($"Telegram sendMessage failed ({(int)resp.StatusCode}): {body}");
            }
        }
    }

    public async Task<string> SendInferenceReportAsync(TelegramSendReportRequest req, CancellationToken ct = default)
    {
        var cfg = GetEffectiveConfig();
        string targetChat = !string.IsNullOrWhiteSpace(req.ChatId) ? req.ChatId.Trim() : cfg.DefaultChatId;
        if (string.IsNullOrWhiteSpace(targetChat))
            throw new InvalidOperationException("No ChatId provided and no DefaultChatId configured.");

        string mode = (req.Mode ?? "forward").Trim().ToLowerInvariant();
        string messageText;

        if (mode == "custom")
        {
            if (string.IsNullOrWhiteSpace(req.CustomMessage))
                throw new InvalidOperationException("CustomMessage cannot be empty when Mode is 'custom'.");
            messageText = req.CustomMessage.Trim();
        }
        else if (mode == "backward")
        {
            if (string.IsNullOrWhiteSpace(req.GoalKey))
                throw new InvalidOperationException("GoalKey is required for Backward Chaining Telegram report.");
            var facts = req.Facts.Count > 0 ? req.Facts : await LoadInitialFactsAsync();
            var bw = BackwardChainingEngine.ProveGoal(req.GoalKey, req.ExpectedValue, facts, _ruleStore.GetAll(), req.FiringThreshold);
            messageText = FormatBackwardReport(bw);
        }
        else
        {
            var facts = req.Facts.Count > 0 ? req.Facts : await LoadInitialFactsAsync();
            var fw = ForwardChainingEngine.Run(facts, _ruleStore.GetAll(), req.FiringThreshold);
            messageText = FormatForwardReport(fw, "NineCafe Expert System Report");
        }

        await SendMessageAsync(targetChat, messageText, ct);
        RecordActivity(long.TryParse(targetChat, out var id) ? id : 0, "Web UI Push", $"[send:{mode}]", messageText);
        return targetChat;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var cfg = GetEffectiveConfig();
            if (string.IsNullOrWhiteSpace(cfg.BotToken) || !cfg.Enabled)
            {
                await DelayOrWakeupAsync(TimeSpan.FromSeconds(3), stoppingToken);
                continue;
            }

            using var linkedCts = CreateLinkedPollToken(stoppingToken);
            var pollToken = linkedCts.Token;

            try
            {
                if (string.IsNullOrWhiteSpace(_botUsername))
                {
                    var (username, firstName) = await FetchBotIdentityAsync(cfg.BotToken, pollToken);
                    _botUsername = username;
                    _botFirstName = firstName;
                    _logger.LogInformation("Connected to Telegram bot @{BotUsername}", _botUsername);
                }
                if (!_webhookCleared)
                {
                    await ClearWebhookAsync(cfg.BotToken, pollToken);
                }
                if (!_commandsRegistered)
                {
                    await RegisterBotCommandsAsync(cfg.BotToken, pollToken);
                }

                await PollUpdatesOnceAsync(cfg, pollToken);
                _lastError = null;
            }
            catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
            {
                // Config changed; immediately restart loop with updated settings
                continue;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _lastError = ex.Message;
                _logger.LogWarning("Telegram polling warning: {Message}", ex.Message);
                await DelayOrWakeupAsync(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }

    private async Task<(string? Username, string? FirstName)> FetchBotIdentityAsync(string token, CancellationToken ct)
    {
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        using var resp = await client.GetAsync($"https://api.telegram.org/bot{token}/getMe", ct);
        string raw = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"Telegram getMe failed ({(int)resp.StatusCode}): {raw}");
        }

        using var doc = JsonDocument.Parse(raw);
        if (doc.RootElement.TryGetProperty("result", out var result))
        {
            string? username = result.TryGetProperty("username", out var u) ? u.GetString() : null;
            string? firstName = result.TryGetProperty("first_name", out var fn) ? fn.GetString() : null;
            return (username, firstName);
        }
        return (null, null);
    }

    private async Task ClearWebhookAsync(string token, CancellationToken ct)
    {
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        using var resp = await client.PostAsJsonAsync(
            $"https://api.telegram.org/bot{token}/deleteWebhook",
            new { drop_pending_updates = false },
            ct);
        _webhookCleared = resp.IsSuccessStatusCode;
    }

    private async Task RegisterBotCommandsAsync(string token, CancellationToken ct)
    {
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        var payload = new
        {
            commands = BotCommands.Select(c => new { command = c.Command, description = c.Description }).ToArray()
        };
        using var resp = await client.PostAsJsonAsync(
            $"https://api.telegram.org/bot{token}/setMyCommands", payload, ct);
        _commandsRegistered = resp.IsSuccessStatusCode;
    }

    private async Task PollUpdatesOnceAsync(TelegramConfig cfg, CancellationToken ct)
    {
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(35);

        string url = $"https://api.telegram.org/bot{cfg.BotToken}/getUpdates?offset={_lastUpdateOffset}&timeout=25";
        using var resp = await client.GetAsync(url, ct);
        string raw = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"Telegram getUpdates failed ({(int)resp.StatusCode}): {raw}");
        }

        using var doc = JsonDocument.Parse(raw);
        if (!doc.RootElement.TryGetProperty("result", out var updates))
            return;

        foreach (var update in updates.EnumerateArray())
        {
            long updateId = update.GetProperty("update_id").GetInt64();
            _lastUpdateOffset = Math.Max(_lastUpdateOffset, updateId + 1);

            if (!update.TryGetProperty("message", out var msg)) continue;
            if (!msg.TryGetProperty("text", out var textProp)) continue;

            long chatId = msg.GetProperty("chat").GetProperty("id").GetInt64();
            string sender = ExtractSenderName(msg);
            string text = textProp.GetString()?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(text)) continue;

            _logger.LogInformation("[Telegram] Incoming from {Sender} ({ChatId}): {Text}", sender, chatId, text);

            if (cfg.AllowedChatIds.Count > 0 && !cfg.AllowedChatIds.Contains(chatId))
            {
                string denied = $"Unauthorized chat ({chatId}). Add this ID to AllowedChatIds in the UI to enable commands.";
                RecordActivity(chatId, sender, text, denied);
                await SendMessageAsync(chatId.ToString(CultureInfo.InvariantCulture), denied, ct);
                continue;
            }

            string reply = await HandleCommandAsync(chatId, text);
            RecordActivity(chatId, sender, text, reply);
            await SendMessageAsync(chatId.ToString(CultureInfo.InvariantCulture), reply, ct);
        }
    }

    private void CancelCurrentPollWait()
    {
        try
        {
            _pollWakeupCts.Cancel();
        }
        catch (ObjectDisposedException)
        {
            /* ignore */
        }
    }

    private CancellationTokenSource CreateLinkedPollToken(CancellationToken stoppingToken)
    {
        var old = Interlocked.Exchange(ref _pollWakeupCts, new CancellationTokenSource());
        old.Dispose();
        return CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, _pollWakeupCts.Token);
    }

    private async Task DelayOrWakeupAsync(TimeSpan delay, CancellationToken stoppingToken)
    {
        using var linked = CreateLinkedPollToken(stoppingToken);
        try
        {
            await Task.Delay(delay, linked.Token);
        }
        catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
        {
            /* woken up by config update */
        }
    }

    public async Task<string> HandleCommandAsync(long chatId, string rawText)
    {
        string trimmed = rawText.Trim();
        string[] parts = trimmed.Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
        string cmd = parts[0].Split('@')[0].ToLowerInvariant();
        string arg = parts.Length > 1 ? parts[1].Trim() : string.Empty;

        switch (cmd)
        {
            case "/start":
            case "/help":
                return BuildHelpText(chatId);

            case "/status":
            {
                var facts = await GetOrInitMemoryAsync(chatId);
                var rules = _ruleStore.GetAll();
                return $"NineCafe Expert System Status\n"
                     + $"Chat ID: {chatId}\n"
                     + $"Rules: {rules.Count(r => r.Enabled)} enabled / {rules.Count} total\n"
                     + $"Working Memory Facts: {facts.Count}\n"
                     + $"Engine: Forward + Backward Chaining + MYCIN CF (Zero ML)";
            }

            case "/facts":
            {
                var facts = await GetOrInitMemoryAsync(chatId);
                var sb = new StringBuilder("Working Memory Facts:\n");
                foreach (var f in facts)
                {
                    sb.AppendLine($"- {f.Key} = {f.Value} (CF={f.CertaintyFactor:F2}, {f.Source})");
                }
                return sb.ToString();
            }

            case "/resetfacts":
            {
                var fresh = await LoadInitialFactsAsync();
                _chatMemories[chatId] = fresh;
                return $"Reset Working Memory to {fresh.Count} default facts (live DB if available, otherwise sample).";
            }

            case "/setfact":
                return await HandleSetFactAsync(chatId, arg);

            case "/rules":
            {
                var rules = _ruleStore.GetAll();
                var sb = new StringBuilder($"NineCafe Rule Base ({rules.Count} rules):\n");
                foreach (var r in rules)
                {
                    string premises = string.Join(r.LogicalOperator == LogicalOperator.All ? " AND " : " OR ",
                        r.Premises.Select(p => $"{p.FactKey} {p.Operator} {p.ExpectedValue}"));
                    sb.AppendLine($"[{r.Id}] {(r.Enabled ? "ON" : "OFF")} | {r.Name}");
                    sb.AppendLine($"  IF {premises} THEN {r.ConclusionKey}={r.ConclusionValue} (CF={r.RuleCf:F2})");
                }
                return sb.ToString();
            }

            case "/addrule":
                return HandleAddRule(arg);

            case "/forward":
            {
                double threshold = double.TryParse(arg, NumberStyles.Any, CultureInfo.InvariantCulture, out var t)
                    ? Math.Clamp(t, 0.0, 0.95)
                    : CertaintyFactorMath.DefaultFiringThreshold;
                var facts = await GetOrInitMemoryAsync(chatId);
                var res = ForwardChainingEngine.Run(facts, _ruleStore.GetAll(), threshold);
                return FormatForwardReport(res, $"Forward Chaining Result (CF > {threshold:F2})");
            }

            case "/backward":
                return await HandleBackwardCommandAsync(chatId, arg);

            case "/report":
            {
                var freshFacts = await LoadInitialFactsAsync();
                _chatMemories[chatId] = freshFacts;
                var res = ForwardChainingEngine.Run(freshFacts, _ruleStore.GetAll());
                return FormatForwardReport(res, "NineCafe Daily Advisory Report");
            }

            default:
                return $"Unknown command '{cmd}'. Send /help to see all commands.";
        }
    }

    private async Task<string> HandleSetFactAsync(long chatId, string arg)
    {
        var tokens = arg.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (tokens.Length < 2)
        {
            return "Usage: /setfact <Key> <Value> [CF]\nExample: /setfact Inventory.BeanStockDays 2 0.9";
        }

        string key = tokens[0].Trim();
        string val = tokens[1].Trim();
        double cf = tokens.Length >= 3 && double.TryParse(tokens[2], NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedCf)
            ? CertaintyFactorMath.Clamp(parsedCf)
            : 1.0;

        var facts = await GetOrInitMemoryAsync(chatId);
        int idx = facts.FindIndex(f => string.Equals(f.Key, key, StringComparison.OrdinalIgnoreCase));
        var updated = new Fact { Key = key, Value = val, CertaintyFactor = cf, Source = "telegram" };
        if (idx >= 0) facts[idx] = updated;
        else facts.Add(updated);

        return $"Updated fact: {key} = {val} (CF={cf:F2}).\nRun /forward or /backward to test.";
    }

    private async Task<string> HandleBackwardCommandAsync(long chatId, string arg)
    {
        var tokens = arg.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (tokens.Length == 0)
        {
            return "Usage: /backward <GoalKey> [ExpectedValue]\nExample: /backward Action.RestockBeans Urgent";
        }

        string goalKey = tokens[0];
        string? expectedVal = tokens.Length >= 2 ? tokens[1] : null;
        var facts = await GetOrInitMemoryAsync(chatId);
        var res = BackwardChainingEngine.ProveGoal(goalKey, expectedVal, facts, _ruleStore.GetAll());
        return FormatBackwardReport(res);
    }

    private string HandleAddRule(string arg)
    {
        var segments = arg.Split('|', StringSplitOptions.TrimEntries);
        if (segments.Length < 3 || !segments[1].Contains("=>"))
        {
            return "Usage: /addrule Name | FactKey Op Expected => ConclusionKey=Value | CF | Recommendation\n"
                 + "Operators: Equals, GreaterThan, GreaterOrEqual, LessThan, LessOrEqual, Contains\n"
                 + "Example: /addrule Ice Alert | Daily.CupsSold GreaterOrEqual 65 => Action.OrderIce=true | 0.85 | Order 2 extra bags of ice";
        }

        string name = segments[0];
        var ifThen = segments[1].Split("=>", 2, StringSplitOptions.TrimEntries);
        var ifTokens = ifThen[0].Split(' ', 3, StringSplitOptions.RemoveEmptyEntries);
        var thenTokens = ifThen[1].Split('=', 2, StringSplitOptions.TrimEntries);

        if (ifTokens.Length < 3 || thenTokens.Length < 2
            || !Enum.TryParse<ConditionOperator>(ifTokens[1], ignoreCase: true, out var op))
        {
            return "Invalid IF/THEN syntax. Check Operator (Equals, GreaterOrEqual, LessOrEqual, etc.) and ConclusionKey=Value.";
        }

        double cf = double.TryParse(segments[2], NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedCf)
            ? CertaintyFactorMath.Clamp(parsedCf)
            : 0.85;
        string rec = segments.Length >= 4 ? segments[3] : string.Empty;

        var saved = _ruleStore.Upsert(new ExpertRule
        {
            Name = name,
            Category = "Telegram",
            Description = $"{ifTokens[0]} {op} {ifTokens[2]}",
            LogicalOperator = LogicalOperator.All,
            Premises = new()
            {
                new RuleCondition { FactKey = ifTokens[0], Operator = op, ExpectedValue = ifTokens[2] }
            },
            ConclusionKey = thenTokens[0],
            ConclusionValue = thenTokens[1],
            RuleCf = cf,
            Recommendation = rec,
            Enabled = true
        });

        return $"Saved rule [{saved.Id}] {saved.Name}: IF {ifTokens[0]} {op} {ifTokens[2]} THEN {saved.ConclusionKey}={saved.ConclusionValue} (CF={saved.RuleCf:F2}).";
    }

    private async Task<List<Fact>> GetOrInitMemoryAsync(long chatId)
    {
        if (_chatMemories.TryGetValue(chatId, out var existing))
        {
            return existing;
        }
        var loaded = await LoadInitialFactsAsync();
        _chatMemories[chatId] = loaded;
        return loaded;
    }

    private async Task<List<Fact>> LoadInitialFactsAsync()
    {
        try
        {
            if (!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")))
            {
                return await CafeFactExtractor.ExtractFromLiveNineCafeAsync(
                    authorizationHeader: null,
                    httpClientFactory: _httpClientFactory);
            }
        }
        catch (Exception ex)
        {
            _logger.LogDebug("Live DB fallback to sample facts: {Message}", ex.Message);
        }
        return CafeFactExtractor.CreateSampleCafeFacts();
    }

    private void RecordActivity(long chatId, string sender, string command, string reply)
    {
        string preview = reply.Length > 180 ? reply[..180] + "..." : reply;
        _activityLog.Enqueue(new TelegramActivityEntry
        {
            TimestampUtc = DateTime.UtcNow,
            ChatId = chatId,
            Sender = sender,
            Command = command,
            ReplyPreview = preview
        });
        while (_activityLog.Count > 30)
        {
            _activityLog.TryDequeue(out _);
        }
    }

    private static string ExtractSenderName(JsonElement msg)
    {
        if (msg.TryGetProperty("from", out var from))
        {
            string? username = from.TryGetProperty("username", out var u) ? u.GetString() : null;
            string? first = from.TryGetProperty("first_name", out var f) ? f.GetString() : null;
            if (!string.IsNullOrWhiteSpace(username)) return $"@{username}";
            if (!string.IsNullOrWhiteSpace(first)) return first;
        }
        return "TelegramUser";
    }

    private static string BuildHelpText(long chatId)
    {
        var sb = new StringBuilder();
        sb.AppendLine("NineCafe Rule-Based Expert System Bot");
        sb.AppendLine($"Your Chat ID: {chatId}");
        sb.AppendLine();
        sb.AppendLine("Commands:");
        foreach (var (cmd, desc) in BotCommands)
        {
            sb.AppendLine($"/{cmd} - {desc}");
        }
        sb.AppendLine();
        sb.AppendLine("Quick Examples:");
        sb.AppendLine("/setfact Inventory.BeanStockDays 2 0.9");
        sb.AppendLine("/forward");
        sb.AppendLine("/backward Action.RestockBeans Urgent");
        return sb.ToString();
    }

    private static string FormatForwardReport(InferenceResponse res, string title)
    {
        var sb = new StringBuilder();
        sb.AppendLine(title);
        sb.AppendLine($"Rules Fired: {res.Trace.Count} | Conclusions: {res.Conclusions.Count}");

        if (res.Conclusions.Count == 0)
        {
            sb.AppendLine("No rules fired above threshold.");
            return sb.ToString();
        }

        sb.AppendLine("\nConclusions:");
        foreach (var c in res.Conclusions)
        {
            sb.AppendLine($"- {c.Key} = {c.Value} [CF={c.CertaintyFactor:F4}, {c.ConfidenceLabel}]");
            foreach (var rec in c.Recommendations)
            {
                sb.AppendLine($"  -> {rec}");
            }
        }

        sb.AppendLine("\nTrace:");
        foreach (var step in res.Trace)
        {
            sb.AppendLine($"{step.StepNumber}. [{step.RuleId}] {step.PremiseCf:F2} x {step.RuleCf:F2} = {step.DerivedCf:F2} (Combined={step.CombinedCf:F4})");
        }

        return sb.ToString();
    }

    private static string FormatBackwardReport(InferenceResponse res)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Backward Chaining: {res.GoalKey} = {res.ExpectedValue ?? "*"}");
        sb.AppendLine($"Status: {(res.GoalReached ? $"PROVEN (CF = {res.GoalCf:F4})" : "NOT PROVEN")}");

        if (res.MissingFacts.Count > 0)
        {
            sb.AppendLine($"Missing Facts: {string.Join(", ", res.MissingFacts)}");
        }

        if (res.Trace.Count > 0)
        {
            sb.AppendLine("\nProof Trace:");
            foreach (var step in res.Trace)
            {
                sb.AppendLine($"{step.StepNumber}. [{step.RuleId}] {step.RuleName} -> {step.ConclusionKey}={step.ConclusionValue} (CF={step.CombinedCf:F4})");
            }
        }

        if (res.Conclusions.Count > 0)
        {
            var recs = res.Conclusions.SelectMany(c => c.Recommendations).Distinct().ToList();
            if (recs.Count > 0)
            {
                sb.AppendLine("\nRecommendations:");
                foreach (var rec in recs) sb.AppendLine($"- {rec}");
            }
        }

        return sb.ToString();
    }

    private static List<long> ParseChatIds(string raw)
        => raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
              .Select(s => long.TryParse(s, out var id) ? (long?)id : null)
              .Where(id => id.HasValue)
              .Select(id => id!.Value)
              .Distinct()
              .ToList();

    private static IEnumerable<string> SplitMessage(string text, int maxLen)
    {
        for (int i = 0; i < text.Length; i += maxLen)
        {
            yield return text.Substring(i, Math.Min(maxLen, text.Length - i));
        }
    }
}
