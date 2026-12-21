using System.Text.RegularExpressions;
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
[Route("api/auth")]
public class AuthController : ControllerBase
{
    // Belarus phone: mobile/Minsk (7 digits) or regional landline such as Vitebsk 212 (6 digits)
    // (same pattern as template field validation in DbSeeder / validation.ts)
    public const string PhoneRegex = @"^(\+375|80)\s?\(?((25|29|33|44|17)\)?\s?\d{3}[-\s]?\d{2}[-\s]?\d{2}|(212|222|232|152|162)\)?\s?\d{2}[-\s]?\d{2}[-\s]?\d{2})$";

    private readonly AppDbContext _db;
    private readonly JwtService _jwt;
    private readonly IPasswordHasher<User> _hasher;

    public AuthController(AppDbContext db, JwtService jwt, IPasswordHasher<User> hasher)
    {
        _db = db;
        _jwt = jwt;
        _hasher = hasher;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        var login = req.Username?.Trim().ToLowerInvariant() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(login) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { message = "Введите логин и пароль." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == login);
        if (user == null)
            return Unauthorized(new { message = "Неверный логин или пароль." });

        var verify = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password);
        if (verify == PasswordVerificationResult.Failed)
            return Unauthorized(new { message = "Неверный логин или пароль." });

        if (user.Status == "PendingApproval")
            return StatusCode(403, new { message = "Ваша учётная запись ожидает подтверждения администратором ИТ-отдела." });

        if (user.Status == "Blocked")
            return StatusCode(403, new { message = "Ваша учётная запись заблокирована. Обратитесь в отдел АСУП." });

        user.LastLoginAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var token = _jwt.GenerateToken(user);
        return Ok(new AuthResponse(token, MapUser(user)));
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<ActionResult<RegisterResponse>> Register([FromBody] RegisterRequest req)
    {
        var settings = await _db.OrgSettings.FirstOrDefaultAsync(s => s.Id == 1);
        var mode = settings?.RegistrationMode ?? "Open";
        if (mode == "Disabled")
            return StatusCode(403, new { message = "Самостоятельная регистрация отключена администратором. Обратитесь в отдел АСУП." });

        var username = req.Username?.Trim().ToLowerInvariant() ?? string.Empty;
        if (username.Length < 3 || !Regex.IsMatch(username, @"^[a-z0-9._-]+$"))
            return BadRequest(new { message = "Логин должен содержать от 3 символов (латиница, цифры, точка, дефис или подчёркивание)." });

        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            return BadRequest(new { message = "Пароль должен содержать не менее 6 символов." });

        if (string.IsNullOrWhiteSpace(req.FullName) || string.IsNullOrWhiteSpace(req.Position) || string.IsNullOrWhiteSpace(req.Department))
            return BadRequest(new { message = "Заполните ФИО, должность и структурное подразделение." });

        if (string.IsNullOrWhiteSpace(req.Phone) || string.IsNullOrWhiteSpace(req.Email))
            return BadRequest(new { message = "Укажите контактный телефон и электронную почту." });

        if (!Regex.IsMatch(req.Phone.Trim(), PhoneRegex))
            return BadRequest(new { message = "Укажите телефон полностью в формате +375 (29) 123-45-67 или +375 (212) 61-62-10." });

        if (!Regex.IsMatch(req.Email.Trim(), @"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"))
            return BadRequest(new { message = "Укажите корректный адрес электронной почты." });

        var exists = await _db.Users.AnyAsync(u => u.Username.ToLower() == username);
        if (exists)
            return Conflict(new { message = "Пользователь с таким логином уже существует." });

        var requiresApproval = mode == "RequireApproval";
        var user = new User
        {
            Username = username,
            Role = "User",
            Status = requiresApproval ? "PendingApproval" : "Active",
            FullName = req.FullName.Trim(),
            FullNameGenitive = string.IsNullOrWhiteSpace(req.FullNameGenitive) ? null : req.FullNameGenitive.Trim(),
            Position = req.Position.Trim(),
            Department = req.Department.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? "Сотрудник" : req.Category.Trim(),
            EmployeeNumber = string.IsNullOrWhiteSpace(req.EmployeeNumber) ? null : req.EmployeeNumber.Trim(),
            Phone = req.Phone.Trim(),
            Email = req.Email.Trim(),
            CreatedAt = DateTime.UtcNow,
            LastLoginAt = requiresApproval ? null : DateTime.UtcNow
        };
        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        if (requiresApproval)
        {
            return Ok(new RegisterResponse(
                RequiresApproval: true,
                Message: "Заявка на регистрацию успешно отправлена! После подтверждения администратором вы сможете войти в систему.",
                Token: null,
                User: null
            ));
        }

        var token = _jwt.GenerateToken(user);
        return Ok(new RegisterResponse(
            RequiresApproval: false,
            Message: "Регистрация успешно завершена.",
            Token: token,
            User: MapUser(user)
        ));
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> Me()
    {
        var userId = JwtService.GetUserId(User);
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();
        return Ok(MapUser(user));
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 6)
            return BadRequest(new { message = "Новый пароль должен содержать не менее 6 символов." });

        var userId = JwtService.GetUserId(User);
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var verify = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.CurrentPassword ?? "");
        if (verify == PasswordVerificationResult.Failed)
            return BadRequest(new { message = "Текущий пароль указан неверно." });

        user.PasswordHash = _hasher.HashPassword(user, req.NewPassword);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Пароль успешно обновлён." });
    }

    public static UserDto MapUser(User u) => new(
        u.Id, u.Username, u.Role, u.Status, u.FullName, u.FullNameGenitive,
        u.Position, u.Department, u.Category, u.EmployeeNumber, u.Phone, u.Email,
        u.CreatedAt, u.LastLoginAt
    );
}
