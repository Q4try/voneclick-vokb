using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Data;
using VOneClick.Api.DTOs;
using VOneClick.Api.Models;
using VOneClick.Api.Services;

namespace VOneClick.Api.Controllers;

[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = "Admin")]
public class AdminUsersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<User> _hasher;

    public AdminUsersController(AppDbContext db, IPasswordHasher<User> hasher)
    {
        _db = db;
        _hasher = hasher;
    }

    [HttpGet]
    public async Task<ActionResult<List<UserDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] string? status)
    {
        var q = _db.Users.AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(u =>
                u.FullName.ToLower().Contains(s) ||
                u.Username.ToLower().Contains(s) ||
                u.Department.ToLower().Contains(s) ||
                u.Position.ToLower().Contains(s) ||
                u.Email.ToLower().Contains(s));
        }

        if (!string.IsNullOrWhiteSpace(role))
            q = q.Where(u => u.Role == role);

        if (!string.IsNullOrWhiteSpace(status))
            q = q.Where(u => u.Status == status);

        var list = await q
            .OrderByDescending(u => u.Status == "PendingApproval")
            .ThenBy(u => u.FullName)
            .ToListAsync();

        return Ok(list.Select(AuthController.MapUser).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create([FromBody] AdminCreateUserRequest req)
    {
        var username = req.Username.Trim().ToLowerInvariant();
        if (username.Length < 3)
            return BadRequest(new { message = "Логин должен содержать минимум 3 символа." });

        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest(new { message = "Пароль должен содержать минимум 6 символов." });

        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == username))
            return Conflict(new { message = "Пользователь с таким логином уже существует." });

        var user = new User
        {
            Username = username,
            Role = req.Role == "Admin" ? "Admin" : "User",
            Status = req.Status is "Active" or "PendingApproval" or "Blocked" ? req.Status : "Active",
            FullName = req.FullName.Trim(),
            FullNameGenitive = string.IsNullOrWhiteSpace(req.FullNameGenitive) ? null : req.FullNameGenitive.Trim(),
            Position = req.Position.Trim(),
            Department = req.Department.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? "Сотрудник" : req.Category.Trim(),
            EmployeeNumber = string.IsNullOrWhiteSpace(req.EmployeeNumber) ? null : req.EmployeeNumber.Trim(),
            Phone = req.Phone.Trim(),
            Email = req.Email.Trim(),
            CreatedAt = DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return Ok(AuthController.MapUser(user));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<UserDto>> Update(int id, [FromBody] AdminUpdateUserRequest req)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound(new { message = "Пользователь не найден." });

        var currentAdminId = JwtService.GetUserId(User);
        if (user.Id == currentAdminId && (req.Role != "Admin" || req.Status != "Active"))
        {
            return BadRequest(new { message = "Нельзя снять роль администратора или заблокировать собственную учётную запись." });
        }

        if (user.Role == "Admin" && (req.Role != "Admin" || req.Status != "Active"))
        {
            var otherActiveAdmins = await _db.Users.CountAsync(u => u.Id != id && u.Role == "Admin" && u.Status == "Active");
            if (otherActiveAdmins == 0)
                return BadRequest(new { message = "В системе должен оставаться хотя бы один активный администратор." });
        }

        user.Role = req.Role == "Admin" ? "Admin" : "User";
        user.Status = req.Status is "Active" or "PendingApproval" or "Blocked" ? req.Status : user.Status;
        user.FullName = req.FullName.Trim();
        user.FullNameGenitive = string.IsNullOrWhiteSpace(req.FullNameGenitive) ? null : req.FullNameGenitive.Trim();
        user.Position = req.Position.Trim();
        user.Department = req.Department.Trim();
        user.Category = string.IsNullOrWhiteSpace(req.Category) ? "Сотрудник" : req.Category.Trim();
        user.EmployeeNumber = string.IsNullOrWhiteSpace(req.EmployeeNumber) ? null : req.EmployeeNumber.Trim();
        user.Phone = req.Phone.Trim();
        user.Email = req.Email.Trim();

        if (!string.IsNullOrWhiteSpace(req.NewPassword))
        {
            if (req.NewPassword.Length < 6)
                return BadRequest(new { message = "Новый пароль должен содержать минимум 6 символов." });
            user.PasswordHash = _hasher.HashPassword(user, req.NewPassword);
        }

        await _db.SaveChangesAsync();
        return Ok(AuthController.MapUser(user));
    }

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<UserDto>> Approve(int id)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound();
        user.Status = "Active";
        await _db.SaveChangesAsync();
        return Ok(AuthController.MapUser(user));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var currentAdminId = JwtService.GetUserId(User);
        if (id == currentAdminId)
            return BadRequest(new { message = "Нельзя удалить собственную учётную запись." });

        var user = await _db.Users.FindAsync(id);
        if (user == null) return NotFound();

        var hasStatements = await _db.Statements.AnyAsync(s => s.UserId == id);
        if (hasStatements)
        {
            user.Status = "Blocked";
            await _db.SaveChangesAsync();
            return Ok(new { message = "У пользователя есть архивные заявления, поэтому учётная запись заблокирована (история сохранена).", blocked = true });
        }

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Пользователь удалён.", blocked = false });
    }
}
