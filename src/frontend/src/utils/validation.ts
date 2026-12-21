import type { StatementStatus, TemplateFieldDefinition, UserDto, PublicOrgSettings } from '../types';

export const REGEX_PRESETS: Record<
  string,
  { label: string; pattern: string; message: string; example: string }
> = {
  none: {
    label: 'Без шаблона (любой текст)',
    pattern: '',
    message: '',
    example: '',
  },
  phone: {
    label: 'Телефон (РБ: мобильный и городской +375 / 80)',
    pattern: '^(\\+375|80)\\s?\\(?((25|29|33|44|17)\\)?\\s?\\d{3}[-\\s]?\\d{2}[-\\s]?\\d{2}|(212|222|232|152|162)\\)?\\s?\\d{2}[-\\s]?\\d{2}[-\\s]?\\d{2})$',
    message: 'Введите номер телефона в формате +375 (29) 123-45-67 или +375 (212) 61-62-10.',
    example: '+375 (29) 512-34-56',
  },
  email: {
    label: 'Электронная почта (Email)',
    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
    message: 'Введите корректный адрес электронной почты (например, user@vokb.by).',
    example: 'a.ivanov@vokb.by',
  },
  passport: {
    label: 'Паспортные данные (серия и номер)',
    pattern: '^[A-ZА-Я]{2}\\s?\\d{7}$',
    message: 'Введите серию и номер паспорта: 2 буквы и 7 цифр (например, BM1234567).',
    example: 'BM1234567',
  },
  digits: {
    label: 'Только целое положительное число',
    pattern: '^[1-9]\\d*$',
    message: 'Допускается только целое положительное число.',
    example: '14',
  },
  custom: {
    label: 'Своё регулярное выражение (Regex)',
    pattern: '',
    message: 'Значение не соответствует требуемому формату.',
    example: '',
  },
};

export const AUTO_SOURCE_OPTIONS = [
  { value: 'user_full_name', label: 'ФИО пользователя' },
  { value: 'user_full_name_genitive', label: 'ФИО пользователя (род. падеж)' },
  { value: 'user_position', label: 'Должность пользователя' },
  { value: 'user_department', label: 'Подразделение пользователя' },
  { value: 'user_category', label: 'Категория (Сотрудник / Студент)' },
  { value: 'user_employee_number', label: 'Табельный / студенческий номер' },
  { value: 'user_phone', label: 'Телефон из профиля' },
  { value: 'user_email', label: 'Email из профиля' },
  { value: 'doc_number', label: 'Регистрационный номер (автоинкремент)' },
  { value: 'created_date', label: 'Дата создания документа' },
  { value: 'org_name', label: 'Краткое название учреждения' },
  { value: 'org_full_name', label: 'Полное название учреждения' },
  { value: 'org_head_title', label: 'Должность руководителя учреждения' },
  { value: 'org_head_name', label: 'ФИО руководителя учреждения (дат. падеж)' },
  { value: 'org_head_signature', label: 'Расшифровка подписи руководителя (И.О.Фамилия)' },
  { value: 'org_city', label: 'Населённый пункт (г. Витебск)' },
  { value: 'user_short_name', label: 'Инициалы и фамилия пользователя (И.О.Фамилия)' },
];

