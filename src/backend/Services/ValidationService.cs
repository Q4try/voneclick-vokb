using System.Text.RegularExpressions;
using VOneClick.Api.Models;

namespace VOneClick.Api.Services;

public class ValidationService
{
    public Dictionary<string, string> ValidateValues(
        List<TemplateFieldDefinition> fields,
        Dictionary<string, string?> values)
    {
        var errors = new Dictionary<string, string>();

        foreach (var field in fields)
        {
            if (field.Type == "auto")
                continue;

            values.TryGetValue(field.Key, out var rawVal);
            var val = rawVal?.Trim() ?? string.Empty;

            if (field.Type == "checkbox")
            {
                if (field.CheckboxMode == "multiple")
                {
                    if (field.Required && string.IsNullOrWhiteSpace(val))
                        errors[field.Key] = $"Выберите хотя бы один вариант в поле «{field.Label}».";
                }
                else
                {
                    var isChecked = val.Equals("true", StringComparison.OrdinalIgnoreCase) || val == "1" || val == "Да";
                    if (field.Required && !isChecked)
                        errors[field.Key] = field.ValidationMessage ?? $"Необходимо отметить поле «{field.Label}».";
                }
                continue;
            }

            if (field.Required && string.IsNullOrWhiteSpace(val))
            {
                errors[field.Key] = $"Поле «{field.Label}» обязательно для заполнения.";
                continue;
            }

            if (string.IsNullOrWhiteSpace(val))
                continue;

            if (field.MinLength.HasValue && val.Length < field.MinLength.Value)
            {
                errors[field.Key] = $"Минимальная длина поля «{field.Label}» — {field.MinLength.Value} симв.";
                continue;
            }

            if (field.MaxLength.HasValue && val.Length > field.MaxLength.Value)
            {
                errors[field.Key] = $"Максимальная длина поля «{field.Label}» — {field.MaxLength.Value} симв.";
                continue;
            }

            if (field.Type == "date")
            {
                if (!DateOnly.TryParse(val, out var parsedDate))
                {
                    errors[field.Key] = $"Укажите корректную дату в поле «{field.Label}».";
                    continue;
                }

                if (!string.IsNullOrWhiteSpace(field.DateNotBeforeField)
                    && values.TryGetValue(field.DateNotBeforeField, out var refRaw)
                    && DateOnly.TryParse(refRaw, out var refDate)
                    && parsedDate < refDate)
                {
                    var refField = fields.FirstOrDefault(f => f.Key == field.DateNotBeforeField);
                    var refLabel = refField?.Label ?? field.DateNotBeforeField;
                    errors[field.Key] = $"Дата в поле «{field.Label}» не может быть раньше поля «{refLabel}».";
                    continue;
                }
            }

            if (field.Type == "select" || field.Type == "radio")
            {
                if (field.Options != null && field.Options.Count > 0 && !field.Options.Contains(val))
                {
                    errors[field.Key] = $"Выбрано недопустимое значение для поля «{field.Label}».";
                    continue;
                }
            }

            if (field.Type == "dependent_select" && !string.IsNullOrWhiteSpace(field.ParentFieldKey))
            {
                values.TryGetValue(field.ParentFieldKey, out var parentVal);
                parentVal = parentVal?.Trim() ?? string.Empty;
                if (field.DependentOptions != null
                    && field.DependentOptions.TryGetValue(parentVal, out var allowed)
                    && allowed.Count > 0
                    && !allowed.Contains(val))
                {
                    errors[field.Key] = $"Выбранное значение не соответствует выбранной категории.";
                    continue;
                }
            }

            if (!string.IsNullOrWhiteSpace(field.RegexPattern))
            {
                try
                {
                    var regex = new Regex(field.RegexPattern, RegexOptions.None, TimeSpan.FromMilliseconds(250));
                    if (!regex.IsMatch(val))
                    {
                        errors[field.Key] = string.IsNullOrWhiteSpace(field.ValidationMessage)
                            ? $"Поле «{field.Label}» не соответствует требуемому формату."
                            : field.ValidationMessage;
                    }
                }
                catch (ArgumentException)
                {
                    // Ignore malformed regex saved by mistake, don't crash submission
                }
                catch (RegexMatchTimeoutException)
                {
                    errors[field.Key] = $"Превышено время проверки формата поля «{field.Label}».";
                }
            }
        }

        return errors;
    }
}
