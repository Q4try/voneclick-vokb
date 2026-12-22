import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Cpu,
  FileText,
  GitBranch,
  List,
  Plus,
  Save,
  Settings2,
  Sliders,
  Trash2,
  Type,
  AlignLeft,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import type { DocumentLayoutStyle, FieldType, SaveFormTemplateRequest, TemplateFieldDefinition } from '../types';
import { AUTO_SOURCE_OPTIONS, REGEX_PRESETS } from '../utils/validation';

const FIELD_PALETTE: { type: FieldType; label: string; icon: React.ReactNode; desc: string }[] = [
  { type: 'text', label: 'Текстовое поле', icon: <Type className="w-4 h-4" />, desc: 'Строка с regex-валидацией' },
  { type: 'textarea', label: 'Многострочный текст', icon: <AlignLeft className="w-4 h-4" />, desc: 'Абзацы, обоснование' },
  { type: 'date', label: 'Дата (календарь)', icon: <Calendar className="w-4 h-4" />, desc: 'Выбор даты + сравнение' },
  { type: 'select', label: 'Выпадающий список', icon: <List className="w-4 h-4" />, desc: 'Выбор из перечня' },
  { type: 'dependent_select', label: 'Зависимый список', icon: <GitBranch className="w-4 h-4" />, desc: 'Зависит от другого поля' },
  { type: 'radio', label: 'Радиокнопки', icon: <CircleDot className="w-4 h-4" />, desc: 'Один вариант из списка' },
  { type: 'checkbox', label: 'Чекбокс / группа', icon: <CheckSquare className="w-4 h-4" />, desc: 'Подтверждение или флажки' },
  { type: 'auto', label: 'Автоматическое поле', icon: <Cpu className="w-4 h-4" />, desc: 'ФИО, должность, дата, №' },
];

const SYSTEM_TOKENS = [
  { key: 'user_department', label: 'Подразделение' },
  { key: 'user_position', label: 'Должность заявителя' },
  { key: 'user_full_name', label: 'ФИО заявителя' },
  { key: 'user_short_name', label: 'И.О.Фамилия (СТБ 6.38)' },
  { key: 'user_surname', label: 'Фамилия (для исп.)' },
  { key: 'org_head_title', label: 'Адресат (должность)' },
  { key: 'org_head_name', label: 'Адресат (Фамилия И.О.)' },
  { key: 'org_head_signature', label: 'Подпись руководителя' },
  { key: 'org_name', label: 'УЗ «ВОКБ»' },
  { key: 'org_city', label: 'Город (г. Витебск)' },
  { key: 'doc_number', label: 'Автономер документа' },
  { key: 'created_date', label: 'Дата создания' },
];

const EMPTY_TEMPLATE: SaveFormTemplateRequest = {
  code: 'NEW_FORM',
  numberPrefix: 'ДОК',
  title: 'Новое заявление',
  category: 'Кадровые',
  description: 'Унифицированная форма заявления по СТБ 6.38-2016',
  icon: 'FileText',
  okudCode: '',
  retentionPeriod: '3 года (п. 679 Перечня-2022)',
  layoutStyle: 'stb_angular',
  isPublished: true,
  sortOrder: 15,
  useLetterhead: false,
  stepTitles: ['Основные сведения'],
  fields: [
    {
      key: 'reason_text',
      label: 'Суть обращения',
      type: 'textarea',
      step: 1,
      width: 'full',
      required: true,
      placeholder: 'Опишите суть заявления...',
    },
    {
      key: 'contact_phone',
      label: 'Контактный телефон',
      type: 'text',
      step: 1,
      width: 'half',
      required: true,
      placeholder: '+375 (29) 123-45-67',
      regexPreset: 'phone',
      regexPattern: REGEX_PRESETS.phone.pattern,
      validationMessage: REGEX_PRESETS.phone.message,
    },
  ],
  leftHeaderTemplate: '{{user_department}}\n\nЗАЯВЛЕНИЕ\n{{created_date}}  № {{doc_number}}',
  headerTemplate: '{{org_head_title}}\n{{org_head_name}}',
  titleTemplate: '',
  subtitleTemplate: null,
  bodyTemplate: 'Прошу рассмотреть моё обращение: {{reason_text}}\nКонтактный телефон: {{contact_phone}}.',
  footerTemplate: '{{user_position}} ||  || {{user_short_name}}\n\nВизы',
};

