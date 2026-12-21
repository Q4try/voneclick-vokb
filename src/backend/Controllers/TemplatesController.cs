using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Data;
using VOneClick.Api.DTOs;
using VOneClick.Api.Models;
using VOneClick.Api.Services;

namespace VOneClick.Api.Controllers;

[ApiController]
[Route("api/templates")]
[Authorize]
public class TemplatesController : ControllerBase
{
    private readonly AppDbContext _db;

    public static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    public TemplatesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<FormTemplateDto>>> GetAll([FromQuery] bool includeUnpublished = false)
    {
        var isAdmin = JwtService.IsAdmin(User);
        var q = _db.FormTemplates.AsQueryable();
        if (!isAdmin || !includeUnpublished)
            q = q.Where(t => t.IsPublished);

        var templates = await q
            .OrderBy(t => t.SortOrder)
            .ThenBy(t => t.Id)
            .ToListAsync();

        var counts = await _db.Statements
            .GroupBy(s => s.TemplateId)
            .Select(g => new { TemplateId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.TemplateId, x => x.Count);

        return Ok(templates.Select(t => Map(t, counts.GetValueOrDefault(t.Id, 0))).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FormTemplateDto>> GetById(int id)
    {
        var t = await _db.FormTemplates.FindAsync(id);
        if (t == null) return NotFound(new { message = "Шаблон не найден." });
        if (!t.IsPublished && !JwtService.IsAdmin(User)) return Forbid();

        var count = await _db.Statements.CountAsync(s => s.TemplateId == id);
        return Ok(Map(t, count));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<FormTemplateDto>> Create([FromBody] SaveFormTemplateRequest req)
    {
        var validationError = ValidateTemplateRequest(req);
        if (validationError != null) return BadRequest(new { message = validationError });

        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.FormTemplates.AnyAsync(t => t.Code.ToUpper() == code))
            return Conflict(new { message = $"Шаблон с системным кодом «{code}» уже существует." });

        var layout = req.LayoutStyle is "stb_angular" or "stb_letterhead" or "centered"
            ? req.LayoutStyle
            : (req.UseLetterhead ? "stb_letterhead" : "stb_angular");

        var entity = new FormTemplate
        {
            Code = code,
            NumberPrefix = req.NumberPrefix.Trim().ToUpperInvariant(),
            NextSequenceNumber = 1,
            Title = req.Title.Trim(),
            Category = req.Category.Trim(),
            Description = req.Description?.Trim() ?? string.Empty,
            Icon = string.IsNullOrWhiteSpace(req.Icon) ? "FileText" : req.Icon.Trim(),
            OkudCode = string.IsNullOrWhiteSpace(req.OkudCode) ? null : req.OkudCode.Trim(),
            RetentionPeriod = string.IsNullOrWhiteSpace(req.RetentionPeriod) ? null : req.RetentionPeriod.Trim(),
            LayoutStyle = layout,
            IsPublished = req.IsPublished,
            SortOrder = req.SortOrder,
            UseLetterhead = req.UseLetterhead || layout == "stb_letterhead",
            StepTitlesJson = JsonSerializer.Serialize(req.StepTitles.Count > 0 ? req.StepTitles : new List<string> { "Основные сведения" }, JsonOpts),
            FieldsJson = JsonSerializer.Serialize(req.Fields, JsonOpts),
            LeftHeaderTemplate = req.LeftHeaderTemplate ?? string.Empty,
            HeaderTemplate = req.HeaderTemplate ?? string.Empty,
            TitleTemplate = req.TitleTemplate ?? string.Empty,
            SubtitleTemplate = req.SubtitleTemplate,
            BodyTemplate = req.BodyTemplate ?? string.Empty,
            FooterTemplate = req.FooterTemplate ?? string.Empty,
            CreatedByUserId = JwtService.GetUserId(User),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.FormTemplates.Add(entity);
        await _db.SaveChangesAsync();
        return Ok(Map(entity, 0));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<FormTemplateDto>> Update(int id, [FromBody] SaveFormTemplateRequest req)
    {
        var entity = await _db.FormTemplates.FindAsync(id);
        if (entity == null) return NotFound(new { message = "Шаблон не найден." });

        var validationError = ValidateTemplateRequest(req);
        if (validationError != null) return BadRequest(new { message = validationError });

        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.FormTemplates.AnyAsync(t => t.Id != id && t.Code.ToUpper() == code))
            return Conflict(new { message = $"Шаблон с системным кодом «{code}» уже существует." });

        var layout = req.LayoutStyle is "stb_angular" or "stb_letterhead" or "centered"
            ? req.LayoutStyle
            : (req.UseLetterhead ? "stb_letterhead" : "stb_angular");

        entity.Code = code;
        entity.NumberPrefix = req.NumberPrefix.Trim().ToUpperInvariant();
        entity.Title = req.Title.Trim();
        entity.Category = req.Category.Trim();
        entity.Description = req.Description?.Trim() ?? string.Empty;
        entity.Icon = string.IsNullOrWhiteSpace(req.Icon) ? "FileText" : req.Icon.Trim();
        entity.OkudCode = string.IsNullOrWhiteSpace(req.OkudCode) ? null : req.OkudCode.Trim();
        entity.RetentionPeriod = string.IsNullOrWhiteSpace(req.RetentionPeriod) ? null : req.RetentionPeriod.Trim();
        entity.LayoutStyle = layout;
        entity.IsPublished = req.IsPublished;
        entity.SortOrder = req.SortOrder;
        entity.UseLetterhead = req.UseLetterhead || layout == "stb_letterhead";
        entity.StepTitlesJson = JsonSerializer.Serialize(req.StepTitles.Count > 0 ? req.StepTitles : new List<string> { "Основные сведения" }, JsonOpts);
        entity.FieldsJson = JsonSerializer.Serialize(req.Fields, JsonOpts);
        entity.LeftHeaderTemplate = req.LeftHeaderTemplate ?? string.Empty;
        entity.HeaderTemplate = req.HeaderTemplate ?? string.Empty;
        entity.TitleTemplate = req.TitleTemplate ?? string.Empty;
        entity.SubtitleTemplate = req.SubtitleTemplate;
        entity.BodyTemplate = req.BodyTemplate ?? string.Empty;
        entity.FooterTemplate = req.FooterTemplate ?? string.Empty;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        var count = await _db.Statements.CountAsync(s => s.TemplateId == id);
        return Ok(Map(entity, count));
    }

    [HttpPost("{id:int}/clone")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<FormTemplateDto>> Clone(int id)
    {
        var src = await _db.FormTemplates.FindAsync(id);
        if (src == null) return NotFound();

        var suffix = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString()[^4..];
        var copy = new FormTemplate
        {
            Code = $"{src.Code}_{suffix}",
            NumberPrefix = src.NumberPrefix,
            NextSequenceNumber = 1,
            Title = $"{src.Title} (копия)",
            Category = src.Category,
            Description = src.Description,
            Icon = src.Icon,
            OkudCode = src.OkudCode,
            RetentionPeriod = src.RetentionPeriod,
            LayoutStyle = src.LayoutStyle,
            IsPublished = false,
            SortOrder = src.SortOrder + 1,
            UseLetterhead = src.UseLetterhead,
            StepTitlesJson = src.StepTitlesJson,
            FieldsJson = src.FieldsJson,
            LeftHeaderTemplate = src.LeftHeaderTemplate,
            HeaderTemplate = src.HeaderTemplate,
            TitleTemplate = src.TitleTemplate,
            SubtitleTemplate = src.SubtitleTemplate,
            BodyTemplate = src.BodyTemplate,
            FooterTemplate = src.FooterTemplate,
            CreatedByUserId = JwtService.GetUserId(User),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.FormTemplates.Add(copy);
        await _db.SaveChangesAsync();
        return Ok(Map(copy, 0));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var entity = await _db.FormTemplates.FindAsync(id);
        if (entity == null) return NotFound();

        var hasStatements = await _db.Statements.AnyAsync(s => s.TemplateId == id);
        if (hasStatements)
        {
            entity.IsPublished = false;
            entity.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            return Ok(new { message = "По этому шаблону уже созданы заявления, поэтому он снят с публикации (архив сохранён).", archived = true });
        }

        _db.FormTemplates.Remove(entity);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Шаблон удалён.", archived = false });
    }

    private static string? ValidateTemplateRequest(SaveFormTemplateRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return "Укажите название шаблона заявления.";
        if (string.IsNullOrWhiteSpace(req.Code) || !Regex.IsMatch(req.Code.Trim(), @"^[a-zA-Z0-9_]+$"))
            return "Системный код шаблона должен содержать только латинские буквы, цифры и подчёркивания.";
        if (string.IsNullOrWhiteSpace(req.NumberPrefix))
            return "Укажите префикс регистрационного номера (например, ОТП, СПР).";

        var keys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var f in req.Fields)
        {
            if (string.IsNullOrWhiteSpace(f.Key) || !Regex.IsMatch(f.Key, @"^[a-zA-Z][a-zA-Z0-9_]*$"))
                return $"Некорректный ключ поля «{f.Key}» (используйте латиницу, цифры и _).";
            if (!keys.Add(f.Key))
                return $"Обнаружен дублирующийся ключ поля «{f.Key}».";
            if (!string.IsNullOrWhiteSpace(f.RegexPattern))
            {
                try { _ = new Regex(f.RegexPattern); }
                catch (ArgumentException ex) { return $"Некорректное регулярное выражение в поле «{f.Label}»: {ex.Message}"; }
            }
        }
        return null;
    }

    public static FormTemplateDto Map(FormTemplate t, int statementsCount)
    {
        var steps = JsonSerializer.Deserialize<List<string>>(t.StepTitlesJson, JsonOpts) ?? new() { "Основные сведения" };
        var fields = JsonSerializer.Deserialize<List<TemplateFieldDefinition>>(t.FieldsJson, JsonOpts) ?? new();

        return new FormTemplateDto(
            t.Id, t.Code, t.NumberPrefix, t.NextSequenceNumber, t.Title, t.Category,
            t.Description, t.Icon, t.OkudCode, t.RetentionPeriod, t.LayoutStyle,
            t.IsPublished, t.SortOrder, t.UseLetterhead,
            steps, fields, t.LeftHeaderTemplate, t.HeaderTemplate, t.TitleTemplate, t.SubtitleTemplate,
            t.BodyTemplate, t.FooterTemplate, statementsCount, t.CreatedAt, t.UpdatedAt
        );
    }
}