export function resolveAutoFieldValue(
  autoSource: string | null | undefined,
  user: UserDto | null,
  org: PublicOrgSettings,
  numberPrefix = 'ДОК',
  nextSeq = 1
): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  switch (autoSource) {
    case 'user_full_name':
      return user?.fullName ?? '';
    case 'user_full_name_genitive':
      return user?.fullNameGenitive || user?.fullName || '';
    case 'user_position':
      return user?.position ?? '';
    case 'user_department':
      return user?.department ?? '';
    case 'user_category':
      return user?.category ?? '';
    case 'user_employee_number':
      return user?.employeeNumber ?? '—';
    case 'user_phone':
      return user?.phone ?? '';
    case 'user_email':
      return user?.email ?? '';
    case 'doc_number':
      return `${numberPrefix}-${yyyy}-${String(nextSeq).padStart(4, '0')}`;
    case 'created_date':
      return `${dd}.${mm}.${yyyy}`;
    case 'org_name':
      return org.shortName;
    case 'org_full_name':
      return org.fullName;
    case 'org_head_title':
      return org.headTitle;
    case 'org_head_name':
      return org.headName;
    case 'org_head_signature':
      return org.headSignatureName || org.headName;
    case 'org_city':
      return org.city || 'г. Витебск';
    case 'user_short_name': {
      const parts = (user?.fullName ?? '').trim().split(/\s+/);
      if (parts.length >= 3) return `${parts[1][0]}.${parts[2][0]}.${parts[0]}`;
      if (parts.length === 2) return `${parts[1][0]}.${parts[0]}`;
      return user?.fullName ?? '';
    }
    default:
      return '';
  }
}

export function validateField(
  field: TemplateFieldDefinition,
  values: Record<string, string | null>,
  allFields: TemplateFieldDefinition[]
): string | null {
  if (field.type === 'auto') return null;

  const raw = values[field.key];
  const val = (raw ?? '').trim();

  if (field.type === 'checkbox') {
    if (field.checkboxMode === 'multiple') {
      if (field.required && !val) {
        return `Выберите хотя бы один вариант в поле «${field.label}».`;
      }
      return null;
    }
    const isChecked = val.toLowerCase() === 'true' || val === '1' || val === 'Да';
    if (field.required && !isChecked) {
      return field.validationMessage || `Необходимо отметить «${field.label}».`;
    }
    return null;
  }

  if (field.required && !val) {
    return `Поле «${field.label}» обязательно для заполнения.`;
  }

  if (!val) return null;

  if (field.minLength && val.length < field.minLength) {
    return `Минимальная длина — ${field.minLength} симв. (сейчас ${val.length}).`;
  }

  if (field.maxLength && val.length > field.maxLength) {
    return `Максимальная длина — ${field.maxLength} симв.`;
  }

  if (field.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return 'Выберите корректную дату.';
    }
    if (field.dateNotBeforeField) {
      const refVal = (values[field.dateNotBeforeField] ?? '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(refVal) && val < refVal) {
        const refField = allFields.find((f) => f.key === field.dateNotBeforeField);
        return `Дата не может быть раньше поля «${refField?.label ?? field.dateNotBeforeField}».`;
      }
    }
  }

  if (field.type === 'dependent_select' && field.parentFieldKey) {
    const parentVal = (values[field.parentFieldKey] ?? '').trim();
    const allowed = field.dependentOptions?.[parentVal] ?? [];
    if (allowed.length > 0 && !allowed.includes(val)) {
      return 'Выберите вариант из актуального списка.';
    }
  }

  if (field.regexPattern) {
    try {
      const re = new RegExp(field.regexPattern);
      if (!re.test(val)) {
        return field.validationMessage || 'Значение не соответствует требуемому формату.';
      }
    } catch {
      // ignore invalid regex
    }
  }

  return null;
}

export function validateFields(
  fields: TemplateFieldDefinition[],
  values: Record<string, string | null>,
  allFields: TemplateFieldDefinition[] = fields
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const err = validateField(field, values, allFields);
    if (err) errors[field.key] = err;
  }
  return errors;
}

export function formatDateTimeRu(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const STATEMENT_STATUS_META: Record<
  StatementStatus,
  { label: string; className: string }
> = {
  Submitted: {
    label: 'Отправлено',
    className: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  InReview: {
    label: 'На рассмотрении',
    className: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  Approved: {
    label: 'Одобрено',
    className: 'bg-emerald-100 text-emerald-950 border-emerald-300',
  },
  Rejected: {
    label: 'Отклонено',
    className: 'bg-red-100 text-red-950 border-red-300',
  },
};
