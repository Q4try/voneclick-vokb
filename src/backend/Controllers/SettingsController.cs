using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Data;
using VOneClick.Api.DTOs;
using VOneClick.Api.Models;

namespace VOneClick.Api.Controllers;

[ApiController]
[Route("api/settings")]
public class SettingsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public SettingsController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    [HttpGet("public")]
    [AllowAnonymous]
    public async Task<ActionResult<PublicOrgSettingsDto>> GetPublicSettings()
    {
        var s = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1) ?? new OrgSettings();
        return Ok(Map(s));
    }

    [HttpPut]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PublicOrgSettingsDto>> UpdateSettings([FromBody] UpdateOrgSettingsRequest req)
    {
        var s = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1);
        if (s == null)
        {
            s = new OrgSettings { Id = 1 };
            _db.OrgSettings.Add(s);
        }

        var validModes = new[] { "Open", "RequireApproval", "Disabled" };
        if (!validModes.Contains(req.RegistrationMode))
            return BadRequest(new { message = "Некорректный режим регистрации." });

        s.ShortName = req.ShortName.Trim();
        s.FullName = req.FullName.Trim();
        s.FullNameBe = req.FullNameBe.Trim();
        s.MinistryRu = req.MinistryRu.Trim();
        s.MinistryBe = req.MinistryBe.Trim();
        s.City = req.City.Trim();
        s.CityBe = req.CityBe.Trim();
        s.Address = req.Address.Trim();
        s.AddressBe = req.AddressBe.Trim();
        s.Phone = req.Phone.Trim();
        s.Email = req.Email.Trim();
        s.Website = req.Website.Trim();
        s.Unp = req.Unp.Trim();
        s.HeadTitle = req.HeadTitle.Trim();
        s.HeadName = req.HeadName.Trim();
        s.HeadSignatureName = req.HeadSignatureName.Trim();
        s.PrimaryColor = string.IsNullOrWhiteSpace(req.PrimaryColor) ? "#0B4F8A" : req.PrimaryColor.Trim();
        s.AccentColor = string.IsNullOrWhiteSpace(req.AccentColor) ? "#0F766E" : req.AccentColor.Trim();
        s.RegistrationMode = req.RegistrationMode;
        s.DocumentFooterNote = req.DocumentFooterNote.Trim();
        s.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(Map(s));
    }

    [HttpPost("logo")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PublicOrgSettingsDto>> UploadLogo(IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Файл логотипа не выбран." });

        if (file.Length > 2 * 1024 * 1024)
            return BadRequest(new { message = "Размер файла логотипа не должен превышать 2 МБ." });

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext != ".png" && ext != ".jpg" && ext != ".jpeg")
            return BadRequest(new { message = "Поддерживаются только изображения PNG и JPG." });

        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var brandingDir = Path.Combine(storageRoot, "branding");
        Directory.CreateDirectory(brandingDir);

        var s = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1);
        if (s == null)
        {
            s = new OrgSettings { Id = 1 };
            _db.OrgSettings.Add(s);
        }

        if (!string.IsNullOrWhiteSpace(s.LogoFileName))
        {
            var oldPath = Path.Combine(brandingDir, Path.GetFileName(s.LogoFileName));
            if (System.IO.File.Exists(oldPath)) System.IO.File.Delete(oldPath);
        }

        var fileName = $"logo_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}{ext}";
        var savePath = Path.Combine(brandingDir, fileName);
        await using (var fs = System.IO.File.Create(savePath))
        {
            await file.CopyToAsync(fs);
        }

        s.LogoFileName = fileName;
        s.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(Map(s));
    }

    [HttpDelete("logo")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PublicOrgSettingsDto>> DeleteLogo()
    {
        var s = await _db.OrgSettings.FirstOrDefaultAsync(x => x.Id == 1);
        if (s == null) return NotFound();

        if (!string.IsNullOrWhiteSpace(s.LogoFileName))
        {
            var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
            var path = Path.Combine(storageRoot, "branding", Path.GetFileName(s.LogoFileName));
            if (System.IO.File.Exists(path)) System.IO.File.Delete(path);
            s.LogoFileName = null;
            s.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        return Ok(Map(s));
    }

    [HttpGet("logo/{fileName}")]
    [AllowAnonymous]
    public IActionResult GetLogo(string fileName)
    {
        var safeName = Path.GetFileName(fileName);
        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var path = Path.Combine(storageRoot, "branding", safeName);
        if (!System.IO.File.Exists(path)) return NotFound();

        var ext = Path.GetExtension(safeName).ToLowerInvariant();
        var contentType = ext == ".png" ? "image/png" : "image/jpeg";
        return PhysicalFile(path, contentType);
    }

    private static PublicOrgSettingsDto Map(OrgSettings s) => new(
        s.ShortName,
        s.FullName,
        s.FullNameBe,
        s.MinistryRu,
        s.MinistryBe,
        s.City,
        s.CityBe,
        s.Address,
        s.AddressBe,
        s.Phone,
        s.Email,
        s.Website,
        s.Unp,
        s.HeadTitle,
        s.HeadName,
        s.HeadSignatureName,
        s.PrimaryColor,
        s.AccentColor,
        string.IsNullOrWhiteSpace(s.LogoFileName) ? null : $"/api/settings/logo/{s.LogoFileName}",
        s.RegistrationMode,
        s.DocumentFooterNote
    );
}
