using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using NineCafe.ExpertSystem.Knowledge;
using NineCafe.ExpertSystem.Models;
using NineCafeApi.Data;
using NineCafeApi.DTOs.Dashboard;
using NineCafeApi.DTOs.Debts;
using NineCafeApi.DTOs.Reports;
using NineCafeApi.Services.Dashboard;
using NineCafeApi.Services.Debts;
using NineCafeApi.Services.Reports;

namespace NineCafe.ExpertSystem.Services;

/// <summary>
/// Extracts observed Working Memory Facts from CSV/XLSX uploads (ClosedXML) or live NineCafeApi data.
/// Zero Machine Learning — pure deterministic fact extraction with explicit Certainty Factors.
/// </summary>
public static class CafeFactExtractor
{
    public static readonly string DataDir = Path.Combine(RuleStore.ResolveRoot(), "data");
    public static readonly string UploadsDir = Path.Combine(DataDir, "uploads");

    public static List<Fact> CreateSampleCafeFacts()
    {
        int month = 11; // November (Cambodia dry/cool peak)
        bool isDryPeak = month is >= 11 or <= 2;

        return new List<Fact>
        {
            new() { Key = "Season.IsDryPeak", Value = isDryPeak ? "true" : "false", CertaintyFactor = 0.90, Source = "sample" },
            new() { Key = "Daily.CupsSold", Value = "74", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Daily.IncomeRiel", Value = "584000", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Daily.WithdrawalsRiel", Value = "210000", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Daily.NetCashRiel", Value = "374000", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Daily.WithdrawalRatio", Value = "0.36", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Debt.UnpaidTotalRiel", Value = "55000", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Debt.UnpaidCount", Value = "3", CertaintyFactor = 1.00, Source = "sample" },
            new() { Key = "Monthly.ProfitMarginPercent", Value = "58.5", CertaintyFactor = 0.95, Source = "sample" },
            new() { Key = "Inventory.BeanStockDays", Value = "2", CertaintyFactor = 0.85, Source = "sample" }
        };
    }

    public static (List<Fact> Facts, Dictionary<string, object> Summary) ExtractFactsFromTabularFile(string filePath)
    {
        string ext = Path.GetExtension(filePath).ToLowerInvariant();
        var rows = ext switch
        {
            ".csv" => ReadCsv(filePath),
            ".xlsx" or ".xls" => ReadExcel(filePath),
            _ => throw new InvalidOperationException($"Unsupported file '{ext}'. Upload .csv or .xlsx.")
        };

        if (rows.Count == 0)
            throw new InvalidOperationException("Uploaded file contains no data rows.");

        var headers = rows[0].Keys.ToList();
        string? dateCol = FindCol(headers, "SaleDate", "Date", "saledate", "date");
        string? qtyCol = FindCol(headers, "Quantity", "Cups", "CupsSold", "qty", "quantity", "cups");
        string? revCol = FindCol(headers, "TotalRiel", "Revenue", "Amount", "Total", "total_riel", "revenue");
        string? priceCol = FindCol(headers, "UnitPrice", "PriceRiel", "Price", "unit_price");
        string? stockDaysCol = FindCol(headers, "BeanStockDays", "StockDays", "InventoryDays");

        if (dateCol is null || qtyCol is null)
            throw new InvalidOperationException($"CSV/XLSX must include 'SaleDate' and 'Quantity'. Found: {string.Join(", ", headers)}");

        var dailyCups = new SortedDictionary<DateOnly, double>();
        var dailyRev = new SortedDictionary<DateOnly, double>();
        double? lastStockDays = null;

        foreach (var row in rows)
        {
            if (!TryParseDate(row.GetValueOrDefault(dateCol), out var dt)) continue;
            if (!TryParseNum(row.GetValueOrDefault(qtyCol), out double qty)) continue;

            double rev = 0;
            if (revCol is not null && TryParseNum(row.GetValueOrDefault(revCol), out double r))
                rev = r;
            else if (priceCol is not null && TryParseNum(row.GetValueOrDefault(priceCol), out double p))
                rev = qty * p;

            dailyCups[dt] = dailyCups.GetValueOrDefault(dt) + qty;
            dailyRev[dt] = dailyRev.GetValueOrDefault(dt) + rev;

            if (stockDaysCol is not null && TryParseNum(row.GetValueOrDefault(stockDaysCol), out double sd))
                lastStockDays = sd;
        }

        if (dailyCups.Count == 0)
            throw new InvalidOperationException("No valid sales rows could be parsed.");

        var latestDate = dailyCups.Keys.Last();
        double latestCups = dailyCups[latestDate];
        double latestRev = dailyRev[latestDate];
        double avgCups = dailyCups.Values.Average();
        bool isDryPeak = latestDate.Month is >= 11 or <= 2;

        var facts = new List<Fact>
        {
            new() { Key = "Season.IsDryPeak", Value = isDryPeak ? "true" : "false", CertaintyFactor = 0.90, Source = "csv_xlsx" },
            new() { Key = "Daily.CupsSold", Value = Math.Round(latestCups, 0).ToString(CultureInfo.InvariantCulture), CertaintyFactor = 0.95, Source = "csv_xlsx" },
            new() { Key = "Daily.AvgCupsSold", Value = Math.Round(avgCups, 1).ToString(CultureInfo.InvariantCulture), CertaintyFactor = 0.95, Source = "csv_xlsx" },
            new() { Key = "Daily.IncomeRiel", Value = Math.Round(latestRev, 0).ToString(CultureInfo.InvariantCulture), CertaintyFactor = 0.95, Source = "csv_xlsx" }
        };

        if (lastStockDays.HasValue)
        {
            facts.Add(new Fact
            {
                Key = "Inventory.BeanStockDays",
                Value = lastStockDays.Value.ToString(CultureInfo.InvariantCulture),
                CertaintyFactor = 0.90,
                Source = "csv_xlsx"
            });
        }

        var summary = new Dictionary<string, object>
        {
            ["fileName"] = Path.GetFileName(filePath),
            ["daysParsed"] = dailyCups.Count,
            ["latestDate"] = latestDate.ToString("yyyy-MM-dd"),
            ["latestCupsSold"] = Math.Round(latestCups, 0),
            ["avgDailyCups"] = Math.Round(avgCups, 1)
        };

        return (facts, summary);
    }

