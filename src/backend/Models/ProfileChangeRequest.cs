using System.ComponentModel.DataAnnotations;

namespace VOneClick.Api.Models;

public class ProfileChangeRequest
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public User? User { get; set; }

    [MaxLength(200)]
    public string? RequestedFullName { get; set; }

    [MaxLength(200)]
    public string? RequestedFullNameGenitive { get; set; }

    [MaxLength(200)]
    public string? RequestedPosition { get; set; }

    [MaxLength(200)]
    public string? RequestedDepartment { get; set; }

    [MaxLength(32)]
    public string? RequestedCategory { get; set; }

    [MaxLength(64)]
    public string? RequestedEmployeeNumber { get; set; }

    [MaxLength(64)]
    public string? RequestedPhone { get; set; }

    [MaxLength(150)]
    public string? RequestedEmail { get; set; }

    [Required, MaxLength(1000)]
    public string Reason { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Status { get; set; } = "Pending"; // Pending | Approved | Rejected

    public int? ReviewedByUserId { get; set; }
    public User? ReviewedByUser { get; set; }

    [MaxLength(1000)]
    public string? ReviewComment { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
}
