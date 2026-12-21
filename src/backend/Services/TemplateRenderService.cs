using System.Globalization;
using System.Text.RegularExpressions;
using VOneClick.Api.Models;

namespace VOneClick.Api.Services;

public record RenderedDocument(
    string LayoutStyle,
    string LeftHeader,
    string Header,
    string Title,
    string? Subtitle,
    string Body,
    string Footer,
    bool UseLetterhead,
    string RegistrationNumber,
    string CreatedDateDisplay,
    string? OkudCode,
    Dictionary<string, string> ResolvedVariables
);

public class TemplateRenderService
{
    private static readonly Regex IfBlockRegex = new(
        @"\{\{#if\s+([a-zA-Z0-9_]+)\}\}(.*?)\{\{/if\}\}",
        RegexOptions.Singleline | RegexOptions.Compiled);

    private static readonly Regex TokenRegex = new(
        @"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}",
        RegexOptions.Compiled);

    public RenderedDocument Render(
        FormTemplate template,
        List<TemplateFieldDefinition> fields,
        User user,
        OrgSettings org,
        Dictionary<string, string?> submittedValues,
        string registrationNumber,
        DateTime createdAtUtc)
    {
        var minskTz = GetBelarusTimeZone();
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(createdAtUtc, DateTimeKind.Utc), minskTz);
        var createdDateDisplay = localNow.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
        var createdDateWords = FormatDateWordsRu(localNow);

        var vars = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["user_full_name"] = user.FullName,
            ["user_full_name_genitive"] = string.IsNullOrWhiteSpace(user.FullNameGenitive) ? user.FullName : user.FullNameGenitive,
            ["user_short_name"] = FormatShortNameStb(user.FullName),
            ["user_surname_initials"] = FormatSurnameInitials(user.FullName),
            ["user_surname"] = ExtractSurname(user.FullName),
            ["user_position"] = user.Position,
            ["user_department"] = user.Department,
            ["user_category"] = user.Category,
            ["user_employee_number"] = user.EmployeeNumber ?? string.Empty,
            ["user_phone"] = user.Phone,
            ["user_email"] = user.Email,
            ["created_date"] = createdDateDisplay,
            ["created_date_words"] = createdDateWords,
            ["doc_number"] = registrationNumber,
            ["doc_okud"] = template.OkudCode ?? string.Empty,
            ["org_name"] = org.ShortName,
            ["org_full_name"] = org.FullName,
            ["org_full_name_be"] = org.FullNameBe,
            ["org_city"] = org.City,
            ["org_address"] = org.Address,
            ["org_phone"] = org.Phone,
            ["org_email"] = org.Email,
            ["org_unp"] = org.Unp,
            ["org_head_title"] = org.HeadTitle,
            ["org_head_name"] = org.HeadName,
            ["org_head_signature"] = org.HeadSignatureName
        };

        foreach (var field in fields)
        {
            if (field.Type == "auto")
            {
                if (!string.IsNullOrWhiteSpace(field.AutoSource) && vars.TryGetValue(field.AutoSource, out var autoVal))
                {
                    vars[field.Key] = autoVal;
                }
                continue;
            }

            submittedValues.TryGetValue(field.Key, out var rawVal);
            var val = rawVal?.Trim() ?? string.Empty;

            if (field.Type == "date" && DateOnly.TryParse(val, out var d))
            {
                vars[field.Key] = d.ToString("dd.MM.yyyy", CultureInfo.InvariantCulture);
            }
            else if (field.Type == "checkbox" && field.CheckboxMode != "multiple")
            {
                var isChecked = val.Equals("true", StringComparison.OrdinalIgnoreCase) || val == "1" || val == "Да";
                vars[field.Key] = isChecked
                    ? (!string.IsNullOrWhiteSpace(field.CheckboxCheckedText) ? field.CheckboxCheckedText : "Да")
                    : (field.CheckboxUncheckedText ?? string.Empty);
            }
            else
            {
                vars[field.Key] = val;
            }
        }

        string Apply(string? tpl)
        {
            if (string.IsNullOrEmpty(tpl)) return string.Empty;

            var processed = IfBlockRegex.Replace(tpl, match =>
            {
                var key = match.Groups[1].Value;
                var inner = match.Groups[2].Value;
                if (vars.TryGetValue(key, out var v) && !string.IsNullOrWhiteSpace(v))
                    return inner;
                return string.Empty;
            });

            processed = TokenRegex.Replace(processed, match =>
            {
                var key = match.Groups[1].Value;
                return vars.TryGetValue(key, out var v) ? v : string.Empty;
            });

            processed = Regex.Replace(processed, @"(\r?\n){3,}", "\n\n").Trim();
            return processed;
        }

        var layout = string.IsNullOrWhiteSpace(template.LayoutStyle)
            ? (template.UseLetterhead ? "stb_letterhead" : "stb_angular")
            : template.LayoutStyle;

        return new RenderedDocument(
            LayoutStyle: layout,
            LeftHeader: Apply(template.LeftHeaderTemplate),
            Header: Apply(template.HeaderTemplate),
            Title: Apply(template.TitleTemplate),
            Subtitle: string.IsNullOrWhiteSpace(template.SubtitleTemplate) ? null : Apply(template.SubtitleTemplate),
            Body: Apply(template.BodyTemplate),
            Footer: Apply(template.FooterTemplate),
            UseLetterhead: template.UseLetterhead || layout == "stb_letterhead",
            RegistrationNumber: registrationNumber,
            CreatedDateDisplay: createdDateDisplay,
            OkudCode: template.OkudCode,
            ResolvedVariables: vars
        );
    }

    /// <summary>
    /// СТБ 6.38-2016 signature format: "А.А.Шаврова" (initials before surname, no extra space per BelNIIDAD examples)
    /// </summary>
    public static string FormatShortNameStb(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length >= 3)
            return $"{parts[1][0]}.{parts[2][0]}.{parts[0]}";
        if (parts.Length == 2)
            return $"{parts[1][0]}.{parts[0]}";
        return fullName;
    }

    /// <summary>
    /// Addressee / УЗ «ВОКБ» format: "Шаврова А.А."
    /// </summary>
    public static string FormatSurnameInitials(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length >= 3)
            return $"{parts[0]} {parts[1][0]}.{parts[2][0]}.";
        if (parts.Length == 2)
            return $"{parts[0]} {parts[1][0]}.";
        return fullName;
    }

    public static string ExtractSurname(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length > 0 ? parts[0] : fullName;
    }

    private static string FormatDateWordsRu(DateTime dt)
    {
        string[] months =
        [
            "", "января", "февраля", "марта", "апреля", "мая", "июня",
            "июля", "августа", "сентября", "октября", "ноября", "декабря"
        ];
        return $"«{dt.Day:00}» {months[dt.Month]} {dt.Year} г.";
    }

    private static TimeZoneInfo GetBelarusTimeZone()
    {
        foreach (var id in new[] { "Belarus Standard Time", "Europe/Minsk" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch { }
        }
        return TimeZoneInfo.Local;
    }
}
