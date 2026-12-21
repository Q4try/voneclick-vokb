using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace VOneClick.Api.Models;

public class Statement
{
    public int Id { get; set; }

    public int SequenceNumber { get; set; }

    [Required, MaxLength(64)]
    public string RegistrationNumber { get; set; } = string.Empty;

    public int TemplateId { get; set; }
    public FormTemplate? Template { get; set; }

    [Required, MaxLength(200)]
    public string TemplateTitleSnapshot { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string TemplateCodeSnapshot { get; set; } = string.Empty;

    public int UserId { get; set; }
    public User? User { get; set; }

    [Column(TypeName = "jsonb")]
    public string UserSnapshotJson { get; set; } = "{}";

    [Column(TypeName = "jsonb")]
    public string FieldValuesJson { get; set; } = "{}";

    [MaxLength(32)]
    public string LayoutStyle { get; set; } = "stb_angular";

    public string RenderedLeftHeader { get; set; } = string.Empty;
    public string RenderedHeader { get; set; } = string.Empty;
    public string RenderedTitle { get; set; } = string.Empty;
    public string? RenderedSubtitle { get; set; }
    public string RenderedBody { get; set; } = string.Empty;
    public string RenderedFooter { get; set; } = string.Empty;
    public bool UseLetterhead { get; set; } = false;

    [Required, MaxLength(32)]
    public string Status { get; set; } = "Submitted";

    [MaxLength(1000)]
    public string? AdminComment { get; set; }

    [MaxLength(255)]
    public string DocxFileName { get; set; } = string.Empty;

    [MaxLength(255)]
    public string PdfAFileName { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
