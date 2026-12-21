using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace VOneClick.Api.Models;

public class FormTemplate
{
    public int Id { get; set; }

    [Required, MaxLength(64)]
    public string Code { get; set; } = string.Empty;

    [Required, MaxLength(16)]
    public string NumberPrefix { get; set; } = "ЗАЯВ";

    public int NextSequenceNumber { get; set; } = 1;

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string Category { get; set; } = "Общие";

    [MaxLength(600)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(64)]
    public string Icon { get; set; } = "FileText";

    /// <summary>
    /// Код по ОКУД (ОКРБ 010-2023 / УСОРД 2025), например 0224260003
    /// </summary>
    [MaxLength(32)]
    public string? OkudCode { get; set; }

    /// <summary>
    /// Срок хранения по Перечню-2022, например "3 года (п. 679 Перечня-2022)"
    /// </summary>
    [MaxLength(160)]
    public string? RetentionPeriod { get; set; }

    /// <summary>
    /// stb_angular (угловой бланк СТБ 6.38-2016 / УЗ «ВОКБ») |
    /// stb_letterhead (двуязычный бланк письма госорганизации РБ) |
    /// centered (классический с заголовком по центру)
    /// </summary>
    [Required, MaxLength(32)]
    public string LayoutStyle { get; set; } = "stb_angular";

    public bool IsPublished { get; set; } = true;
    public int SortOrder { get; set; } = 0;
    public bool UseLetterhead { get; set; } = false;

    [Column(TypeName = "jsonb")]
    public string StepTitlesJson { get; set; } = "[\"Основные сведения\"]";

    [Column(TypeName = "jsonb")]
    public string FieldsJson { get; set; } = "[]";

    /// <summary>
    /// Левый верхний блок реквизитов (для СТБ 6.38-2016: подразделение, вид документа, дата/№, г. Витебск)
    /// </summary>
    public string LeftHeaderTemplate { get; set; } = string.Empty;

    /// <summary>
    /// Правый верхний блок реквизитов (Адресат — Главному врачу УЗ «ВОКБ» Матусевичу Е.А.)
    /// </summary>
    public string HeaderTemplate { get; set; } = string.Empty;

    /// <summary>
    /// Заголовок к тексту (слева в СТБ 6.38-2016, например «О ...», или по центру в centered)
    /// </summary>
    public string TitleTemplate { get; set; } = string.Empty;

    public string? SubtitleTemplate { get; set; }
    public string BodyTemplate { get; set; } = string.Empty;
    public string FooterTemplate { get; set; } = string.Empty;

    public int? CreatedByUserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public List<Statement> Statements { get; set; } = new();
}

public class TemplateFieldDefinition
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Type { get; set; } = "text";
    public string? AutoSource { get; set; }
    public int Step { get; set; } = 1;
    public string Width { get; set; } = "full";
    public bool Required { get; set; } = false;
    public string? Placeholder { get; set; }
    public string? HelpText { get; set; }
    public string? DefaultValue { get; set; }
    public string? RegexPattern { get; set; }
    public string? RegexPreset { get; set; }
    public string? ValidationMessage { get; set; }
    public int? MinLength { get; set; }
    public int? MaxLength { get; set; }
    public string? DateNotBeforeField { get; set; }
    public List<string>? Options { get; set; }
    public string? ParentFieldKey { get; set; }
    public Dictionary<string, List<string>>? DependentOptions { get; set; }
    public string? CheckboxMode { get; set; }
    public string? CheckboxCheckedText { get; set; }
    public string? CheckboxUncheckedText { get; set; }
}
