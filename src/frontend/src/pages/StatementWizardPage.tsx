import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Lock,
  Printer,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { api, ApiError, triggerBlobDownload } from '../api/client';
import { useApp } from '../context/AppContext';
import type { FormTemplateDto, StatementDto, TemplateFieldDefinition } from '../types';
import { resolveAutoFieldValue, validateField, validateFields } from '../utils/validation';
import { ProfileRequestModal } from '../components/ProfileRequestModal';
import { TemplateIcon } from './DashboardPage';

export const StatementWizardPage: React.FC = () => {
  const { templateId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, org, showToast } = useApp();

  const prefillState = location.state as { prefillValues?: Record<string, string | null> } | null;

  const [allTemplates, setAllTemplates] = useState<FormTemplateDto[]>([]);
  const [template, setTemplate] = useState<FormTemplateDto | null>(null);
  const [loading, setLoading] = useState(true);

  // Wizard steps:
  // 0 = Автозаполнение профиля (read-only) + проверка
  // 1 .. stepTitles.length = Динамические шаги шаблона
  // stepTitles.length + 1 = Предварительный просмотр PDF и отправка
  const [currentStep, setCurrentStep] = useState(0);
  const [values, setValues] = useState<Record<string, string | null>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Live PDF preview state
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Submission & Done state
  const [submitting, setSubmitting] = useState(false);
  const [createdStatement, setCreatedStatement] = useState<StatementDto | null>(null);
  const [finalPdfUrl, setFinalPdfUrl] = useState<string | null>(null);
  const finalIframeRef = useRef<HTMLIFrameElement>(null);

  // Load templates or selected template
  useEffect(() => {
    setLoading(true);
    setCreatedStatement(null);
    setCurrentStep(0);
    setTouched({});
    if (previewPdfUrl) {
      URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(null);
    }

    if (!templateId) {
      api
        .getTemplates(false)
        .then(setAllTemplates)
        .catch(() => {})
        .finally(() => setLoading(false));
      setTemplate(null);
      return;
    }

    api
      .getTemplate(Number(templateId))
      .then((tpl) => {
        setTemplate(tpl);
        const initial: Record<string, string | null> = {};
        for (const f of tpl.fields) {
          if (f.defaultValue) initial[f.key] = f.defaultValue;
          // Conveniently prefill contact phone / email from profile if field expects phone/email
          if (!initial[f.key] && f.type === 'text') {
            if (f.regexPreset === 'phone' && user?.phone) initial[f.key] = user.phone;
            if (f.regexPreset === 'email' && user?.email && f.required) initial[f.key] = user.email;
          }
        }
        if (prefillState?.prefillValues) {
          Object.assign(initial, prefillState.prefillValues);
        }
        setValues(initial);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Шаблон не найден', 'error');
        navigate('/new');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl);
      if (finalPdfUrl) URL.revokeObjectURL(finalPdfUrl);
    };
  }, [previewPdfUrl, finalPdfUrl]);

  const wizardSteps = useMemo(() => {
    if (!template) return [];
    return [
      'Данные заявителя',
      ...(template.stepTitles.length > 0 ? template.stepTitles : ['Основные сведения']),
      'Предпросмотр PDF',
    ];
  }, [template]);

  const previewStepIndex = wizardSteps.length - 1;

  // Real-time validation across ALL fields and current step fields
  const allErrors = useMemo(() => {
    if (!template) return {};
    return validateFields(template.fields, values, template.fields);
  }, [template, values]);

  const requiredFieldsStats = useMemo(() => {
    if (!template) return { total: 0, valid: 0, percent: 100 };
    const req = template.fields.filter((f) => f.type !== 'auto' && f.required);
    if (req.length === 0) return { total: 0, valid: 0, percent: 100 };
    const valid = req.filter((f) => !allErrors[f.key]).length;
    return {
      total: req.length,
      valid,
      percent: Math.round((valid / req.length) * 100),
    };
  }, [template, allErrors]);

  const isForm100Valid = Object.keys(allErrors).length === 0;

  const currentStepFields = useMemo(() => {
    if (!template || currentStep === 0 || currentStep === previewStepIndex) return [];
    return template.fields.filter((f) => f.step === currentStep);
  }, [template, currentStep, previewStepIndex]);

  const currentStepValid = useMemo(() => {
    return currentStepFields.every((f) => !allErrors[f.key]);
  }, [currentStepFields, allErrors]);

  // Trigger real PDF preview when entering final step
  useEffect(() => {
    if (!template || currentStep !== previewStepIndex || !isForm100Valid) return;

    let active = true;
    setPreviewLoading(true);
    setPreviewError(null);

    api
      .previewStatementPdf(template.id, values)
      .then((blob) => {
        if (!active) return;
        setPreviewPdfUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
      })
      .catch((err) => {
        if (!active) return;
        setPreviewError(err instanceof Error ? err.message : 'Ошибка генерации PDF-предпросмотра');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, template?.id]);

  const handleFieldChange = (field: TemplateFieldDefinition, newVal: string) => {
    setValues((prev) => {
      const next = { ...prev, [field.key]: newVal };
      // If any dependent_select depends on this field, reset invalid child value immediately
      if (template) {
        for (const child of template.fields) {
          if (child.type === 'dependent_select' && child.parentFieldKey === field.key) {
            const allowed = child.dependentOptions?.[newVal] ?? [];
            if (!allowed.includes(next[child.key] ?? '')) {
              next[child.key] = '';
            }
          }
        }
      }
      return next;
    });
    setTouched((prev) => ({ ...prev, [field.key]: true }));
  };

  const handleMultiCheckboxToggle = (field: TemplateFieldDefinition, option: string) => {
    const current = (values[field.key] ?? '')
      .split('; ')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.includes(option);
    const next = exists ? current.filter((x) => x !== option) : [...current, option];
    handleFieldChange(field, next.join('; '));
  };

  const handleNextStep = () => {
    if (currentStep > 0 && currentStep < previewStepIndex) {
      // Mark all fields on this step touched so any missing field highlights immediately
      const newTouched = { ...touched };
      currentStepFields.forEach((f) => {
        newTouched[f.key] = true;
      });
      setTouched(newTouched);
      if (!currentStepValid) {
        showToast('Исправьте выделенные ошибки, чтобы перейти к следующему шагу.', 'error');
        return;
      }
    }
    setCurrentStep((s) => Math.min(s + 1, previewStepIndex));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitStatement = async () => {
    if (!template || !isForm100Valid) return;
    setSubmitting(true);
    try {
      const created = await api.createStatement(template.id, values);
      setCreatedStatement(created);
      showToast(`Заявление № ${created.registrationNumber} успешно сформировано!`, 'success');

      // Load final archived PDF/A right into the success view
      const blob = await api.fetchStatementPdfBlob(created.id, false);
      setFinalPdfUrl(URL.createObjectURL(blob));
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mark: Record<string, boolean> = {};
        Object.keys(err.errors).forEach((k) => (mark[k] = true));
        setTouched((prev) => ({ ...prev, ...mark }));
      }
      showToast(err instanceof Error ? err.message : 'Ошибка создания заявления', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadCreatedPdf = async () => {
    if (!createdStatement) return;
    const blob = await api.fetchStatementPdfBlob(createdStatement.id, true);
    triggerBlobDownload(blob, `${createdStatement.registrationNumber}_PDFA.pdf`);
    showToast('Архивный PDF/A скачан', 'success');
  };

  const handleDownloadCreatedDocx = async () => {
    if (!createdStatement) return;
    const blob = await api.fetchStatementDocxBlob(createdStatement.id);
    triggerBlobDownload(blob, `${createdStatement.registrationNumber}.docx`);
    showToast('Редактируемый DOCX скачан', 'success');
  };

  const handlePrintFinal = () => {
    if (finalIframeRef.current?.contentWindow) {
      finalIframeRef.current.contentWindow.focus();
      finalIframeRef.current.contentWindow.print();
    } else if (finalPdfUrl) {
      window.open(finalPdfUrl, '_blank');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-brand" />
        <span className="font-semibold">Загрузка мастера оформления...</span>
      </div>
    );
  }

  // Template Selector screen when navigating to /new without templateId
  if (!template) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950">Оформить новое заявление</h1>
          <p className="text-sm text-slate-600 mt-1">
            Выберите нужный тип документа для запуска пошагового мастера.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {allTemplates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate(`/new/${t.id}`)}
              className="text-left bg-white rounded-2xl border border-slate-200 hover:border-brand hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
                    <TemplateIcon name={t.icon} className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {t.category}
                  </span>
                </div>
                <div className="font-bold text-slate-950 text-base mb-1">{t.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.description}</p>
              </div>
              <div className="text-xs font-bold text-brand flex items-center gap-1">
                Начать оформление <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Final Success Screen after submission
  if (createdStatement) {
    return (
      <div className="space-y-5">
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 mb-1">
                <ShieldCheck className="w-4 h-4" />
                Сохранено в архиве (PDF/A-2b и DOCX)
              </div>
              <h1 className="text-xl font-extrabold text-emerald-950">
                {createdStatement.templateTitle} — № {createdStatement.registrationNumber}
              </h1>
              <p className="text-sm text-emerald-900/90 mt-0.5">
                Документ успешно зарегистрирован, добавлен в вашу историю и готов к печати.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintFinal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-emerald-400 text-emerald-950 hover:bg-emerald-100 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Печать
            </button>
            <button
              type="button"
              onClick={handleDownloadCreatedDocx}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white border border-slate-300 text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-sky-700" />
              Скачать DOCX
            </button>
            <button
              type="button"
              onClick={handleDownloadCreatedPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold btn-brand cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Скачать PDF/A
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-800">
              Сформированный архивный документ (PDF/A-2b)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/cabinet')}
                className="text-xs font-bold text-brand hover:underline cursor-pointer"
              >
                Перейти в историю →
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => navigate('/new')}
                className="text-xs font-bold text-slate-700 hover:underline cursor-pointer"
              >
                Новое заявление
              </button>
            </div>
          </div>
          <div className="h-[68vh] bg-slate-200/70">
            {finalPdfUrl ? (
              <iframe
                ref={finalIframeRef}
                src={finalPdfUrl}
                title="Готовый PDF/A документ"
                className="w-full h-full border-0"
              />
            ) : (
              <div className="h-full flex items-center justify-center text-slate-600 gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-brand" />
                Загрузка документа...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Readiness indicator */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <TemplateIcon name={template.icon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-950 break-words">{template.title}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                {template.category}
              </span>
              {template.okudCode && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-soft text-brand border border-sky-200 font-mono">
                  ОКУД {template.okudCode}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200">
                СТБ 6.38-2016
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {template.description}
              {template.retentionPeriod ? ` · Срок хранения: ${template.retentionPeriod}` : ''}
            </p>
          </div>
        </div>

        {/* Live 100% validation progress badge */}
        <div className="w-full lg:w-auto lg:min-w-[230px] bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span className="text-slate-700">Готовность формы</span>
            <span className={isForm100Valid ? 'text-emerald-700' : 'text-brand'}>
              {requiredFieldsStats.valid} из {requiredFieldsStats.total} ({requiredFieldsStats.percent}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                isForm100Valid ? 'bg-emerald-600' : 'bg-brand'
              }`}
              style={{ width: `${requiredFieldsStats.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stepper Bar */}
      <nav aria-label="Шаги мастера оформления" className="bg-white rounded-2xl border border-slate-200/90 px-3.5 sm:px-5 py-3 shadow-2xs">
        <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
          {wizardSteps.map((label, idx) => {
            const isCurrent = idx === currentStep;
            const isDone = idx < currentStep;
            const canClick = idx <= currentStep || (idx === previewStepIndex && isForm100Valid);
            return (
              <li key={label} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setCurrentStep(idx)}
                  className={`flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                    isCurrent
                      ? 'bg-brand text-white'
                      : isDone
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 cursor-pointer'
                      : 'text-slate-500 disabled:opacity-60'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                      isCurrent
                        ? 'bg-white text-brand'
                        : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </span>
                  <span>{label}</span>
                </button>
                {idx < wizardSteps.length - 1 && (
                  <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step Content Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-2xs">
        {/* STEP 0: Autofilled Profile Data (Read-Only + Request Change) */}
        {currentStep === 0 && user && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-brand" />
                  Шаг 1. Проверка автозаполненных данных профиля
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Эти реквизиты автоматически подставятся в «шапку» и подпись заявления без возможности ручного искажения.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border border-brand text-brand hover:bg-brand-soft transition-colors shrink-0 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Запросить изменение данных
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'ФИО заявителя', value: user.fullName },
                { label: 'ФИО для «шапки» (род. падеж)', value: user.fullNameGenitive || user.fullName },
                { label: 'Категория', value: user.category },
                { label: 'Должность / статус', value: user.position },
                { label: 'Структурное подразделение', value: user.department },
                { label: 'Табельный / студ. номер', value: user.employeeNumber || 'Не указан' },
                { label: 'Телефон', value: user.phone },
                { label: 'Электронная почта', value: user.email },
                {
                  label: 'Предварительный рег. номер',
                  value: `${template.numberPrefix}-${new Date().getFullYear()}-${String(template.nextSequenceNumber).padStart(4, '0')} (автоинкремент)`,
                },
              ].map((item) => (
                <div key={item.label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-slate-400" />
                    {item.label}
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1 break-words">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DYNAMIC FIELD STEPS (1 .. stepTitles.length) */}
        {currentStep > 0 && currentStep < previewStepIndex && (
          <div className="space-y-5">
            <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  Шаг {currentStep + 1}. {wizardSteps[currentStep]}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Поля со звёздочкой (<span className="text-red-700 font-bold">*</span>) обязательны. Валидация выполняется в реальном времени.
                </p>
              </div>
              {currentStepValid ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Шаг заполнен корректно
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300">
                  <AlertCircle className="w-4 h-4" />
                  Требуется заполнить обязательные поля
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {currentStepFields.map((field) => {
                const val = values[field.key] ?? '';
                const err = validateField(field, values, template.fields);
                const showErr = Boolean(err && (touched[field.key] || val.length > 0));
                const showOk = Boolean(!err && val.length > 0 && field.type !== 'auto');
                const colSpan = field.width === 'full' ? 'md:col-span-2' : 'md:col-span-1';
                const inputId = `field-${field.key}`;
                const errId = `err-${field.key}`;

                if (field.type === 'auto') {
                  const resolved = resolveAutoFieldValue(
                    field.autoSource,
                    user,
                    org,
                    template.numberPrefix,
                    template.nextSequenceNumber
                  );
                  return (
                    <div key={field.key} className={colSpan}>
                      <label className="block text-sm font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-brand" />
                        {field.label}
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-brand-soft text-brand">
                          Автополе
                        </span>
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={resolved}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-800 font-semibold text-sm cursor-not-allowed"
                      />
                    </div>
                  );
                }

                const borderCls = showErr
                  ? 'border-red-500 bg-red-50/30'
                  : showOk
                  ? 'border-emerald-500 bg-emerald-50/15'
                  : 'border-slate-300 bg-white';

                return (
                  <div key={field.key} className={colSpan}>
                    {field.type !== 'checkbox' && (
                      <label htmlFor={inputId} className="block text-sm font-bold text-slate-900 mb-1.5">
                        {field.label}{' '}
                        {field.required && <span className="text-red-700">*</span>}
                        {showOk && (
                          <CheckCircle2
                            className="inline w-4 h-4 text-emerald-600 ml-1.5 -mt-0.5"
                            aria-label="Корректно"
                          />
                        )}
                      </label>
                    )}

                    {/* TEXT */}
                    {field.type === 'text' && (
                      <input
                        id={inputId}
                        type="text"
                        value={val}
                        placeholder={field.placeholder ?? ''}
                        aria-invalid={showErr}
                        aria-describedby={showErr ? errId : undefined}
                        onChange={(e) => handleFieldChange(field, e.target.value)}
                        onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-950 transition-colors ${borderCls}`}
                      />
                    )}

                    {/* TEXTAREA */}
                    {field.type === 'textarea' && (
                      <textarea
                        id={inputId}
                        rows={4}
                        value={val}
                        placeholder={field.placeholder ?? ''}
                        aria-invalid={showErr}
                        aria-describedby={showErr ? errId : undefined}
                        onChange={(e) => handleFieldChange(field, e.target.value)}
                        onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-950 transition-colors ${borderCls}`}
                      />
                    )}

                    {/* DATE */}
                    {field.type === 'date' && (
                      <input
                        id={inputId}
                        type="date"
                        value={val}
                        aria-invalid={showErr}
                        aria-describedby={showErr ? errId : undefined}
                        onChange={(e) => handleFieldChange(field, e.target.value)}
                        onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-950 transition-colors ${borderCls}`}
                      />
                    )}

                    {/* SELECT */}
                    {field.type === 'select' && (
                      <select
                        id={inputId}
                        value={val}
                        aria-invalid={showErr}
                        aria-describedby={showErr ? errId : undefined}
                        onChange={(e) => handleFieldChange(field, e.target.value)}
                        onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-950 transition-colors ${borderCls}`}
                      >
                        <option value="">— Выберите вариант —</option>
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* DEPENDENT SELECT */}
                    {field.type === 'dependent_select' && (() => {
                      const parentVal = field.parentFieldKey ? values[field.parentFieldKey] ?? '' : '';
                      const depOptions = parentVal ? field.dependentOptions?.[parentVal] ?? [] : [];
                      const parentField = template.fields.find((f) => f.key === field.parentFieldKey);
                      return (
                        <select
                          id={inputId}
                          value={val}
                          disabled={!parentVal || depOptions.length === 0}
                          aria-invalid={showErr}
                          aria-describedby={showErr ? errId : undefined}
                          onChange={(e) => handleFieldChange(field, e.target.value)}
                          onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-950 disabled:bg-slate-100 disabled:text-slate-500 transition-colors ${borderCls}`}
                        >
                          <option value="">
                            {!parentVal
                              ? `Сначала выберите «${parentField?.label ?? 'родительское поле'}»`
                              : '— Выберите уточнение —'}
                          </option>
                          {depOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      );
                    })()}

                    {/* RADIO */}
                    {field.type === 'radio' && (
                      <fieldset className="space-y-2 pt-1">
                        <legend className="sr-only">{field.label}</legend>
                        {(field.options ?? []).map((opt, idx) => {
                          const checked = val === opt;
                          return (
                            <label
                              key={opt}
                              htmlFor={`${inputId}-${idx}`}
                              className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                                checked
                                  ? 'border-brand bg-brand-soft/60 text-slate-950'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <input
                                id={`${inputId}-${idx}`}
                                type="radio"
                                name={field.key}
                                value={opt}
                                checked={checked}
                                onChange={() => handleFieldChange(field, opt)}
                                className="w-4 h-4 accent-[#0B4F8A]"
                              />
                              <span className="text-sm font-medium">{opt}</span>
                            </label>
                          );
                        })}
                      </fieldset>
                    )}

                    {/* CHECKBOX (single or multiple) */}
                    {field.type === 'checkbox' && field.checkboxMode === 'multiple' && (
                      <fieldset className="space-y-2">
                        <legend className="text-sm font-bold text-slate-900 mb-1.5">
                          {field.label} {field.required && <span className="text-red-700">*</span>}
                        </legend>
                        {(field.options ?? []).map((opt, idx) => {
                          const selected = val
                            .split('; ')
                            .map((s) => s.trim())
                            .includes(opt);
                          return (
                            <label
                              key={opt}
                              htmlFor={`${inputId}-m-${idx}`}
                              className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                                selected
                                  ? 'border-brand bg-brand-soft/60 text-slate-950'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <input
                                id={`${inputId}-m-${idx}`}
                                type="checkbox"
                                checked={selected}
                                onChange={() => handleMultiCheckboxToggle(field, opt)}
                                className="w-4 h-4 accent-[#0B4F8A]"
                              />
                              <span className="text-sm font-medium">{opt}</span>
                            </label>
                          );
                        })}
                      </fieldset>
                    )}

                    {field.type === 'checkbox' && field.checkboxMode !== 'multiple' && (
                      <label
                        htmlFor={inputId}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          val === 'true'
                            ? 'border-emerald-500 bg-emerald-50/40'
                            : showErr
                            ? 'border-red-500 bg-red-50/30'
                            : 'border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={val === 'true'}
                          aria-invalid={showErr}
                          aria-describedby={showErr ? errId : undefined}
                          onChange={(e) => handleFieldChange(field, e.target.checked ? 'true' : 'false')}
                          className="w-4 h-4 mt-0.5 accent-[#0B4F8A]"
                        />
                        <span className="text-sm font-semibold text-slate-900">
                          {field.label} {field.required && <span className="text-red-700">*</span>}
                        </span>
                      </label>
                    )}

                    {field.helpText && !showErr && (
                      <p className="text-xs text-slate-500 mt-1">{field.helpText}</p>
                    )}

                    {showErr && (
                      <p id={errId} role="alert" className="text-xs font-semibold text-red-700 mt-1.5 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {err}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* FINAL STEP: LIVE PDF PREVIEW & SUBMIT */}
        {currentStep === previewStepIndex && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <Eye className="w-5 h-5 text-brand" />
                  Предварительный просмотр PDF перед отправкой
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Проверьте корректность оформления документа. После нажатия «Отправить» будет присвоен автоинкрементный номер и сохранены PDF/A и DOCX.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                Данные проверены на 100%
              </span>
            </div>

            {previewPdfUrl && !previewError && (
              <div className="flex sm:hidden justify-end">
                <a
                  href={previewPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-soft text-brand border border-sky-200"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Открыть PDF на весь экран
                </a>
              </div>
            )}

            <div className="h-[55vh] sm:h-[62vh] rounded-xl overflow-hidden border border-slate-300 bg-slate-200/70 relative">
              {previewLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-700 bg-slate-100/90 z-10">
                  <Loader2 className="w-8 h-8 animate-spin text-brand" />
                  <span className="text-sm font-bold">Формирование точного PDF-предпросмотра...</span>
                </div>
              )}
              {previewError && (
                <div className="p-6 text-center text-red-800 bg-red-50 h-full flex flex-col items-center justify-center gap-2">
                  <AlertCircle className="w-8 h-8 text-red-600" />
                  <p className="font-bold">{previewError}</p>
                </div>
              )}
              {previewPdfUrl && !previewError && (
                <iframe
                  src={previewPdfUrl}
                  title="Предварительный просмотр заявления PDF"
                  className="w-full h-full border-0"
                />
              )}
            </div>
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (currentStep === 0) navigate('/new');
              else setCurrentStep((s) => s - 1);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {currentStep === 0 ? 'К выбору шаблона' : 'Назад'}
          </button>

          {currentStep < previewStepIndex ? (
            <button
              type="button"
              disabled={currentStep > 0 && !currentStepValid}
              onClick={handleNextStep}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold btn-brand disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {currentStep === previewStepIndex - 1 ? (
                <>
                  <Eye className="w-4 h-4" />
                  Предпросмотр PDF
                </>
              ) : (
                <>
                  Далее
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={!isForm100Valid || submitting}
              onClick={handleSubmitStatement}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold btn-brand disabled:opacity-45 disabled:cursor-not-allowed shadow-sm cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Формирование PDF/A и DOCX...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Отправить и сформировать
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <ProfileRequestModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
};
