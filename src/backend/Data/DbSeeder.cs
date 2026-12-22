using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Controllers;
using VOneClick.Api.Models;

namespace VOneClick.Api.Data;

public static class DbSeeder
{
    private const string PhoneRegex = @"^(\+375|80)\s?\(?((25|29|33|44|17)\)?\s?\d{3}[-\s]?\d{2}[-\s]?\d{2}|(212|222|232|152|162)\)?\s?\d{2}[-\s]?\d{2}[-\s]?\d{2})$";
    private const string EmailRegex = @"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$";
    private const string PassportRegex = @"^[A-ZА-Я]{2}\s?\d{7}$";

    public static async Task SeedAsync(AppDbContext db, IPasswordHasher<User> hasher)
    {
        // 1. Real УЗ «ВОКБ» Corporate Settings (СТБ 6.38-2016 + Указ Президента РБ № 357)
        if (!await db.OrgSettings.AnyAsync())
        {
            db.OrgSettings.Add(new OrgSettings
            {
                Id = 1,
                ShortName = "УЗ «ВОКБ»",
                FullName = "Учреждение здравоохранения «Витебская областная клиническая больница»",
                FullNameBe = "Установа аховы здароўя «Віцебская абласная клінічная бальніца»",
                MinistryRu = "МИНИСТЕРСТВО ЗДРАВООХРАНЕНИЯ РЕСПУБЛИКИ БЕЛАРУСЬ",
                MinistryBe = "МІНІСТЭРСТВА АХОВЫ ЗДАРОЎЯ РЭСПУБЛІКІ БЕЛАРУСЬ",
                City = "г. Витебск",
                CityBe = "г. Віцебск",
                Address = "ул. Воинов-Интернационалистов, 37, 210037, г. Витебск",
                AddressBe = "вул. Воінаў-Інтэрнацыяналістаў, 37, 210037, г. Віцебск",
                Phone = "+375 (212) 61-62-01",
                Email = "info@vokb.by",
                Website = "https://vokb.by",
                Unp = "300002854",
                HeadTitle = "Главному врачу\nУЗ «Витебская областная клиническая больница»",
                HeadName = "Матусевичу Е.А.",
                HeadSignatureName = "Е.А.Матусевич",
                PrimaryColor = "#0B4F8A",
                AccentColor = "#0F766E",
                RegistrationMode = "Open",
                DocumentFooterNote = "Документ сформирован в системе «В один клик» УЗ «ВОКБ» (СТБ 6.38-2016)",
                UpdatedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        }

        // 2. Default accounts
        if (!await db.Users.AnyAsync())
        {
            var admin = new User
            {
                Username = "v.golubev",
                Role = "Admin",
                Status = "Active",
                FullName = "Голубев Владислав Валерьевич",
                FullNameGenitive = "Голубева Владислава Валерьевича",
                Position = "Администратор системы (отдел АСУП)",
                Department = "Отдел автоматизированных систем управления производством",
                Category = "Сотрудник",
                EmployeeNumber = "0001",
                Phone = "+375 (212) 61-62-10",
                Email = "v.golubev@vokb.by",
                CreatedAt = DateTime.UtcNow
            };
            admin.PasswordHash = hasher.HashPassword(admin, "Vokb#2026Adm");

            var doctor = new User
            {
                Username = "d.kovalev",
                Role = "User",
                Status = "Active",
                FullName = "Ковалёв Дмитрий Сергеевич",
                FullNameGenitive = "Ковалёва Дмитрия Сергеевича",
                Position = "Врач-хирург",
                Department = "Хирургическое отделение №1",
                Category = "Сотрудник",
                EmployeeNumber = "1042",
                Phone = "+375 (29) 714-28-93",
                Email = "d.kovalev@vokb.by",
                CreatedAt = DateTime.UtcNow
            };
            doctor.PasswordHash = hasher.HashPassword(doctor, "Med#4821Kov");

            var student = new User
            {
                Username = "e.morozova",
                Role = "User",
                Status = "Active",
                FullName = "Морозова Екатерина Андреевна",
                FullNameGenitive = "Морозовой Екатерины Андреевны",
                Position = "Студент-практикант (6 курс ВГМУ)",
                Department = "Терапевтическое отделение",
                Category = "Студент",
                EmployeeNumber = "СТ-2021-089",
                Phone = "+375 (33) 642-19-05",
                Email = "e.morozova@vokb.by",
                CreatedAt = DateTime.UtcNow
            };
            student.PasswordHash = hasher.HashPassword(student, "Stud#3917Mor");

            db.Users.AddRange(admin, doctor, student);
            await db.SaveChangesAsync();
        }

        // 3. All 6 core ТЗ forms (tailored to УЗ «ВОКБ» samples + СТБ 6.38-2016) + 5 official УСОРД 2025 forms
        if (!await db.FormTemplates.AnyAsync())
        {
            var adminId = (await db.Users.FirstOrDefaultAsync(u => u.Role == "Admin"))?.Id;
            db.FormTemplates.AddRange(BuildDefaultTemplates(adminId));
            await db.SaveChangesAsync();
        }
    }

    private static List<FormTemplate> BuildDefaultTemplates(int? adminId)
    {
        var opts = TemplatesController.JsonOpts;
        var now = DateTime.UtcNow;

        return new List<FormTemplate>
        {
            // 1. Заявление на отпуск (ОКУД 0224260003, УСОРД стр. 165-166 + реальные образцы УЗ «ВОКБ» стр. 2-3)
            new FormTemplate
            {
                Code = "VACATION",
                NumberPrefix = "ОТП",
                NextSequenceNumber = 1,
                Title = "Заявление на отпуск",
                Category = "Кадровые",
                Description = "Унифицированная форма УСОРД (ОКУД 0224260003) и бланки УЗ «ВОКБ»: трудовой, часть отпуска, социальный отпуск и выплата на оздоровление.",
                Icon = "Palmtree",
                OkudCode = "0224260003",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 1,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Параметры отпуска", "Выплата и согласование" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "vacation_type",
                        Label = "Вид отпуска",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new()
                        {
                            "трудовой отпуск",
                            "часть трудового отпуска",
                            "оставшуюся часть трудового отпуска",
                            "социальный отпуск без сохранения заработной платы",
                            "учебный отпуск",
                            "отпуск по уходу за ребёнком до достижения им возраста 3 лет"
                        }
                    },
                    new()
                    {
                        Key = "vacation_reason",
                        Label = "Основание / уточнение",
                        Type = "dependent_select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        ParentFieldKey = "vacation_type",
                        DependentOptions = new()
                        {
                            ["трудовой отпуск"] = new() { "по утверждённому графику трудовых отпусков", "с переносом срока по согласованию с нанимателем" },
                            ["часть трудового отпуска"] = new() { "по утверждённому графику трудовых отпусков", "с разделением трудового отпуска на части" },
                            ["оставшуюся часть трудового отпуска"] = new() { "по утверждённому графику трудовых отпусков", "по согласованию с руководителем подразделения" },
                            ["социальный отпуск без сохранения заработной платы"] = new() { "по семейно-бытовым причинам", "в связи с регистрацией брака", "в связи с рождением ребёнка", "по уважительным причинам (ст. 190 ТК РБ)" },
                            ["учебный отпуск"] = new() { "для сдачи экзаменационной сессии", "для подготовки и защиты дипломной работы" },
                            ["отпуск по уходу за ребёнком до достижения им возраста 3 лет"] = new() { "в соответствии со ст. 185 ТК РБ" }
                        }
                    },
                    new()
                    {
                        Key = "work_year",
                        Label = "Рабочий год (при наличии)",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = false,
                        Placeholder = "Например: за 2025 год",
                        HelpText = "Как в образце УЗ «ВОКБ»: «за 2025 год» (оставьте пустым для социального отпуска)."
                    },
                    new()
                    {
                        Key = "days_count",
                        Label = "Количество календарных дней",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "Например: 19",
                        RegexPreset = "digits",
                        RegexPattern = @"^[1-9]\d{0,2}$",
                        ValidationMessage = "Укажите количество календарных дней числом (от 1 до 365)."
                    },
                    new()
                    {
                        Key = "start_date",
                        Label = "Начальная дата отпуска",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "end_date",
                        Label = "Дата окончания отпуска (опционально)",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = false,
                        DateNotBeforeField = "start_date"
                    },
                    new()
                    {
                        Key = "health_payment",
                        Label = "Прошу также выплатить единовременную выплату на оздоровление",
                        Type = "checkbox",
                        CheckboxMode = "single",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        CheckboxCheckedText = " и выплатить единовременную выплату на оздоровление"
                    },
                    new()
                    {
                        Key = "payout_method",
                        Label = "Способ выплаты среднего заработка",
                        Type = "radio",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        Options = new() { "перечислением на банковскую карту", "через кассу учреждения", "без сохранения заработной платы" }
                    },
                    new()
                    {
                        Key = "contact_phone",
                        Label = "Контактный телефон",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (29) 123-45-67",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Введите телефон в формате +375 (29) 123-45-67 или +375 (212) 61-62-10."
                    },
                    new()
                    {
                        Key = "schedule_agreed",
                        Label = "Сроки отпуска предварительно согласованы с руководителем подразделения",
                        Type = "checkbox",
                        CheckboxMode = "single",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        CheckboxCheckedText = "Сроки отпуска согласованы с руководителем подразделения.",
                        ValidationMessage = "Необходимо подтвердить согласование сроков отпуска."
                    },
                    new()
                    {
                        Key = "auto_doc_number",
                        Label = "Регистрационный индекс",
                        Type = "auto",
                        AutoSource = "doc_number",
                        Step = 2,
                        Width = "half"
                    },
                    new()
                    {
                        Key = "auto_created_date",
                        Label = "Дата заявления",
                        Type = "auto",
                        AutoSource = "created_date",
                        Step = 2,
                        Width = "half"
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Прошу предоставить мне {{vacation_type}}{{#if work_year}} {{work_year}}{{/if}} на {{days_count}} календарных дней с {{start_date}}{{#if end_date}} по {{end_date}}{{/if}} ({{vacation_reason}}){{health_payment}}.\n" +
                    "Порядок расчёта: {{payout_method}}. Контактный телефон: {{contact_phone}}.",
                FooterTemplate =
                    "{{user_position}} ||  || {{user_short_name}}\n\n" +
                    "Согласовано\n" +
                    "Руководитель подразделения ||  || ___________________",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 2. Заявление на справку (СТБ 6.38-2016)
            new FormTemplate
            {
                Code = "CERTIFICATE",
                NumberPrefix = "СПР",
                NextSequenceNumber = 1,
                Title = "Заявление на справку",
                Category = "Справки",
                Description = "Заказ кадровых, бухгалтерских (о доходах) и учебных справок для сотрудников и студентов-практикантов УЗ «ВОКБ».",
                Icon = "FileBadge",
                OkudCode = "0220260001",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 2,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Выбор справки", "Способ получения и идентификация" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "cert_category",
                        Label = "Категория справки",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new() { "Кадровая справка", "Бухгалтерская справка", "Учебная справка (студенты / интерны)" }
                    },
                    new()
                    {
                        Key = "cert_type",
                        Label = "Вид справки",
                        Type = "dependent_select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        ParentFieldKey = "cert_category",
                        DependentOptions = new()
                        {
                            ["Кадровая справка"] = new() { "о месте работы, службы и занимаемой должности", "о периоде работы в учреждении", "о нахождении в отпуске по уходу за ребёнком", "заверенная копия трудовой книжки" },
                            ["Бухгалтерская справка"] = new() { "о размере заработной платы за 6 месяцев", "о размере заработной платы за 12 месяцев", "о доходах для предоставления в банк", "о размере назначенного пособия" },
                            ["Учебная справка (студенты / интерны)"] = new() { "о прохождении производственной практики", "о прохождении интернатуры", "характеристика по итогам практики" }
                        }
                    },
                    new()
                    {
                        Key = "destination",
                        Label = "Для предоставления (место требования)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "Например: по месту требования / в ОАО «АСБ Беларусбанк» / в деканат ВГМУ"
                    },
                    new()
                    {
                        Key = "copies_count",
                        Label = "Количество экземпляров",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        DefaultValue = "1",
                        Placeholder = "1",
                        RegexPreset = "digits",
                        RegexPattern = @"^[1-9]$",
                        ValidationMessage = "Укажите количество экземпляров от 1 до 9."
                    },
                    new()
                    {
                        Key = "needed_date",
                        Label = "Желаемая дата готовности",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "delivery_method",
                        Label = "Способ получения",
                        Type = "radio",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        Options = new() { "лично в отделе кадров / бухгалтерии", "скан-копией на электронную почту (оригинал заберу лично)" }
                    },
                    new()
                    {
                        Key = "passport_data",
                        Label = "Серия и номер паспорта",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "BM1234567",
                        HelpText = "2 буквы и 7 цифр (например, BM1234567).",
                        RegexPreset = "passport",
                        RegexPattern = PassportRegex,
                        ValidationMessage = "Формат паспорта: 2 буквы и 7 цифр (например, BM1234567)."
                    },
                    new()
                    {
                        Key = "contact_phone",
                        Label = "Контактный телефон",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (29) 123-45-67",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Введите телефон в формате +375 (29) 123-45-67 или +375 (212) 61-62-10."
                    },
                    new()
                    {
                        Key = "delivery_email",
                        Label = "E-mail для уведомления",
                        Type = "text",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        Placeholder = "name@vokb.by",
                        RegexPreset = "email",
                        RegexPattern = EmailRegex,
                        ValidationMessage = "Введите корректный адрес электронной почты."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "О выдаче справки",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Прошу выдать мне справку ({{cert_category}} — {{cert_type}}) в количестве {{copies_count}} экз. для предоставления: {{destination}}.\n" +
                    "Желаемая дата получения: {{needed_date}}. Способ получения: {{delivery_method}}.\n" +
                    "Паспортные данные заявителя: {{passport_data}}. Контактный телефон: {{contact_phone}}{{#if delivery_email}}, e-mail: {{delivery_email}}{{/if}}.",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 3. Заявление (докладная) на материальную помощь (реальный образец УЗ «ВОКБ» стр. 1 + СТБ 6.38-2016)
            new FormTemplate
            {
                Code = "MAT_HELP",
                NumberPrefix = "МП",
                NextSequenceNumber = 1,
                Title = "Заявление на материальную помощь",
                Category = "Финансовые",
                Description = "Обращение за единовременной материальной помощью по образцу УЗ «ВОКБ» с приложением подтверждающих документов.",
                Icon = "HeartHandshake",
                OkudCode = "0220260002",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 3,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Основание обращения", "Документы и контакты" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "help_category",
                        Label = "Категория основания",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new() { "Оздоровление и лечение", "Семейные обстоятельства", "Трудная жизненная ситуация", "Повышение квалификации" }
                    },
                    new()
                    {
                        Key = "help_reason",
                        Label = "Конкретное основание",
                        Type = "dependent_select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        ParentFieldKey = "help_category",
                        DependentOptions = new()
                        {
                            ["Оздоровление и лечение"] = new() { "необходимостью оздоровления к трудовому отпуску", "дорогостоящим лечением и приобретением медикаментов", "санаторно-курортным лечением" },
                            ["Семейные обстоятельства"] = new() { "регистрацией брака", "рождением ребёнка", "подготовкой детей к учебному году" },
                            ["Трудная жизненная ситуация"] = new() { "утратой близкого родственника", "ущербом имуществу вследствие ЧС", "тяжёлым материальным положением семьи" },
                            ["Повышение квалификации"] = new() { "оплатой курсов повышения квалификации", "участием в профильной конференции" }
                        }
                    },
                    new()
                    {
                        Key = "reason_details",
                        Label = "Подробное обоснование",
                        Type = "textarea",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        MinLength = 12,
                        Placeholder = "Опишите обстоятельства обращения за материальной помощью..."
                    },
                    new()
                    {
                        Key = "attached_docs",
                        Label = "Прилагаемые подтверждающие документы",
                        Type = "checkbox",
                        CheckboxMode = "multiple",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        Options = new()
                        {
                            "Копия свидетельства о браке / рождении ребёнка",
                            "Медицинские справки / рецепты / чеки об оплате лечения",
                            "Копия свидетельства о смерти родственника",
                            "Иные подтверждающие документы"
                        }
                    },
                    new()
                    {
                        Key = "payout_method",
                        Label = "Способ перечисления средств",
                        Type = "radio",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        Options = new() { "на зарплатную банковскую карту", "через кассу учреждения" }
                    },
                    new()
                    {
                        Key = "passport_data",
                        Label = "Серия и номер паспорта",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "BM1234567",
                        RegexPreset = "passport",
                        RegexPattern = PassportRegex,
                        ValidationMessage = "Укажите серию и номер паспорта (2 буквы и 7 цифр, например BM1234567)."
                    },
                    new()
                    {
                        Key = "contact_phone",
                        Label = "Контактный телефон",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (29) 123-45-67",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Введите телефон в формате +375 (29) 123-45-67 или +375 (212) 61-62-10."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "Об оказании материальной помощи",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Прошу оказать мне материальную помощь в связи с {{help_reason}}.\n" +
                    "{{reason_details}}\n" +
                    "Денежные средства прошу выплатить {{payout_method}}. Паспорт: {{passport_data}}, тел.: {{contact_phone}}.\n" +
                    "{{#if attached_docs}}\nПриложение: {{attached_docs}}.{{/if}}",
                FooterTemplate =
                    "{{user_position}} ||  || {{user_short_name}}\n\n" +
                    "Согласовано\n" +
                    "Профсоюзный комитет {{org_name}} ||  || ___________________",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 4. Исходящее письмо (Двуязычный бланк госорганизации РБ — Указ № 357 + УСОРД стр. 142-146)
            new FormTemplate
            {
                Code = "OUTGOING_LETTER",
                NumberPrefix = "ИСХ",
                NextSequenceNumber = 1,
                Title = "Исходящее письмо",
                Category = "Делопроизводство",
                Description = "Официальное письмо на двуязычном государственном бланке УЗ «ВОКБ» (бел./рус.) по Указу № 357 и СТБ 6.38-2016 с отметкой об исполнителе.",
                Icon = "Mail",
                OkudCode = "0223240001",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_letterhead",
                IsPublished = true,
                SortOrder = 4,
                UseLetterhead = true,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Адресат и заголовок", "Текст письма и исполнитель" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "recipient_org",
                        Label = "Организация-адресат",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "Главное управление по здравоохранению Витебского облисполкома"
                    },
                    new()
                    {
                        Key = "recipient_person",
                        Label = "Должность и Фамилия И.О. получателя (в дат. падеже)",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "Начальнику управления Вишневецкому М.Л."
                    },
                    new()
                    {
                        Key = "recipient_address",
                        Label = "Почтовый адрес / E-mail адресата",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "210010, г. Витебск, ул. Гоголя, 6"
                    },
                    new()
                    {
                        Key = "letter_subject",
                        Label = "Заголовок к тексту (начинается с «О ...» / «Об ...»)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "О предоставлении сведений по информатизации"
                    },
                    new()
                    {
                        Key = "urgency",
                        Label = "Срочность",
                        Type = "radio",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Options = new() { "Обычное", "Срочное", "Весьма срочное" }
                    },
                    new()
                    {
                        Key = "letter_body",
                        Label = "Основной текст письма",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        MinLength = 20,
                        Placeholder = "В соответствии с запросом направляем Вам..."
                    },
                    new()
                    {
                        Key = "attachments_info",
                        Label = "Приложение (название, кол-во листов и экз.)",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        Placeholder = "сводная ведомость на 2 л. в 1 экз."
                    },
                    new()
                    {
                        Key = "executor_phone",
                        Label = "Телефон исполнителя (для отметки внизу слева)",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (212) 61-62-10",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Укажите корректный телефон исполнителя."
                    },
                    new()
                    {
                        Key = "executor_email",
                        Label = "E-mail исполнителя",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "asup@vokb.by",
                        RegexPreset = "email",
                        RegexPattern = EmailRegex,
                        ValidationMessage = "Укажите корректный E-mail."
                    }
                }, opts),
                LeftHeaderTemplate = "{{created_date}}  № {{doc_number}}\nНа № ____________ ад ____________",
                HeaderTemplate = "{{recipient_org}}\n{{recipient_person}}\n{{recipient_address}}",
                TitleTemplate = "{{letter_subject}}",
                SubtitleTemplate = null,
                BodyTemplate =
                    "{{letter_body}}\n" +
                    "{{#if attachments_info}}\nПриложение: {{attachments_info}}{{/if}}",
                FooterTemplate =
                    "Главный врач ||  || {{org_head_signature}}\n\n" +
                    "Исп.: {{user_surname}} {{executor_phone}} ({{executor_email}})",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 5. Служебная записка (реальный образец УЗ «ВОКБ» стр. 1 + СТБ 6.38-2016)
            new FormTemplate
            {
                Code = "SERVICE_MEMO",
                NumberPrefix = "СЗ",
                NextSequenceNumber = 1,
                Title = "Служебная записка",
                Category = "Делопроизводство",
                Description = "Внутренняя служебная записка УЗ «ВОКБ» (СТБ 6.38-2016) для взаимодействия между отделениями, АСУП и руководством.",
                Icon = "FileText",
                OkudCode = "0220230001",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 5,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Адресат и тема", "Содержание и предложения" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "target_direction",
                        Label = "Кому направляется",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new() { "Руководство УЗ «ВОКБ»", "Отдел АСУП и ИТ", "Медицинская часть", "Административно-хозяйственная часть", "Бухгалтерия и финансы" }
                    },
                    new()
                    {
                        Key = "target_official",
                        Label = "Должностное лицо (адресат)",
                        Type = "dependent_select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        ParentFieldKey = "target_direction",
                        DependentOptions = new()
                        {
                            ["Руководство УЗ «ВОКБ»"] = new() { "Главному врачу УЗ «Витебская областная клиническая больница» Матусевичу Е.А." },
                            ["Отдел АСУП и ИТ"] = new() { "Начальнику отдела АСУП УЗ «ВОКБ» Шавровой А.А." },
                            ["Медицинская часть"] = new() { "Заместителю главного врача по медицинской части УЗ «ВОКБ»", "Заместителю главного врача по хирургической помощи УЗ «ВОКБ»", "Главной медицинской сестре УЗ «ВОКБ»" },
                            ["Административно-хозяйственная часть"] = new() { "Заместителю главного врача по АХЧ УЗ «ВОКБ»", "Начальнику отдела материально-технического снабжения УЗ «ВОКБ»" },
                            ["Бухгалтерия и финансы"] = new() { "Главному бухгалтеру УЗ «ВОКБ»", "Начальнику планово-экономического отдела УЗ «ВОКБ»" }
                        }
                    },
                    new()
                    {
                        Key = "memo_topic",
                        Label = "Заголовок к тексту (О чём)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "О подключении автоматизированного рабочего места в каб. 214"
                    },
                    new()
                    {
                        Key = "priority",
                        Label = "Приоритет",
                        Type = "radio",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new() { "Плановый", "Высокий", "Срочный" }
                    },
                    new()
                    {
                        Key = "due_date",
                        Label = "Желаемый срок исполнения",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "memo_body",
                        Label = "Суть вопроса и обоснование",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        MinLength = 12,
                        Placeholder = "Изложите обстоятельства вопроса..."
                    },
                    new()
                    {
                        Key = "memo_request",
                        Label = "Предлагаемые меры / просьба",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        Placeholder = "Прошу принять меры и выполнить..."
                    },
                    new()
                    {
                        Key = "contact_phone",
                        Label = "Контактный телефон",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (212) 61-62-10",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Укажите корректный телефон."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nСЛУЖЕБНАЯ ЗАПИСКА\n{{created_date}}  № {{doc_number}}\n{{org_city}}",
                HeaderTemplate = "{{target_official}}",
                TitleTemplate = "{{memo_topic}}",
                SubtitleTemplate = null,
                BodyTemplate =
                    "{{memo_body}}\n" +
                    "{{memo_request}}\n" +
                    "Приоритет: {{priority}}. Срок исполнения: {{due_date}}. Контактный телефон: {{contact_phone}}.",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 6. Докладная записка (реальные образцы УЗ «ВОКБ» стр. 1-3 + УСОРД стр. 204-206)
            new FormTemplate
            {
                Code = "REPORT_MEMO",
                NumberPrefix = "ДЗ",
                NextSequenceNumber = 1,
                Title = "Докладная записка",
                Category = "Делопроизводство",
                Description = "Докладная записка на имя главного врача (по образцам УЗ «ВОКБ»: принятие мер, социальный отпуск на 1 день, отлучение на несколько часов, инцидент).",
                Icon = "ClipboardList",
                OkudCode = "0226230003",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 6,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Тип и дата события", "Изложение и виза" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "report_category",
                        Label = "Тематика докладной записки",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new()
                        {
                            "Освобождение от работы / социальный отпуск",
                            "Оборудование и ИТ-системы",
                            "Лечебно-диагностический процесс",
                            "Трудовая дисциплина и охрана труда"
                        }
                    },
                    new()
                    {
                        Key = "report_subtype",
                        Label = "Конкретный повод (по образцам УЗ «ВОКБ»)",
                        Type = "dependent_select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        ParentFieldKey = "report_category",
                        DependentOptions = new()
                        {
                            ["Освобождение от работы / социальный отпуск"] = new()
                            {
                                "О предоставлении социального отпуска без сохранения заработной платы",
                                "Об освобождении от работы на несколько часов по семейным обстоятельствам"
                            },
                            ["Оборудование и ИТ-системы"] = new()
                            {
                                "О неисправности медицинского оборудования",
                                "О сбое компьютерной техники или сети",
                                "О необходимости модернизации программного обеспечения"
                            },
                            ["Лечебно-диагностический процесс"] = new()
                            {
                                "Об организационных вопросах работы отделения",
                                "О потребности в расходных материалах и медикаментах"
                            },
                            ["Трудовая дисциплина и охрана труда"] = new()
                            {
                                "О нарушении трудовой дисциплины",
                                "О нарушении требований охраны труда / санитарного режима"
                            }
                        }
                    },
                    new()
                    {
                        Key = "event_date",
                        Label = "Дата события / запрашиваемого отсутствия",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "location_or_duration",
                        Label = "Место (кабинет/отделение) или длительность (например: на 2 часа / на 1 день)",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "Например: на 2 часа / Главный корпус, каб. 312"
                    },
                    new()
                    {
                        Key = "facts_description",
                        Label = "Основной текст докладной записки",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        MinLength = 15,
                        Placeholder = "Например: Прошу Вас отпустить меня с работы ... / Довожу до Вашего сведения..."
                    },
                    new()
                    {
                        Key = "proposed_measures",
                        Label = "Выводы / просьба / предлагаемые меры (опционально)",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        Placeholder = "Прошу принять меры..."
                    },
                    new()
                    {
                        Key = "include_no_objection",
                        Label = "Добавить блок визы «Не возражаю» для руководителя подразделения",
                        Type = "checkbox",
                        CheckboxMode = "single",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        DefaultValue = "true",
                        CheckboxCheckedText = "Не возражаю"
                    },
                    new()
                    {
                        Key = "contact_phone",
                        Label = "Контактный телефон",
                        Type = "text",
                        Step = 2,
                        Width = "half",
                        Required = true,
                        Placeholder = "+375 (29) 123-45-67",
                        RegexPreset = "phone",
                        RegexPattern = PhoneRegex,
                        ValidationMessage = "Укажите корректный телефон."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nДОКЛАДНАЯ ЗАПИСКА\n{{created_date}}  № {{doc_number}}\n{{org_city}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "{{report_subtype}}",
                SubtitleTemplate = null,
                BodyTemplate =
                    "{{facts_description}} (дата: {{event_date}}, {{location_or_duration}}).\n" +
                    "{{#if proposed_measures}}{{proposed_measures}}\n{{/if}}" +
                    "Контактный телефон: {{contact_phone}}.",
                FooterTemplate =
                    "{{user_position}} ||  || {{user_short_name}}\n\n" +
                    "{{#if include_no_objection}}Не возражаю\nРуководитель подразделения ||  || ___________________{{/if}}",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 7. Заявление о переводе на другую работу (УСОРД 2025, ОКУД 0222260002, стр. 99-100)
            new FormTemplate
            {
                Code = "TRANSFER",
                NumberPrefix = "ПЕР",
                NextSequenceNumber = 1,
                Title = "Заявление о переводе на другую работу",
                Category = "Кадровые",
                Description = "Унифицированная форма УСОРД 2025 (ОКУД 0222260002, ст. 30 ТК РБ) для выражения письменного согласия на перевод.",
                Icon = "FileText",
                OkudCode = "0222260002",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 7,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Параметры перевода" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "new_position",
                        Label = "Новая должность служащего (профессия рабочего) и категория",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "Например: должность врача-хирурга высшей квалификационной категории"
                    },
                    new()
                    {
                        Key = "new_department",
                        Label = "Новое структурное подразделение",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "Хирургическое отделение №2"
                    },
                    new()
                    {
                        Key = "transfer_date",
                        Label = "Дата перевода",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "transfer_reason",
                        Label = "Причина перевода",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "производственной необходимостью / семейными обстоятельствами"
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Прошу перевести меня на {{new_position}} ({{new_department}}) {{transfer_date}} в связи с {{transfer_reason}}.",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 8. Заявление о продлении / заключении нового контракта (УСОРД 2025, ОКУД 0222260004, стр. 113-117)
            new FormTemplate
            {
                Code = "CONTRACT_EXTEND",
                NumberPrefix = "КОНТ",
                NextSequenceNumber = 1,
                Title = "Заявление о продлении / заключении контракта",
                Category = "Кадровые",
                Description = "Унифицированная форма УСОРД 2025 (ОКУД 0222260004 / 0222260003, ст. 261-3 ТК РБ) о продлении или заключении нового трудового контракта.",
                Icon = "FileBadge",
                OkudCode = "0222260004",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 8,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Действующий контракт и срок" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "action_type",
                        Label = "Вид обращения",
                        Type = "radio",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Options = new() { "продлить со мной трудовой контракт", "заключить со мной новый трудовой контракт" }
                    },
                    new()
                    {
                        Key = "contract_date",
                        Label = "Дата действующего контракта",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "contract_num",
                        Label = "Номер действующего контракта",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "Например: 97"
                    },
                    new()
                    {
                        Key = "new_term",
                        Label = "Срок продления / нового контракта",
                        Type = "select",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Options = new() { "один год", "два года", "три года", "пять лет", "шесть месяцев" }
                    },
                    new()
                    {
                        Key = "period_from",
                        Label = "Дата начала нового срока",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "period_to",
                        Label = "Дата окончания нового срока",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        DateNotBeforeField = "period_from"
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "",
                SubtitleTemplate = null,
                BodyTemplate =
                    "В связи с истечением срока трудового контракта от {{contract_date}} № {{contract_num}} прошу {{action_type}} на {{new_term}} с {{period_from}} по {{period_to}}.",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 9. Заявление об увольнении с работы (УСОРД 2025, ОКУД 0223260001, стр. 140-141)
            new FormTemplate
            {
                Code = "DISMISSAL",
                NumberPrefix = "УВОЛ",
                NextSequenceNumber = 1,
                Title = "Заявление об увольнении с работы",
                Category = "Кадровые",
                Description = "Унифицированная форма УСОРД 2025 (ОКУД 0223260001, ст. 35, 40, 41 ТК РБ) с соблюдением требования о дате последнего рабочего дня без предлога «с».",
                Icon = "FileText",
                OkudCode = "0223260001",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 9,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Дата и основание увольнения" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "dismissal_date",
                        Label = "Дата увольнения (последний рабочий день)",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        HelpText = "По УСОРД (стр. 141) перед датой увольнения предлог «с» не ставится."
                    },
                    new()
                    {
                        Key = "dismissal_basis",
                        Label = "Основание увольнения (ч. 2 ст. 35 ТК РБ)",
                        Type = "select",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Options = new()
                        {
                            "по соглашению сторон",
                            "в связи с истечением срока действия контракта",
                            "по собственному желанию",
                            "в порядке перевода к другому нанимателю"
                        }
                    },
                    new()
                    {
                        Key = "dismissal_reason",
                        Label = "Причина увольнения (при необходимости, ст. 40-41 ТК РБ)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = false,
                        Placeholder = "Например: в связи с выходом на пенсию / изменением места жительства"
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Прошу уволить меня с работы {{dismissal_date}} {{dismissal_basis}}{{#if dismissal_reason}} ({{dismissal_reason}}){{/if}}.",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 10. Объяснительная записка (УСОРД 2025, ОКУД 0226230004, стр. 207-208)
            new FormTemplate
            {
                Code = "EXPLANATION",
                NumberPrefix = "ОБЗ",
                NextSequenceNumber = 1,
                Title = "Объяснительная записка",
                Category = "Делопроизводство",
                Description = "Унифицированная форма УСОРД 2025 (ОКУД 0226230004, ст. 199 ТК РБ) для письменного объяснения обстоятельств события.",
                Icon = "ClipboardList",
                OkudCode = "0226230004",
                RetentionPeriod = "3 года (п. 679 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 10,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Событие и объяснение причин" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "subject_title",
                        Label = "Заголовок к тексту (О причинах ...)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "О причинах опоздания на рабочее место"
                    },
                    new()
                    {
                        Key = "incident_date",
                        Label = "Дата происшествия / события",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "incident_kind",
                        Label = "Суть события / нарушения",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "опоздал(а) на работу на 25 минут"
                    },
                    new()
                    {
                        Key = "explanation_body",
                        Label = "Обстоятельства и причины",
                        Type = "textarea",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        MinLength = 20,
                        Placeholder = "Подробно изложите причины и обстоятельства произошедшего..."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nОБЪЯСНИТЕЛЬНАЯ ЗАПИСКА\n{{created_date}}  № {{doc_number}}\n{{org_city}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "{{subject_title}}",
                SubtitleTemplate = null,
                BodyTemplate =
                    "Я, {{user_full_name}}, {{user_position}}, {{incident_date}} {{incident_kind}}.\n" +
                    "{{explanation_body}}",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            },

            // 11. Докладная записка о командировании (УСОРД 2025, ОКУД 0227230001, стр. 222-223)
            new FormTemplate
            {
                Code = "BUSINESS_TRIP",
                NumberPrefix = "КОМ",
                NextSequenceNumber = 1,
                Title = "Докладная записка о командировании",
                Category = "Делопроизводство",
                Description = "Унифицированная форма УСОРД 2025 (ОКУД 0227230001, ст. 93 ТК РБ) для направления работника в служебную командировку.",
                Icon = "Mail",
                OkudCode = "0227230001",
                RetentionPeriod = "3 года после налоговой проверки (п. 697 Перечня-2022)",
                LayoutStyle = "stb_angular",
                IsPublished = true,
                SortOrder = 11,
                UseLetterhead = false,
                StepTitlesJson = JsonSerializer.Serialize(new[] { "Командируемый и маршрут", "Цель и финансирование" }, opts),
                FieldsJson = JsonSerializer.Serialize(new List<TemplateFieldDefinition>
                {
                    new()
                    {
                        Key = "employee_info",
                        Label = "ФИО, должность и подразделение командируемого (в вин. падеже)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "врача-хирурга хирургического отделения №1 Иванова Алексея Петровича"
                    },
                    new()
                    {
                        Key = "destination_place",
                        Label = "Место командировки (город, организация)",
                        Type = "text",
                        Step = 1,
                        Width = "full",
                        Required = true,
                        Placeholder = "в г. Минск (РНПЦ «Кардиология»)"
                    },
                    new()
                    {
                        Key = "trip_days",
                        Label = "Срок командировки (дней)",
                        Type = "text",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        Placeholder = "3",
                        RegexPreset = "digits",
                        RegexPattern = @"^[1-9]\d{0,2}$",
                        ValidationMessage = "Укажите число дней командировки."
                    },
                    new()
                    {
                        Key = "trip_from",
                        Label = "Дата начала командировки",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true
                    },
                    new()
                    {
                        Key = "trip_to",
                        Label = "Дата окончания командировки",
                        Type = "date",
                        Step = 1,
                        Width = "half",
                        Required = true,
                        DateNotBeforeField = "trip_from"
                    },
                    new()
                    {
                        Key = "trip_basis",
                        Label = "Обоснование необходимости и цель командировки",
                        Type = "textarea",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        MinLength = 15,
                        Placeholder = "Для участия в республиканском научно-практическом семинаре и обмена опытом..."
                    },
                    new()
                    {
                        Key = "funding_source",
                        Label = "Источник финансирования расходов",
                        Type = "radio",
                        Step = 2,
                        Width = "full",
                        Required = true,
                        Options = new() { "средств УЗ «ВОКБ»", "средств принимающей стороны", "бюджетных средств" }
                    },
                    new()
                    {
                        Key = "attachments",
                        Label = "Приложения (например: Задание на командировку на 1 л. в 1 экз.)",
                        Type = "text",
                        Step = 2,
                        Width = "full",
                        Required = false,
                        Placeholder = "Задание на служебную командировку на 1 л. в 1 экз."
                    }
                }, opts),
                LeftHeaderTemplate = "{{user_department}}\n\nДОКЛАДНАЯ ЗАПИСКА\n{{created_date}}  № {{doc_number}}\n{{org_city}}",
                HeaderTemplate = "{{org_head_title}}\n{{org_head_name}}",
                TitleTemplate = "О командировании",
                SubtitleTemplate = null,
                BodyTemplate =
                    "{{trip_basis}}\n" +
                    "Прошу командировать {{employee_info}} {{destination_place}} на {{trip_days}} дней с {{trip_from}} по {{trip_to}}.\n" +
                    "Оплата командировочных расходов за счет {{funding_source}}.\n" +
                    "{{#if attachments}}\nПриложение: {{attachments}}{{/if}}",
                FooterTemplate = "{{user_position}} ||  || {{user_short_name}}\n\nВизы",
                CreatedByUserId = adminId,
                CreatedAt = now,
                UpdatedAt = now
            }
        };
    }
}