type ActiveSection =
  | 'leftHeaderTemplate'
  | 'headerTemplate'
  | 'titleTemplate'
  | 'subtitleTemplate'
  | 'bodyTemplate'
  | 'footerTemplate';

export const TemplateBuilderPage: React.FC = () => {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const { user, org, showToast } = useApp();

  const [tab, setTab] = useState<'meta' | 'fields' | 'layout'>('fields');
  const [form, setForm] = useState<SaveFormTemplateRequest>(EMPTY_TEMPLATE);
  const [selectedFieldIdx, setSelectedFieldIdx] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [regexTestInput, setRegexTestInput] = useState('');

  const [activeSection, setActiveSection] = useState<ActiveSection>('bodyTemplate');
  const sectionRefs = useRef<Record<ActiveSection, HTMLTextAreaElement | HTMLInputElement | null>>({
    leftHeaderTemplate: null,
    headerTemplate: null,
    titleTemplate: null,
    subtitleTemplate: null,
    bodyTemplate: null,
    footerTemplate: null,
  });

  useEffect(() => {
    if (isNew) return;
    api
      .getTemplate(Number(id))
      .then((t) => {
        setForm({
          code: t.code,
          numberPrefix: t.numberPrefix,
          title: t.title,
          category: t.category,
          description: t.description,
          icon: t.icon,
          okudCode: t.okudCode ?? '',
          retentionPeriod: t.retentionPeriod ?? '',
          layoutStyle: t.layoutStyle ?? 'stb_angular',
          isPublished: t.isPublished,
          sortOrder: t.sortOrder,
          useLetterhead: t.useLetterhead,
          stepTitles: t.stepTitles.length > 0 ? t.stepTitles : ['Основные сведения'],
          fields: t.fields,
          leftHeaderTemplate: t.leftHeaderTemplate ?? '',
          headerTemplate: t.headerTemplate,
          titleTemplate: t.titleTemplate,
          subtitleTemplate: t.subtitleTemplate ?? '',
          bodyTemplate: t.bodyTemplate,
          footerTemplate: t.footerTemplate,
        });
        setSelectedFieldIdx(0);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Шаблон не найден', 'error');
        navigate('/admin/templates');
      })
      .finally(() => setLoading(false));
  }, [id, isNew, navigate, showToast]);

  const selectedField = form.fields[selectedFieldIdx] ?? null;

  const updateField = (idx: number, patch: Partial<TemplateFieldDefinition>) => {
    setForm((prev) => {
      const next = [...prev.fields];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, fields: next };
    });
  };

  const addField = (type: FieldType) => {
    const idx = form.fields.length + 1;
    const base: TemplateFieldDefinition = {
      key: `field_${type}_${idx}`,
      label: FIELD_PALETTE.find((p) => p.type === type)?.label ?? 'Новое поле',
      type,
      step: 1,
      width: type === 'textarea' || type === 'radio' || type === 'checkbox' ? 'full' : 'half',
      required: type !== 'auto',
      placeholder: '',
    };

    if (type === 'select' || type === 'radio') {
      base.options = ['Вариант 1', 'Вариант 2'];
    } else if (type === 'dependent_select') {
      const firstSelect = form.fields.find((f) => f.type === 'select');
      base.parentFieldKey = firstSelect?.key ?? '';
      const dep: Record<string, string[]> = {};
      (firstSelect?.options ?? []).forEach((opt) => {
        dep[opt] = ['Подвариант 1', 'Подвариант 2'];
      });
      base.dependentOptions = dep;
    } else if (type === 'checkbox') {
      base.checkboxMode = 'single';
      base.checkboxCheckedText = 'Подтверждено заявителем.';
    } else if (type === 'auto') {
      base.autoSource = 'doc_number';
      base.required = false;
    }

    setForm((prev) => ({ ...prev, fields: [...prev.fields, base] }));
    setSelectedFieldIdx(form.fields.length);
  };

  const removeField = (idx: number) => {
    setForm((prev) => ({ ...prev, fields: prev.fields.filter((_, i) => i !== idx) }));
    setSelectedFieldIdx((prev) => Math.max(0, Math.min(prev, form.fields.length - 2)));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= form.fields.length) return;
    setForm((prev) => {
      const copy = [...prev.fields];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, fields: copy };
    });
    setSelectedFieldIdx(target);
  };

  const insertTokenAtCursor = (tokenKey: string) => {
    const token = `{{${tokenKey}}}`;
    const el = sectionRefs.current[activeSection];
    const currentText = (form[activeSection] ?? '') as string;

    if (el) {
      const start = el.selectionStart ?? currentText.length;
      const end = el.selectionEnd ?? currentText.length;
      const next = currentText.slice(0, start) + token + currentText.slice(end);
      setForm((prev) => ({ ...prev, [activeSection]: next }));
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      }, 0);
    } else {
      setForm((prev) => ({ ...prev, [activeSection]: currentText + token }));
    }
  };

  // Live A4 document preview matching СТБ 6.38-2016 / УСОРД 2025 / УЗ «ВОКБ»
  const livePreview = useMemo(() => {
    const sampleVars: Record<string, string> = {
      org_head_title: org.headTitle,
      org_head_name: org.headName,
      org_head_signature: org.headSignatureName,
      org_name: org.shortName,
      org_full_name: org.fullName,
      org_city: org.city,
      user_full_name: user?.fullName ?? 'Шаврова Анна Александровна',
      user_full_name_genitive: user?.fullNameGenitive || user?.fullName || 'Шавровой Анны Александровны',
      user_short_name: 'А.А.Шаврова',
      user_surname: 'Шаврова',
      user_position: user?.position ?? 'Начальник отдела АСУП',
      user_department: user?.department ?? 'Отдел автоматизированных систем управления производством',
      user_phone: user?.phone ?? '+375 (212) 61-62-10',
      user_email: user?.email ?? 'asup@vokb.by',
      doc_number: `${form.numberPrefix}-${new Date().getFullYear()}-0001`,
      created_date: new Date().toLocaleDateString('ru-RU'),
    };

    for (const f of form.fields) {
      if (f.type === 'auto' && f.autoSource && sampleVars[f.autoSource]) {
        sampleVars[f.key] = sampleVars[f.autoSource];
      } else if (f.type === 'date') {
        sampleVars[f.key] = new Date().toLocaleDateString('ru-RU');
      } else if ((f.type === 'select' || f.type === 'radio') && f.options?.[0]) {
        sampleVars[f.key] = f.options[0];
      } else if (f.type === 'checkbox') {
        sampleVars[f.key] = f.checkboxCheckedText || f.options?.[0] || 'Да';
      } else {
        sampleVars[f.key] = f.placeholder || `[${f.label}]`;
      }
    }

    const renderText = (tpl?: string | null) => {
      if (!tpl) return '';
      let s = tpl.replace(/\{\{#if\s+([a-zA-Z0-9_]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, k, inner) =>
        sampleVars[k] ? inner : ''
      );
      s = s.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => sampleVars[k] ?? `{{${k}}}`);
      return s;
    };

    return {
      leftHeader: renderText(form.leftHeaderTemplate),
      header: renderText(form.headerTemplate),
      title: renderText(form.titleTemplate),
      subtitle: renderText(form.subtitleTemplate),
      body: renderText(form.bodyTemplate),
      footer: renderText(form.footerTemplate),
    };
  }, [form, org, user]);

  const regexTestResult = useMemo(() => {
    if (!selectedField?.regexPattern) return null;
    try {
      const re = new RegExp(selectedField.regexPattern);
      if (!regexTestInput) return { validRegex: true, matched: null };
      return { validRegex: true, matched: re.test(regexTestInput) };
    } catch (e) {
      return { validRegex: false, error: e instanceof Error ? e.message : 'Ошибка синтаксиса' };
    }
  }, [selectedField?.regexPattern, regexTestInput]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: SaveFormTemplateRequest = {
        ...form,
        useLetterhead: form.layoutStyle === 'stb_letterhead' || form.useLetterhead,
      };
      if (isNew) {
        await api.createTemplate(payload);
        showToast('Новый шаблон заявления успешно создан!', 'success');
      } else {
        await api.updateTemplate(Number(id), payload);
        showToast('Изменения шаблона сохранены!', 'success');
      }
      navigate('/admin/templates');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка сохранения шаблона', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-slate-600 font-semibold">Загрузка конструктора...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 lg:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/admin/templates')}
            className="p-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Назад к списку шаблонов"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-slate-950 truncate">
              {isNew ? 'Новый шаблон заявления' : `Конструктор: ${form.title}`}
            </h1>
            <p className="text-xs text-slate-600">
              Код: <span className="font-mono font-bold">{form.code}</span>
              {form.okudCode ? ` · ОКУД ${form.okudCode}` : ''} · Полей: {form.fields.length} · СТБ 6.38-2016
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold btn-brand shadow-sm disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Сохранение...' : 'Сохранить шаблон'}
        </button>
      </div>

      {/* Builder Mode Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs w-fit" role="tablist">
        {[
          { id: 'meta' as const, label: '1. Параметры, ОКУД и шаги', icon: <Settings2 className="w-4 h-4" /> },
          { id: 'fields' as const, label: `2. Поля и валидация (${form.fields.length})`, icon: <Sliders className="w-4 h-4" /> },
          { id: 'layout' as const, label: '3. Визуальный редактор A4 (СТБ 6.38)', icon: <FileText className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              tab === t.id ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: META & STEPS */}
      {tab === 'meta' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-2">
              Основные реквизиты и стандарт оформления
            </h2>
            <div>
              <label htmlFor="tpl-title" className="block text-xs font-bold text-slate-700 mb-1">
                Название заявления *
              </label>
              <input
                id="tpl-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-code" className="block text-xs font-bold text-slate-700 mb-1">
                  Системный код *
                </label>
                <input
                  id="tpl-code"
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="tpl-prefix" className="block text-xs font-bold text-slate-700 mb-1">
                  Префикс автономера *
                </label>
                <input
                  id="tpl-prefix"
                  type="text"
                  value={form.numberPrefix}
                  onChange={(e) => setForm({ ...form, numberPrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-okud" className="block text-xs font-bold text-slate-700 mb-1">
                  Код по ОКУД (ОКРБ 010-2023)
                </label>
                <input
                  id="tpl-okud"
                  type="text"
                  value={form.okudCode ?? ''}
                  onChange={(e) => setForm({ ...form, okudCode: e.target.value })}
                  placeholder="Например: 0224260003"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="tpl-ret" className="block text-xs font-bold text-slate-700 mb-1">
                  Срок хранения (Перечень-2022)
                </label>
                <input
                  id="tpl-ret"
                  type="text"
                  value={form.retentionPeriod ?? ''}
                  onChange={(e) => setForm({ ...form, retentionPeriod: e.target.value })}
                  placeholder="3 года (п. 679 Перечня-2022)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tpl-layout" className="block text-xs font-bold text-slate-700 mb-1">
                Формуляр макета документа (СТБ 6.38-2016)
              </label>
              <select
                id="tpl-layout"
                value={form.layoutStyle}
                onChange={(e) => {
                  const val = e.target.value as DocumentLayoutStyle;
                  setForm({ ...form, layoutStyle: val, useLetterhead: val === 'stb_letterhead' });
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="stb_angular">Угловой бланк СТБ 6.38-2016 / УЗ «ВОКБ» (заявления, докладные, служебные)</option>
                <option value="stb_letterhead">Двуязычный бланк госорганизации РБ (исходящее письмо, Указ № 357)</option>
                <option value="centered">Классический с заголовком по центру</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-cat" className="block text-xs font-bold text-slate-700 mb-1">
                  Категория *
                </label>
                <select
                  id="tpl-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Кадровые">Кадровые</option>
                  <option value="Справки">Справки</option>
                  <option value="Финансовые">Финансовые</option>
                  <option value="Делопроизводство">Делопроизводство</option>
                  <option value="Учебные">Учебные</option>
                  <option value="Общие">Общие</option>
                </select>
              </div>
              <div>
                <label htmlFor="tpl-icon" className="block text-xs font-bold text-slate-700 mb-1">
                  Иконка карточки
                </label>
                <select
                  id="tpl-icon"
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="FileText">Документ</option>
                  <option value="Palmtree">Отпуск</option>
                  <option value="FileBadge">Справка / Контракт</option>
                  <option value="HeartHandshake">Материальная помощь</option>
                  <option value="Mail">Письмо / Командировка</option>
                  <option value="ClipboardList">Докладная / Объяснительная</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tpl-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Описание для пользователей
              </label>
              <textarea
                id="tpl-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="w-4 h-4 accent-[#0B4F8A]"
              />
              Опубликован (виден заявителям)
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-base font-bold text-slate-950">Шаги пошагового мастера</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, stepTitles: [...form.stepTitles, `Шаг ${form.stepTitles.length + 1}`] })
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Добавить шаг
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Шаг «Данные заявителя» и шаг «Предпросмотр PDF» добавляются автоматически.
            </p>
            <div className="space-y-2.5">
              {form.stepTitles.map((st, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <input
                    type="text"
                    value={st}
                    onChange={(e) => {
                      const copy = [...form.stepTitles];
                      copy[i] = e.target.value;
                      setForm({ ...form, stepTitles: copy });
                    }}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  {form.stepTitles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, stepTitles: form.stepTitles.filter((_, idx) => idx !== i) })}
                      className="p-2 rounded-xl text-red-700 hover:bg-red-50 cursor-pointer"
                      aria-label="Удалить шаг"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FIELDS & VALIDATION BUILDER */}
      {tab === 'fields' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Добавить поле в форму
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {FIELD_PALETTE.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addField(item.type)}
                    className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-brand hover:bg-brand-soft/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <span className="text-brand">{item.icon}</span>
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                Поля формы ({form.fields.length})
              </h2>
              {form.fields.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">Добавьте первое поле из палитры выше.</p>
              ) : (
                <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
                  {form.fields.map((f, idx) => (
                    <div
                      key={`${f.key}-${idx}`}
                      onClick={() => setSelectedFieldIdx(idx)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedFieldIdx === idx
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {f.label} {f.required && <span className="text-red-700">*</span>}
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-2 mt-0.5">
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {`{{${f.key}}}`}
                          </span>
                          <span>{f.type}</span>
                          <span>· Шаг {f.step}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => moveField(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer" aria-label="Вверх">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => moveField(idx, 1)} disabled={idx === form.fields.length - 1} className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer" aria-label="Вниз">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => removeField(idx)} className="p-1 rounded text-red-700 hover:bg-red-100 cursor-pointer" aria-label="Удалить">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="xl:col-span-7">
            {selectedField ? (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h2 className="text-base font-bold text-slate-950">
                    Настройка поля: <span className="text-brand">{selectedField.label}</span>
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                    Тип: {selectedField.type}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Подпись поля *</label>
                    <input
                      type="text"
                      value={selectedField.label}
                      onChange={(e) => updateField(selectedFieldIdx, { label: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Системный ключ *</label>
                    <input
                      type="text"
                      value={selectedField.key}
                      onChange={(e) =>
                        updateField(selectedFieldIdx, { key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Шаг мастера</label>
                    <select
                      value={selectedField.step}
                      onChange={(e) => updateField(selectedFieldIdx, { step: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {form.stepTitles.map((t, i) => (
                        <option key={i} value={i + 1}>
                          Шаг {i + 1}: {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ширина</label>
                    <select
                      value={selectedField.width}
                      onChange={(e) => updateField(selectedFieldIdx, { width: e.target.value as 'full' | 'half' })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="half">Половина строки (50%)</option>
                      <option value="full">Вся ширина (100%)</option>
                    </select>
                  </div>
                </div>

                {selectedField.type !== 'auto' && (
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedField.required}
                      onChange={(e) => updateField(selectedFieldIdx, { required: e.target.checked })}
                      className="w-4 h-4 accent-[#0B4F8A]"
                    />
                    Обязательное поле
                  </label>
                )}

                {selectedField.type === 'auto' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Источник автоданных</label>
                    <select
                      value={selectedField.autoSource ?? 'doc_number'}
                      onChange={(e) => updateField(selectedFieldIdx, { autoSource: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {AUTO_SOURCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(selectedField.type === 'text' || selectedField.type === 'textarea') && (
                  <div className="space-y-3.5 pt-2 border-t border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Подсказка (Placeholder)</label>
                        <input
                          type="text"
                          value={selectedField.placeholder ?? ''}
                          onChange={(e) => updateField(selectedFieldIdx, { placeholder: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Пояснение под полем</label>
                        <input
                          type="text"
                          value={selectedField.helpText ?? ''}
                          onChange={(e) => updateField(selectedFieldIdx, { helpText: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-brand">
                        Валидация регулярным выражением (Regex)
                      </div>
                      <select
                        value={selectedField.regexPreset ?? 'none'}
                        onChange={(e) => {
                          const k = e.target.value;
                          const preset = REGEX_PRESETS[k];
                          if (k === 'custom') updateField(selectedFieldIdx, { regexPreset: 'custom' });
                          else
                            updateField(selectedFieldIdx, {
                              regexPreset: k,
                              regexPattern: preset?.pattern ?? '',
                              validationMessage: preset?.message ?? '',
                            });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {Object.entries(REGEX_PRESETS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={selectedField.regexPattern ?? ''}
                        onChange={(e) =>
                          updateField(selectedFieldIdx, {
                            regexPattern: e.target.value,
                            regexPreset: e.target.value ? 'custom' : 'none',
                          })
                        }
                        placeholder="Regex pattern..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono bg-white"
                      />

                      <input
                        type="text"
                        value={selectedField.validationMessage ?? ''}
                        onChange={(e) => updateField(selectedFieldIdx, { validationMessage: e.target.value })}
                        placeholder="Сообщение об ошибке..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      />

                      {selectedField.regexPattern && (
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                          <input
                            type="text"
                            value={regexTestInput}
                            onChange={(e) => setRegexTestInput(e.target.value)}
                            placeholder="Проверить Regex на примере..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
                          />
                          {regexTestResult && !regexTestResult.validRegex && (
                            <span className="text-xs font-bold text-red-700 flex items-center gap-1">
                              <AlertCircle className="w-4 h-4" /> Ошибка
                            </span>
                          )}
                          {regexTestResult?.validRegex && regexTestResult.matched === true && (
                            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Совпадает
                            </span>
                          )}
                          {regexTestResult?.validRegex && regexTestResult.matched === false && (
                            <span className="text-xs font-bold text-red-700 flex items-center gap-1">
                              <AlertCircle className="w-4 h-4" /> Не подходит
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {selectedField.type === 'date' && (
                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Дата не раньше поля</label>
                    <select
                      value={selectedField.dateNotBeforeField ?? ''}
                      onChange={(e) => updateField(selectedFieldIdx, { dateNotBeforeField: e.target.value || null })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Без ограничения</option>
                      {form.fields
                        .filter((f) => f.type === 'date' && f.key !== selectedField.key)
                        .map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label} ({f.key})
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {(selectedField.type === 'select' || selectedField.type === 'radio') && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">Варианты выбора (по одному на строку)</label>
                    <textarea
                      rows={5}
                      value={(selectedField.options ?? []).join('\n')}
                      onChange={(e) =>
                        updateField(selectedFieldIdx, {
                          options: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {selectedField.type === 'dependent_select' && (() => {
                  const parentCandidates = form.fields.filter((f) => f.type === 'select' && f.key !== selectedField.key);
                  const parentField = parentCandidates.find((f) => f.key === selectedField.parentFieldKey);
                  const depMap = selectedField.dependentOptions ?? {};
                  return (
                    <div className="pt-2 border-t border-slate-200 space-y-3">
                      <select
                        value={selectedField.parentFieldKey ?? ''}
                        onChange={(e) => updateField(selectedFieldIdx, { parentFieldKey: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="">— Выберите родительский список —</option>
                        {parentCandidates.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label} ({p.key})
                          </option>
                        ))}
                      </select>

                      {parentField && (parentField.options ?? []).map((pOpt) => (
                        <div key={pOpt} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-xs font-bold text-brand mb-1">Если выбрано «{pOpt}»:</div>
                          <textarea
                            rows={3}
                            value={(depMap[pOpt] ?? []).join('\n')}
                            onChange={(e) =>
                              updateField(selectedFieldIdx, {
                                dependentOptions: {
                                  ...depMap,
                                  [pOpt]: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                                },
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {selectedField.type === 'checkbox' && (
                  <div className="pt-2 border-t border-slate-200 space-y-3">
                    <select
                      value={selectedField.checkboxMode ?? 'single'}
                      onChange={(e) => updateField(selectedFieldIdx, { checkboxMode: e.target.value as 'single' | 'multiple' })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="single">Одиночный флажок</option>
                      <option value="multiple">Группа чекбоксов</option>
                    </select>
                    {selectedField.checkboxMode === 'multiple' ? (
                      <textarea
                        rows={4}
                        value={(selectedField.options ?? []).join('\n')}
                        onChange={(e) =>
                          updateField(selectedFieldIdx, {
                            options: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    ) : (
                      <input
                        type="text"
                        value={selectedField.checkboxCheckedText ?? ''}
                        onChange={(e) => updateField(selectedFieldIdx, { checkboxCheckedText: e.target.value })}
                        placeholder="Текст при отмеченном флажке"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
                Выберите поле слева.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: VISUAL A4 TEMPLATE EDITOR (СТБ 6.38-2016 / УСОРД 2025) */}
      {tab === 'layout' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-brand flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Вставка полей в активный блок
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  Клик вставит {`{{поле}}`}
                </span>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1.5">Поля текущей формы:</div>
                <div className="flex flex-wrap gap-1.5">
                  {form.fields.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => insertTokenAtCursor(f.key)}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-200/70 border border-sky-200 cursor-pointer"
                    >
                      + {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1.5">Автоматические реквизиты СТБ 6.38-2016:</div>
                <div className="flex flex-wrap gap-1.5">
                  {SYSTEM_TOKENS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => insertTokenAtCursor(t.key)}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200 cursor-pointer"
                    >
                      + {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3.5">
              {form.layoutStyle !== 'centered' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1. Левый верхний блок (подразделение, вид документа, дата/№, г. Витебск)
                  </label>
                  <textarea
                    ref={(el) => { sectionRefs.current.leftHeaderTemplate = el; }}
                    rows={4}
                    value={form.leftHeaderTemplate}
                    onFocus={() => setActiveSection('leftHeaderTemplate')}
                    onChange={(e) => setForm({ ...form, leftHeaderTemplate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                      activeSection === 'leftHeaderTemplate' ? 'border-brand ring-2 ring-sky-100' : 'border-slate-300'
                    }`}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2. Правый верхний блок (Адресат — Главному врачу УЗ «ВОКБ» Матусевичу Е.А.)
                </label>
                <textarea
                  ref={(el) => { sectionRefs.current.headerTemplate = el; }}
                  rows={3}
                  value={form.headerTemplate}
                  onFocus={() => setActiveSection('headerTemplate')}
                  onChange={(e) => setForm({ ...form, headerTemplate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                    activeSection === 'headerTemplate' ? 'border-brand ring-2 ring-sky-100' : 'border-slate-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  3. Заголовок к тексту (слева по СТБ 6.38, например «О командировании» — пусто для заявлений без заголовка)
                </label>
                <input
                  ref={(el) => { sectionRefs.current.titleTemplate = el; }}
                  type="text"
                  value={form.titleTemplate}
                  onFocus={() => setActiveSection('titleTemplate')}
                  onChange={(e) => setForm({ ...form, titleTemplate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                    activeSection === 'titleTemplate' ? 'border-brand ring-2 ring-sky-100' : 'border-slate-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  4. Основной текст (поддерживаются условные блоки {`{{#if ключ}}...{{/if}}`})
                </label>
                <textarea
                  ref={(el) => { sectionRefs.current.bodyTemplate = el; }}
                  rows={6}
                  value={form.bodyTemplate}
                  onFocus={() => setActiveSection('bodyTemplate')}
                  onChange={(e) => setForm({ ...form, bodyTemplate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                    activeSection === 'bodyTemplate' ? 'border-brand ring-2 ring-sky-100' : 'border-slate-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  5. Подпись (3 колонки через «||»: Должность ||  || И.О.Фамилия), визы и «Исп.: ...»
                </label>
                <textarea
                  ref={(el) => { sectionRefs.current.footerTemplate = el; }}
                  rows={4}
                  value={form.footerTemplate}
                  onFocus={() => setActiveSection('footerTemplate')}
                  onChange={(e) => setForm({ ...form, footerTemplate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                    activeSection === 'footerTemplate' ? 'border-brand ring-2 ring-sky-100' : 'border-slate-300'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Right: Live A4 Visual Canvas (СТБ 6.38-2016) */}
          <div className="xl:col-span-6">
            <div className="sticky top-20 space-y-2">
              <div className="text-xs font-bold text-slate-600 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
                <span>Предпросмотр A4 (СТБ 6.38-2016 · Times New Roman 14pt)</span>
                <span className="text-slate-500">Поля: Л-30мм, П-12мм, В/Н-20мм</span>
              </div>

              <div className="a4-paper rounded-xl p-7 sm:p-9 min-h-[680px] text-[13.5px] leading-[1.4] flex flex-col justify-between">
                <div>
                  {/* Bilingual State Letterhead */}
                  {form.layoutStyle === 'stb_letterhead' && (
                    <div className="pb-3 mb-4 border-b-2 border-brand">
                      <div className="grid grid-cols-2 gap-4 text-center">
                        <div>
                          <div className="text-[8.5px] font-bold uppercase">{org.ministryBe}</div>
                          <div className="text-[10px] font-bold text-brand uppercase mt-0.5">{org.fullNameBe}</div>
                          <div className="text-[8.5px] text-slate-700 mt-1">
                            {org.addressBe}<br />тэл.: {org.phone}, e-mail: {org.email}<br />УНП {org.unp}
                          </div>
                        </div>
                        <div>
                          <div className="text-[8.5px] font-bold uppercase">{org.ministryRu}</div>
                          <div className="text-[10px] font-bold text-brand uppercase mt-0.5">{org.fullName}</div>
                          <div className="text-[8.5px] text-slate-700 mt-1">
                            {org.address}<br />тел.: {org.phone}, e-mail: {org.email}<br />УНП {org.unp}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Angular 2-column Top Requisites (СТБ 6.38-2016) */}
                  {form.layoutStyle !== 'centered' ? (
                    <div className="grid grid-cols-2 gap-6 mb-5">
                      <div className="whitespace-pre-line text-left">
                        {livePreview.leftHeader}
                      </div>
                      <div className="whitespace-pre-line text-left pl-2">
                        {livePreview.header}
                      </div>
                    </div>
                  ) : (
                    <>
                      {livePreview.header && (
                        <div className="ml-[45%] whitespace-pre-line text-left mb-6">{livePreview.header}</div>
                      )}
                    </>
                  )}

                  {/* Left Subject Title (СТБ 6.38) or Centered */}
                  {livePreview.title && (
                    <div
                      className={
                        form.layoutStyle === 'centered'
                          ? 'text-center font-bold mb-4'
                          : 'text-left max-w-[60%] mb-4'
                      }
                    >
                      {livePreview.title}
                    </div>
                  )}

                  {/* Body paragraphs */}
                  <div className="space-y-2 text-justify mt-3">
                    {livePreview.body.split('\n').map((line, i) => {
                      const flush = line.startsWith('Приложение:') || line.startsWith('Основание:');
                      return (
                        <p key={i} className={!line.trim() ? 'h-2' : flush ? 'text-left mt-2' : 'indent-8'}>
                          {line}
                        </p>
                      );
                    })}
                  </div>

                  {/* 3-column Signature, Visas & Executor */}
                  {livePreview.footer && (
                    <div className="mt-9 space-y-2.5">
                      {livePreview.footer.split('\n').map((line, i) => {
                        const trimmed = line.trim();
                        if (!trimmed) return <div key={i} className="h-2" />;
                        if (trimmed.includes('||')) {
                          const parts = trimmed.split('||');
                          if (parts.length >= 3) {
                            return (
                              <div key={i} className="grid grid-cols-12 gap-2 items-baseline">
                                <span className="col-span-5">{parts[0].trim()}</span>
                                <span className="col-span-3 text-center">{parts[1].trim()}</span>
                                <span className="col-span-4 text-right">{parts[2].trim()}</span>
                              </div>
                            );
                          }
                          return (
                            <div key={i} className="flex justify-between gap-4">
                              <span>{parts[0].trim()}</span>
                              <span className="text-right">{parts[1].trim()}</span>
                            </div>
                          );
                        }
                        if (trimmed.startsWith('Исп.:')) {
                          return (
                            <div key={i} className="text-[10.5px] text-slate-700 pt-2">
                              {trimmed}
                            </div>
                          );
                        }
                        if (trimmed === 'Визы') {
                          return (
                            <div key={i} className="italic pt-2">
                              Визы
                            </div>
                          );
                        }
                        return <div key={i}>{trimmed}</div>;
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-2.5 border-t border-slate-200 text-center text-[9.5px] text-slate-500 font-sans">
                  {org.documentFooterNote}
                  {form.okudCode ? ` · ОКУД ${form.okudCode}` : ''} · Рег. №: {form.numberPrefix}-{new Date().getFullYear()}-0001
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
