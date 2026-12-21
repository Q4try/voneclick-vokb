using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Data;
using VOneClick.Api.DTOs;
using VOneClick.Api.Models;
using VOneClick.Api.Services;

namespace VOneClick.Api.Controllers;

[ApiController]
[Route("api/statements")]
[Authorize]
public class StatementsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ValidationService _validator;
    private readonly TemplateRenderService _renderer;
    private readonly DocxGeneratorService _docx;
    private readonly PdfAConverterService _pdfA;
    private readonly IConfiguration _config;

    public StatementsController(
        AppDbContext db,
        ValidationService validator,
        TemplateRenderService renderer,
        DocxGeneratorService docx,
        PdfAConverterService pdfA,
        IConfiguration config)
    {
        _db = db;
        _validator = validator;
        _renderer = renderer;
        _docx = docx;
        _pdfA = pdfA;
        _config = config;
    }

    [HttpGet("stats")]
    public async Task<ActionResult<DashboardStatsDto>> GetStats()
    {
        var userId = JwtService.GetUserId(User);
        var isAdmin = JwtService.IsAdmin(User);

        var myStatements = await _db.Statements.CountAsync(s => s.UserId == userId);
        var activeTemplates = await _db.FormTemplates.CountAsync(t => t.IsPublished);

        if (!isAdmin)
        {
            return Ok(new DashboardStatsDto(
                TotalStatements: myStatements,
                MyStatements: myStatements,
                ActiveTemplates: activeTemplates,
                PendingUsers: 0,
                PendingProfileRequests: 0,
                SubmittedStatements: 0
            ));
        }

        var totalStatements = await _db.Statements.CountAsync();
        var pendingUsers = await _db.Users.CountAsync(u => u.Status == "PendingApproval");
        var pendingProfileRequests = await _db.ProfileChangeRequests.CountAsync(r => r.Status == "Pending");
        var submittedStatements = await _db.Statements.CountAsync(s => s.Status == "Submitted");

        return Ok(new DashboardStatsDto(
            TotalStatements: totalStatements,
            MyStatements: myStatements,
            ActiveTemplates: activeTemplates,
            PendingUsers: pendingUsers,
            PendingProfileRequests: pendingProfileRequests,
            SubmittedStatements: submittedStatements
        ));
    }

    [HttpPost("preview-pdf")]
    public async Task<IActionResult> PreviewPdf([FromBody] PreviewStatementRequest req, CancellationToken ct)
    {
        var userId = JwtService.GetUserId(User);
        var user = await _db.Users.FindAsync(new object[] { userId }, ct);
        if (user == null) return Unauthorized();

        var template = await _db.FormTemplates.FindAsync(new object[] { req.TemplateId }, ct);
        if (template == null) return NotFound(new { message = "Шаблон не найден." });
        if (!template.IsPublished && !JwtService.IsAdmin(User)) return Forbid();

        var fields = JsonSerializer.Deserialize<List<TemplateFieldDefinition>>(template.FieldsJson, TemplatesController.JsonOpts) ?? new();
        var errors = _validator.ValidateValues(fields, req.Values ?? new());
        if (errors.Count > 0)
            return BadRequest(new { message = "Проверьте корректность заполнения полей перед предпросмотром.", errors });

        var org = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1, ct) ?? new OrgSettings();
        var previewNumber = $"{template.NumberPrefix}-{DateTime.UtcNow.Year}-{template.NextSequenceNumber:D4} (ПРЕДПРОСМОТР)";

        var rendered = _renderer.Render(template, fields, user, org, req.Values ?? new(), previewNumber, DateTime.UtcNow);
        var docxBytes = _docx.GenerateDocx(rendered, org);
        var pdfBytes = await _pdfA.ConvertDocxToPdfAAsync(docxBytes, ct);

        Response.Headers.ContentDisposition = "inline; filename=\"preview.pdf\"";
        return File(pdfBytes, "application/pdf");
    }

    [HttpPost]
    public async Task<ActionResult<StatementDto>> Create([FromBody] CreateStatementRequest req, CancellationToken ct)
    {
        var userId = JwtService.GetUserId(User);
        var user = await _db.Users.FindAsync(new object[] { userId }, ct);
        if (user == null) return Unauthorized();

        var template = await _db.FormTemplates.FindAsync(new object[] { req.TemplateId }, ct);
        if (template == null) return NotFound(new { message = "Шаблон не найден." });
        if (!template.IsPublished && !JwtService.IsAdmin(User)) return Forbid();

        var fields = JsonSerializer.Deserialize<List<TemplateFieldDefinition>>(template.FieldsJson, TemplatesController.JsonOpts) ?? new();
        var values = req.Values ?? new Dictionary<string, string?>();
        var errors = _validator.ValidateValues(fields, values);
        if (errors.Count > 0)
            return BadRequest(new { message = "Форма содержит ошибки валидации.", errors });

        var org = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1, ct) ?? new OrgSettings();

        // Atomic PostgreSQL sequence increment for this template
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var lockedTemplate = await _db.FormTemplates
            .FromSqlInterpolated($"SELECT * FROM form_templates WHERE \"Id\" = {template.Id} FOR UPDATE")
            .FirstAsync(ct);

        var seqNum = lockedTemplate.NextSequenceNumber;
        lockedTemplate.NextSequenceNumber = seqNum + 1;

        var nowUtc = DateTime.UtcNow;
        var regNumber = $"{lockedTemplate.NumberPrefix}-{nowUtc.Year}-{seqNum:D4}";

        var rendered = _renderer.Render(lockedTemplate, fields, user, org, values, regNumber, nowUtc);
        var docxBytes = _docx.GenerateDocx(rendered, org);
        var pdfABytes = await _pdfA.ConvertDocxToPdfAAsync(docxBytes, ct);

        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var docsDir = Path.Combine(storageRoot, "documents");
        Directory.CreateDirectory(docsDir);

        var safeFileBase = $"{lockedTemplate.Code}_{nowUtc:yyyyMMdd}_{seqNum:D4}_{Guid.NewGuid().ToString("N")[..6]}";
        var docxName = $"{safeFileBase}.docx";
        var pdfName = $"{safeFileBase}_PDFA.pdf";

        await System.IO.File.WriteAllBytesAsync(Path.Combine(docsDir, docxName), docxBytes, ct);
        await System.IO.File.WriteAllBytesAsync(Path.Combine(docsDir, pdfName), pdfABytes, ct);

        var userSnapshot = new
        {
            user.FullName,
            user.FullNameGenitive,
            user.Position,
            user.Department,
            user.Category,
            user.EmployeeNumber,
            user.Phone,
            user.Email
        };

        var statement = new Statement
        {
            SequenceNumber = seqNum,
            RegistrationNumber = regNumber,
            TemplateId = lockedTemplate.Id,
            TemplateTitleSnapshot = lockedTemplate.Title,
            TemplateCodeSnapshot = lockedTemplate.Code,
            UserId = user.Id,
            UserSnapshotJson = JsonSerializer.Serialize(userSnapshot, TemplatesController.JsonOpts),
            FieldValuesJson = JsonSerializer.Serialize(values, TemplatesController.JsonOpts),
            LayoutStyle = rendered.LayoutStyle,
            RenderedLeftHeader = rendered.LeftHeader,
            RenderedHeader = rendered.Header,
            RenderedTitle = rendered.Title,
            RenderedSubtitle = rendered.Subtitle,
            RenderedBody = rendered.Body,
            RenderedFooter = rendered.Footer,
            UseLetterhead = rendered.UseLetterhead,
            Status = "Submitted",
            DocxFileName = docxName,
            PdfAFileName = pdfName,
            CreatedAt = nowUtc,
            UpdatedAt = nowUtc
        };

        _db.Statements.Add(statement);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        statement.User = user;
        return Ok(Map(statement));
    }

    [HttpGet("my")]
    public async Task<ActionResult<List<StatementDto>>> GetMy(
        [FromQuery] string? search,
        [FromQuery] int? templateId,
        [FromQuery] string? status,
        [FromQuery] DateOnly? dateFrom,
        [FromQuery] DateOnly? dateTo)
    {
        var userId = JwtService.GetUserId(User);
        return Ok(await QueryStatements(userId, search, templateId, status, dateFrom, dateTo));
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<List<StatementDto>>> GetAll(
        [FromQuery] int? userId,
        [FromQuery] string? search,
        [FromQuery] int? templateId,
        [FromQuery] string? status,
        [FromQuery] DateOnly? dateFrom,
        [FromQuery] DateOnly? dateTo)
    {
        return Ok(await QueryStatements(userId, search, templateId, status, dateFrom, dateTo));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StatementDto>> GetById(int id)
    {
        var s = await _db.Statements.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();
        if (s.UserId != JwtService.GetUserId(User) && !JwtService.IsAdmin(User)) return Forbid();
        return Ok(Map(s));
    }

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<StatementDto>> UpdateStatus(int id, [FromBody] UpdateStatementStatusRequest req)
    {
        var validStatuses = new[] { "Submitted", "InReview", "Approved", "Rejected" };
        if (!validStatuses.Contains(req.Status))
            return BadRequest(new { message = "Некорректный статус заявления." });

        var s = await _db.Statements.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();

        s.Status = req.Status;
        s.AdminComment = string.IsNullOrWhiteSpace(req.AdminComment) ? null : req.AdminComment.Trim();
        s.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(Map(s));
    }

    [HttpGet("{id:int}/pdf")]
    public async Task<IActionResult> DownloadPdfA(int id, [FromQuery] bool download = false, CancellationToken ct = default)
    {
        var s = await _db.Statements.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s == null) return NotFound();
        if (s.UserId != JwtService.GetUserId(User) && !JwtService.IsAdmin(User)) return Forbid();

        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var path = Path.Combine(storageRoot, "documents", Path.GetFileName(s.PdfAFileName));

        byte[] bytes;
        if (System.IO.File.Exists(path))
        {
            bytes = await System.IO.File.ReadAllBytesAsync(path, ct);
        }
        else
        {
            var org = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1, ct) ?? new OrgSettings();
            var doc = BuildRenderedFromSnapshot(s);
            var docxBytes = _docx.GenerateDocx(doc, org);
            bytes = await _pdfA.ConvertDocxToPdfAAsync(docxBytes, ct);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            await System.IO.File.WriteAllBytesAsync(path, bytes, ct);
        }

        var fileName = $"{s.RegistrationNumber}_PDFA.pdf";
        if (download)
            return File(bytes, "application/pdf", fileName);

        var cd = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue("inline")
        {
            FileName = $"statement_{s.Id}_PDFA.pdf",
            FileNameStar = fileName
        };
        Response.Headers.ContentDisposition = cd.ToString();
        return File(bytes, "application/pdf");
    }

    [HttpGet("{id:int}/docx")]
    public async Task<IActionResult> DownloadDocx(int id, CancellationToken ct = default)
    {
        var s = await _db.Statements.Include(x => x.User).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s == null) return NotFound();
        if (s.UserId != JwtService.GetUserId(User) && !JwtService.IsAdmin(User)) return Forbid();

        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var path = Path.Combine(storageRoot, "documents", Path.GetFileName(s.DocxFileName));

        byte[] bytes;
        if (System.IO.File.Exists(path))
        {
            bytes = await System.IO.File.ReadAllBytesAsync(path, ct);
        }
        else
        {
            var org = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1, ct) ?? new OrgSettings();
            var doc = BuildRenderedFromSnapshot(s);
            bytes = _docx.GenerateDocx(doc, org);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            await System.IO.File.WriteAllBytesAsync(path, bytes, ct);
        }

        return File(
            bytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            $"{s.RegistrationNumber}.docx"
        );
    }

    private async Task<List<StatementDto>> QueryStatements(
        int? userId,
        string? search,
        int? templateId,
        string? status,
        DateOnly? dateFrom,
        DateOnly? dateTo)
    {
        var q = _db.Statements.Include(s => s.User).AsQueryable();

        if (userId.HasValue) q = q.Where(s => s.UserId == userId.Value);
        if (templateId.HasValue) q = q.Where(s => s.TemplateId == templateId.Value);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(s => s.Status == status);

        if (dateFrom.HasValue)
        {
            var fromUtc = DateTime.SpecifyKind(dateFrom.Value.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            q = q.Where(s => s.CreatedAt >= fromUtc);
        }

        if (dateTo.HasValue)
        {
            var toUtc = DateTime.SpecifyKind(dateTo.Value.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            q = q.Where(s => s.CreatedAt < toUtc);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(x =>
                x.RegistrationNumber.ToLower().Contains(s) ||
                x.TemplateTitleSnapshot.ToLower().Contains(s) ||
                (x.User != null && (x.User.FullName.ToLower().Contains(s) || x.User.Department.ToLower().Contains(s))));
        }

        var list = await q.OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync();
        return list.Select(Map).ToList();
    }

    private static RenderedDocument BuildRenderedFromSnapshot(Statement s) => new(
        LayoutStyle: string.IsNullOrWhiteSpace(s.LayoutStyle) ? (s.UseLetterhead ? "stb_letterhead" : "stb_angular") : s.LayoutStyle,
        LeftHeader: s.RenderedLeftHeader,
        Header: s.RenderedHeader,
        Title: s.RenderedTitle,
        Subtitle: s.RenderedSubtitle,
        Body: s.RenderedBody,
        Footer: s.RenderedFooter,
        UseLetterhead: s.UseLetterhead,
        RegistrationNumber: s.RegistrationNumber,
        CreatedDateDisplay: s.CreatedAt.ToLocalTime().ToString("dd.MM.yyyy"),
        OkudCode: null,
        ResolvedVariables: new Dictionary<string, string>()
    );

    private static StatementDto Map(Statement s)
    {
        var values = JsonSerializer.Deserialize<Dictionary<string, string?>>(s.FieldValuesJson, TemplatesController.JsonOpts)
                     ?? new Dictionary<string, string?>();

        string authorName = s.User?.FullName ?? "";
        string authorPos = s.User?.Position ?? "";
        string authorDept = s.User?.Department ?? "";

        try
        {
            using var doc = JsonDocument.Parse(s.UserSnapshotJson);
            if (doc.RootElement.TryGetProperty("fullName", out var fn)) authorName = fn.GetString() ?? authorName;
            if (doc.RootElement.TryGetProperty("position", out var pos)) authorPos = pos.GetString() ?? authorPos;
            if (doc.RootElement.TryGetProperty("department", out var dep)) authorDept = dep.GetString() ?? authorDept;
        }
        catch { }

        return new StatementDto(
            s.Id,
            s.SequenceNumber,
            s.RegistrationNumber,
            s.TemplateId,
            s.TemplateTitleSnapshot,
            s.TemplateCodeSnapshot,
            s.UserId,
            authorName,
            authorPos,
            authorDept,
            values,
            s.Status,
            s.AdminComment,
            s.CreatedAt,
            s.UpdatedAt
        );
    }
}
