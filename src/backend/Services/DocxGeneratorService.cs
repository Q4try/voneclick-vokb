using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using VOneClick.Api.Models;
using A = DocumentFormat.OpenXml.Drawing;
using DW = DocumentFormat.OpenXml.Drawing.Wordprocessing;
using PIC = DocumentFormat.OpenXml.Drawing.Pictures;

namespace VOneClick.Api.Services;

public class DocxGeneratorService
{
    private readonly IConfiguration _config;

    public DocxGeneratorService(IConfiguration config)
    {
        _config = config;
    }

    /// <summary>
    /// Generates an official DOCX strictly compliant with Belarusian standard СТБ 6.38-2016,
    /// УСОРД 2025 (BelNIIDAD), and УЗ «ВОКБ» institutional document templates.
    /// </summary>
    public byte[] GenerateDocx(RenderedDocument doc, OrgSettings org)
    {
        using var ms = new MemoryStream();
        using (var wordDoc = WordprocessingDocument.Create(ms, WordprocessingDocumentType.Document, true))
        {
            var mainPart = wordDoc.AddMainDocumentPart();
            mainPart.Document = new Document();
            var body = mainPart.Document.AppendChild(new Body());

            AddDefaultStyles(mainPart);

            if (doc.LayoutStyle == "stb_letterhead" || doc.UseLetterhead)
            {
                AddBilingualStateLetterhead(mainPart, body, doc, org);
                AddLetterMetaAndAddressee(body, doc);
                AddLeftSubjectTitle(body, doc);
            }
            else if (doc.LayoutStyle == "stb_angular")
            {
                AddStbAngularHeader(body, doc);
                AddLeftSubjectTitle(body, doc);
            }
            else
            {
                // Classic centered layout
                AddClassicHeaderAndTitle(body, doc);
            }

            // Main Body paragraphs (СТБ 6.38-2016: Times New Roman 14pt, justified, 1.25cm = 709 twips first-line indent)
            if (!string.IsNullOrWhiteSpace(doc.Body))
            {
                var paragraphs = doc.Body.Replace("\r\n", "\n").Split('\n');
                foreach (var rawLine in paragraphs)
                {
                    var line = rawLine.TrimEnd();
                    if (string.IsNullOrWhiteSpace(line))
                    {
                        body.AppendChild(CreateParagraph("", fontSizeHalfPts: "28", spaceAfter: "100", lineSpacing: "240"));
                        continue;
                    }

                    bool isFlushLeft =
                        line.StartsWith("Приложение:") ||
                        line.StartsWith("Основание:") ||
                        line.StartsWith("ПРИКАЗЫВАЮ") ||
                        line.StartsWith("ПРЕДОСТАВИТЬ") ||
                        line.StartsWith("Составлен") ||
                        line.StartsWith("Присутствовали");

                    bool isBullet = line.StartsWith("-") || line.StartsWith("•");
                    var firstLineIndent = (isFlushLeft || isBullet) ? "0" : "709";
                    var leftIndent = isBullet ? "709" : "0";

                    body.AppendChild(CreateParagraph(
                        line,
                        fontSizeHalfPts: "28",
                        justification: isFlushLeft ? JustificationValues.Left : JustificationValues.Both,
                        firstLineIndent: firstLineIndent,
                        leftIndent: leftIndent,
                        spaceBefore: isFlushLeft ? "100" : "0",
                        spaceAfter: "120",
                        lineSpacing: "276" // ~1.15 official BelNIIDAD density
                    ));
                }
            }

            // Signature, Visas, and Executor Mark block (СТБ 6.38-2016)
            if (!string.IsNullOrWhiteSpace(doc.Footer))
            {
                AddFooterBlock(body, doc.Footer);
            }

            // Archival Page Footer
            AddPageFooter(mainPart, doc, org);

            // Section properties: A4 (210x297mm), СТБ 6.38-2016 margins: Left 30mm, Right 12mm, Top 20mm, Bottom 20mm
            var sectPr = new SectionProperties(
                new PageSize { Width = 11906U, Height = 16838U },
                new PageMargin
                {
                    Top = 1134,
                    Right = 680U,
                    Bottom = 1134,
                    Left = 1701U,
                    Header = 567U,
                    Footer = 567U,
                    Gutter = 0U
                }
            );

            var footerPart = mainPart.FooterParts.FirstOrDefault();
            if (footerPart != null)
            {
                sectPr.AppendChild(new FooterReference
                {
                    Type = HeaderFooterValues.Default,
                    Id = mainPart.GetIdOfPart(footerPart)
                });
            }

            body.AppendChild(sectPr);
            mainPart.Document.Save();
        }

        return ms.ToArray();
    }