    public static async Task<List<Fact>> ExtractFromLiveNineCafeAsync(
        string? authorizationHeader,
        IHttpClientFactory httpClientFactory,
        string? apiBaseUrl = null)
    {
        DashboardResponseDto? dashboard = null;
        List<DebtResponseDto>? debts = null;
        MonthlyReportResponseDto? report = null;

        var today = DateOnly.FromDateTime(DateTime.Today);

        if (!string.IsNullOrWhiteSpace(authorizationHeader))
        {
            string baseUrl = (apiBaseUrl ?? Environment.GetEnvironmentVariable("NINE_CAFE_API_URL") ?? "http://localhost:5256").TrimEnd('/');
            var client = httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(15);

            if (AuthenticationHeaderValue.TryParse(authorizationHeader, out var authVal))
            {
                client.DefaultRequestHeaders.Authorization = authVal;
            }

            dashboard = await client.GetFromJsonAsync<DashboardResponseDto>($"{baseUrl}/api/dashboard?date={today:yyyy-MM-dd}");
            debts = await client.GetFromJsonAsync<List<DebtResponseDto>>($"{baseUrl}/api/debts");
            report = await client.GetFromJsonAsync<MonthlyReportResponseDto>($"{baseUrl}/api/reports/monthly?year={today.Year}&month={today.Month}");
        }
        else
        {
            string? connStr = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
            if (string.IsNullOrWhiteSpace(connStr))
                throw new InvalidOperationException("Missing Authorization header or ConnectionStrings__DefaultConnection.");

            var dbOpts = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlServer(connStr)
                .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking)
                .Options;

            await using var db = new AppDbContext(dbOpts);
            dashboard = await new DashboardService(db).GetDashboardByDateAsync(today);
            debts = (await new DebtService(db).GetAllDebtsAsync()).ToList();
            report = await new ReportService(db).GetMonthlyReportAsync(today.Year, today.Month);
        }

        if (dashboard is null)
            throw new InvalidOperationException("Failed to read dashboard metrics from NineCafeApi.");

        decimal netCash = dashboard.DailyIncome - dashboard.TotalWithdrawnToday;
        decimal withdrawalRatio = dashboard.DailyIncome > 0
            ? Math.Round(dashboard.TotalWithdrawnToday / dashboard.DailyIncome, 2)
            : 0m;

        var unpaid = (debts ?? new()).Where(d => !d.IsPaid).ToList();
        decimal unpaidTotal = unpaid.Sum(d => d.Amount);
        decimal margin = report is not null && report.TotalIncome > 0
            ? Math.Round((report.Profit / report.TotalIncome) * 100m, 2)
            : 0m;

        bool isDryPeak = today.Month is >= 11 or <= 2;

        return new List<Fact>
        {
            new() { Key = "Season.IsDryPeak", Value = isDryPeak ? "true" : "false", CertaintyFactor = 0.90, Source = "database" },
            new() { Key = "Daily.CupsSold", Value = dashboard.TotalCupSold.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Daily.IncomeRiel", Value = dashboard.DailyIncome.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Daily.WithdrawalsRiel", Value = dashboard.TotalWithdrawnToday.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Daily.NetCashRiel", Value = netCash.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Daily.WithdrawalRatio", Value = withdrawalRatio.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Debt.UnpaidTotalRiel", Value = unpaidTotal.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Debt.UnpaidCount", Value = unpaid.Count.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" },
            new() { Key = "Monthly.ProfitMarginPercent", Value = margin.ToString(CultureInfo.InvariantCulture), CertaintyFactor = 1.0, Source = "database" }
        };
    }

