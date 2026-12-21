using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Data;
using VOneClick.Api.DTOs;
using VOneClick.Api.Models;
using VOneClick.Api.Services;

namespace VOneClick.Api.Controllers;

[ApiController]
[Route("api/profile-requests")]
[Authorize]
public class ProfileRequestsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ProfileRequestsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet("my")]
    public async Task<ActionResult<List<ProfileChangeRequestDto>>> GetMyRequests()
    {
        var userId = JwtService.GetUserId(User);
        var list = await _db.ProfileChangeRequests
            .Include(r => r.User)
            .Include(r => r.ReviewedByUser)
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(list.Select(Map).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<ProfileChangeRequestDto>> Create([FromBody] CreateProfileChangeRequestDto req)
    {
        if (string.IsNullOrWhiteSpace(req.Reason))
            return BadRequest(new { message = "Укажите причину изменения данных профиля." });

        var hasAnyChange = !string.IsNullOrWhiteSpace(req.RequestedFullName)
                           || !string.IsNullOrWhiteSpace(req.RequestedFullNameGenitive)
                           || !string.IsNullOrWhiteSpace(req.RequestedPosition)
                           || !string.IsNullOrWhiteSpace(req.RequestedDepartment)
                           || !string.IsNullOrWhiteSpace(req.RequestedCategory)
                           || !string.IsNullOrWhiteSpace(req.RequestedEmployeeNumber)
                           || !string.IsNullOrWhiteSpace(req.RequestedPhone)
                           || !string.IsNullOrWhiteSpace(req.RequestedEmail);

        if (!hasAnyChange)
            return BadRequest(new { message = "Укажите хотя бы одно поле, которое нужно изменить." });

        var userId = JwtService.GetUserId(User);
        var entity = new ProfileChangeRequest
        {
            UserId = userId,
            RequestedFullName = Clean(req.RequestedFullName),
            RequestedFullNameGenitive = Clean(req.RequestedFullNameGenitive),
            RequestedPosition = Clean(req.RequestedPosition),
            RequestedDepartment = Clean(req.RequestedDepartment),
            RequestedCategory = Clean(req.RequestedCategory),
            RequestedEmployeeNumber = Clean(req.RequestedEmployeeNumber),
            RequestedPhone = Clean(req.RequestedPhone),
            RequestedEmail = Clean(req.RequestedEmail),
            Reason = req.Reason.Trim(),
            Status = "Pending",
            CreatedAt = DateTime.UtcNow
        };

        _db.ProfileChangeRequests.Add(entity);
        await _db.SaveChangesAsync();

        var loaded = await _db.ProfileChangeRequests
            .Include(r => r.User)
            .Include(r => r.ReviewedByUser)
            .FirstAsync(r => r.Id == entity.Id);

        return Ok(Map(loaded));
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<List<ProfileChangeRequestDto>>> GetAll([FromQuery] string? status)
    {
        var q = _db.ProfileChangeRequests
            .Include(r => r.User)
            .Include(r => r.ReviewedByUser)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            q = q.Where(r => r.Status == status);

        var list = await q
            .OrderByDescending(r => r.Status == "Pending")
            .ThenByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(list.Select(Map).ToList());
    }

    [HttpPost("{id:int}/review")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ProfileChangeRequestDto>> Review(int id, [FromBody] ReviewProfileChangeRequestDto req)
    {
        var entity = await _db.ProfileChangeRequests
            .Include(r => r.User)
            .Include(r => r.ReviewedByUser)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (entity == null) return NotFound();
        if (entity.Status != "Pending")
            return BadRequest(new { message = "Этот запрос уже рассмотрен." });

        var adminId = JwtService.GetUserId(User);
        entity.ReviewedByUserId = adminId;
        entity.ReviewedAt = DateTime.UtcNow;
        entity.ReviewComment = Clean(req.ReviewComment);

        if (req.Approve && entity.User != null)
        {
            entity.Status = "Approved";
            if (!string.IsNullOrWhiteSpace(entity.RequestedFullName)) entity.User.FullName = entity.RequestedFullName;
            if (!string.IsNullOrWhiteSpace(entity.RequestedFullNameGenitive)) entity.User.FullNameGenitive = entity.RequestedFullNameGenitive;
            if (!string.IsNullOrWhiteSpace(entity.RequestedPosition)) entity.User.Position = entity.RequestedPosition;
            if (!string.IsNullOrWhiteSpace(entity.RequestedDepartment)) entity.User.Department = entity.RequestedDepartment;
            if (!string.IsNullOrWhiteSpace(entity.RequestedCategory)) entity.User.Category = entity.RequestedCategory;
            if (!string.IsNullOrWhiteSpace(entity.RequestedEmployeeNumber)) entity.User.EmployeeNumber = entity.RequestedEmployeeNumber;
            if (!string.IsNullOrWhiteSpace(entity.RequestedPhone)) entity.User.Phone = entity.RequestedPhone;
            if (!string.IsNullOrWhiteSpace(entity.RequestedEmail)) entity.User.Email = entity.RequestedEmail;
        }
        else
        {
            entity.Status = "Rejected";
        }

        await _db.SaveChangesAsync();
        await _db.Entry(entity).Reference(e => e.ReviewedByUser).LoadAsync();

        return Ok(Map(entity));
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    private static ProfileChangeRequestDto Map(ProfileChangeRequest r) => new(
        r.Id,
        r.UserId,
        r.User?.FullName ?? "",
        r.User?.Username ?? "",
        r.User?.Position ?? "",
        r.User?.Department ?? "",
        r.User?.Phone ?? "",
        r.User?.Email ?? "",
        r.RequestedFullName,
        r.RequestedFullNameGenitive,
        r.RequestedPosition,
        r.RequestedDepartment,
        r.RequestedCategory,
        r.RequestedEmployeeNumber,
        r.RequestedPhone,
        r.RequestedEmail,
        r.Reason,
        r.Status,
        r.ReviewedByUser?.FullName,
        r.ReviewComment,
        r.CreatedAt,
        r.ReviewedAt
    );
}
