using System.ComponentModel.DataAnnotations;

namespace VOneClick.Api.Models;

public class User
{
    public int Id { get; set; }

    [Required, MaxLength(64)]
    public string Username { get; set; } = string.Empty;

    [Required]
    public string PasswordHash { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Role { get; set; } = "User"; // "User" | "Admin"

    [Required, MaxLength(32)]
    public string Status { get; set; } = "Active"; // "Active" | "PendingApproval" | "Blocked"

    [Required, MaxLength(200)]
    public string FullName { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? FullNameGenitive { get; set; }

    [Required, MaxLength(200)]
    public string Position { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Department { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Category { get; set; } = "Сотрудник"; // "Сотрудник" | "Студент"

    [MaxLength(64)]
    public string? EmployeeNumber { get; set; }

    [Required, MaxLength(64)]
    public string Phone { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastLoginAt { get; set; }

    public List<Statement> Statements { get; set; } = new();
    public List<ProfileChangeRequest> ProfileChangeRequests { get; set; } = new();
}