    public static byte[] BuildCsvTemplate()
    {
        const string csv = "SaleDate,PriceId,UnitPrice,Quantity,TotalRiel,BeanStockDays\n"
                         + "2026-11-14,1,6000,32,192000,4\n"
                         + "2026-11-14,2,8000,26,208000,4\n"
                         + "2026-11-15,1,6000,40,240000,2\n"
                         + "2026-11-15,2,8000,34,272000,2\n";
        return Encoding.UTF8.GetBytes(csv);
    }

    public static MemoryStream BuildXlsxTemplate()
    {
        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("DailySales");
        string[] headers = { "SaleDate", "PriceId", "UnitPrice", "Quantity", "TotalRiel", "BeanStockDays" };
        for (int c = 0; c < headers.Length; c++) ws.Cell(1, c + 1).Value = headers[c];

        var rows = new (string d, int p, int u, int q, int sd)[]
        {
            ("2026-11-14", 1, 6000, 32, 4),
            ("2026-11-14", 2, 8000, 26, 4),
            ("2026-11-15", 1, 6000, 40, 2),
            ("2026-11-15", 2, 8000, 34, 2)
        };

        for (int i = 0; i < rows.Length; i++)
        {
            ws.Cell(i + 2, 1).Value = rows[i].d;
            ws.Cell(i + 2, 2).Value = rows[i].p;
            ws.Cell(i + 2, 3).Value = rows[i].u;
            ws.Cell(i + 2, 4).Value = rows[i].q;
            ws.Cell(i + 2, 5).Value = rows[i].q * rows[i].u;
            ws.Cell(i + 2, 6).Value = rows[i].sd;
        }

        var ms = new MemoryStream();
        wb.SaveAs(ms);
        ms.Position = 0;
        return ms;
    }

    private static List<Dictionary<string, string>> ReadCsv(string path)
    {
        var list = new List<Dictionary<string, string>>();
        using var reader = new StreamReader(path);
        string? headerLine = reader.ReadLine();
        if (string.IsNullOrWhiteSpace(headerLine)) return list;

        var headers = headerLine.Split(',').Select(h => h.Trim().Trim('"')).ToArray();
        while (!reader.EndOfStream)
        {
            string? line = reader.ReadLine();
            if (string.IsNullOrWhiteSpace(line)) continue;
            var cols = line.Split(',');
            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < headers.Length; i++)
            {
                dict[headers[i]] = i < cols.Length ? cols[i].Trim().Trim('"') : string.Empty;
            }
            list.Add(dict);
        }
        return list;
    }

    private static List<Dictionary<string, string>> ReadExcel(string path)
    {
        var list = new List<Dictionary<string, string>>();
        using var wb = new XLWorkbook(path);
        var ws = wb.Worksheets.FirstOrDefault() ?? throw new InvalidOperationException("Excel file has no worksheets.");
        var used = ws.RowsUsed().ToList();
        if (used.Count < 2) return list;

        int lastCol = used[0].LastCellUsed()?.Address.ColumnNumber ?? 0;
        var headers = Enumerable.Range(1, lastCol).Select(c => used[0].Cell(c).GetString().Trim()).ToArray();

        for (int r = 1; r < used.Count; r++)
        {
            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (int c = 1; c <= headers.Length; c++)
            {
                if (string.IsNullOrWhiteSpace(headers[c - 1])) continue;
                var cell = used[r].Cell(c);
                dict[headers[c - 1]] = cell.DataType == XLDataType.DateTime
                    ? cell.GetDateTime().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                    : cell.GetFormattedString().Trim();
            }
            list.Add(dict);
        }
        return list;
    }

    private static string? FindCol(IEnumerable<string> headers, params string[] aliases)
        => aliases.Select(a => headers.FirstOrDefault(h => string.Equals(h.Trim(), a, StringComparison.OrdinalIgnoreCase)))
                  .FirstOrDefault(m => m is not null);

    private static bool TryParseDate(string? raw, out DateOnly date)
    {
        date = default;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        if (DateOnly.TryParse(raw.Trim(), CultureInfo.InvariantCulture, DateTimeStyles.None, out date)) return true;
        if (DateTime.TryParse(raw.Trim(), CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt))
        {
            date = DateOnly.FromDateTime(dt);
            return true;
        }
        return false;
    }

    private static bool TryParseNum(string? raw, out double value)
    {
        value = 0;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        return double.TryParse(raw.Replace(",", "").Replace("៛", "").Replace("$", "").Trim(),
            NumberStyles.Any, CultureInfo.InvariantCulture, out value);
    }
}
