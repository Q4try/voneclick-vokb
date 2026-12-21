using System.ComponentModel.DataAnnotations;

namespace VOneClick.Api.Models;

public class OrgSettings
{
    public int Id { get; set; } = 1;

    [Required, MaxLength(100)]
    public string ShortName { get; set; } = "УЗ «ВОКБ»";

    [Required, MaxLength(300)]
    public string FullName { get; set; } = "Учреждение здравоохранения «Витебская областная клиническая больница»";

    [MaxLength(300)]
    public string FullNameBe { get; set; } = "Установа аховы здароўя «Віцебская абласная клінічная бальніца»";

    [MaxLength(300)]
    public string MinistryRu { get; set; } = "МИНИСТЕРСТВО ЗДРАВООХРАНЕНИЯ РЕСПУБЛИКИ БЕЛАРУСЬ";

    [MaxLength(300)]
    public string MinistryBe { get; set; } = "МІНІСТЭРСТВА АХОВЫ ЗДАРОЎЯ РЭСПУБЛІКІ БЕЛАРУСЬ";

    [MaxLength(100)]
    public string City { get; set; } = "г. Витебск";

    [MaxLength(100)]
    public string CityBe { get; set; } = "г. Віцебск";

    [MaxLength(300)]
    public string Address { get; set; } = "ул. Воинов-Интернационалистов, 37, 210037, г. Витебск";

    [MaxLength(300)]
    public string AddressBe { get; set; } = "вул. Воінаў-Інтэрнацыяналістаў, 37, 210037, г. Віцебск";

    [MaxLength(100)]
    public string Phone { get; set; } = "+375 (212) 61-62-01";

    [MaxLength(150)]
    public string Email { get; set; } = "info@vokb.by";

    [MaxLength(150)]
    public string Website { get; set; } = "https://vokb.by";

    [MaxLength(64)]
    public string Unp { get; set; } = "300002854";

    [MaxLength(250)]
    public string HeadTitle { get; set; } = "Главному врачу\nУЗ «Витебская областная клиническая больница»";

    [MaxLength(200)]
    public string HeadName { get; set; } = "Матусевичу Е.А.";

    [MaxLength(200)]
    public string HeadSignatureName { get; set; } = "Е.А.Матусевич";

    [MaxLength(32)]
    public string PrimaryColor { get; set; } = "#0B4F8A";

    [MaxLength(32)]
    public string AccentColor { get; set; } = "#0F766E";

    [MaxLength(255)]
    public string? LogoFileName { get; set; }

    [Required, MaxLength(32)]
    public string RegistrationMode { get; set; } = "Open"; // "Open" | "RequireApproval" | "Disabled"

    [MaxLength(300)]
    public string DocumentFooterNote { get; set; } = "Документ сформирован в системе «В один клик» УЗ «ВОКБ» (СТБ 6.38-2016)";

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
