using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using NineCafe.ExpertSystem.Engine;
using NineCafe.ExpertSystem.Knowledge;
using NineCafe.ExpertSystem.Models;
using NineCafe.ExpertSystem.Services;

namespace NineCafe.ExpertSystem;

/// <summary>
/// Pure C# (.NET 10) Rule-Based Expert System entrypoint:
///   - `dotnet run --project ai_expert_system -- serve` (HTTP API on :8000)
///   - `dotnet run --project ai_expert_system -- forward` (CLI Forward Chaining demo)
///   - `dotnet run --project ai_expert_system -- backward --goal Action.RestockBeans` (CLI Backward Chaining demo)
/// </summary>
public static partial class Program
{
    private static readonly JsonSerializerOptions PrettyJson = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() }
    };

    public static async Task<int> Main(string[] args)
    {
        var ruleStore = new RuleStore();
        string mode = args.FirstOrDefault(a => !a.StartsWith('-'))?.ToLowerInvariant() ?? "serve";

        switch (mode)
        {
            case "forward":
            {
                var facts = CafeFactExtractor.CreateSampleCafeFacts();
                var res = ForwardChainingEngine.Run(facts, ruleStore.GetAll());
                Console.WriteLine("=== FORWARD CHAINING (DATA-DRIVEN + MYCIN CF) ===");
                Console.WriteLine(JsonSerializer.Serialize(res, PrettyJson));
                return 0;
            }
            case "backward":
            {
                string goal = GetArg(args, "--goal") ?? "Action.RestockBeans";
                string? expected = GetArg(args, "--value");
                var facts = CafeFactExtractor.CreateSampleCafeFacts();
                var res = BackwardChainingEngine.ProveGoal(goal, expected, facts, ruleStore.GetAll());
                Console.WriteLine($"=== BACKWARD CHAINING (GOAL: {goal}) ===");
                Console.WriteLine(JsonSerializer.Serialize(res, PrettyJson));
                return 0;
            }
            case "serve":
            default:
                await RunServerAsync(args, ruleStore);
                return 0;
        }
    }

    private static async Task RunServerAsync(string[] args, RuleStore ruleStore)
    {
        var webArgs = args.Where(a => !a.Equals("serve", StringComparison.OrdinalIgnoreCase)).ToArray();
        var builder = WebApplication.CreateBuilder(webArgs);

        builder.Services.ConfigureHttpJsonOptions(opts =>
        {
            opts.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            opts.SerializerOptions.PropertyNameCaseInsensitive = true;
            opts.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
        });

        builder.Services.AddCors(opts =>
            opts.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));
        builder.Services.AddHttpClient();
        builder.Services.AddSingleton(ruleStore);
        builder.Services.AddSingleton<TelegramBotService>();
        builder.Services.AddHostedService(sp => sp.GetRequiredService<TelegramBotService>());

        var app = builder.Build();
        app.UseCors();

        // Health & Metadata
        app.MapGet("/expert-api/health", () => Results.Ok(new
        {
            status = "ok",
            engine = "Rule-Based Expert System (Forward + Backward Chaining + MYCIN CF)",
            ruleCount = ruleStore.GetAll().Count
        }));

        // Sample Working Memory Facts
        app.MapGet("/expert-api/facts/sample", () => Results.Ok(new
        {
            facts = CafeFactExtractor.CreateSampleCafeFacts()
        }));

        // Sync Live Facts from NineCafeApi / SQL Server
        app.MapPost("/expert-api/facts/import-live", async (HttpRequest req, IHttpClientFactory httpClientFactory) =>
        {
            try
            {
                string? auth = req.Headers.Authorization.FirstOrDefault();
                var facts = await CafeFactExtractor.ExtractFromLiveNineCafeAsync(auth, httpClientFactory);
                return Results.Ok(new { message = $"Extracted {facts.Count} live facts from NineCafeApi.", facts });
            }
            catch (Exception ex)
            {
                return Results.BadRequest(new { detail = ex.Message });
            }
        });

        // CSV / XLSX Template Download & Upload -> Facts
        app.MapGet("/expert-api/facts/template", (string? fmt) =>
        {
            if ((fmt ?? "csv").Equals("xlsx", StringComparison.OrdinalIgnoreCase))
            {
                return Results.File(
                    CafeFactExtractor.BuildXlsxTemplate(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "ninecafe_facts_template.xlsx");
            }
            return Results.File(CafeFactExtractor.BuildCsvTemplate(), "text/csv", "ninecafe_facts_template.csv");
        });

        app.MapPost("/expert-api/facts/upload", async (HttpRequest request) =>
        {
            if (!request.HasFormContentType)
                return Results.BadRequest(new { detail = "Expected multipart/form-data upload." });

            var form = await request.ReadFormAsync();
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            if (file is null || file.Length == 0)
                return Results.BadRequest(new { detail = "Uploaded file is empty." });

            string ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (ext is not ".csv" and not ".xlsx" and not ".xls")
                return Results.BadRequest(new { detail = $"Unsupported format '{ext}'. Upload .csv or .xlsx." });

            Directory.CreateDirectory(CafeFactExtractor.UploadsDir);
            string safeName = SafeNameRegex().Replace(Path.GetFileName(file.FileName), "_");
            string targetPath = Path.Combine(CafeFactExtractor.UploadsDir, safeName);

            await using (var fs = File.Create(targetPath))
            {
                await file.CopyToAsync(fs);
            }

            try
            {
                var (facts, summary) = CafeFactExtractor.ExtractFactsFromTabularFile(targetPath);
                return Results.Ok(new { message = $"Extracted {facts.Count} facts from {safeName}.", summary, facts });
            }
            catch (Exception ex)
            {
                File.Delete(targetPath);
                return Results.BadRequest(new { detail = ex.Message });
            }
        }).DisableAntiforgery();

        // Rule Base Management (CRUD + Reset)
        app.MapGet("/expert-api/rules", () => Results.Ok(new { rules = ruleStore.GetAll() }));

        app.MapPost("/expert-api/rules", (ExpertRule rule) =>
        {
            if (string.IsNullOrWhiteSpace(rule.Name) || string.IsNullOrWhiteSpace(rule.ConclusionKey) || rule.Premises.Count == 0)
                return Results.BadRequest(new { detail = "Rule requires Name, at least 1 Premise, and ConclusionKey." });

            rule.RuleCf = CertaintyFactorMath.Clamp(rule.RuleCf);
            var saved = ruleStore.Upsert(rule);
            return Results.Ok(new { message = $"Saved rule {saved.Id}.", rule = saved });
        });

        app.MapDelete("/expert-api/rules/{id}", (string id) =>
        {
            bool ok = ruleStore.Delete(id);
            return ok ? Results.Ok(new { message = $"Deleted rule {id}." }) : Results.NotFound(new { detail = $"Rule '{id}' not found." });
        });

        app.MapPost("/expert-api/rules/reset", () =>
        {
            var rules = ruleStore.ResetToDefaults();
            return Results.Ok(new { message = "Rule base reset to NineCafe defaults.", rules });
        });

        // Inference Endpoints: Forward Chaining & Backward Chaining
        app.MapPost("/expert-api/infer/forward", (InferenceRequest req) =>
        {
            var result = ForwardChainingEngine.Run(req.Facts, ruleStore.GetAll(), req.FiringThreshold);
            return Results.Ok(result);
        });

        app.MapPost("/expert-api/infer/backward", (BackwardChainingRequest req) =>
        {
            if (string.IsNullOrWhiteSpace(req.GoalKey))
                return Results.BadRequest(new { detail = "GoalKey is required." });

            var result = BackwardChainingEngine.ProveGoal(
                req.GoalKey,
                req.ExpectedValue,
                req.Facts,
                ruleStore.GetAll(),
                req.FiringThreshold);
            return Results.Ok(result);
        });

        // Telegram Bot Status, Configuration, Report Push & Command Simulator
        app.MapGet("/expert-api/telegram/status", (TelegramBotService telegram) =>
            Results.Ok(telegram.GetStatus()));

        app.MapPost("/expert-api/telegram/config", (TelegramConfigUpdateRequest req, TelegramBotService telegram) =>
        {
            telegram.SaveConfig(req);
            return Results.Ok(new { message = "Telegram bot configuration saved.", status = telegram.GetStatus() });
        });

        app.MapPost("/expert-api/telegram/test", async (
            TelegramTestRequest req,
            TelegramBotService telegram,
            CancellationToken ct) =>
        {
            var (ok, username, firstName, error) = await telegram.TestConnectionAsync(req.BotToken, ct);
            if (!ok)
            {
                return Results.BadRequest(new { detail = error ?? "Telegram connection failed." });
            }
            return Results.Ok(new
            {
                ok = true,
                botUsername = username,
                botFirstName = firstName,
                message = $"Verified connection to @{username} ({firstName})."
            });
        });

        app.MapPost("/expert-api/telegram/send-report", async (
            TelegramSendReportRequest req,
            TelegramBotService telegram,
            CancellationToken ct) =>
        {
            try
            {
                string chatId = await telegram.SendInferenceReportAsync(req, ct);
                return Results.Ok(new { message = $"Sent '{req.Mode}' message to Telegram chat {chatId}." });
            }
            catch (Exception ex)
            {
                return Results.BadRequest(new { detail = ex.Message });
            }
        });

        app.MapPost("/expert-api/telegram/simulate", async (
            Dictionary<string, string> body,
            TelegramBotService telegram) =>
        {
            string command = body.GetValueOrDefault("command") ?? "/help";
            string reply = await telegram.HandleCommandAsync(chatId: 0, command);
            return Results.Ok(new { command, reply });
        });

        string urls = Environment.GetEnvironmentVariable("ASPNETCORE_URLS") ?? "http://0.0.0.0:8000";
        if (!webArgs.Any(a => a.StartsWith("--urls", StringComparison.OrdinalIgnoreCase)))
        {
            app.Urls.Add(urls);
        }

        await app.RunAsync();
    }

    private static string? GetArg(string[] args, string flag)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals(flag, StringComparison.OrdinalIgnoreCase)) return args[i + 1];
        }
        return null;
    }

    [GeneratedRegex(@"[^A-Za-z0-9._-]+")]
    private static partial Regex SafeNameRegex();
}
