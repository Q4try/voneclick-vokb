using VOneClick.Api.Models;

namespace VOneClick.Api.DTOs;

// Auth
public record LoginRequest(string Username, string Password);

public record RegisterRequest(
    string Username,
    string Password,
    string FullName,
    string? FullNameGenitive,
    string Position,
    string Department,
    string Category,
    string? EmployeeNumber,
    string Phone,
    string Email
);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public record UserDto(
    int Id,
    string Username,
    string Role,
    string Status,
    string FullName,
    string? FullNameGenitive,
    string Position,
    string Department,
    string Category,
    string? EmployeeNumber,
    string Phone,
    string Email,
    DateTime CreatedAt,
    DateTime? LastLoginAt
);

public record AuthResponse(string Token, UserDto User);

public record RegisterResponse(
    bool RequiresApproval,
    string Message,
    string? Token,
    UserDto? User
);

// Admin User Management
public record AdminCreateUserRequest(
    string Username,
    string Password,
    string Role,
    string Status,
    string FullName,
    string? FullNameGenitive,
    string Position,
    string Department,
    string Category,
    string? EmployeeNumber,
    string Phone,
    string Email
);

public record AdminUpdateUserRequest(
    string Role,
    string Status,
    string FullName,
    string? FullNameGenitive,
    string Position,
    string Department,
    string Category,
    string? EmployeeNumber,
    string Phone,
    string Email,
    string? NewPassword
);

// Profile Change Requests
public record CreateProfileChangeRequestDto(
    string? RequestedFullName,
    string? RequestedFullNameGenitive,
    string? RequestedPosition,
    string? RequestedDepartment,
    string? RequestedCategory,
    string? RequestedEmployeeNumber,
    string? RequestedPhone,
    string? RequestedEmail,
    string Reason
);

public record ReviewProfileChangeRequestDto(
    bool Approve,
    string? ReviewComment
);

public record ProfileChangeRequestDto(
    int Id,
    int UserId,
    string UserFullName,
    string Username,
    string CurrentPosition,
    string CurrentDepartment,
    string CurrentPhone,
    string CurrentEmail,
    string? RequestedFullName,
    string? RequestedFullNameGenitive,
    string? RequestedPosition,
    string? RequestedDepartment,
    string? RequestedCategory,
    string? RequestedEmployeeNumber,
    string? RequestedPhone,
    string? RequestedEmail,
    string Reason,
    string Status,
    string? ReviewedByName,
    string? ReviewComment,
    DateTime CreatedAt,
    DateTime? ReviewedAt
);

// Org Settings
public record PublicOrgSettingsDto(
    string ShortName,
    string FullName,
    string FullNameBe,
    string MinistryRu,
    string MinistryBe,
    string City,
    string CityBe,
    string Address,
    string AddressBe,
    string Phone,
    string Email,
    string Website,
    string Unp,
    string HeadTitle,
    string HeadName,
    string HeadSignatureName,
    string PrimaryColor,
    string AccentColor,
    string? LogoUrl,
    string RegistrationMode,
    string DocumentFooterNote
);

public record UpdateOrgSettingsRequest(
    string ShortName,
    string FullName,
    string FullNameBe,
    string MinistryRu,
    string MinistryBe,
    string City,
    string CityBe,
    string Address,
    string AddressBe,
    string Phone,
    string Email,
    string Website,
    string Unp,
    string HeadTitle,
    string HeadName,
    string HeadSignatureName,
    string PrimaryColor,
    string AccentColor,
    string RegistrationMode,
    string DocumentFooterNote
);

// Form Templates
public record FormTemplateDto(
    int Id,
    string Code,
    string NumberPrefix,
    int NextSequenceNumber,
    string Title,
    string Category,
    string Description,
    string Icon,
    string? OkudCode,
    string? RetentionPeriod,
    string LayoutStyle,
    bool IsPublished,
    int SortOrder,
    bool UseLetterhead,
    List<string> StepTitles,
    List<TemplateFieldDefinition> Fields,
    string LeftHeaderTemplate,
    string HeaderTemplate,
    string TitleTemplate,
    string? SubtitleTemplate,
    string BodyTemplate,
    string FooterTemplate,
    int StatementsCount,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record SaveFormTemplateRequest(
    string Code,
    string NumberPrefix,
    string Title,
    string Category,
    string Description,
    string Icon,
    string? OkudCode,
    string? RetentionPeriod,
    string LayoutStyle,
    bool IsPublished,
    int SortOrder,
    bool UseLetterhead,
    List<string> StepTitles,
    List<TemplateFieldDefinition> Fields,
    string LeftHeaderTemplate,
    string HeaderTemplate,
    string TitleTemplate,
    string? SubtitleTemplate,
    string BodyTemplate,
    string FooterTemplate
);

// Statements
public record PreviewStatementRequest(
    int TemplateId,
    Dictionary<string, string?> Values
);

public record CreateStatementRequest(
    int TemplateId,
    Dictionary<string, string?> Values
);

public record UpdateStatementStatusRequest(
    string Status,
    string? AdminComment
);

public record StatementDto(
    int Id,
    int SequenceNumber,
    string RegistrationNumber,
    int TemplateId,
    string TemplateTitle,
    string TemplateCode,
    int UserId,
    string AuthorFullName,
    string AuthorPosition,
    string AuthorDepartment,
    Dictionary<string, string?> FieldValues,
    string Status,
    string? AdminComment,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record DashboardStatsDto(
    int TotalStatements,
    int MyStatements,
    int ActiveTemplates,
    int PendingUsers,
    int PendingProfileRequests,
    int SubmittedStatements
);