    private void AddDefaultStyles(MainDocumentPart mainPart)
    {
        var stylesPart = mainPart.AddNewPart<StyleDefinitionsPart>();
        stylesPart.Styles = new Styles(
            new DocDefaults(
                new RunPropertiesDefault(
                    new RunPropertiesBaseStyle(
                        new RunFonts { Ascii = "Times New Roman", HighAnsi = "Times New Roman", ComplexScript = "Times New Roman" },
                        new FontSize { Val = "28" },
                        new FontSizeComplexScript { Val = "28" },
                        new Languages { Val = "ru-RU" }
                    )
                ),
                new ParagraphPropertiesDefault()
            )
        );
        stylesPart.Styles.Save();
    }

    /// <summary>
    /// Угловое расположение реквизитов СТБ 6.38-2016 / УЗ «ВОКБ»:
    /// Слева — подразделение, вид документа, дата/№, г. Витебск; справа — адресат (+ место под резолюцию).
    /// </summary>
    private void AddStbAngularHeader(Body body, RenderedDocument doc)
    {
        var table = CreateBorderlessTable();
        var row = new TableRow();

        // Left cell (50%): structural unit, doc kind, date & number, place
        var leftCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new RightMargin { Width = "240", Type = TableWidthUnitValues.Dxa })
            )
        );

        var leftLines = (doc.LeftHeader ?? "").Replace("\r\n", "\n").Split('\n');
        foreach (var raw in leftLines)
        {
            var line = raw.Trim();
            if (string.IsNullOrEmpty(line))
            {
                leftCell.AppendChild(CreateParagraph("", fontSizeHalfPts: "22", spaceAfter: "80", lineSpacing: "240"));
                continue;
            }

            bool isDocKind = line == line.ToUpperInvariant() && line.Length >= 3 && !line.Contains("№") && !char.IsDigit(line[0]);
            bool isDateNumLine = line.Contains("№") && (char.IsDigit(line[0]) || line.StartsWith("__"));

            leftCell.AppendChild(CreateParagraph(
                line,
                fontSizeHalfPts: "28",
                bold: false,
                underline: isDateNumLine,
                justification: JustificationValues.Left,
                spaceBefore: isDocKind ? "120" : "0",
                spaceAfter: isDocKind ? "120" : "60",
                lineSpacing: "240"
            ));
        }

        if (!leftCell.Elements<Paragraph>().Any())
            leftCell.AppendChild(CreateParagraph("", fontSizeHalfPts: "24"));

        // Right cell (50%): addressee (Главному врачу УЗ «Витебская областная клиническая больница» Матусевичу Е.А.)
        var rightCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new LeftMargin { Width = "360", Type = TableWidthUnitValues.Dxa })
            )
        );

        var rightLines = (doc.Header ?? "").Replace("\r\n", "\n").Split('\n');
        foreach (var raw in rightLines)
        {
            var line = raw.Trim();
            rightCell.AppendChild(CreateParagraph(
                line,
                fontSizeHalfPts: "28",
                justification: JustificationValues.Left,
                spaceBefore: "0",
                spaceAfter: "40",
                lineSpacing: "240"
            ));
        }

        if (!rightCell.Elements<Paragraph>().Any())
            rightCell.AppendChild(CreateParagraph("", fontSizeHalfPts: "24"));

        row.Append(leftCell, rightCell);
        table.AppendChild(row);
        body.AppendChild(table);

        // Space below header / for executive resolution
        body.AppendChild(CreateParagraph("", fontSizeHalfPts: "24", spaceAfter: "200", lineSpacing: "240"));
    }

    /// <summary>
    /// Заголовок к тексту по СТБ 6.38-2016: слева, ширина до ~55% строки, без точки в конце.
    /// </summary>
    private void AddLeftSubjectTitle(Body body, RenderedDocument doc)
    {
        if (!string.IsNullOrWhiteSpace(doc.Title))
        {
            var p = CreateParagraph(
                doc.Title.Trim(),
                fontSizeHalfPts: "28",
                bold: false,
                justification: JustificationValues.Left,
                rightIndent: "3600",
                spaceBefore: "60",
                spaceAfter: string.IsNullOrWhiteSpace(doc.Subtitle) ? "220" : "60",
                lineSpacing: "250"
            );
            body.AppendChild(p);
        }

        if (!string.IsNullOrWhiteSpace(doc.Subtitle))
        {
            body.AppendChild(CreateParagraph(
                doc.Subtitle.Trim(),
                fontSizeHalfPts: "24",
                colorHex: "334155",
                justification: JustificationValues.Left,
                spaceBefore: "0",
                spaceAfter: "200",
                lineSpacing: "240"
            ));
        }
    }

    /// <summary>
    /// Двуязычный продольный бланк государственной организации РБ (Указ Президента РБ № 357 + стр. 146 УСОРД 2025)
    /// </summary>
    private void AddBilingualStateLetterhead(MainDocumentPart mainPart, Body body, RenderedDocument doc, OrgSettings org)
    {
        var primaryHex = (org.PrimaryColor ?? "#0B4F8A").TrimStart('#');
        if (primaryHex.Length != 6) primaryHex = "0B4F8A";

        // Optional logo centered at very top
        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        if (!string.IsNullOrWhiteSpace(org.LogoFileName))
        {
            var candidate = Path.Combine(storageRoot, "branding", Path.GetFileName(org.LogoFileName));
            if (File.Exists(candidate))
            {
                try { body.AppendChild(CreateLogoParagraph(mainPart, candidate)); } catch { }
            }
        }

        // Bilingual 2-column table: Belarusian (left) | Russian (right)
        var table = CreateBorderlessTable();
        var row = new TableRow();

        var beCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new RightMargin { Width = "180", Type = TableWidthUnitValues.Dxa })
            ),
            CreateParagraph(org.MinistryBe, fontSizeHalfPts: "18", bold: true, justification: JustificationValues.Center, spaceAfter: "40", lineSpacing: "220"),
            CreateParagraph(org.FullNameBe.ToUpperInvariant(), fontSizeHalfPts: "20", bold: true, colorHex: primaryHex, justification: JustificationValues.Center, spaceAfter: "50", lineSpacing: "220"),
            CreateParagraph(org.AddressBe, fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "20", lineSpacing: "210"),
            CreateParagraph($"тэл.: {org.Phone}, e-mail: {org.Email}", fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "20", lineSpacing: "210"),
            CreateParagraph($"УНП {org.Unp}", fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "60", lineSpacing: "210")
        );

        var ruCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new LeftMargin { Width = "180", Type = TableWidthUnitValues.Dxa })
            ),
            CreateParagraph(org.MinistryRu, fontSizeHalfPts: "18", bold: true, justification: JustificationValues.Center, spaceAfter: "40", lineSpacing: "220"),
            CreateParagraph(org.FullName.ToUpperInvariant(), fontSizeHalfPts: "20", bold: true, colorHex: primaryHex, justification: JustificationValues.Center, spaceAfter: "50", lineSpacing: "220"),
            CreateParagraph(org.Address, fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "20", lineSpacing: "210"),
            CreateParagraph($"тел.: {org.Phone}, e-mail: {org.Email}", fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "20", lineSpacing: "210"),
            CreateParagraph($"УНП {org.Unp}", fontSizeHalfPts: "17", justification: JustificationValues.Center, spaceAfter: "60", lineSpacing: "210")
        );

        row.Append(beCell, ruCell);
        table.AppendChild(row);
        body.AppendChild(table);

        // Subtle horizontal divider rule
        var sep = CreateParagraph("", fontSizeHalfPts: "8", spaceBefore: "0", spaceAfter: "140", lineSpacing: "120");
        sep.ParagraphProperties!.AppendChild(new ParagraphBorders(
            new BottomBorder { Val = BorderValues.Single, Color = primaryHex, Size = 10U, Space = 4U }
        ));
        body.AppendChild(sep);
    }

    private void AddLetterMetaAndAddressee(Body body, RenderedDocument doc)
    {
        var table = CreateBorderlessTable();
        var row = new TableRow();

        var leftCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new RightMargin { Width = "220", Type = TableWidthUnitValues.Dxa })
            )
        );

        var leftText = string.IsNullOrWhiteSpace(doc.LeftHeader)
            ? $"{doc.CreatedDateDisplay}   № {doc.RegistrationNumber}\nНа № ____________ ад ____________"
            : doc.LeftHeader;

        foreach (var raw in leftText.Replace("\r\n", "\n").Split('\n'))
        {
            var line = raw.Trim();
            bool isDateNum = line.Contains("№") && !line.StartsWith("На №");
            leftCell.AppendChild(CreateParagraph(
                line,
                fontSizeHalfPts: "26",
                underline: isDateNum,
                justification: JustificationValues.Left,
                spaceAfter: "80",
                lineSpacing: "240"
            ));
        }

        var rightCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "2500", Type = TableWidthUnitValues.Pct },
                new TableCellMargin(new LeftMargin { Width = "360", Type = TableWidthUnitValues.Dxa })
            )
        );

        foreach (var raw in (doc.Header ?? "").Replace("\r\n", "\n").Split('\n'))
        {
            rightCell.AppendChild(CreateParagraph(
                raw.Trim(),
                fontSizeHalfPts: "28",
                justification: JustificationValues.Left,
                spaceAfter: "40",
                lineSpacing: "240"
            ));
        }
        if (!rightCell.Elements<Paragraph>().Any())
            rightCell.AppendChild(CreateParagraph("", fontSizeHalfPts: "24"));

        row.Append(leftCell, rightCell);
        table.AppendChild(row);
        body.AppendChild(table);
        body.AppendChild(CreateParagraph("", fontSizeHalfPts: "20", spaceAfter: "120", lineSpacing: "220"));
    }

    private void AddClassicHeaderAndTitle(Body body, RenderedDocument doc)
    {
        if (!string.IsNullOrWhiteSpace(doc.Header))
        {
            var lines = doc.Header.Replace("\r\n", "\n").Split('\n');
            for (int i = 0; i < lines.Length; i++)
            {
                body.AppendChild(CreateParagraph(
                    lines[i].Trim(),
                    fontSizeHalfPts: "28",
                    justification: JustificationValues.Left,
                    leftIndent: "4820",
                    spaceAfter: i == lines.Length - 1 ? "320" : "40",
                    lineSpacing: "250"
                ));
            }
        }

        if (!string.IsNullOrWhiteSpace(doc.Title))
        {
            body.AppendChild(CreateParagraph(
                doc.Title.Trim(),
                fontSizeHalfPts: "28",
                bold: true,
                justification: JustificationValues.Center,
                spaceBefore: "200",
                spaceAfter: string.IsNullOrWhiteSpace(doc.Subtitle) ? "220" : "60"
            ));
        }

        if (!string.IsNullOrWhiteSpace(doc.Subtitle))
        {
            body.AppendChild(CreateParagraph(
                doc.Subtitle.Trim(),
                fontSizeHalfPts: "26",
                justification: JustificationValues.Center,
                spaceAfter: "220"
            ));
        }
    }

    private Paragraph CreateLogoParagraph(MainDocumentPart mainPart, string filePath)
    {
        var ext = Path.GetExtension(filePath).ToLowerInvariant();
        var partType = ext == ".jpg" || ext == ".jpeg" ? ImagePartType.Jpeg : ImagePartType.Png;
        var imagePart = mainPart.AddImagePart(partType);
        using (var stream = File.OpenRead(filePath))
        {
            imagePart.FeedData(stream);
        }

        string relId = mainPart.GetIdOfPart(imagePart);
        long cx = 640000L;
        long cy = 640000L;

        var element = new Drawing(
            new DW.Inline(
                new DW.Extent { Cx = cx, Cy = cy },
                new DW.EffectExtent { LeftEdge = 0L, TopEdge = 0L, RightEdge = 0L, BottomEdge = 0L },
                new DW.DocProperties { Id = 1U, Name = "InstitutionLogo" },
                new DW.NonVisualGraphicFrameDrawingProperties(new A.GraphicFrameLocks { NoChangeAspect = true }),
                new A.Graphic(
                    new A.GraphicData(
                        new PIC.Picture(
                            new PIC.NonVisualPictureProperties(
                                new PIC.NonVisualDrawingProperties { Id = 0U, Name = Path.GetFileName(filePath) },
                                new PIC.NonVisualPictureDrawingProperties()),
                            new PIC.BlipFill(
                                new A.Blip { Embed = relId },
                                new A.Stretch(new A.FillRectangle())),
                            new PIC.ShapeProperties(
                                new A.Transform2D(new A.Offset { X = 0L, Y = 0L }, new A.Extents { Cx = cx, Cy = cy }),
                                new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle }))
                    ) { Uri = "http://schemas.openxmlformats.org/drawingml/2006/picture" })
            )
            { DistanceFromTop = 0U, DistanceFromBottom = 0U, DistanceFromLeft = 0U, DistanceFromRight = 0U }
        );

        return new Paragraph(
            new ParagraphProperties(
                new Justification { Val = JustificationValues.Center },
                new SpacingBetweenLines { Before = "0", After = "80" }),
            new Run(element));
    }

    /// <summary>
    /// Signature block per СТБ 6.38-2016:
    /// - "Position || SignatureSpace || InitialsSurname" => crisp 3-column table (45% / 25% / 30%)
    /// - "Left || Right" => 2-column table (50% / 50%)
    /// - "Визы" => italic per УСОРД
    /// - "Исп.:" or "small:" => 10pt executor mark (СТБ 6.38-2016, стр. 144/146 УСОРД)
    /// </summary>
    private void AddFooterBlock(Body body, string footerText)
    {
        body.AppendChild(CreateParagraph("", fontSizeHalfPts: "28", spaceAfter: "200", lineSpacing: "240"));

        var lines = footerText.Replace("\r\n", "\n").Split('\n');
        foreach (var rawLine in lines)
        {
            var line = rawLine.Trim();
            if (string.IsNullOrEmpty(line))
            {
                body.AppendChild(CreateParagraph("", fontSizeHalfPts: "20", spaceAfter: "120", lineSpacing: "220"));
                continue;
            }

            if (line.Contains("||"))
            {
                var parts = line.Split("||");
                if (parts.Length >= 3)
                {
                    body.AppendChild(CreateBorderlessThreeColumnTable(parts[0].Trim(), parts[1].Trim(), parts[2].Trim(), "28"));
                }
                else
                {
                    body.AppendChild(CreateBorderlessTwoColumnTable(parts[0].Trim(), parts[1].Trim(), "28"));
                }
            }
            else if (line.StartsWith("Исп.:", StringComparison.OrdinalIgnoreCase) || line.StartsWith("small:", StringComparison.OrdinalIgnoreCase))
            {
                var text = line.StartsWith("small:", StringComparison.OrdinalIgnoreCase) ? line[6..].Trim() : line;
                body.AppendChild(CreateParagraph(
                    text,
                    fontSizeHalfPts: "20",
                    colorHex: "334155",
                    justification: JustificationValues.Left,
                    spaceBefore: "180",
                    spaceAfter: "40",
                    lineSpacing: "220"
                ));
            }
            else if (line.Equals("Визы", StringComparison.OrdinalIgnoreCase))
            {
                body.AppendChild(CreateParagraph(
                    "Визы",
                    fontSizeHalfPts: "28",
                    italic: true,
                    justification: JustificationValues.Left,
                    spaceBefore: "160",
                    spaceAfter: "80",
                    lineSpacing: "240"
                ));
            }
            else
            {
                body.AppendChild(CreateParagraph(
                    line,
                    fontSizeHalfPts: "28",
                    justification: JustificationValues.Left,
                    spaceBefore: "120",
                    spaceAfter: "60",
                    lineSpacing: "240"
                ));
            }
        }
    }

    private static Table CreateBorderlessTable()
    {
        var table = new Table();
        table.AppendChild(new TableProperties(
            new TableWidth { Width = "5000", Type = TableWidthUnitValues.Pct },
            new TableCellMarginDefault(
                new TopMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                new BottomMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                new TableCellLeftMargin { Width = 0, Type = TableWidthValues.Dxa },
                new TableCellRightMargin { Width = 0, Type = TableWidthValues.Dxa }
            ),
            new TableBorders(
                new TopBorder { Val = BorderValues.None },
                new BottomBorder { Val = BorderValues.None },
                new LeftBorder { Val = BorderValues.None },
                new RightBorder { Val = BorderValues.None },
                new InsideHorizontalBorder { Val = BorderValues.None },
                new InsideVerticalBorder { Val = BorderValues.None }
            )
        ));
        return table;
    }

    private static Table CreateBorderlessTwoColumnTable(string leftText, string rightText, string fontSizeHalfPts)
    {
        var table = CreateBorderlessTable();
        var row = new TableRow(
            new TableCell(
                new TableCellProperties(new TableCellWidth { Width = "2800", Type = TableWidthUnitValues.Pct }),
                CreateParagraph(leftText, fontSizeHalfPts: fontSizeHalfPts, justification: JustificationValues.Left, spaceAfter: "60", lineSpacing: "240")
            ),
            new TableCell(
                new TableCellProperties(new TableCellWidth { Width = "2200", Type = TableWidthUnitValues.Pct }),
                CreateParagraph(rightText, fontSizeHalfPts: fontSizeHalfPts, justification: JustificationValues.Right, spaceAfter: "60", lineSpacing: "240")
            )
        );
        table.AppendChild(row);
        return table;
    }

    private static Table CreateBorderlessThreeColumnTable(string leftText, string midText, string rightText, string fontSizeHalfPts)
    {
        var table = CreateBorderlessTable();
        var row = new TableRow(
            new TableCell(
                new TableCellProperties(new TableCellWidth { Width = "2300", Type = TableWidthUnitValues.Pct }),
                CreateParagraph(leftText, fontSizeHalfPts: fontSizeHalfPts, justification: JustificationValues.Left, spaceAfter: "60", lineSpacing: "240")
            ),
            new TableCell(
                new TableCellProperties(new TableCellWidth { Width = "1100", Type = TableWidthUnitValues.Pct }),
                CreateParagraph(midText, fontSizeHalfPts: fontSizeHalfPts, justification: JustificationValues.Center, spaceAfter: "60", lineSpacing: "240")
            ),
            new TableCell(
                new TableCellProperties(new TableCellWidth { Width = "1600", Type = TableWidthUnitValues.Pct }),
                CreateParagraph(rightText, fontSizeHalfPts: fontSizeHalfPts, justification: JustificationValues.Right, spaceAfter: "60", lineSpacing: "240")
            )
        );
        table.AppendChild(row);
        return table;
    }

    private static void AddPageFooter(MainDocumentPart mainPart, RenderedDocument doc, OrgSettings org)
    {
        var footerPart = mainPart.AddNewPart<FooterPart>();
        var note = string.IsNullOrWhiteSpace(org.DocumentFooterNote)
            ? $"Система «В один клик» ({org.ShortName})"
            : org.DocumentFooterNote;
        var okudPart = string.IsNullOrWhiteSpace(doc.OkudCode) ? "" : $" | ОКУД {doc.OkudCode}";
        var footerText = $"{note}{okudPart} | № {doc.RegistrationNumber} | {doc.CreatedDateDisplay}";

        footerPart.Footer = new Footer(
            CreateParagraph(
                footerText,
                fontSizeHalfPts: "15",
                colorHex: "64748B",
                justification: JustificationValues.Center,
                spaceBefore: "0",
                spaceAfter: "0",
                lineSpacing: "200"
            )
        );
        footerPart.Footer.Save();
    }

    private static Paragraph CreateParagraph(
        string text,
        string fontSizeHalfPts = "28",
        bool bold = false,
        bool italic = false,
        bool underline = false,
        string? colorHex = null,
        JustificationValues? justification = null,
        string? firstLineIndent = null,
        string? leftIndent = null,
        string? rightIndent = null,
        string spaceBefore = "0",
        string spaceAfter = "120",
        string lineSpacing = "276")
    {
        var pPr = new ParagraphProperties(
            new SpacingBetweenLines { Before = spaceBefore, After = spaceAfter, Line = lineSpacing, LineRule = LineSpacingRuleValues.Auto }
        );

        if (justification.HasValue)
            pPr.AppendChild(new Justification { Val = justification.Value });

        if (!string.IsNullOrEmpty(firstLineIndent) || !string.IsNullOrEmpty(leftIndent) || !string.IsNullOrEmpty(rightIndent))
        {
            var ind = new Indentation();
            if (!string.IsNullOrEmpty(firstLineIndent) && firstLineIndent != "0") ind.FirstLine = firstLineIndent;
            if (!string.IsNullOrEmpty(leftIndent) && leftIndent != "0") ind.Left = leftIndent;
            if (!string.IsNullOrEmpty(rightIndent) && rightIndent != "0") ind.Right = rightIndent;
            pPr.AppendChild(ind);
        }

        var rPr = new RunProperties(
            new RunFonts { Ascii = "Times New Roman", HighAnsi = "Times New Roman", ComplexScript = "Times New Roman" },
            new FontSize { Val = fontSizeHalfPts },
            new FontSizeComplexScript { Val = fontSizeHalfPts }
        );
        if (bold) rPr.AppendChild(new Bold());
        if (italic) rPr.AppendChild(new Italic());
        if (underline) rPr.AppendChild(new Underline { Val = UnderlineValues.Single });
        if (!string.IsNullOrWhiteSpace(colorHex)) rPr.AppendChild(new Color { Val = colorHex });

        var run = new Run(rPr, new Text(text) { Space = SpaceProcessingModeValues.Preserve });
        return new Paragraph(pPr, run);
    }
}
